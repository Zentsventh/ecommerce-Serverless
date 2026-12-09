<?php

declare(strict_types=1);

namespace App\Services\Admin\Warehouse;

use App\Services\Operations\ReportDataset;
use App\Services\Orders\OrderTransitions;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class InventoryAuditService
{
    public function getDashboardData(array $filters = []): array
    {
        $periodo = $filters['periodo'] ?? 'mes_actual';
        $ordenTop = $filters['orden_top'] ?? 'existencias';
        $agrupacion = $filters['agrupacion'] ?? (! empty($filters['categoria_id']) ? 'producto' : 'categoria');

        [$periodStart, $periodEnd, $periodLabel] = $this->resolvePeriod($periodo);

        $categories = DB::table('producto_categoria as pc')
            ->join('categoria as c', 'c.id', '=', 'pc.categoria_id')
            ->where('c.activa', true)
            ->whereNull('c.deleted_at')
            ->groupBy('pc.producto_id')
            ->selectRaw('pc.producto_id, COALESCE(MIN(CASE WHEN c.categoria_padre_id IS NULL THEN c.id END), MIN(c.id)) as categoria_id');

        $images = DB::table('producto_imagen')
            ->groupBy('producto_id')
            ->selectRaw('producto_id, MIN(url) as imagen_url');

        $base = DB::table('variante as v')
            ->join('producto as p', 'p.id', '=', 'v.producto_id')
            ->leftJoinSub($categories, 'category', 'category.producto_id', '=', 'p.id')
            ->leftJoin('categoria as c', 'c.id', '=', 'category.categoria_id')
            ->leftJoin('marca as m', 'm.id', '=', 'p.marca_id')
            ->leftJoinSub($images, 'img', 'img.producto_id', '=', 'p.id')
            ->where('p.activo', true)
            ->where('v.activo', true)
            ->whereNull('p.deleted_at')
            ->whereNull('v.deleted_at');

        foreach (['categoria_id' => 'c.id', 'marca_id' => 'm.id', 'variante_id' => 'v.id'] as $key => $column) {
            if (! empty($filters[$key])) {
                $base->where($column, $filters[$key]);
            }
        }
        if (! empty($filters['q'])) {
            $base->where(fn ($q) => $q->where('p.nombre', 'like', '%'.$filters['q'].'%')->orWhere('v.sku', 'like', '%'.$filters['q'].'%'));
        }

        // Base para el slicer lateral de categorías / productos (sin filtrar por el mismo eje seleccionado)
        $slicerBase = DB::table('variante as v')
            ->join('producto as p', 'p.id', '=', 'v.producto_id')
            ->leftJoinSub($categories, 'category', 'category.producto_id', '=', 'p.id')
            ->leftJoin('categoria as c', 'c.id', '=', 'category.categoria_id')
            ->leftJoinSub($images, 'img', 'img.producto_id', '=', 'p.id')
            ->where('p.activo', true)
            ->where('v.activo', true)
            ->whereNull('p.deleted_at')
            ->whereNull('v.deleted_at');
        if (! empty($filters['marca_id'])) {
            $slicerBase->where('p.marca_id', $filters['marca_id']);
        }
        if (! empty($filters['q'])) {
            $slicerBase->where(fn ($q) => $q->where('p.nombre', 'like', '%'.$filters['q'].'%')->orWhere('v.sku', 'like', '%'.$filters['q'].'%'));
        }

        $states = array_merge(OrderTransitions::REVENUE_STATES, array_map('ucfirst', OrderTransitions::REVENUE_STATES));
        $web = ReportDataset::apply(DB::table('pedido_item as i')->join('pedido as o', 'o.id', '=', 'i.pedido_id'), 'pedido', 'o')
            ->whereIn('o.estado', $states)
            ->select('i.variante_id', 'i.cantidad', 'o.created_at');
        $pos = ReportDataset::apply(DB::table('venta_pos_items as i')->join('ventas_pos as o', 'o.id', '=', 'i.venta_pos_id'), 'ventas_pos', 'o')
            ->select('i.variante_id', 'i.cantidad', 'o.created_at');

        $sold = DB::query()->fromSub((clone $web)->unionAll(clone $pos), 'sales')
            ->groupBy('variante_id')
            ->selectRaw('variante_id, SUM(cantidad) as sold');
        $entries = DB::table('inventario_movimientos')
            ->where('tipo', 'entrada')
            ->groupBy('variante_id')
            ->selectRaw('variante_id, SUM(cantidad) as entered');

        $reservedSub = Schema::hasTable('reservas_stock')
            ? DB::table('reservas_stock')->where('expires_at', '>', now())->groupBy('variante_id')->selectRaw('variante_id, SUM(cantidad) as reserved')
            : null;

        // Movimientos en el periodo y posteriores al fin del periodo (para calcular inventario inicial exacto)
        $movInPeriod = DB::table('inventario_movimientos as im')
            ->join('variante as vv', 'vv.id', '=', 'im.variante_id')
            ->when($periodStart, fn ($q) => $q->where('im.created_at', '>=', $periodStart))
            ->when($periodEnd, fn ($q) => $q->where('im.created_at', '<=', $periodEnd))
            ->groupBy('im.variante_id')
            ->selectRaw("
                im.variante_id,
                COALESCE(SUM(CASE WHEN im.tipo = 'entrada' THEN im.cantidad ELSE 0 END), 0) as entradas_u,
                COALESCE(SUM(CASE WHEN im.tipo = 'entrada' THEN im.cantidad * COALESCE(im.costo_unitario, vv.precio_compra, 0) ELSE 0 END), 0) as entradas_v,
                COALESCE(SUM(CASE WHEN im.tipo = 'salida' THEN im.cantidad ELSE 0 END), 0) as salidas_u,
                COALESCE(SUM(CASE WHEN im.tipo = 'salida' THEN im.cantidad * COALESCE(im.costo_unitario, vv.precio_compra, 0) ELSE 0 END), 0) as salidas_v,
                COALESCE(SUM(CASE WHEN im.tipo = 'ajuste' THEN im.cantidad ELSE 0 END), 0) as ajustes_u,
                COALESCE(SUM(CASE WHEN im.tipo = 'ajuste' THEN im.cantidad * COALESCE(im.costo_unitario, vv.precio_compra, 0) ELSE 0 END), 0) as ajustes_v
            ");

        $movAfterEnd = DB::table('inventario_movimientos as im')
            ->join('variante as vv', 'vv.id', '=', 'im.variante_id')
            ->when($periodEnd, fn ($q) => $q->where('im.created_at', '>', $periodEnd), fn ($q) => $q->whereRaw('1 = 0'))
            ->groupBy('im.variante_id')
            ->selectRaw('im.variante_id, COALESCE(SUM(im.cantidad), 0) as after_u, COALESCE(SUM(im.cantidad * COALESCE(im.costo_unitario, vv.precio_compra, 0)), 0) as after_v');

        $salidas30d = DB::table('inventario_movimientos')
            ->where('tipo', 'salida')
            ->where('created_at', '>=', now()->subDays(30)->startOfDay())
            ->groupBy('variante_id')
            ->selectRaw('variante_id, COALESCE(SUM(ABS(cantidad)), 0) as salidas_30d');

        $base
            ->leftJoinSub($sold, 'sales', 'sales.variante_id', '=', 'v.id')
            ->leftJoinSub($entries, 'entries', 'entries.variante_id', '=', 'v.id')
            ->leftJoinSub($movInPeriod, 'mp', 'mp.variante_id', '=', 'v.id')
            ->leftJoinSub($movAfterEnd, 'ma', 'ma.variante_id', '=', 'v.id')
            ->leftJoinSub($salidas30d, 's30', 's30.variante_id', '=', 'v.id');

        if ($reservedSub) {
            $base->leftJoinSub($reservedSub, 'res', 'res.variante_id', '=', 'v.id');
        }

        $resExpr = $reservedSub ? 'COALESCE(res.reserved, 0)' : '0';

        // KPIs requeridos (conservando compatibilidad estricta con tests existentes)
        $kpis = (clone $base)->selectRaw("
            COALESCE(SUM(v.stock), 0) as stock_disponible,
            COALESCE(SUM(v.stock * COALESCE(v.precio_compra, 0)), 0) as costo_total,
            COALESCE(SUM(sales.sold), 0) as unidades_vendidas,
            COALESCE(SUM(entries.entered), 0) as unidades_compradas,
            COALESCE(SUM(v.stock_minimo), 0) as stock_minimo,
            COALESCE(SUM(v.stock_seguridad), 0) as stock_seguridad,
            COALESCE(SUM(v.stock_maximo), 0) as stock_maximo,
            COALESCE(SUM({$resExpr}), 0) as stock_reservado,
            COALESCE(SUM(CASE WHEN v.stock_maximo > v.stock THEN v.stock_maximo - v.stock ELSE 0 END), 0) as reposicion,
            COALESCE(SUM(mp.entradas_u), 0) as entradas_u,
            COALESCE(SUM(mp.entradas_v), 0) as entradas_v,
            COALESCE(SUM(mp.salidas_u), 0) as salidas_u,
            COALESCE(SUM(mp.salidas_v), 0) as salidas_v,
            COALESCE(SUM(mp.ajustes_u), 0) as ajustes_u,
            COALESCE(SUM(mp.ajustes_v), 0) as ajustes_v,
            COALESCE(SUM(ma.after_u), 0) as after_u,
            COALESCE(SUM(ma.after_v), 0) as after_v,
            COALESCE(SUM(s30.salidas_30d), 0) as salidas_30d
        ")->first();

        $existenciasU = (int) $kpis->stock_disponible - (int) $kpis->after_u;
        $existenciasV = round((float) $kpis->costo_total - (float) $kpis->after_v, 2);
        $entradasU = (int) $kpis->entradas_u;
        $entradasV = round((float) $kpis->entradas_v, 2);
        $salidasU = (int) $kpis->salidas_u; // negativo en kardex
        $salidasV = round((float) $kpis->salidas_v, 2);
        $ajustesU = (int) $kpis->ajustes_u;
        $ajustesV = round((float) $kpis->ajustes_v, 2);
        $inicialU = $existenciasU - ($entradasU + $salidasU + $ajustesU);
        $inicialV = round($existenciasV - ($entradasV + $salidasV + $ajustesV), 2);

        $flowKpis = [
            'periodo' => $periodo,
            'periodo_label' => $periodLabel,
            'inicial' => ['unidades' => $inicialU, 'valor' => $inicialV],
            'entradas' => ['unidades' => $entradasU, 'valor' => $entradasV],
            'salidas' => ['unidades' => $salidasU, 'valor' => $salidasV],
            'ajustes' => ['unidades' => $ajustesU, 'valor' => $ajustesV],
            'existencias' => [
                'unidades' => $existenciasU,
                'valor' => $existenciasV,
                'disponibles' => max(0, (int) $kpis->stock_disponible - (int) $kpis->stock_reservado),
                'reservadas' => (int) $kpis->stock_reservado,
            ],
        ];

        // Análisis de Stock del bloque seleccionado
        $focusRow = (clone $base)
            ->select('p.nombre as producto_nombre', 'v.sku', 'img.imagen_url', 'c.nombre as categoria_nombre', 'v.stock')
            ->orderByDesc('v.stock')
            ->first();

        $stockFisico = (int) $kpis->stock_disponible;
        $stockReservado = (int) $kpis->stock_reservado;
        $stockDisponibleReal = max(0, $stockFisico - $stockReservado);
        $stockMin = (int) $kpis->stock_minimo;
        $stockSeg = (int) $kpis->stock_seguridad;
        $stockMax = (int) $kpis->stock_maximo;

        $avgDailySales = ((float) $kpis->salidas_30d) / 30.0;
        $duracionDias = $avgDailySales > 0.001 ? (int) round($stockDisponibleReal / $avgDailySales) : null;

        if ($stockDisponibleReal <= 0) {
            $estado = ['codigo' => 'agotado', 'label' => 'Sin Stock', 'tone' => 'red'];
        } elseif ($stockSeg > 0 && $stockDisponibleReal <= $stockSeg) {
            $estado = ['codigo' => 'critico', 'label' => 'Stock Crítico', 'tone' => 'red'];
        } elseif (max($stockMin, $stockSeg) > 0 && $stockDisponibleReal <= max($stockMin, $stockSeg)) {
            $estado = ['codigo' => 'bajo', 'label' => 'Stock Bajo', 'tone' => 'amber'];
        } elseif ($stockMax > 0 && $stockDisponibleReal > $stockMax) {
            $estado = ['codigo' => 'sobrestock', 'label' => 'Sobrestock', 'tone' => 'blue'];
        } else {
            $estado = ['codigo' => 'optimo', 'label' => 'Stock Óptimo', 'tone' => 'green'];
        }

        $tituloAnalisis = 'Catálogo General';
        $subtituloAnalisis = 'Todos los productos activos';
        if (! empty($filters['variante_id']) && $focusRow) {
            $tituloAnalisis = $focusRow->producto_nombre;
            $subtituloAnalisis = 'SKU: '.$focusRow->sku;
        } elseif (! empty($filters['categoria_id']) && $focusRow) {
            $tituloAnalisis = $focusRow->categoria_nombre ?: 'Categoría';
            $subtituloAnalisis = 'Resumen de categoría';
        } elseif (! empty($filters['marca_id'])) {
            $brandName = DB::table('marca')->where('id', $filters['marca_id'])->value('nombre');
            $tituloAnalisis = $brandName ?: 'Marca seleccionada';
            $subtituloAnalisis = 'Resumen de marca';
        }

        $stockAnalysis = [
            'titulo' => $tituloAnalisis,
            'subtitulo' => $subtituloAnalisis,
            'imagen' => $focusRow?->imagen_url,
            'variante_id' => ! empty($filters['variante_id']) ? (int) $filters['variante_id'] : null,
            'producto_id' => ! empty($filters['variante_id']) ? DB::table('variante')->where('id', $filters['variante_id'])->value('producto_id') : null,
            'cantidad' => $stockDisponibleReal,
            'fisico' => $stockFisico,
            'reservado' => $stockReservado,
            'duracion_dias' => $duracionDias,
            'stock_maximo' => $stockMax,
            'stock_minimo' => $stockMin,
            'stock_seguridad' => $stockSeg,
            'estado' => $estado,
        ];

        // Agrupación para gráficos, treemap y tarjetas ordenadas (por categoría o por producto)
        $orderColumn = match ($ordenTop) {
            'entradas' => 'entradas',
            'salidas' => 'salidas',
            'ajustes' => 'ajustes_abs',
            'inicial' => 'inicial',
            default => 'stock',
        };

        if ($agrupacion === 'producto') {
            $groupedRows = (clone $base)
                ->selectRaw("
                    v.id as item_id,
                    p.id as producto_id,
                    v.id as variante_id,
                    c.id as categoria_id,
                    p.nombre as nombre,
                    v.sku as subtitulo,
                    MAX(img.imagen_url) as imagen,
                    COALESCE(SUM(v.stock) - SUM(COALESCE(ma.after_u, 0)), 0) as stock,
                    COALESCE(SUM(v.stock * COALESCE(v.precio_compra, 0)) - SUM(COALESCE(ma.after_v, 0)), 0) as cost,
                    COALESCE(SUM(v.stock_minimo), 0) as minimum,
                    COALESCE(SUM(mp.entradas_u), 0) as entradas,
                    COALESCE(SUM(ABS(mp.salidas_u)), 0) as salidas,
                    COALESCE(SUM(mp.ajustes_u), 0) as ajustes,
                    COALESCE(SUM(ABS(mp.ajustes_u)), 0) as ajustes_abs,
                    COALESCE(SUM(v.stock) - SUM(COALESCE(ma.after_u, 0)) - (SUM(COALESCE(mp.entradas_u, 0)) + SUM(COALESCE(mp.salidas_u, 0)) + SUM(COALESCE(mp.ajustes_u, 0))), 0) as inicial
                ")
                ->groupBy('v.id', 'p.id', 'c.id', 'p.nombre', 'v.sku')
                ->orderByDesc($orderColumn)
                ->orderByDesc('stock')
                ->limit(25)
                ->get();
        } else {
            $groupedRows = (clone $base)
                ->selectRaw("
                    COALESCE(c.id, 0) as item_id,
                    MIN(p.id) as producto_id,
                    NULL as variante_id,
                    c.id as categoria_id,
                    COALESCE(c.nombre, 'Sin categoría') as nombre,
                    COUNT(DISTINCT v.id) as sku_count,
                    MAX(img.imagen_url) as imagen,
                    COALESCE(SUM(v.stock) - SUM(COALESCE(ma.after_u, 0)), 0) as stock,
                    COALESCE(SUM(v.stock * COALESCE(v.precio_compra, 0)) - SUM(COALESCE(ma.after_v, 0)), 0) as cost,
                    COALESCE(SUM(v.stock_minimo), 0) as minimum,
                    COALESCE(SUM(mp.entradas_u), 0) as entradas,
                    COALESCE(SUM(ABS(mp.salidas_u)), 0) as salidas,
                    COALESCE(SUM(mp.ajustes_u), 0) as ajustes,
                    COALESCE(SUM(ABS(mp.ajustes_u)), 0) as ajustes_abs,
                    COALESCE(SUM(v.stock) - SUM(COALESCE(ma.after_u, 0)) - (SUM(COALESCE(mp.entradas_u, 0)) + SUM(COALESCE(mp.salidas_u, 0)) + SUM(COALESCE(mp.ajustes_u, 0))), 0) as inicial
                ")
                ->groupBy('c.id', 'c.nombre')
                ->orderByDesc($orderColumn)
                ->orderByDesc('stock')
                ->limit(30)
                ->get()
                ->map(function ($row) {
                    $row->subtitulo = $row->sku_count.' SKUs';

                    return $row;
                });
        }

        $totalMetric = max(1, $groupedRows->sum(fn ($r) => match ($ordenTop) {
            'entradas' => max(0, (int) $r->entradas),
            'salidas' => max(0, (int) $r->salidas),
            'ajustes' => max(0, (int) $r->ajustes_abs),
            'inicial' => max(0, (int) $r->inicial),
            default => max(0, (int) $r->stock),
        }));

        $topItems = $groupedRows->take(7)->map(function ($r) use ($ordenTop, $totalMetric) {
            $metricVal = match ($ordenTop) {
                'entradas' => (int) $r->entradas,
                'salidas' => (int) $r->salidas,
                'ajustes' => (int) $r->ajustes,
                'inicial' => (int) $r->inicial,
                default => (int) $r->stock,
            };

            return [
                'id' => (int) $r->item_id,
                'producto_id' => $r->producto_id ? (int) $r->producto_id : null,
                'variante_id' => $r->variante_id ? (int) $r->variante_id : null,
                'categoria_id' => $r->categoria_id ? (int) $r->categoria_id : null,
                'nombre' => $r->nombre,
                'subtitulo' => $r->subtitulo,
                'imagen' => $r->imagen,
                'valor' => $metricVal,
                'porcentaje' => round((max(0, abs($metricVal)) / $totalMetric) * 100, 2),
                'stock' => (int) $r->stock,
                'cost' => round((float) $r->cost, 2),
            ];
        })->values();

        $comparativa = $groupedRows->take(10)->map(fn ($r) => [
            'id' => (int) $r->item_id,
            'categoria_id' => $r->categoria_id ? (int) $r->categoria_id : null,
            'variante_id' => $r->variante_id ? (int) $r->variante_id : null,
            'nombre' => mb_strlen($r->nombre) > 20 ? mb_substr($r->nombre, 0, 18).'…' : $r->nombre,
            'nombre_completo' => $r->nombre,
            'entradas' => (int) $r->entradas,
            'salidas' => (int) $r->salidas,
            'existencias' => (int) $r->stock,
            'valor_final' => round((float) $r->cost, 2),
        ])->values();

        // Slicer lateral rápido
        $slicerCategories = (clone $slicerBase)
            ->whereNotNull('c.id')
            ->selectRaw('c.id, c.nombre, COALESCE(SUM(v.stock), 0) as stock')
            ->groupBy('c.id', 'c.nombre')
            ->orderByDesc('stock')
            ->get();

        $slicerProducts = (clone $slicerBase)
            ->when(! empty($filters['categoria_id']), fn ($q) => $q->where('c.id', $filters['categoria_id']))
            ->select('v.id', 'p.nombre', 'v.sku', 'v.stock')
            ->orderByDesc('v.stock')
            ->limit(20)
            ->get();

        $variantIds = (clone $base)->select('v.id');
        $demand = DB::query()->fromSub((clone $web)->unionAll(clone $pos), 'sales')
            ->whereIn('variante_id', $variantIds)
            ->where('created_at', '>=', now()->subDays(14)->startOfDay())
            ->selectRaw('DATE(created_at) as fecha, SUM(cantidad) as cantidad')
            ->groupByRaw('DATE(created_at)')
            ->orderBy('fecha')
            ->get();

        // These filters affect the operational cards only; the period overview
        // continues to describe all variants matching the search and category.
        $availableExpr = "CASE WHEN v.stock - {$resExpr} > 0 THEN v.stock - {$resExpr} ELSE 0 END";
        $thresholdExpr = 'CASE WHEN COALESCE(v.stock_seguridad, 0) > COALESCE(v.stock_minimo, 0) THEN COALESCE(v.stock_seguridad, 0) ELSE COALESCE(v.stock_minimo, 0) END';
        $cardCounts = (clone $base)->selectRaw("COUNT(*) as total,
            SUM(CASE WHEN ({$availableExpr}) > 0 THEN 1 ELSE 0 END) as disponible,
            SUM(CASE WHEN ({$availableExpr}) > 0 AND ({$thresholdExpr}) > 0 AND ({$availableExpr}) <= ({$thresholdExpr}) THEN 1 ELSE 0 END) as bajo,
            SUM(CASE WHEN ({$availableExpr}) <= 0 THEN 1 ELSE 0 END) as agotado")->first();

        $productsQuery = (clone $base);
        match ($filters['estado'] ?? null) {
            'disponible' => $productsQuery->whereRaw("({$availableExpr}) > 0"),
            'bajo' => $productsQuery->whereRaw("({$availableExpr}) > 0 AND ({$thresholdExpr}) > 0 AND ({$availableExpr}) <= ({$thresholdExpr})"),
            'agotado' => $productsQuery->whereRaw("({$availableExpr}) <= 0"),
            default => null,
        };
        $products = $productsQuery->select(
            'v.id',
            'v.sku',
            'v.stock',
            'v.precio',
            'v.precio_compra',
            'v.stock_minimo',
            'v.stock_maximo',
            'v.stock_seguridad',
            'p.id as producto_id',
            'p.nombre as producto_nombre',
            'c.nombre as categoria',
            'm.nombre as marca',
            'img.imagen_url as imagen'
        )
            ->selectRaw("COALESCE(sales.sold, 0) as unidades_vendidas, COALESCE(entries.entered, 0) as unidades_compradas, {$resExpr} as reservado")
            ->orderBy('v.id')
            ->paginate((int) ($filters['per_page'] ?? 12))
            ->withQueryString();

        return [
            'productos' => $products,
            'cardCounts' => [
                'total' => (int) $cardCounts->total,
                'disponible' => (int) $cardCounts->disponible,
                'bajo' => (int) $cardCounts->bajo,
                'agotado' => (int) $cardCounts->agotado,
            ],
            'kpis' => $kpis,
            'flowKpis' => $flowKpis,
            'stockAnalysis' => $stockAnalysis,
            'topItems' => $topItems,
            'comparativa' => $comparativa,
            'slicerCategories' => $slicerCategories,
            'slicerProducts' => $slicerProducts,
            'groups' => $groupedRows,
            'demandaRaw' => $demand,
            'filters' => array_merge($filters, [
                'periodo' => $periodo,
                'orden_top' => $ordenTop,
                'agrupacion' => $agrupacion,
            ]),
            'categorias' => DB::table('categoria')->where('activa', true)->whereNull('deleted_at')->whereNull('categoria_padre_id')->selectRaw('MIN(id) as id, nombre')->groupBy('nombre')->orderBy('nombre')->get(),
            'marcas' => DB::table('marca')->whereNull('deleted_at')->selectRaw('MIN(id) as id, nombre')->groupBy('nombre')->orderBy('nombre')->get(),
        ];
    }

    /** @return array{0: ?Carbon, 1: ?Carbon, 2: string} */
    private function resolvePeriod(string $periodo): array
    {
        return match ($periodo) {
            'mes_anterior' => [
                now()->subMonthNoOverflow()->startOfMonth(),
                now()->subMonthNoOverflow()->endOfMonth(),
                ucfirst(now()->subMonthNoOverflow()->locale('es')->translatedFormat('F Y')),
            ],
            '30d' => [now()->subDays(29)->startOfDay(), now(), 'Últimos 30 días'],
            '90d' => [now()->subDays(89)->startOfDay(), now(), 'Últimos 90 días'],
            'todo' => [null, null, 'Histórico completo'],
            default => [
                now()->startOfMonth(),
                now(),
                ucfirst(now()->locale('es')->translatedFormat('F Y')),
            ],
        };
    }
}
