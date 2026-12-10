<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Models\Pedido;
use App\Services\Checkout\ApprovedPaymentCompletion;
use App\Services\Payments\CulqiConfiguration;
use App\Services\Payments\CulqiChargeVerifier;
use App\Services\Payments\CulqiGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

final class CulqiWebhookController
{
    public function __construct(
        private readonly CulqiConfiguration $configuration,
        private readonly CulqiGateway $gateway,
        private readonly CulqiChargeVerifier $chargeVerifier,
        private readonly ApprovedPaymentCompletion $completion,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        if (! $this->configuration->enabled()) {
            return response()->json(['error' => 'Culqi Sandbox no está habilitado.'], 503);
        }

        $username = (string) config('services.culqi.webhook_username', '');
        $password = (string) config('services.culqi.webhook_password', '');
        if ($username === '' || $password === '') {
            return response()->json(['error' => 'La autenticación del webhook Culqi no está configurada.'], 503);
        }

        if (! is_string($request->getUser()) || ! is_string($request->getPassword())
            || ! hash_equals($username, $request->getUser())
            || ! hash_equals($password, $request->getPassword())) {
            return response()->json(['error' => 'No autorizado.'], 401);
        }

        $payload = $request->all();
        $eventType = $payload['type'] ?? null;
        $chargeId = data_get($payload, 'data.object.id');
        if (! is_string($eventType) || strlen($eventType) > 100 || ! is_string($chargeId) || strlen($chargeId) > 128) {
            return response()->json(['error' => 'Evento Culqi inválido.'], 422);
        }

        $externalEventId = $payload['id'] ?? null;
        $eventHash = is_string($externalEventId) && $externalEventId !== ''
            ? hash('sha256', $externalEventId)
            : hash('sha256', $request->getContent());
        $eventKey = $eventHash;
        $safePayload = [
            'event_id_hash' => $eventHash,
            'type' => $eventType,
            'charge_id' => $chargeId,
            'purchase_number' => data_get($payload, 'data.object.metadata.purchase_number'),
        ];

        DB::table('webhook_logs')->insertOrIgnore([
            'provider' => 'culqi',
            'event_id' => $eventKey,
            'type' => $eventType,
            'payload' => json_encode($safePayload, JSON_THROW_ON_ERROR),
            'status' => 'pending',
            'external_reference' => $chargeId,
            'received_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $event = DB::table('webhook_logs')->where('event_id', $eventKey)->first();
        if (! $event) {
            return response()->json(['error' => 'No se pudo registrar el evento.'], 503);
        }
        if ($event->status === 'processed') {
            DB::table('webhook_logs')->where('id', $event->id)->increment('attempt_count');
            return response()->json(['received' => true, 'duplicate' => true]);
        }

        DB::table('webhook_logs')->where('id', $event->id)->increment('attempt_count');

        try {
            if ($eventType === 'charge.creation.succeeded') {
                $this->processApprovedCharge($chargeId);
            }
            DB::table('webhook_logs')->where('id', $event->id)->update([
                'status' => 'processed',
                'exception_message' => null,
                'processed_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $exception) {
            DB::table('webhook_logs')->where('id', $event->id)->update([
                'status' => 'failed',
                'exception_message' => Str::limit(class_basename($exception), 120),
                'updated_at' => now(),
            ]);
            Log::warning('Culqi webhook could not be reconciled.', [
                'event_hash' => $eventHash,
                'exception' => class_basename($exception),
            ]);

            return response()->json(['error' => 'El evento quedó registrado y requiere reintento o conciliación.'], 503);
        }

        return response()->json(['received' => true]);
    }

    private function processApprovedCharge(string $chargeId): void
    {
        $verified = $this->gateway->retrieveCharge($chargeId);
        if ($verified['status'] !== 200) {
            throw new \RuntimeException('No fue posible consultar el cargo en Culqi.');
        }

        $charge = $verified['body'];
        $purchaseNumber = data_get($charge, 'metadata.purchase_number');
        if (! is_string($purchaseNumber)) {
            throw new \RuntimeException('El cargo no contiene una referencia interna.');
        }

        $attempt = DB::table('payment_reconciliations')->where('provider', 'culqi')
            ->where('purchase_number', $purchaseNumber)->first();
        if ($attempt && $attempt->provider_reference === null
            && in_array($attempt->status, ['authorizing', 'requires_action', 'needs_review'], true)) {
            DB::table('payment_reconciliations')->where('id', $attempt->id)->whereNull('provider_reference')->update([
                'provider_reference' => $chargeId,
                'updated_at' => now(),
            ]);
            $attempt = DB::table('payment_reconciliations')->where('id', $attempt->id)->first();
        }
        if (! $attempt || ! $this->chargeVerifier->matches($charge, $attempt, $chargeId)) {
            throw new \RuntimeException('El cargo verificado no coincide con la conciliación local.');
        }

        if ($attempt->status === 'applied') {
            return;
        }

        $order = Pedido::whereKey($attempt->pedido_id)->first();
        $hasStockReservation = $order?->checkout_session_id
            && DB::table('reservas_stock')->where('session_id', $order->checkout_session_id)->where('expires_at', '>', now())->exists();
        $hasBenefits = DB::table('checkout_benefit_reservations')->where('pedido_id', $attempt->pedido_id)->where('expires_at', '>', now())->exists();
        if (! $order || mb_strtolower($order->estado) !== 'pendiente' || ! $hasStockReservation || ! $hasBenefits) {
            DB::table('payment_reconciliations')->where('id', $attempt->id)->whereNotIn('status', ['applied'])->update([
                'status' => 'needs_review',
                'provider_reference' => $chargeId,
                'error' => 'late_payment_requires_review',
                'review_due_at' => now(),
                'updated_at' => now(),
            ]);
            return;
        }

        DB::transaction(function () use ($attempt, $chargeId): void {
            $locked = DB::table('payment_reconciliations')->where('id', $attempt->id)->lockForUpdate()->firstOrFail();
            Pedido::whereKey($locked->pedido_id)->lockForUpdate()->firstOrFail();
            if ($locked->status === 'applied') {
                return;
            }
            if (! in_array($locked->status, ['authorizing', 'requires_action', 'needs_review', 'approved'], true)) {
                throw new \RuntimeException('El intento no admite aplicación automática.');
            }
            DB::table('payment_reconciliations')->where('id', $locked->id)->update([
                'status' => 'approved',
                'provider_reference' => $chargeId,
                'approved_at' => $locked->approved_at ?? now(),
                'error' => null,
                'updated_at' => now(),
            ]);
        });

        $this->completion->apply((int) $attempt->id, $chargeId);
    }

}
