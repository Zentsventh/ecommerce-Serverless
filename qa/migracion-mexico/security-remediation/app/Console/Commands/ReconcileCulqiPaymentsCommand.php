<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Pedido;
use App\Services\Checkout\ApprovedPaymentCompletion;
use App\Services\Payments\CulqiConfiguration;
use App\Services\Payments\CulqiGateway;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

final class ReconcileCulqiPaymentsCommand extends Command
{
    protected $signature = 'payments:reconcile {--provider=culqi}';
    protected $description = 'Reconcilia intentos Culqi inciertos mediante consulta autenticada de solo lectura.';

    public function handle(CulqiConfiguration $configuration, CulqiGateway $gateway, ApprovedPaymentCompletion $completion): int
    {
        if ($this->option('provider') !== 'culqi') {
            $this->error('Este comando solo admite --provider=culqi.');
            return self::INVALID;
        }
        if (! $configuration->enabled()) {
            $this->warn('Culqi Sandbox no esta configurado; no se consultaron operaciones.');
            return self::INVALID;
        }

        $attempts = DB::table('payment_reconciliations')->where('provider', 'culqi')
            ->whereIn('status', ['authorizing', 'requires_action', 'approved', 'needs_review'])
            ->whereNotNull('provider_reference')->orderBy('id')->limit(100)->get();
        $applied = 0;
        $review = 0;

        foreach ($attempts as $attempt) {
            try {
                $response = $gateway->retrieveCharge((string) $attempt->provider_reference);
                if ($response['status'] !== 200 || ! $this->matches($response['body'], $attempt)) {
                    $review++;
                    continue;
                }

                $order = Pedido::whereKey($attempt->pedido_id)->first();
                $stockHeld = $order?->checkout_session_id
                    && DB::table('reservas_stock')->where('session_id', $order->checkout_session_id)->where('expires_at', '>', now())->exists();
                $benefitHeld = DB::table('checkout_benefit_reservations')->where('pedido_id', $attempt->pedido_id)->where('expires_at', '>', now())->exists();
                if (! $order || mb_strtolower($order->estado) !== 'pendiente' || ! $stockHeld || ! $benefitHeld) {
                    DB::table('payment_reconciliations')->where('id', $attempt->id)->whereNotIn('status', ['applied'])->update([
                        'status' => 'needs_review', 'error' => 'late_payment_requires_review', 'review_due_at' => now(), 'updated_at' => now(),
                    ]);
                    $review++;
                    continue;
                }

                DB::transaction(function () use ($attempt): void {
                    $locked = DB::table('payment_reconciliations')->where('id', $attempt->id)->lockForUpdate()->firstOrFail();
                    Pedido::whereKey($locked->pedido_id)->lockForUpdate()->firstOrFail();
                    if ($locked->status === 'applied') return;
                    if (! in_array($locked->status, ['authorizing', 'requires_action', 'approved', 'needs_review'], true)) {
                        throw new \RuntimeException('El intento ya no es conciliable.');
                    }
                    DB::table('payment_reconciliations')->where('id', $locked->id)->update([
                        'status' => 'approved', 'approved_at' => $locked->approved_at ?? now(),
                        'error' => null, 'updated_at' => now(),
                    ]);
                });
                $completion->apply((int) $attempt->id, (string) $attempt->provider_reference);
                $applied++;
            } catch (Throwable $exception) {
                $review++;
                $this->warn('Intento '.$attempt->purchase_number.': '.class_basename($exception));
            }
        }

        $this->info("Intentos revisados: {$attempts->count()}; aplicados: {$applied}; requieren revision: {$review}.");
        return $review > 0 ? self::FAILURE : self::SUCCESS;
    }

    /** @param array<string, mixed> $charge */
    private function matches(array $charge, object $attempt): bool
    {
        return ($charge['object'] ?? null) === 'charge'
            && ($charge['id'] ?? null) === $attempt->provider_reference
            && filter_var($charge['amount'] ?? null, FILTER_VALIDATE_INT) === (int) $attempt->amount_minor
            && ($charge['currency'] ?? $charge['currency_code'] ?? null) === $attempt->currency
            && ($charge['response_code'] ?? null) === 'venta_exitosa'
            && in_array(mb_strtolower((string) ($charge['state'] ?? '')), ['exitosa', 'successful', 'succeeded'], true)
            && hash_equals((string) $attempt->purchase_number, (string) data_get($charge, 'metadata.purchase_number'));
    }
}
