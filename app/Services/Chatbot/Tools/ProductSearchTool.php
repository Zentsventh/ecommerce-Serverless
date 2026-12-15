<?php

declare(strict_types=1);

namespace App\Services\Chatbot\Tools;

use App\Models\Variante;
use App\Models\ConfiguracionSitio;
use App\Services\Storefront\VariantPricing;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductSearchTool implements ToolInterface
{
    public array $lastResults = [];

    public function getName(): string { return 'buscar_productos'; }

    public function getDescription(): string
    {
        return 'Busca productos activos por nombre, marca, categoría, SKU o especificación técnica. Devuelve precios actuales, inventario y especificaciones del catálogo.';
    }

    public function getParametersSchema(): array
    {
        return ['type' => 'OBJECT', 'properties' => ['query' => ['type' => 'STRING', 'description' => 'Nombre, modelo o SKU del producto']], 'required' => ['query']];
    }

    public function execute(array $args): mixed
    {
        $search = mb_substr(trim((string) ($args['query'] ?? '')), 0, 120);
        if (mb_strlen($search) < 2) {
            return ['message' => 'Indica al menos dos letras del producto o modelo.'];
        }
        $stopWords = ['quiero', 'busco', 'necesito', 'dame', 'muestra', 'mostrar', 'tienen', 'tiene', 'hay', 'venden', 'vender', 'comprar', 'producto', 'productos', 'que', 'cual', 'cuales', 'mas', 'algo', 'economico', 'economica', 'economicos', 'economicas', 'barato', 'barata', 'baratos', 'baratas', 'asequible', 'asequibles', 'un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las', 'de', 'del', 'para', 'por', 'favor', 'precio', 'precios', 'cuesta', 'cuestan', 'stock', 'disponible', 'disponibilidad'];
        $terms = array_values(array_filter(
            array_map(fn ($term) => trim(preg_replace('/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/u', '', $term) ?? ''), array_slice(preg_split('/\s+/u', $search) ?: [], 0, 12)),
            fn ($term) => $term !== '' && ! in_array(Str::ascii(mb_strtolower($term)), $stopWords, true)
        ));
        $query = Variante::with(['producto.marca', 'producto.categorias', 'producto.productoEspecificaciones'])
            ->where('activo', true)
            ->whereHas('producto', fn ($q) => $q->where('activo', true));
        foreach ($terms as $term) {
            $like = '%'.str_replace(['%', '_'], '', $term).'%';
            $query->where(fn ($q) => $q->where('sku', 'like', $like)
                ->orWhereHas('producto', fn ($p) => $p->where('nombre', 'like', $like)
                    ->orWhere('descripcion', 'like', $like)
                    ->orWhereHas('marca', fn ($brand) => $brand->where('nombre', 'like', $like))
                    ->orWhereHas('categorias', fn ($category) => $category->where('nombre', 'like', $like)->orWhere('slug', 'like', $like))
                    ->orWhereHas('productoEspecificaciones', fn ($specification) => $specification
                        ->where('clave', 'like', $like)->orWhere('valor', 'like', $like))));
        }
        $warehouseId = (int) ConfiguracionSitio::obtener('almacen_ecommerce_id', 1);
        $sessionId = session()->getId();
        $availabilitySql = 'COALESCE((SELECT SUM(sa.cantidad) FROM stock_almacen sa WHERE sa.variante_id = variante.id AND sa.almacen_id = ?), 0)'
            .' - COALESCE((SELECT SUM(r.cantidad) FROM reservas_stock r WHERE r.variante_id = variante.id AND r.expires_at > ?'
            .($sessionId ? ' AND r.session_id <> ?' : '').'), 0)';
        $availabilityBindings = [$warehouseId, now()->toDateTimeString()];
        if ($sessionId) {
            $availabilityBindings[] = $sessionId;
        }
        $day = now()->toDateString();
        $discount = "COALESCE((SELECT MAX(CASE WHEN p.tipo_descuento = 'porcentaje' THEN variante.precio * p.valor_descuento / 100 ELSE p.valor_descuento END) FROM promociones p INNER JOIN producto_promocion pp ON pp.promocion_id = p.id WHERE pp.producto_id = variante.producto_id AND p.activa = 1 AND (p.fecha_inicio IS NULL OR p.fecha_inicio <= ?) AND (p.fecha_fin IS NULL OR p.fecha_fin >= ?)), 0)";
        $effectivePrice = "ROUND(CASE WHEN ({$discount}) <= 0 THEN variante.precio WHEN ({$discount}) >= variante.precio THEN 0 ELSE variante.precio - ({$discount}) END, 2)";
        $variants = $query->orderByRaw('CASE WHEN ('.$availabilitySql.') > 0 THEN 0 ELSE 1 END ASC', $availabilityBindings)
            ->orderByRaw($effectivePrice.' ASC', [$day, $day, $day, $day, $day, $day])
            ->orderBy('variante.id')
            ->limit(25)
            ->get()
            ->unique('producto_id')
            ->take(5)
            ->values();

        $variantIds = $variants->pluck('id');
        $stocks = $variantIds->isNotEmpty()
            ? DB::table('stock_almacen')->where('almacen_id', $warehouseId)->whereIn('variante_id', $variantIds)
                ->groupBy('variante_id')->selectRaw('variante_id, SUM(cantidad) as cantidad')->pluck('cantidad', 'variante_id')
            : collect();
        $reservationQuery = DB::table('reservas_stock')->whereIn('variante_id', $variantIds)->where('expires_at', '>', now());
        if ($sessionId) {
            $reservationQuery->where('session_id', '<>', $sessionId);
        }
        $reserved = $variantIds->isNotEmpty()
            ? $reservationQuery->groupBy('variante_id')->selectRaw('variante_id, SUM(cantidad) as cantidad')->pluck('cantidad', 'variante_id')
            : collect();

        $this->lastResults = $variants->map(function ($variant) use ($stocks, $reserved) {
            $quote = VariantPricing::quote($variant);
            $referencePrice = max((float) $variant->precio_anterior, (float) $variant->precio);
            $previousPrice = $referencePrice > $quote['price'] ? $referencePrice : null;
            $slug = $variant->producto->slug;

            return [
                'producto_id' => $variant->producto_id,
                'variante_id' => $variant->id,
                'nombre' => $variant->producto->nombre,
                'sku' => $variant->sku,
                'marca' => $variant->producto->marca?->nombre,
                'especificaciones' => $variant->producto->productoEspecificaciones
                    ->take(12)
                    ->map(fn ($specification) => ['nombre' => $specification->clave, 'valor' => $specification->valor])
                    ->values()
                    ->all(),
                'precio_soles' => $quote['price'],
                'precio_anterior_soles' => $previousPrice,
                'descuento_porcentaje' => $previousPrice
                    ? (int) round(100 * (1 - $quote['price'] / $previousPrice))
                    : 0,
                'stock_disponible' => max(0, (int) $stocks->get($variant->id, 0) - (int) $reserved->get($variant->id, 0)),
                'categorias' => $variant->producto->categorias->pluck('nombre')->all(),
                'url' => is_string($slug) && $slug !== '' ? route('producto', ['slug' => $slug]) : null,
            ];
        })->all();

        return $this->lastResults ?: ['message' => 'No encontré coincidencias. Indica una marca o un modelo más corto.'];
    }
}
