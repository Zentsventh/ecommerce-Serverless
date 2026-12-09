<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ConfiguracionSitio;
use App\Services\Admin\Warehouse\InventoryAuditService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class InventarioController extends Controller
{
    public function __construct(
        private readonly InventoryAuditService $inventoryService,
        private readonly \App\Services\Inventario\InventoryService $inventoryWriter
    ) {}

    public function dashboard(Request $request)
    {
        $filters = $request->validate([
            'categoria_id' => 'nullable|integer|min:1',
            'marca_id' => 'nullable|integer|min:1',
            'variante_id' => 'nullable|integer|min:1',
            'q' => 'nullable|string|max:100',
            'periodo' => 'nullable|in:mes_actual,mes_anterior,30d,90d,todo',
            'orden_top' => 'nullable|in:existencias,entradas,salidas,ajustes,inicial',
            'agrupacion' => 'nullable|in:categoria,producto',
            'estado' => 'nullable|in:disponible,bajo,agotado',
            'per_page' => 'nullable|in:12,24,50',
        ]);
        $data = $this->inventoryService->getDashboardData($filters);
        $data['logoUrl'] = ConfiguracionSitio::obtener('logo_url');
        $data['usuario_nombre'] = auth()->user()?->nombre_completo ?? auth()->user()?->nombres ?? 'Administrador';

        return Inertia::render('Admin/Inventario/Dashboard', $data);
    }

    public function movimientos(Request $request)
    {
        $filters = $request->validate([
            'tipo' => 'nullable|string|max:50',
            'variante_id' => 'nullable|integer|min:1',
        ]);

        $query = \App\Models\InventarioMovimiento::with(['variante.producto', 'usuario'])
            ->orderBy('created_at', 'desc');

        if ($request->filled('tipo') && $request->tipo !== 'todos') {
            $query->where('tipo', $request->tipo);
        }
        if (! empty($filters['variante_id'])) {
            $query->where('variante_id', $filters['variante_id']);
        }

        $movimientos = $query->paginate(20)->withQueryString();

        return Inertia::render('Admin/Inventario/Movimientos', [
            'movimientos' => $movimientos,
            'filters' => $filters,
            'selectedVariant' => ! empty($filters['variante_id'])
                ? \App\Models\Variante::with('producto')->find($filters['variante_id'])
                : null,
            'logoUrl' => ConfiguracionSitio::obtener('logo_url'),
            'usuario_nombre' => auth()->user()?->nombre_completo ?? auth()->user()?->nombres ?? 'Administrador',
        ]);
    }

    public function ajustarStock(Request $request)
    {
        $request->validate([
            'variante_id' => 'required|exists:variante,id',
            'tipo' => 'required|in:entrada,salida,ajuste',
            'cantidad' => 'required|integer|min:1',
            'motivo' => 'required|string|max:255',
            'operacion_ajuste' => 'required_if:tipo,ajuste|in:suma,resta',
            'operation_key' => 'required|uuid',
        ]);

        try {
            $cantidadReal = (int) $request->cantidad;
            if ($request->tipo === 'salida' || ($request->tipo === 'ajuste' && $request->input('operacion_ajuste') === 'resta')) {
                $cantidadReal = -$cantidadReal;
            }

            $this->inventoryWriter->registrarMovimiento(
                varianteId: (int) $request->variante_id,
                cantidad: $cantidadReal,
                tipo: $request->tipo,
                motivo: $request->motivo,
                usuarioId: (int) (auth('admin')->id() ?? auth()->id() ?? 1),
                operationKey: 'manual:'.$request->operation_key
            );

            return back()->with('success', 'Movimiento registrado correctamente en el Kardex.');
        } catch (\Exception $e) {
            return back()->withErrors(['error' => $e->getMessage()]);
        }
    }
}
