<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Categoria;
use App\Models\Producto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

final class PublicCatalogController extends Controller
{
    public function products(Request $request): JsonResponse
    {
        $limit = min(50, max(1, (int) $request->integer('per_page', 20)));
        $page = Producto::query()->activos()->with('imagenes')->select('id', 'nombre', 'slug', 'descripcion')
            ->orderBy('id')->paginate($limit);
        $page->getCollection()->transform(fn (Producto $product) => $this->publicProduct($product));
        return response()->json($page);
    }

    public function product(int $id): JsonResponse
    {
        $product = Producto::query()->activos()->with('imagenes')->select('id', 'nombre', 'slug', 'descripcion')->findOrFail($id);
        return response()->json($this->publicProduct($product));
    }

    public function categories(): JsonResponse
    {
        return response()->json(Categoria::query()->select('id', 'nombre', 'descripcion', 'categoria_padre_id')
            ->orderBy('id')->limit(200)->get());
    }

    public function category(int $id): JsonResponse
    {
        return response()->json(Categoria::query()->select('id', 'nombre', 'descripcion', 'categoria_padre_id')->findOrFail($id));
    }

    public function search(Request $request): JsonResponse
    {
        $data = $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);
        $term = addcslashes($data['q'], '%_\\');
        $products = Producto::query()->activos()->with('imagenes')->select('id', 'nombre', 'slug', 'descripcion')
            ->where('nombre', 'like', '%'.$term.'%')->orderBy('id')->limit(50)->get();
        return response()->json($products->map(fn (Producto $product) => $this->publicProduct($product)));
    }

    public function health(): JsonResponse
    {
        return response()->json(['status' => 'ok']);
    }

    private function publicProduct(Producto $product): array
    {
        $image = $product->imagenes->first();
        $imageUrl = $image?->url;
        if ($image !== null) {
            $path = ltrim((string) $image->getRawOriginal('url'), '/');
            $path = preg_replace('#^storage/#', '', $path);
            if (preg_match('#^(productos/[1-9][0-9]*/[^/]+-v1)-1600\.webp$#D', $path, $matches)) {
                $processed = 'serverless/'.$matches[1].'/catalog.webp';
                if (Storage::disk('public')->exists($processed)) {
                    $imageUrl = Storage::disk('public')->url($processed);
                }
            }
        }

        return [
            'id' => $product->id,
            'nombre' => $product->nombre,
            'slug' => $product->slug,
            'descripcion' => $product->descripcion,
            'image_url' => $imageUrl,
        ];
    }
}
