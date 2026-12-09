<?php

declare(strict_types=1);

namespace App\Services\Analytics;

use App\Models\Pedido;
use App\Services\Orders\OrderTransitions;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class AnalyticsService
{
    private array $errors = [];
    private array $failedMetrics = [];

    /**
     * Returns all metrics needed for the Analíticas dashboard.
     * Each sub-method is wrapped in its own try/catch so a single
     * failure never brings down the whole dashboard.
     */
    public function getDashboardMetrics(): array
    {
        $this->errors = [];
        $this->failedMetrics = [];
        // ----- Ventas mensuales (últimos 6 meses) -----
        $chartVentas = $this->safe('chartVentas', fn () => $this->buildChartVentas(), []);

        // ----- Distribución de estados de pedidos -----
        $chartEstados = $this->safe('chartEstados', fn () => $this->buildChartEstados(), []);

        // ----- Top 5 productos por ventas -----
        $topProductos = $this->safe('topProductos', fn () => $this->buildTopProductos(), []);

        // ----- KPIs básicos -----
        $kpis = $this->safe('kpis', fn () => $this->buildKpis(), null);

        // ----- Métricas avanzadas -----
        $retention = $this->safe('retention', fn () => $this->getRetentionMetrics(), null);
        $productProfit = $this->safe('productProfit', fn () => $this->getProductProfitability(), []);
        $returnRates = $this->safe('returnRates', fn () => $this->getReturnRates(), []);
        $categoryAnalysis = $this->safe('categoryAnalysis', fn () => $this->getTopCategories(), []);
        $cartAbandon = $this->safe('cartAbandonment', fn () => $this->getCartAbandonmentRate(), null);
        $channelComp = $this->safe('channelComparison', fn () => $this->getChannelComparison(), null);
        $geoHeat = $this->safe('geographicHeatmap', fn () => $this->getGeographicHeatmap(), []);
        $peakHeat = $this->safe('peakHoursHeatmap', fn () => $this->getPeakHoursHeatmap(), []);

        return [
            'metricErrors' => $this->errors,
            'failedMetrics' => $this->failedMetrics,
            'chartVentas' => $chartVentas,
            'chartEstados' => $chartEstados,
            'topProductos' => $topProductos,
            'kpis' => $kpis,
            'retention' => $retention,
            'productProfit' => $productProfit,
            'returnRates' => $returnRates,
            'categoryAnalysis' => $categoryAnalysis,
            'cartAbandonment' => $cartAbandon,
            'channelComparison' => $channelComp,
            'geographicHeatmap' => $geoHeat,
            'peakHoursHeatmap' => $peakHeat,
            'storefrontActivity' => $this->safe('storefrontActivity', fn () => StorefrontMetrics::lastThirtyDays(), null),
        ];
    }

    // ─────────────────────────────────────────────
    //  Helper: ejecuta un closure con fallback seguro
    // ─────────────────────────────────────────────

    private function safe(string $key, callable $fn, mixed $default): mixed
    {
        try {
            return $fn();
        } catch (\Throwable $e) {
            $this->failedMetrics[] = $key;
            $this->errors[] = 'Una métrica no pudo calcularse. Sus valores no están disponibles.';
            Log::warning('AnalyticsService partial error: '.$e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);

            return $default;
        }
    }

    // ─────────────────────────────────────────────
    //  Builders
    // ─────────────────────────────────────────────

    private function buildChartVentas(): array
    {
        $chartVentas = [];
        for ($i = 5; $i >= 0; $i--) {
            $mes = Carbon::now()->startOfMonth()->subMonths($i);
            $totalMes = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
                ->whereYear('created_at', $mes->year)
                ->whereMonth('created_at', $mes->month)
                ->sum('total');
            if (Schema::hasTable('ventas_pos')) {
                $totalMes += DB::table('ventas_pos')->whereYear('created_at', $mes->year)->whereMonth('created_at', $mes->month)->sum('total');
            }
            $chartVentas[] = [
                'mes' => ucfirst($mes->translatedFormat('M Y')),
                'total' => (float) $totalMes,
            ];
        }

        return $chartVentas;
    }

    private function buildChartEstados(): array
    {
        return Pedido::select(DB::raw('LOWER(estado) as estado_key'), DB::raw('count(*) as count'))
            ->groupBy(DB::raw('LOWER(estado)'))->toBase()
            ->get()
            ->map(function ($item) {
                $key = strtolower((string) $item->estado_key);
                $colores = [
                    'pendiente' => '#F59E0B',
                    'pagado' => '#0284C7',
                    'procesando' => '#3B82F6',
                    'enviado' => '#8B5CF6',
                    'completado' => '#10B981',
                    'cancelado' => '#EF4444',
                ];

                return [
                    'name' => ucfirst($key),
                    'value' => (int) $item->count,
                    'color' => $colores[$key] ?? '#6B7280',
                ];
            })->toArray();
    }

    private function buildTopProductos(): array
    {
        return DB::table('pedido_item')
            ->join('pedido', 'pedido.id', '=', 'pedido_item.pedido_id')
            ->join('variante', 'variante.id', '=', 'pedido_item.variante_id')
            ->join('producto', 'producto.id', '=', 'variante.producto_id')
            ->select(
                'producto.nombre',
                DB::raw('SUM(pedido_item.cantidad) as total_vendido'),
                DB::raw('SUM(pedido_item.cantidad * pedido_item.precio_unitario) as ingresos')
            )
            ->whereRaw('LOWER(pedido.estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->groupBy('producto.id', 'producto.nombre')
            ->orderBy('total_vendido', 'desc')
            ->limit(5)
            ->get()
            ->map(fn ($p) => [
                'nombre' => mb_strimwidth($p->nombre, 0, 25, '...'),
                'ventas' => (int) $p->total_vendido,
                'ingresos' => (float) $p->ingresos,
            ])->toArray();
    }

    private function buildKpis(): array
    {
        // Refunded orders are cancelled by the refund workflow, but their
        // original sale must remain in gross revenue before the refund is deducted.
        $ingresosWeb = (float) Pedido::where(function ($query) {
            $query->whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES);
            if (Schema::hasTable('refund_requests')) {
                $query->orWhereExists(fn ($refunds) => $refunds->selectRaw('1')->from('refund_requests')
                    ->whereColumn('refund_requests.pedido_id', 'pedido.id')->where('refund_requests.status', 'confirmed'));
            }
        })->sum('total');
        $ingresosPos = 0.0;
        if (Schema::hasTable('ventas_pos')) {
            $ingresosPos = (float) DB::table('ventas_pos')->sum('total');
        }
        $ingresosBrutos = $ingresosWeb + $ingresosPos;
        $reembolsosConfirmados = Schema::hasTable('refund_requests')
            ? (float) DB::table('refund_requests')->where('status', 'confirmed')->sum('amount')
            : 0.0;

        $totalPedidosMesActual = Pedido::whereMonth('created_at', Carbon::now()->month)
            ->whereYear('created_at', Carbon::now()->year)
            ->count();

        $completadosMesCount = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->whereMonth('created_at', Carbon::now()->month)
            ->whereYear('created_at', Carbon::now()->year)
            ->count();

        $ticketPromedio = $completadosMesCount > 0
            ? (float) Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
                ->whereMonth('created_at', Carbon::now()->month)
                ->whereYear('created_at', Carbon::now()->year)
                ->sum('total') / $completadosMesCount
            : 0;

        return [
            'ingresosBrutos' => round($ingresosBrutos, 2),
            'reembolsosConfirmados' => round($reembolsosConfirmados, 2),
            'ventasNetas' => round($ingresosBrutos - $reembolsosConfirmados, 2),
            'pedidosMes' => $totalPedidosMesActual,
            'ticketPromedio' => round($ticketPromedio, 2),
        ];
    }

    // ─────────────────────────────────────────────
    //  Métricas avanzadas
    // ─────────────────────────────────────────────

    /**
     * Tasa de repetición de compra y CLV.
     */
    private function getRetentionMetrics(): array
    {
        $totalCustomers = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->distinct('usuario_id')
            ->count('usuario_id');

        $repeatCustomers = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->whereNotNull('usuario_id')
            ->select('usuario_id')
            ->groupBy('usuario_id')
            ->havingRaw('COUNT(*) > 1')->toBase();
        $repeatCustomers = DB::query()->fromSub($repeatCustomers, 'repeat_customers')->count();

        $repeatRate = $totalCustomers > 0 ? ($repeatCustomers / $totalCustomers) * 100 : 0;

        $totalRevenuePerCustomer = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->whereNotNull('usuario_id')
            ->select('usuario_id', DB::raw('SUM(total) as revenue'))
            ->groupBy('usuario_id')
            ->pluck('revenue');

        $clv = $totalRevenuePerCustomer->count() > 0 ? $totalRevenuePerCustomer->avg() : 0;

        return [
            'repeatRate' => round($repeatRate, 2),
            'clv' => round((float) $clv, 2),
        ];
    }

    /**
     * Ingresos netos de descuentos por producto; no incluye costos ni es margen.
     */
    private function getProductProfitability(): array
    {
        $netTotal = Schema::hasColumn('pedido_item', 'net_total')
            ? 'COALESCE(pedido_item.net_total, pedido_item.cantidad * pedido_item.precio_unitario)'
            : 'pedido_item.cantidad * pedido_item.precio_unitario';

        return DB::table('pedido_item')
            ->join('pedido', 'pedido.id', '=', 'pedido_item.pedido_id')
            ->join('variante', 'variante.id', '=', 'pedido_item.variante_id')
            ->join('producto', 'producto.id', '=', 'variante.producto_id')
            ->whereRaw('LOWER(pedido.estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->select(
                'producto.id',
                'producto.nombre',
                DB::raw('SUM('.$netTotal.') as profit'),
                DB::raw('SUM(pedido_item.cantidad) as unidades')
            )
            ->groupBy('producto.id', 'producto.nombre')
            ->orderBy('profit', 'desc')
            ->limit(5)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'nombre' => mb_strimwidth($p->nombre, 0, 25, '...'),
                'profit' => round((float) $p->profit, 2),
                'unidades' => (int) $p->unidades,
            ])->toArray();
    }

    /**
     * Pedidos con reembolso confirmado sobre pedidos cobrados o reembolsados.
     */
    private function getReturnRates(): array
    {
        $hasRefunds = Schema::hasTable('refund_requests');
        $confirmed = fn ($query) => $query->selectRaw('1')->from('refund_requests')
            ->whereColumn('refund_requests.pedido_id', 'pedido.id')->where('refund_requests.status', 'confirmed');
        // Include returned orders in the denominator even after cancellation.
        $orders = Pedido::where(function ($query) use ($hasRefunds, $confirmed) {
            $query->whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES);
            if ($hasRefunds) $query->orWhereExists($confirmed);
        })->count();
        $returned = $hasRefunds ? Pedido::whereExists($confirmed)->count() : 0;

        return [['nombre' => 'Pedidos con reembolso confirmado', 'devoluciones' => $returned, 'porcentaje' => $orders ? round($returned / $orders * 100, 2) : 0]];
    }

    /**
     * Análisis de categorías más rentables.
     * Usa tabla pivot producto_categoria en lugar de producto.categoria_id.
     */
    private function getTopCategories(): array
    {
        return DB::table('pedido_item')
            ->join('pedido', 'pedido.id', '=', 'pedido_item.pedido_id')
            ->join('variante', 'variante.id', '=', 'pedido_item.variante_id')
            ->join('producto', 'producto.id', '=', 'variante.producto_id')
            ->join('producto_categoria', 'producto_categoria.producto_id', '=', 'producto.id')
            ->join('categoria', 'categoria.id', '=', 'producto_categoria.categoria_id')
            ->whereRaw('LOWER(pedido.estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->select(
                'categoria.id',
                'categoria.nombre',
                DB::raw('SUM(pedido_item.cantidad * pedido_item.precio_unitario / (SELECT COUNT(*) FROM producto_categoria pc WHERE pc.producto_id = producto.id)) as ingresos')
            )
            ->groupBy('categoria.id', 'categoria.nombre')
            ->orderBy('ingresos', 'desc')
            ->limit(5)
            ->get()
            ->map(fn ($c) => [
                'id' => $c->id,
                'nombre' => $c->nombre,
                'ingresos' => round((float) $c->ingresos, 2),
            ])->toArray();
    }

    /**
     * Tasa de carritos abandonados.
     * Usa tabla 'carrito' (no 'cart'). El carrito no tiene campo 'status',
     * así que contamos carritos sin pedido asociado.
     */
    private function getCartAbandonmentRate(): array
    {
        $carts = DB::table('carrito')->whereExists(fn ($q) => $q->selectRaw('1')->from('carrito_item')->whereColumn('carrito_item.carrito_id', 'carrito.id'));
        $totalCarts = (clone $carts)->count();
        $abandoned = (clone $carts)->where('carrito.updated_at', '<', now()->subDay())
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('pedido')->whereColumn('pedido.usuario_id', 'carrito.usuario_id')->whereColumn('pedido.created_at', '>=', 'carrito.updated_at')->whereRaw('LOWER(pedido.estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES))->count();
        $rate = $totalCarts > 0 ? ($abandoned / $totalCarts) * 100 : 0;

        return [
            'totalCarts' => $totalCarts,
            'abandoned' => $abandoned,
            'rate' => round($rate, 2),
        ];
    }

    /**
     * Comparativa de canales (Web vs POS).
     * La tabla pedido no tiene columna 'fuente', así que
     * Web = todos los pedidos completados, POS = ventas_pos.
     */
    private function getChannelComparison(): array
    {
        $webTotal = (float) Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)->sum('total');

        $posTotal = Schema::hasTable('ventas_pos')
            ? (float) DB::table('ventas_pos')->sum('total')
            : 0;

        $total = $webTotal + $posTotal;
        $webPct = $total > 0 ? ($webTotal / $total) * 100 : 0;
        $posPct = $total > 0 ? ($posTotal / $total) * 100 : 0;

        return [
            'web' => ['total' => round($webTotal, 2), 'pct' => round($webPct, 2)],
            'pos' => ['total' => round($posTotal, 2), 'pct' => round($posPct, 2)],
        ];
    }

    /**
     * Mapa de calor geográfico a partir de `direccion_envio_snapshot` de los pedidos pagados/completados.
     */
    private function getGeographicHeatmap(): array
    {
        $orders = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->get(['direccion_envio_snapshot', 'total']);

        $byZone = [];
        foreach ($orders as $order) {
            $snap = is_array($order->direccion_envio_snapshot) ? $order->direccion_envio_snapshot : [];
            $zone = trim((string) ($snap['distrito'] ?? $snap['departamento'] ?? 'Lima Metropolitana'));
            if ($zone === '') {
                $zone = 'Lima Metropolitana';
            }
            if (! isset($byZone[$zone])) {
                $byZone[$zone] = ['ciudad' => $zone, 'pedidos' => 0, 'ingresos' => 0.0];
            }
            $byZone[$zone]['pedidos']++;
            $byZone[$zone]['ingresos'] = round($byZone[$zone]['ingresos'] + (float) $order->total, 2);
        }

        usort($byZone, fn (array $a, array $b) => $b['ingresos'] <=> $a['ingresos']);

        return array_slice(array_values($byZone), 0, 8);
    }

    /**
     * Heatmap de horarios (día de la semana + hora).
     */
    private function getPeakHoursHeatmap(): array
    {
        $raw = Pedido::whereRaw('LOWER(estado) IN (?, ?, ?, ?)', OrderTransitions::REVENUE_STATES)
            ->select(
                DB::raw(DB::getDriverName() === 'sqlite' ? "CAST(strftime('%w', created_at) AS INTEGER) + 1 as day" : 'DAYOFWEEK(created_at) as day'),
                DB::raw(DB::getDriverName() === 'sqlite' ? "CAST(strftime('%H', created_at) AS INTEGER) as hour" : 'HOUR(created_at) as hour'),
                DB::raw('COUNT(*) as count')
            )
            ->groupBy('day', 'hour')
            ->orderBy('day')
            ->orderBy('hour')->toBase()
            ->get();

        $matrix = [];
        for ($d = 1; $d <= 7; $d++) {
            $matrix[$d] = array_fill(0, 24, 0);
        }
        foreach ($raw as $row) {
            $matrix[$row->day][$row->hour] = $row->count;
        }

        return $matrix;
    }
}
