<?php

declare(strict_types=1);

namespace App\Services\Admin\Dashboard;

use App\Models\Categoria;
use App\Models\Pedido;
use App\Models\Producto;
use App\Models\Usuario;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AnalyticsService
{
    public function getDashboardStats(string $startDate, string $endDate, string $sortBy, string $sortOrder, ?string $status = null, ?string $q = null): array
    {
        $dateFilterQuery = function ($query) use ($startDate, $endDate, $status, $q) {
            \App\Services\Operations\ReportDataset::apply($query, 'pedido');
            if ($startDate) {
                $query->where('created_at', '>=', Carbon::parse($startDate)->startOfDay());
            }
            if ($endDate) {
                $query->where('created_at', '<', Carbon::parse($endDate)->addDay()->startOfDay());
            }
            if ($status) {
                $query->whereIn('estado', [strtolower($status), ucfirst(strtolower($status))]);
            }
            if ($q) {
                $query->where(function ($sq) use ($q) {
                    $sq->where('codigo', 'like', "%{$q}%")
                        ->orWhereHas('usuario', function ($uq) use ($q) {
                            $uq->where('nombres', 'like', "%{$q}%")
                                ->orWhere('apellidos', 'like', "%{$q}%");
                        });
                });
            }

            return $query;
        };

        $totalProductos = Producto::count();
        $totalCategorias = Categoria::count();

        $totalPedidos = $dateFilterQuery(Pedido::query())->count();
        $pedidosPendientes = $dateFilterQuery(Pedido::whereRaw('LOWER(estado) = ?', ['pendiente']))->count();
        $pedidosEnviados = $dateFilterQuery(Pedido::whereRaw('LOWER(estado) = ?', ['enviado']))->count();
        $pedidosCompletados = $dateFilterQuery(Pedido::whereRaw('LOWER(estado) = ?', ['completado']))->count();
        $pedidosCancelados = $dateFilterQuery(Pedido::whereRaw('LOWER(estado) = ?', ['cancelado']))->count();

        $ventasTotalQuery = \App\Services\Operations\ReportDataset::apply(Pedido::query(), 'pedido')->whereIn('estado', ['pagado', 'procesando', 'enviado', 'completado', 'Pagado', 'Procesando', 'Enviado', 'Completado']);
        $ventasTotal = (float) $ventasTotalQuery->when($startDate, fn ($q) => $q->where('created_at', '>=', Carbon::parse($startDate)->startOfDay()))->when($endDate, fn ($q) => $q->where('created_at', '<', Carbon::parse($endDate)->addDay()->startOfDay()))->sum('total');

        $dateOnlyQuery = function ($query) use ($startDate, $endDate) {
            if ($startDate) {
                $query->where('created_at', '>=', Carbon::parse($startDate)->startOfDay());
            }
            if ($endDate) {
                $query->where('created_at', '<', Carbon::parse($endDate)->addDay()->startOfDay());
            }

            return $query;
        };
        $ventasWebTotal = $ventasTotal;
        $ventasPosQuery = \App\Services\Operations\ReportDataset::apply(DB::table('ventas_pos'), 'ventas_pos');
        $ventasPosTotal = (float) $dateOnlyQuery($ventasPosQuery)->sum('total');
        $ventasTotal += $ventasPosTotal;

        $financial = app(CommercialMarginService::class)->summary($startDate, $endDate);
        $costosTotal = (float) ($financial['costoVendido'] ?? 0);
        $gananciaNeta = (float) ($financial['ventasNetas'] ?? $ventasTotal) - $costosTotal;

        $ventasMesQuery = \App\Services\Operations\ReportDataset::apply(Pedido::query(), 'pedido')->whereIn('estado', ['pagado', 'procesando', 'enviado', 'completado', 'Pagado', 'Procesando', 'Enviado', 'Completado'])
            ->where('created_at', '>=', now()->startOfMonth());
        $ventasMes = (float) $ventasMesQuery->sum('total');

        $ventasPosMesQuery = \App\Services\Operations\ReportDataset::apply(DB::table('ventas_pos'), 'ventas_pos')->where('created_at', '>=', now()->startOfMonth());
        $ventasMes += (float) $ventasPosMesQuery->sum('total');

        $pedidosRecientes = $dateFilterQuery(Pedido::with('usuario'))
            ->orderBy($sortBy, $sortOrder)
            ->limit(10)
            ->get()
            ->map(function ($p) {
                return [
                    'id' => $p->id,
                    'codigo' => $p->codigo,
                    'total' => $p->total,
                    'estado' => $p->estado,
                    'created_at' => $p->created_at,
                    'usuario_nombre' => $p->usuario ? $p->usuario->nombres.' '.$p->usuario->apellidos : 'Cliente',
                ];
            });

        $endDateCarbon = $endDate ? Carbon::parse($endDate) : now();
        $ventasSemana = [];
        $nombresDias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

        for ($i = 6; $i >= 0; $i--) {
            $day = $endDateCarbon->copy()->subDays($i);
            $webSales = (float) \App\Services\Operations\ReportDataset::apply(Pedido::query(), 'pedido')->whereIn('estado', ['pagado', 'procesando', 'enviado', 'completado', 'Pagado', 'Procesando', 'Enviado', 'Completado'])
                ->where('created_at', '>=', $day->copy()->startOfDay())->where('created_at', '<', $day->copy()->addDay()->startOfDay())
                ->sum('total');
            $posSales = (float) \App\Services\Operations\ReportDataset::apply(DB::table('ventas_pos'), 'ventas_pos')->where('created_at', '>=', $day->copy()->startOfDay())->where('created_at', '<', $day->copy()->addDay()->startOfDay())->sum('total');
            $ventasSemana[] = [
                'dia' => $nombresDias[$day->dayOfWeek],
                'total' => $webSales + $posSales,
            ];
        }

        return [
            'totalProductos' => $totalProductos,
            'totalCategorias' => $totalCategorias,
            'totalPedidos' => $totalPedidos,
            'pedidosPendientes' => $pedidosPendientes,
            'pedidosEnviados' => $pedidosEnviados,
            'pedidosCompletados' => $pedidosCompletados,
            'pedidosCancelados' => $pedidosCancelados,
            'ventasTotal' => $ventasTotal,
            'ventasWeb' => $ventasWebTotal,
            'ventasPos' => $ventasPosTotal,
            'costosTotal' => $costosTotal,
            'gananciaNeta' => $gananciaNeta, // Legacy key: commercial balance, not accounting profit.
            'balanceComercial' => $gananciaNeta,
            'financialQuality' => app(CommercialMarginService::class)->summary($startDate, $endDate),
            'ventasMes' => $ventasMes,
            'pedidosRecientes' => $pedidosRecientes,
            'ventasSemana' => $ventasSemana,
            'stockBajo' => $this->getLowStock(),
            'topProductosVendidos' => $this->getTopProducts($startDate, $endDate),
        ];
    }

    private function businessDates($query, string $table, string $date, string $start, string $end)
    {
        $query = \App\Services\Operations\ReportDataset::apply($query, $table);
        $date = \Illuminate\Support\Facades\Schema::hasColumn($table, $date) ? $date : 'created_at';
        if (\Illuminate\Support\Facades\Schema::hasColumn($table, 'deleted_at')) $query->whereNull('deleted_at');
        return $query->where($date, '>=', $date === 'created_at' ? Carbon::parse($start)->startOfDay() : Carbon::parse($start)->toDateString())->where($date, '<', $date === 'created_at' ? Carbon::parse($end)->addDay()->startOfDay() : Carbon::parse($end)->addDay()->toDateString());
    }

    public function getLowStock(int $limit = 150): array
    {
        $allLowStock = DB::select('
            SELECT p.id, p.nombre, COALESCE(SUM(v.stock), 0) as stock_total
            FROM producto p
            LEFT JOIN variante v ON v.producto_id = p.id
                AND v.deleted_at IS NULL
            WHERE p.deleted_at IS NULL AND p.activo = 1
            GROUP BY p.id, p.nombre
            HAVING COALESCE(SUM(v.stock), 0) <= COALESCE(SUM(v.stock_minimo), 5)
            ORDER BY stock_total ASC
            LIMIT ?
        ', [$limit]);

        $productIds = array_column($allLowStock, 'id');
        $productosData = Producto::with(['imagenes', 'marca'])->whereIn('id', $productIds)->get()->keyBy('id');

        return collect($allLowStock)->map(function ($r) use ($productosData) {
            $p = $productosData->get($r->id);

            return [
                'id' => $r->id,
                'nombre' => $r->nombre,
                'marca' => $p && $p->marca ? $p->marca->nombre : null,
                'imagen' => $p && $p->imagenes->first() ? $p->imagenes->first()->url : null,
                'stock' => (int) $r->stock_total,
                'activo' => $p ? $p->activo : false,
            ];
        })->toArray();
    }

    public function getTopProducts(?string $startDate, ?string $endDate): array
    {
        $queryTop = DB::query()
            ->fromSub(function ($query) use ($startDate, $endDate) {
                $q1 = DB::table('venta_pos_items')
                    ->join('ventas_pos', 'ventas_pos.id', '=', 'venta_pos_items.venta_pos_id') // Corrected join key
                    ->select('variante_id', 'cantidad', DB::raw('venta_pos_items.cantidad * venta_pos_items.precio_unitario as ingresos'));
                if ($startDate) {
                    $q1->where('ventas_pos.created_at', '>=', Carbon::parse($startDate)->startOfDay());
                }
                if ($endDate) {
                    $q1->where('ventas_pos.created_at', '<', Carbon::parse($endDate)->addDay()->startOfDay());
                }

                $netTotal = Schema::hasColumn('pedido_item', 'net_total')
                    ? 'COALESCE(pedido_item.net_total, pedido_item.cantidad * pedido_item.precio_unitario)'
                    : 'pedido_item.cantidad * pedido_item.precio_unitario';
                $q2 = DB::table('pedido_item')
                    ->join('pedido', 'pedido.id', '=', 'pedido_item.pedido_id')
                    ->whereRaw('LOWER(pedido.estado) IN (?, ?, ?, ?)', \App\Services\Orders\OrderTransitions::REVENUE_STATES)
                    ->select('variante_id', 'cantidad', DB::raw($netTotal.' as ingresos'));
                if ($startDate) {
                    $q2->where('pedido.created_at', '>=', Carbon::parse($startDate)->startOfDay());
                }
                if ($endDate) {
                    $q2->where('pedido.created_at', '<', Carbon::parse($endDate)->addDay()->startOfDay());
                }

                \App\Services\Operations\ReportDataset::apply($q1, 'ventas_pos');
                \App\Services\Operations\ReportDataset::apply($q2, 'pedido');
                $query->from($q1->unionAll($q2), 'ventas_combinadas');
            }, 'ventas_combinadas')
            ->join('variante', 'variante.id', '=', 'ventas_combinadas.variante_id')
            ->join('producto', 'producto.id', '=', 'variante.producto_id')
            ->select('producto.id', 'producto.nombre', DB::raw('SUM(cantidad) as total_vendido'), DB::raw('SUM(ingresos) as ingresos'))
            ->groupBy('producto.id', 'producto.nombre')
            ->orderBy('total_vendido', 'desc')
            ->orderBy('producto.id')
            ->limit(6)
            ->get();

        return $queryTop->map(fn ($item) => ['id' => (int) $item->id, 'nombre' => $item->nombre, 'cantidad' => (int) $item->total_vendido, 'ingresos' => (float) $item->ingresos])->all();
    }

    public function searchGlobal(string $query, object $user): array
    {
        $productos = [];
        $pedidos = [];
        $usuarios = [];

        if ($user->tienePermiso('ver_productos')) {
            $productos = Producto::with('variantes')
                ->where(function ($q) use ($query) {
                    $q->where('nombre', 'like', "%$query%")
                        ->orWhere('sku_base', 'like', "%$query%")
                        ->orWhere('id', 'like', "$query%");
                })
                ->limit(5)->get()->map(function ($p) {
                    $stock = 0;
                    foreach ($p->variantes as $v) {
                        $stock += $v->stock;
                    }

                    return [
                        'id' => $p->id,
                        'nombre' => $p->nombre,
                        'precio' => $p->variantes->first() ? $p->variantes->first()->precio : 0,
                        'stock' => $stock,
                    ];
                });
        }

        if ($user->tienePermiso('ver_pedidos')) {
            $pedidosQuery = Pedido::with('usuario:id,nombres,apellidos')
                ->where(function ($q) use ($query) {
                    $q->where('id', 'like', "$query%")
                        ->orWhere('codigo', 'like', "%$query%")
                        ->orWhereHas('usuario', function ($uq) use ($query) {
                            $uq->where('nombres', 'like', "%$query%")
                                ->orWhere('apellidos', 'like', "%$query%")
                                ->orWhere('email', 'like', "%$query%");
                        });
                });
            $pedidos = $pedidosQuery->limit(5)->get(['id', 'codigo', 'estado', 'total', 'usuario_id']);
        }

        if ($user->tienePermiso('ver_usuarios')) {
            $usuarios = Usuario::customers()->where(function ($q) use ($query) {
                $q->where('nombres', 'like', "%$query%")
                    ->orWhere('apellidos', 'like', "%$query%")
                    ->orWhere('email', 'like', "%$query%")
                    ->orWhere('dni', 'like', "%$query%");
            })->limit(5)->get(['id', 'nombres', 'apellidos', 'email', 'dni']);
        }

        return ['productos' => $productos, 'pedidos' => $pedidos, 'usuarios' => $usuarios];
    }
}
