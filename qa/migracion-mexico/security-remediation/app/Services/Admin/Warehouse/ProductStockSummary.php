<?php

declare(strict_types=1);

namespace App\Services\Admin\Warehouse;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

final class ProductStockSummary
{
    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     * @param Builder<TModel> $query
     * @return Builder<TModel>
     */
    public static function attach(Builder $query): Builder
    {
        $reserved = Schema::hasTable('reservas_stock')
            ? DB::table('reservas_stock')->where('expires_at', '>', now())
                ->selectRaw('variante_id, SUM(cantidad) as reserved')->groupBy('variante_id')
            : null;
        $stocks = DB::table('variante as v')
            ->whereNull('v.deleted_at')->where('v.activo', true)
            ->when($reserved, fn ($query) => $query->leftJoinSub($reserved, 'rs', 'rs.variante_id', '=', 'v.id'))
            ->selectRaw('v.producto_id, SUM(v.stock) as fisico, SUM(COALESCE('.($reserved ? 'rs.reserved' : '0').', 0)) as reservado, SUM(COALESCE(v.stock_minimo, 0)) as minimo, SUM(COALESCE(v.stock_seguridad, 0)) as seguridad, SUM(COALESCE(v.stock_maximo, 0)) as maximo')
            ->groupBy('v.producto_id');

        return $query->leftJoinSub($stocks, 'stock_summary', 'stock_summary.producto_id', '=', 'producto.id')
            ->addSelect('producto.*')
            ->selectRaw('COALESCE(stock_summary.fisico, 0) as stock_fisico, COALESCE(stock_summary.reservado, 0) as stock_reservado, '.self::available().' as stock_disponible, COALESCE(stock_summary.minimo, 0) as stock_minimo, COALESCE(stock_summary.seguridad, 0) as stock_seguridad, COALESCE(stock_summary.maximo, 0) as stock_maximo');
    }

    public static function available(): string
    {
        return '(CASE WHEN COALESCE(stock_summary.fisico, 0) - COALESCE(stock_summary.reservado, 0) > 0 THEN COALESCE(stock_summary.fisico, 0) - COALESCE(stock_summary.reservado, 0) ELSE 0 END)';
    }

    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     * @param Builder<TModel> $query
     * @return Builder<TModel>
     */
    public static function filter(Builder $query, string $status): Builder
    {
        $available = self::available();
        $threshold = '(CASE WHEN COALESCE(stock_summary.seguridad, 0) > COALESCE(stock_summary.minimo, 0) THEN COALESCE(stock_summary.seguridad, 0) ELSE COALESCE(stock_summary.minimo, 0) END)';
        $query->where('producto.activo', true)->whereNotNull('stock_summary.producto_id');
        return $status === 'agotados'
            ? $query->whereRaw("{$available} <= 0")
            : $query->whereRaw("{$available} > 0 AND {$threshold} > 0 AND {$available} <= {$threshold}");
    }
}
