<?php

declare(strict_types=1);

namespace App\Services\Chatbot\Tools;

use App\Services\Operations\ReportDataset;
use App\Services\Orders\OrderTransitions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class BestSellingProductsTool implements ToolInterface
{
    public function getName(): string
    {
        return 'consultar_mas_vendidos';
    }

    public function getDescription(): string
    {
        return 'Obtiene los productos con más unidades vendidas según ventas registradas del POS y pedidos web pagados. Úsala para preguntas sobre los más vendidos o popularidad.';
    }

    public function getParametersSchema(): array
    {
        return [
            'type' => 'OBJECT',
            'properties' => [
                'limit' => [
                    'type' => 'INTEGER',
                    'description' => 'Cantidad máxima de productos más vendidos a consultar (opcional, entre 1 y 10).',
                ],
            ],
        ];
    }

    public function execute(array $args): array
    {
        foreach (['variante', 'producto'] as $table) {
            if (! Schema::hasTable($table)) {
                return ['status' => 'unavailable'];
            }
        }

        $sales = [];

        if (Schema::hasTable('pedido_item') && Schema::hasTable('pedido')) {
            $webSales = DB::table('pedido_item as item')
                ->join('pedido as p', 'p.id', '=', 'item.pedido_id')
                ->whereRaw('LOWER(p.estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
                ->selectRaw('item.variante_id, item.cantidad, item.cantidad * item.precio_unitario as ingresos');
            ReportDataset::apply($webSales, 'pedido', 'p');
            $sales[] = $webSales;
        }

        if (Schema::hasTable('venta_pos_items') && Schema::hasTable('ventas_pos')) {
            $posSales = DB::table('venta_pos_items as item')
                ->join('ventas_pos as sale', 'sale.id', '=', 'item.venta_pos_id')
                ->selectRaw('item.variante_id, item.cantidad, item.cantidad * item.precio_unitario as ingresos');
            ReportDataset::apply($posSales, 'ventas_pos', 'sale');
            $sales[] = $posSales;
        }

        if ($sales === []) {
            return ['status' => 'unavailable'];
        }

        $combinedSales = array_shift($sales);
        foreach ($sales as $source) {
            $combinedSales->unionAll($source);
        }

        try {
            $products = DB::query()->fromSub($combinedSales, 'sold')
                ->join('variante', 'variante.id', '=', 'sold.variante_id')
                ->join('producto', 'producto.id', '=', 'variante.producto_id')
                ->where('sold.cantidad', '>', 0)
                ->select('producto.id', 'producto.nombre')
                ->selectRaw('SUM(sold.cantidad) as unidades_vendidas, SUM(sold.ingresos) as ingresos_registrados')
                ->groupBy('producto.id', 'producto.nombre')
                ->orderByDesc('unidades_vendidas')
                ->orderBy('producto.id')
                ->limit(5)
                ->get()
                ->map(fn ($product) => [
                    'nombre' => $product->nombre,
                    'unidades_vendidas' => (int) $product->unidades_vendidas,
                    'ingresos_registrados' => (float) $product->ingresos_registrados,
                ])->all();
        } catch (\Throwable) {
            return ['status' => 'unavailable'];
        }

        return $products === []
            ? ['status' => 'no_data']
            : ['status' => 'ok', 'periodo' => 'ventas registradas históricas', 'productos' => $products];
    }
}
