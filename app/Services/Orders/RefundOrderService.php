<?php

declare(strict_types=1);

namespace App\Services\Orders;

use App\Models\Pago;
use App\Models\Pedido;
use App\Models\TransaccionPago;
use Illuminate\Support\Facades\DB;

class RefundOrderService
{
    /** @return array{success: bool, message: string} */
    public function execute(Pedido $pedido): array
    {
        return DB::transaction(function () use ($pedido) {
            $pedido = Pedido::whereKey($pedido->id)->lockForUpdate()->firstOrFail();
            $pago = Pago::where('pedido_id', $pedido->id)->lockForUpdate()->first();
            if ($pedido->estado === 'cancelado') {
                return ['success' => false, 'message' => 'El pedido ya está cancelado.'];
            }

            if ($pago?->estado === 'reembolsado') {
                return ['success' => false, 'message' => 'El pago ya fue reembolsado.'];
            }
            if ($pago?->estado === 'reembolso_pendiente') {
                return ['success' => false, 'message' => 'El reembolso de Niubiz ya está pendiente de anulación manual.'];
            }
            if (DB::table('refund_requests')->where('pedido_id', $pedido->id)->where('status', 'pending')->exists()) {
                return ['success' => false, 'message' => 'Resuelve primero la solicitud de reembolso pendiente.'];
            }

            $transaction = TransaccionPago::where('pedido_id', $pedido->id)
                ->where('pasarela', 'niubiz')
                ->where('estado', 'exitoso')
                ->latest('id')->lockForUpdate()
                ->first();

            if (! $transaction || ! in_array(strtolower($pedido->estado), ['pagado', 'procesando', 'enviado', 'completado'], true)) {
                return ['success' => false, 'message' => 'El pedido no tiene un pago Niubiz completado.'];
            }

            Pago::updateOrCreate(
                ['pedido_id' => $pedido->id],
                ['metodo' => 'niubiz', 'monto' => $transaction->monto, 'estado' => 'reembolso_pendiente']
            );
            $alreadyRefunded = (float) DB::table('refund_requests')->where('pedido_id', $pedido->id)->where('status', 'confirmed')->sum('amount');
            $remaining = round((float) $transaction->monto - $alreadyRefunded, 2);
            if ($remaining <= 0) {
                throw new \InvalidArgumentException('No queda saldo reembolsable.');
            }
            DB::table('refund_requests')->insert([
                'pedido_id' => $pedido->id,
                'request_key' => (string) \Illuminate\Support\Str::uuid(),
                'amount' => $remaining,
                'status' => 'pending',
                'requested_by' => auth('admin')->id(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return ['success' => true, 'message' => 'Reembolso pendiente: confirma la devolución del dinero en Niubiz y registra su referencia.'];
        });
    }

    public function confirmRequest(Pedido $pedido, int $refundId, array $data, int $actorId): void
    {
        DB::transaction(function () use ($pedido, $refundId, $data, $actorId) {
            $pedido = Pedido::whereKey($pedido->id)->lockForUpdate()->firstOrFail();
            $refund = DB::table('refund_requests')->where('id', $refundId)->where('pedido_id', $pedido->id)->lockForUpdate()->firstOrFail();
            if ($refund->status === 'confirmed') {
                return;
            }
            if ((int) round((float) $refund->amount * 100) !== (int) round((float) $data['amount'] * 100)) {
                throw \Illuminate\Validation\ValidationException::withMessages(['amount' => 'El importe confirmado debe coincidir con la solicitud pendiente.']);
            }
            DB::table('refund_requests')->where('id', $refundId)->update([
                'status' => 'confirmed',
                'provider_reference' => $data['provider_reference'],
                'evidence' => $data['evidence'],
                'confirmed_by' => $actorId,
                'confirmed_at' => now(),
                'updated_at' => now(),
            ]);
            $pago = Pago::where('pedido_id', $pedido->id)->lockForUpdate()->first();
            if ($pago && $pago->estado === 'reembolso_pendiente') {
                $pago->update(['estado' => 'reembolsado']);
                $pedido->setRelation('pago', $pago);
            }
            $transaction = TransaccionPago::where('pedido_id', $pedido->id)->where('pasarela', 'niubiz')->where('estado', 'exitoso')->latest('id')->lockForUpdate()->first();
            if ($transaction) {
                $transaction->update(['estado' => 'reembolsado']);
            }
            if (strtolower($pedido->estado) !== 'cancelado') {
                app(UpdateOrderStatusService::class)->execute($pedido, ['estado' => 'cancelado']);
            }
        });
    }
}
