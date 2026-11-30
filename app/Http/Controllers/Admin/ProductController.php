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
use App\Services\Admin\Product\ImageUploadService;
use App\Support\Csv;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ProductController extends Controller
{
    public function __construct(
        private readonly ProductManagementService $productService,
        private readonly ImageUploadService $imageUploadService
    ) {}

    public function index(Request $request)
    {
        $query = Producto::with(['marca', 'imagenes', 'variantes', 'categorias']);

        if ($request->filled('search')) {
            $query->where(function ($q) use ($request) {
                $q->where('nombre', 'like', '%'.$request->search.'%')
                    ->orWhere('sku_base', 'like', '%'.$request->search.'%');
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

        $productos = $query->orderBy($request->input('sort', 'id'), $request->input('direction', 'desc'))
            ->paginate(20)->withQueryString();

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
            'filters' => (object) $request->only(['search', 'categoria_id', 'marca_id', 'sort', 'direction']),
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

    public function export()
    {
        $productos = Producto::with(['marca', 'variantes', 'categorias'])->lazyById(500);
        $rows = $productos->map(fn ($p) => [
            $p->id,
            $p->nombre,
            ($p->marca ? $p->marca->nombre : ''),
            ($p->categorias->first() ? $p->categorias->first()->nombre : ''),
            $p->sku_base,
            $p->variantes->sum('stock'),
            $p->variantes->first() ? $p->variantes->first()->precio : 0,
            $p->activo ? 'Activo' : 'Inactivo',
        ]);

        return Csv::download(['ID', 'Nombre', 'Marca', 'Categoría', 'SKU', 'Stock', 'Precio', 'Estado'], $rows, 'productos_'.date('Y-m-d').'.csv');
    }
}
