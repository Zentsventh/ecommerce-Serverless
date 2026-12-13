<?php

namespace App\Services\Inventario;

use App\Models\ConfiguracionSitio;
use App\Models\InventarioMovimiento;
use App\Models\Variante;
use App\Services\Inventory\StockAvailability;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    public function registrarMovimiento(
        int $varianteId,
        int $cantidad,
        string $tipo,
        string $motivo,
        ?int $usuarioId = null,
        $referencia = null,
        ?float $costoUnitario = null,
        ?string $operationKey = null,
        ?string $reservationSessionId = null
    ): InventarioMovimiento {
        if ($cantidad === 0) {
            throw ValidationException::withMessages(['error' => 'La cantidad del movimiento no puede ser cero.']);
        }

        return DB::transaction(function () use (
            $varianteId,
            $cantidad,
            $tipo,
            $motivo,
            $usuarioId,
            $referencia,
            $costoUnitario,
            $operationKey,
            $reservationSessionId
        ) {
            $variante = Variante::withTrashed()->whereKey($varianteId)->lockForUpdate()->firstOrFail();

            if ($operationKey) {
                $existing = InventarioMovimiento::where('operation_key', $operationKey)->first();
                if ($existing) {
                    if ((int) $existing->variante_id !== $varianteId || (int) $existing->cantidad !== $cantidad || $existing->tipo !== $tipo) {
                        throw ValidationException::withMessages(['operation_key' => 'Esta operación ya fue usada para otro movimiento.']);
                    }

                    return $existing;
                }
            }

            // Inventario unico de la tienda: el almacen ecommerce es la fuente de verdad.
            $almacenId = (int) ConfiguracionSitio::obtener('almacen_ecommerce_id', 1);
            $stockRow = DB::table('stock_almacen')
                ->where('almacen_id', $almacenId)->where('variante_id', $varianteId)
                ->lockForUpdate()->first();
            $stockAnterior = (int) ($stockRow->cantidad ?? 0);
            $nuevoStock = $stockAnterior + $cantidad;

            if ($nuevoStock < 0) {
                throw ValidationException::withMessages(['error' => "El movimiento dejaría el stock en negativo (Actual: {$stockAnterior}, Intentado: {$cantidad})."]);
            }
            if ($cantidad < 0) {
                StockAvailability::assertRemaining($varianteId, $nuevoStock, $reservationSessionId);
            }

            $movimiento = InventarioMovimiento::create([
                'variante_id' => $varianteId,
                'almacen_id' => $almacenId,
                'usuario_id' => $usuarioId,
                'tipo' => $tipo,
                'cantidad' => $cantidad,
                'stock_anterior' => $stockAnterior,
                'stock_nuevo' => $nuevoStock,
                'costo_unitario' => $costoUnitario,
                'motivo' => $motivo,
                'referencia_tipo' => $referencia ? get_class($referencia) : null,
                'referencia_id' => $referencia ? $referencia->id : null,
                'operation_key' => $operationKey,
            ]);

            DB::table('stock_almacen')->updateOrInsert(
                ['almacen_id' => $almacenId, 'variante_id' => $varianteId],
                ['cantidad' => $nuevoStock, 'updated_at' => now()]
            );
            Variante::whereKey($varianteId)->update([
                'stock' => (int) DB::table('stock_almacen')->where('variante_id', $varianteId)->sum('cantidad'),
            ]);

            \App\Services\Operations\OperationEvents::record(
                'inventory.movement',
                'inventario_movimientos',
                $movimiento->id,
                [
                    'variant_id' => $varianteId,
                    'quantity' => $cantidad,
                    'before' => $stockAnterior,
                    'after' => $nuevoStock,
                    'operation_key' => $operationKey,
                ],
                $usuarioId
            );

            return $movimiento;
        });
    }
}
