<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SelectorController extends Controller
{
    public function variants(Request $request)
    {
        $filters = $request->validate([
            'q' => 'nullable|string|max:100',
            'id' => 'nullable|integer|min:1',
            'producto_id' => 'nullable|integer|min:1',
            'categoria_id' => 'nullable|integer|min:1',
            'marca_id' => 'nullable|integer|min:1',
            'page' => 'nullable|integer|min:1',
        ]);
        $query = DB::table('variante')->join('producto', 'producto.id', '=', 'variante.producto_id')
            ->whereNull('producto.deleted_at')->whereNull('variante.deleted_at')
            ->where('producto.activo', true)->where('variante.activo', true)
            ->select('variante.id', 'variante.id as variante_id', 'producto.id as producto_id', 'producto.nombre', 'variante.sku', 'variante.precio', 'variante.stock');
        if (! empty($filters['id'])) {
            $query->where('variante.id', $filters['id']);
        }
        if (! empty($filters['producto_id'])) {
            $query->where('producto.id', $filters['producto_id']);
        }
        if (! empty($filters['marca_id'])) {
            $query->where('producto.marca_id', $filters['marca_id']);
        }
        if (! empty($filters['categoria_id'])) {
            $ids = [(int) $filters['categoria_id']];
            $frontier = $ids;
            while ($frontier) {
                $frontier = DB::table('categoria')->whereIn('categoria_padre_id', $frontier)->whereNotIn('id', $ids)->pluck('id')->all();
                $ids = array_merge($ids, $frontier);
            }
            $query->whereExists(fn ($categories) => $categories->selectRaw('1')->from('producto_categoria')
                ->whereColumn('producto_categoria.producto_id', 'producto.id')->whereIn('categoria_id', $ids));
        }
        if (! empty($filters['q'])) {
            $term = '%'.$filters['q'].'%';
            $query->where(fn ($q) => $q->where('producto.nombre', 'like', $term)->orWhere('variante.sku', 'like', $term));
        }
        $page = $query->orderBy('producto.nombre')->orderBy('variante.id')->simplePaginate(30);
        $variantIds = collect($page->items())->pluck('id');
        $reserved = $variantIds->isNotEmpty()
            ? DB::table('reservas_stock')->whereIn('variante_id', $variantIds)->where('expires_at', '>', now())
                ->groupBy('variante_id')->selectRaw('variante_id, SUM(cantidad) as cantidad')->pluck('cantidad', 'variante_id')
            : collect();
        collect($page->items())->each(function ($row) use ($reserved) {
            $row->disponible = max(0, (int) $row->stock - (int) $reserved->get($row->id, 0));
        });

        return response()->json(['data' => $page->items(), 'has_more' => $page->hasMorePages()]);
    }
}
