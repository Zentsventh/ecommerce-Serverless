<?php

declare(strict_types=1);

namespace App\Services\Payments;

use App\Models\Pago;
use App\Models\Pedido;
use App\Models\TransaccionPago;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

final class CulqiRefundService
{
    public function __construct(private readonly CulqiGateway $gateway) {}

    /** @return array{success: bool, message: string} */
    public function refund(Pedido $order, string $amount, string $reason, int $actorId): array
    {
        if (! preg_match('/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/', $amount)) {
            throw new \InvalidArgumentException('El importe debe expresarse en soles con hasta dos decimales.');
        }
        $amountMinor = MinorUnits::fromDecimal($amount);
        if ($amountMinor < 1) {
            throw new \InvalidArgumentException('El importe a devolver debe ser mayor que cero.');
        }

        $refundId = DB::transaction(function () use ($order, $amountMinor, $reason, $actorId): int {
            $order = Pedido::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $payment = Pago::where('pedido_id', $order->id)->lockForUpdate()->first();
            $attempt = DB::table('payment_reconciliations')->where('pedido_id', $order->id)->where('provider', 'culqi')
                ->where('status', 'applied')->whereNotNull('provider_reference')->orderByDesc('id')->lockForUpdate()->first();
            $transaction = TransaccionPago::where('pedido_id', $order->id)->where('pasarela', 'culqi')->where('estado', 'exitoso')
                ->latest('id')->lockForUpdate()->first();

            if (! $payment || $payment->metodo !== 'culqi' || $payment->estado === 'reembolsado' || ! $transaction || ! $attempt) {
                throw new \InvalidArgumentException('No existe un pago Culqi confirmado disponible para devolución.');
            }
            if (in_array(strtolower($order->estado), ['cancelado', 'pendiente'], true)) {
                throw new \InvalidArgumentException('El estado del pedido no permite iniciar esta devolución.');
            }
            if (DB::table('refund_requests')->where('pedido_id', $order->id)->whereIn('status', ['pending', 'processing', 'needs_review'])->exists()) {
                throw new \InvalidArgumentException('Existe una devolución pendiente o incierta. Revísala antes de iniciar otra.');
            }

            $paidMinor = MinorUnits::fromDecimal((string) $transaction->monto);
            $refundedMinor = DB::table('refund_requests')->where('pedido_id', $order->id)->where('status', 'confirmed')->get(['amount'])
                ->sum(fn (object $row): int => MinorUnits::fromDecimal((string) $row->amount));
            if ($amountMinor > $paidMinor - $refundedMinor) {
                throw new \InvalidArgumentException('El importe supera el saldo reembolsable.');
            }

            return DB::table('refund_requests')->insertGetId([
                'pedido_id' => $order->id,
                'request_key' => (string) Str::uuid(),
                'amount' => MinorUnits::toDecimal($amountMinor),
                'status' => 'processing',
                'requested_by' => $actorId,
                'evidence' => 'Motivo Culqi: '.$reason,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        $refund = DB::table('refund_requests')->where('id', $refundId)->first();
        $attempt = DB::table('payment_reconciliations')->where('pedido_id', $order->id)->where('provider', 'culqi')
            ->where('status', 'applied')->whereNotNull('provider_reference')->orderByDesc('id')->first();

        try {
            $created = $this->gateway->createRefund([
            'amount' => MinorUnits::fromDecimal((string) $refund->amount),
                'charge_id' => (string) $attempt->provider_reference,
                'reason' => $reason,
            ]);
        } catch (Throwable $exception) {
            $this->markReview($refundId, 'provider_timeout');
            return ['success' => false, 'message' => 'El resultado de Culqi es incierto. No repitas la devolucion; revisa el panel de Culqi.'];
        }

        $providerRefundId = $created['body']['id'] ?? null;
        if ($created['status'] >= 400 && $created['status'] < 500) {
            DB::table('refund_requests')->where('id', $refundId)->update(['status' => 'failed', 'evidence' => 'Culqi rechazo la solicitud.', 'updated_at' => now()]);
            return ['success' => false, 'message' => 'Culqi rechazo la solicitud de devolucion.'];
        }
        if ($created['status'] !== 201 || ! is_string($providerRefundId) || preg_match('/^ref_test_[A-Za-z0-9]+$/', $providerRefundId) !== 1) {
            $this->markReview($refundId, 'unverified_provider_response');
            return ['success' => false, 'message' => 'No se pudo verificar la devolucion. El registro quedo en revision y no se reenviara automaticamente.'];
        }

        DB::table('refund_requests')->where('id', $refundId)->where('status', 'processing')->update([
            'provider_reference' => $providerRefundId,
            'updated_at' => now(),
        ]);

        try {
            $verified = $this->gateway->retrieveRefund($providerRefundId);
        } catch (Throwable) {
            $this->markReview($refundId, 'refund_verification_unavailable');
            return ['success' => false, 'message' => 'Culqi recibio la solicitud, pero la confirmacion no esta disponible. Revisa el panel antes de reintentar.'];
        }

        $data = $verified['body'];
        $status = mb_strtolower((string) ($data['status'] ?? $data['state'] ?? ''));
        if ($verified['status'] !== 200 || ($data['object'] ?? null) !== 'refund'
            || ($data['id'] ?? null) !== $providerRefundId
            || ($data['charge_id'] ?? null) !== $attempt->provider_reference
            || filter_var($data['amount'] ?? null, FILTER_VALIDATE_INT) !== MinorUnits::fromDecimal((string) $refund->amount)
            || ! in_array($status, ['completed', 'succeeded', 'successful', 'exitosa'], true)) {
            $this->markReview($refundId, 'refund_verification_mismatch');
            return ['success' => false, 'message' => 'La respuesta no demuestra una devolucion confirmada. El registro quedo en revision.'];
        }

        DB::transaction(function () use ($order, $refundId, $providerRefundId, $actorId): void {
            Pedido::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $refund = DB::table('refund_requests')->where('id', $refundId)->lockForUpdate()->firstOrFail();
            if ($refund->status === 'confirmed') return;
            if ($refund->status !== 'processing') throw new \RuntimeException('La devolucion ya requiere conciliacion.');
            DB::table('refund_requests')->where('id', $refundId)->update([
                'status' => 'confirmed', 'provider_reference' => $providerRefundId,
                'evidence' => 'Confirmada mediante consulta autenticada de Culqi.',
                'confirmed_by' => $actorId, 'confirmed_at' => now(), 'updated_at' => now(),
            ]);
            $paidAmount = DB::table('transacciones_pago')->where('pedido_id', $order->id)->where('pasarela', 'culqi')->where('estado', 'exitoso')->latest('id')->value('monto');
            $totalPaid = MinorUnits::fromDecimal((string) $paidAmount);
            $totalRefunded = DB::table('refund_requests')->where('pedido_id', $order->id)->where('status', 'confirmed')->get(['amount'])
                ->sum(fn (object $row): int => MinorUnits::fromDecimal((string) $row->amount));
            Pago::where('pedido_id', $order->id)->update(['estado' => $totalRefunded >= $totalPaid ? 'reembolsado' : 'reembolso_parcial']);
            if ($totalPaid > 0 && $totalRefunded >= $totalPaid) {
                TransaccionPago::where('pedido_id', $order->id)->where('pasarela', 'culqi')->where('estado', 'exitoso')->update(['estado' => 'reembolsado']);
            }
        });

        return ['success' => true, 'message' => 'La devolucion fue confirmada por Culqi y registrada. El inventario no se repuso automaticamente.'];
    }

    private function markReview(int $refundId, string $reason): void
    {
        DB::table('refund_requests')->where('id', $refundId)->where('status', 'processing')->update([
            'status' => 'needs_review', 'evidence' => 'Requiere verificacion manual: '.$reason, 'updated_at' => now(),
        ]);
    }

}
