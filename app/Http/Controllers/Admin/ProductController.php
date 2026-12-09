<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Models\Categoria;
use App\Models\Marca;
use App\Models\Producto;
use App\Services\Admin\Product\ProductManagementService;
use App\Services\Admin\Warehouse\ProductStockSummary;
use App\Services\Admin\Product\ImageUploadService;
use App\Support\Csv;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class ProductController extends Controller
{
    public function __construct(
        private readonly ProductManagementService $productService,
        private readonly ImageUploadService $imageUploadService
    ) {}

    public function index(Request $request)
    {
        $query = ProductStockSummary::attach(Producto::with(['marca', 'imagenes', 'variantes', 'categorias']));

        if ($request->filled('search')) {
            $query->where(function ($q) use ($request) {
                $q->where('producto.nombre', 'like', '%'.$request->search.'%')
                    ->orWhere('producto.sku_base', 'like', '%'.$request->search.'%');
            });
        }

        if ($request->filled('categoria_id')) {
            $catId = (int) $request->categoria_id;
            $query->whereHas('categorias', function ($q) use ($catId) {
                $q->where('categoria.id', $catId)
                    ->orWhere('categoria.categoria_padre_id', $catId);
            });
        }

        if ($request->filled('marca_id')) {
            $query->where('marca_id', $request->marca_id);
        }

        $filters = $request->validate([
            'sort' => 'nullable|in:id,nombre,sku_base,activo,created_at',
            'direction' => 'nullable|in:asc,desc',
            'estado' => 'nullable|in:activos,inactivos,stock_bajo,agotados',
            'per_page' => 'nullable|in:10,20,50',
        ]);

        // Stock disponible: unidades físicas menos reservas vigentes; umbral configurado.
        $resumen = [
            'todos' => (clone $query)->count(),
            'activos' => (clone $query)->where('producto.activo', true)->count(),
            'inactivos' => (clone $query)->where('producto.activo', false)->count(),
            'stock_bajo' => ProductStockSummary::filter(clone $query, 'stock_bajo')->count(),
            'agotados' => ProductStockSummary::filter(clone $query, 'agotados')->count(),
        ];

        match ($filters['estado'] ?? null) {
            'activos' => $query->where('producto.activo', true),
            'inactivos' => $query->where('producto.activo', false),
            'stock_bajo' => ProductStockSummary::filter($query, 'stock_bajo'),
            'agotados' => ProductStockSummary::filter($query, 'agotados'),
            default => null,
        };

        $productos = $query->orderBy('producto.'.($filters['sort'] ?? 'id'), $filters['direction'] ?? 'desc')
            ->paginate((int) ($filters['per_page'] ?? 10))->withQueryString();

        $categoriasQuery = Categoria::where('activa', true);
        if ($request->filled('marca_id')) {
            $categoriasQuery->whereHas('productos', function ($q) use ($request) {
                $q->where('marca_id', $request->marca_id);
            });
        }

        $marcasQuery = Marca::query();
        if ($request->filled('categoria_id')) {
            $catId = (int) $request->categoria_id;
            $marcasQuery->whereHas('productos', function ($q) use ($catId) {
                $q->whereHas('categorias', function ($q2) use ($catId) {
                    $q2->where('categoria.id', $catId)
                        ->orWhere('categoria.categoria_padre_id', $catId);
                });
            });
        }

        return Inertia::render('Admin/Products/Index', [
            'productos' => $productos,
            'categorias' => $categoriasQuery->orderByRaw('COALESCE(categoria_padre_id, id), categoria_padre_id IS NOT NULL, orden, nombre')->get(),
            'marcas' => $marcasQuery->orderBy('nombre')->get(),
            'resumen' => $resumen,
            'filters' => (object) $request->only(['search', 'categoria_id', 'marca_id', 'sort', 'direction', 'estado', 'per_page']),
        ]);
    }

    public function create()
    {
        return Inertia::render('Admin/Products/Form', [
            'marcas' => Marca::all(),
            'categorias' => Categoria::all(),
            'costoPromedio' => 0,
            'listaEspecificaciones' => [],
        ]);
    }

    public function store(StoreProductRequest $request)
    {
        $adminId = (int) (auth('admin')->id() ?? auth()->id() ?? 1);
        $this->productService->createProduct($request->validated(), $adminId);

        return redirect()->route('admin.products')->with('success', 'Producto creado exitosamente.');
    }

    public function edit(int $id)
    {
        $product = Producto::with(['categorias', 'imagenes', 'productoEspecificaciones', 'variantes'])->findOrFail($id);
        // La edición necesita el valor original de la BD para conservar la ruta
        // canónica aunque la vista pública esté usando una imagen de reemplazo.
        $product->imagenes->each(function ($image): void {
            $storagePath = (string) $image->getRawOriginal('url');
            $this->imageUploadService->formatExistingImageUrl($storagePath);
            $image->setAttribute('storage_path', $storagePath);
        });
        foreach ($product->variantes as $variant) {
            $variant->setAttribute('stock_local', (int) $variant->stock);
        }

        return Inertia::render('Admin/Products/Form', [
            'producto' => $product,
            'marcas' => Marca::all(),
            'categorias' => Categoria::all(),
            'listaEspecificaciones' => [],
        ]);
    }

    public function show(int $id)
    {
        $producto = Producto::with(['categorias', 'imagenes', 'productoEspecificaciones', 'variantes', 'marca'])->findOrFail($id);
        $varianteIds = $producto->variantes->pluck('id')->all();
        $reservedByVariant = Schema::hasTable('reservas_stock')
            ? DB::table('reservas_stock')->whereIn('variante_id', $varianteIds)->where('expires_at', '>', now())
                ->groupBy('variante_id')->selectRaw('variante_id, SUM(cantidad) as reservado')->pluck('reservado', 'variante_id')
            : collect();
        foreach ($producto->variantes as $variant) {
            $reserved = (int) ($reservedByVariant[$variant->id] ?? 0);
            $variant->setAttribute('stock_reservado', $reserved);
            $variant->setAttribute('stock_disponible', max(0, (int) $variant->stock - $reserved));
        }

        // Load audit history for the product (most recent first, limited to 50)
        $audits = \App\Models\Audit::query()
            ->where('auditable_type', $producto->getMorphClass())
            ->where('auditable_id', $producto->getKey())
            ->with('user')
            ->latest()
            ->take(50)
            ->get()
            ->map(function (\App\Models\Audit $a): array {
                $auditUser = $a->user;
                $userName = $auditUser
                    ? trim(((string) ($auditUser->getAttribute('nombres') ?? '')).' '.((string) ($auditUser->getAttribute('apellidos') ?? '')))
                    : '';

                return [
                    'event'      => $a->event,
                    'created_at' => $a->created_at,
                    'user'       => $auditUser
                        ? ['nombre' => $userName !== '' ? $userName : 'Admin']
                        : null,
                    'modified'   => $a->getModified(),
                ];
            });

        // Load price history across variants
        $historialPrecios = empty($varianteIds) ? [] : \Illuminate\Support\Facades\DB::table('historial_precio')
            ->leftJoin('usuario', 'historial_precio.usuario_id', '=', 'usuario.id')
            ->leftJoin('variante', 'historial_precio.variante_id', '=', 'variante.id')
            ->whereIn('historial_precio.variante_id', $varianteIds)
            ->orderByDesc('historial_precio.fecha_inicio')
            ->limit(30)
            ->get([
                'historial_precio.id',
                'historial_precio.precio',
                'historial_precio.fecha_inicio',
                'historial_precio.fecha_fin',
                'historial_precio.motivo',
                'variante.sku as variante_sku',
                'usuario.nombres as usuario_nombres',
                'usuario.apellidos as usuario_apellidos',
            ])
            ->map(function ($row) {
                $fullName = trim(($row->usuario_nombres ?? '').' '.($row->usuario_apellidos ?? ''));
                $row->usuario_nombre = $fullName !== '' ? $fullName : 'Sistema';
                unset($row->usuario_nombres, $row->usuario_apellidos);

                return $row;
            });

        // Load inventory movements across variants
        $movimientos = empty($varianteIds) ? [] : \App\Models\InventarioMovimiento::with(['usuario:id,nombres,apellidos', 'variante:id,sku'])
            ->whereIn('variante_id', $varianteIds)
            ->latest()
            ->limit(30)
            ->get()
            ->map(function ($m) {
                $fullName = trim(($m->usuario?->nombres ?? '').' '.($m->usuario?->apellidos ?? ''));

                return [
                    'id'             => $m->id,
                    'tipo'           => $m->tipo,
                    'cantidad'       => $m->cantidad,
                    'stock_anterior' => $m->stock_anterior,
                    'stock_nuevo'    => $m->stock_nuevo,
                    'motivo'         => $m->motivo,
                    'created_at'     => $m->created_at,
                    'variante_sku'   => $m->variante?->sku,
                    'usuario_nombre' => $fullName !== '' ? $fullName : 'Sistema',
                ];
            });

        $productoData = $producto->toArray();
        $stockSummary = ProductStockSummary::attach(Producto::query()->whereKey($id))->first();
        foreach (['stock_fisico', 'stock_reservado', 'stock_disponible', 'stock_minimo', 'stock_seguridad', 'stock_maximo'] as $stockField) {
            $productoData[$stockField] = (int) ($stockSummary?->getAttribute($stockField) ?? 0);
        }
        $productoData['audits'] = $audits;

        return Inertia::render('Admin/Products/Show', [
            'producto'         => $productoData,
            'costoPromedio'    => (float) ($producto->variantes->avg('precio_compra') ?? 0),
            'historialPrecios' => $historialPrecios,
            'movimientos'      => $movimientos,
        ]);
    }

    public function update(UpdateProductRequest $request, int $id)
    {
        $adminId = (int) (auth('admin')->id() ?? auth()->id() ?? 1);
        $this->productService->updateProduct(Producto::findOrFail($id), $request->validated(), $adminId);

        return redirect()->route('admin.products')->with('success', 'Producto actualizado exitosamente.');
    }

    public function destroy(int $id)
    {
        $this->productService->deleteProduct(Producto::findOrFail($id));

        return redirect()->route('admin.products')->with('success', 'Producto eliminado exitosamente.');
    }

    public function export(Request $request)
    {
        $filters = $request->validate([
            'scope' => 'nullable|in:resultados,todo',
            'search' => 'nullable|string|max:200',
            'categoria_id' => 'nullable|integer|min:1',
            'marca_id' => 'nullable|integer|min:1',
            'estado' => 'nullable|in:activos,inactivos,stock_bajo,agotados',
        ]);
        $query = ProductStockSummary::attach(Producto::with(['marca', 'variantes', 'categorias']));

        if (($filters['scope'] ?? 'todo') === 'resultados') {
            $this->applyProductExportFilters($query, $filters);
        }

        $productos = $query->orderBy('producto.id')->lazyById(500, 'producto.id');
        $rows = $productos->map(fn ($p) => [
            $p->id,
            $p->nombre,
            ($p->marca ? $p->marca->nombre : ''),
            ($p->categorias->first() ? $p->categorias->first()->nombre : ''),
            $p->sku_base,
            $p->getAttribute('stock_fisico'),
            $p->getAttribute('stock_reservado'),
            $p->getAttribute('stock_disponible'),
            $p->variantes->first() ? $p->variantes->first()->precio : 0,
            $p->activo ? 'Activo' : 'Inactivo',
        ]);

        return Csv::download(['ID', 'Nombre', 'Marca', 'Categoría', 'SKU', 'Stock físico', 'Reservado', 'Disponible', 'Precio', 'Estado'], $rows, 'productos_'.date('Y-m-d').'.csv');
    }

    private function applyProductExportFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['search'])) {
            $query->where(fn ($q) => $q->where('producto.nombre', 'like', '%'.$filters['search'].'%')
                ->orWhere('producto.sku_base', 'like', '%'.$filters['search'].'%'));
        }
        if (! empty($filters['categoria_id'])) {
            $categoryId = (int) $filters['categoria_id'];
            $query->whereHas('categorias', fn ($q) => $q->where('categoria.id', $categoryId)
                ->orWhere('categoria.categoria_padre_id', $categoryId));
        }
        if (! empty($filters['marca_id'])) {
            $query->where('producto.marca_id', $filters['marca_id']);
        }

        match ($filters['estado'] ?? null) {
            'activos' => $query->where('producto.activo', true),
            'inactivos' => $query->where('producto.activo', false),
            'stock_bajo' => ProductStockSummary::filter($query, 'stock_bajo'),
            'agotados' => ProductStockSummary::filter($query, 'agotados'),
            default => null,
        };
    }
}
