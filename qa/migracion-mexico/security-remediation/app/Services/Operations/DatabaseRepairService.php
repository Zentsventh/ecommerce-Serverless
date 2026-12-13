<?php

declare(strict_types=1);
namespace App\Services\Operations;

use Illuminate\Support\Facades\DB;

final class DatabaseRepairService
{
    public function reconcileRecordedStock(): array
    {
        return DB::transaction(function () {
            $journalCorrections = 0;
            foreach (DB::table('variante')->whereNull('deleted_at')->orderBy('id')->pluck('id') as $variantId) {
                $variant = DB::table('variante')->where('id', $variantId)->lockForUpdate()->first();
                if (! $variant) {
                    continue;
                }
                $balance = (int) DB::table('inventario_movimientos')->where('variante_id', $variantId)->sum('cantidad');
                $delta = (int) $variant->stock - $balance;
                if (! $delta) {
                    continue;
                }
                $key = 'recorded-reconciliation:v:'.$variantId.':'.$balance.':'.$variant->stock;
                DB::table('inventario_movimientos')->insert([
                    'variante_id' => $variantId,
                    'usuario_id' => null,
                    'tipo' => 'conciliacion',
                    'cantidad' => $delta,
                    'stock_anterior' => $balance,
                    'stock_nuevo' => $variant->stock,
                    'motivo' => 'Conciliación con stock registrado; no certifica conteo físico ni reconstruye movimientos históricos',
                    'operation_key' => $key,
                    'referencia_tipo' => 'database_repair',
                    'referencia_id' => $variantId,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $this->record($key, 'recorded_inventory_reconciliation', [
                    'variant_id' => $variantId,
                    'previous_journal_balance' => $balance,
                    'recorded_balance' => (int) $variant->stock,
                    'physical_count_verified' => false,
                ]);
                $journalCorrections++;
            }

            return ['journal_corrections' => $journalCorrections, 'derived_cache_corrections' => 0, 'physical_count_verified' => false];
        });
    }

    private function record(string $key, string $kind, array $details): void
    {
        DB::table('database_repair_events')->insertOrIgnore([
            'operation_key' => $key,
            'kind' => $kind,
            'details' => json_encode($details, JSON_THROW_ON_ERROR),
            'created_at' => now(),
        ]);
    }
}
