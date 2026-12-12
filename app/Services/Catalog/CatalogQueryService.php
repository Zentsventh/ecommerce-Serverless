<?php

declare(strict_types=1);

namespace App\Services\Catalog;

use App\Models\Categoria;
use App\Models\ConfiguracionSitio;
use App\Models\Marca;
use App\Models\Pedido;
use App\Models\Producto;
use App\Models\Variante;
use App\Services\Operations\ReportDataset;
use App\Services\Orders\OrderTransitions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class CatalogQueryService
{
    private const TECHNICAL_FILTER_KEYS = [
        'potencia' => ['POTENCIA'],
        'voltaje' => ['VOLTAJE', 'VOLTAJE EN VACÍO', 'Voltaje en vacío', 'Voltaje en vacio', 'TENSIÓN'],
        'uso' => ['USO'],
    ];

    private array $ecommerceStocksMemo = [];

    private ?int $almacenEcommerceIdMemo = null;

    private ?array $pickupOptionsMemo = null;

    public function getHomeData(): array
    {
        $categorias = $this->getCachedBaseCategories();
        // Cache only membership. Mutable images, prices and stock are loaded in batches.
        $idsByCategory = Cache::remember('home_category_product_ids_v4', 900, function () use ($categorias) {
            $ids = [];
            foreach ($categorias as $category) {
                $familyIds = $this->getAllCategoryDescendantIds($category->id);
                $catQuery = Producto::where('activo', true)
                    ->whereHas('categorias', fn ($q) => $q->whereIn('categoria.id', $familyIds));
                $this->applyInStockFirstOrder($catQuery, includeReservations: false);
                $ids[$category->id] = $catQuery
                    ->orderByDesc(\App\Services\Storefront\VariantPricing::displayQuery(true))
                    ->orderByDesc('producto.id')
                    ->limit(10)
                    ->pluck('producto.id')
                    ->all();
            }
            return $ids;
        });
        // Load products for all active root categories (10 per shelf in one batch).
        $available = $categorias->filter(fn ($category) => !empty($idsByCategory[$category->id]))->values();
        $displayed = $available->pluck('id')->unique();
        $idsByCategory = array_intersect_key($idsByCategory, array_flip($displayed->all()));
        $products = Producto::where('activo', true)->whereIn('id', collect($idsByCategory)->flatten()->unique()->all())
            ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias', 'productoEspecificaciones'])->get()->keyBy('id');
        $weeklyIds = Cache::remember('home_weekly_product_ids_v4', 900, function () {
            $discountedQuery = Producto::where('activo', true)
                ->whereHas('categorias', fn ($q) => $q->where('categoria.activa', true))
                ->where(\App\Services\Storefront\VariantPricing::displayQuery(true), '>', 0);
            $this->applyInStockFirstOrder($discountedQuery, includeReservations: false);
            $discounted = $discountedQuery
                ->orderByDesc(\App\Services\Storefront\VariantPricing::displayQuery(true))
                ->orderByDesc('producto.id')
                ->limit(12)
                ->pluck('producto.id')
                ->all();
            if (count($discounted) >= 10) {
                return $discounted;
            }
            $extraQuery = Producto::where('activo', true)
                ->whereNotIn('id', $discounted)
                ->whereHas('categorias', fn ($q) => $q->where('categoria.activa', true));
            $this->applyInStockFirstOrder($extraQuery, includeReservations: false);
            $extra = $extraQuery
                ->orderByDesc('created_at')
                ->orderByDesc('producto.id')
                ->limit(12 - count($discounted))
                ->pluck('producto.id')
                ->all();
            return array_merge($discounted, $extra);
        });
        $weeklyProducts = Producto::where('activo', true)->whereIn('id', $weeklyIds)
            ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'productoEspecificaciones'])->get()->keyBy('id');
        $bestSellerIds = Cache::remember('home_best_seller_ids_v2', 900, function () {
            $bestQuery = Producto::where('activo', true)
                ->whereHas('categorias', fn ($q) => $q->where('categoria.activa', true))
                ->joinSub($this->salesByProduct(), 'catalog_sales', fn ($join) => $join->on('catalog_sales.producto_id', '=', 'producto.id'));
            $this->applyInStockFirstOrder($bestQuery, includeReservations: false);
            return $bestQuery
                ->orderByDesc('catalog_sales.unidades')->orderByDesc('producto.id')
                ->limit(12)->pluck('producto.id')->all();
        });
        $bestSellerProducts = Producto::where('activo', true)->whereIn('id', $bestSellerIds)
            ->whereHas('categorias', fn ($q) => $q->where('categoria.activa', true))
            ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'productoEspecificaciones'])->get()->keyBy('id');
        $this->preloadStocks($products->values()->merge($weeklyProducts->values())->merge($bestSellerProducts->values())
            ->flatMap(fn ($product) => $product->variantes->pluck('id'))->filter()->unique()->all());
        $menu = $this->getCategoryMenu();
        $categoriaProductos = $categorias->map(function ($category) use ($idsByCategory, $products, $menu) {
            $formattedProds = $this->prioritizeFormattedByStock(
                collect($idsByCategory[$category->id] ?? [])->map(fn ($id) => $products->get($id))
                    ->filter()->map(fn ($product) => $this->formatProducto($product))->values()
            );
            $catImg = null;
            if ($category->slug) {
                foreach (['png', 'jpg', 'webp'] as $ext) {
                    $rel = "/images/ferretec/categorias/{$category->slug}.{$ext}";
                    if (is_file(public_path(ltrim($rel, '/')))) {
                        $catImg = $rel;
                        break;
                    }
                }
            }
            $catImg ??= $formattedProds->first()?->imagen;

            return [
                ...($menu->firstWhere('id', $category->id) ?? ['id' => $category->id, 'nombre' => $category->nombre, 'slug' => $category->slug]),
                'descripcion' => $category->descripcion,
                'imagen' => $catImg,
                'image' => $catImg,
                'productos' => $formattedProds,
            ];
        });
        $mejorSemana = $this->prioritizeFormattedByStock(
            collect($weeklyIds)->map(fn ($id) => $weeklyProducts->get($id))->filter()
                ->map(fn ($product) => $this->formatProducto($product))->values()
        );
        $masVendidos = $this->prioritizeFormattedByStock(
            collect($bestSellerIds)->map(fn ($id) => $bestSellerProducts->get($id))->filter()
                ->map(fn ($product) => $this->formatProducto($product))->values()
        );

        $banners = Cache::remember('home_banners', 3600, function () {
            $now = now()->toDateTimeString();

            return DB::table('banners')
                ->where('activo', 1)
                ->where(function ($q) use ($now) {
                    $q->whereNull('fecha_inicio')->orWhere('fecha_inicio', '<=', $now);
                })
                ->where(function ($q) use ($now) {
                    $q->whereNull('fecha_fin')->orWhere('fecha_fin', '>=', $now);
                })
                ->orderBy('orden')
                ->get();
        });

        $topMarcas = Cache::remember('home_top_marcas_v5', 3600, function () {
            $counts = DB::table('producto')
                ->where('activo', 1)
                ->whereNull('deleted_at')
                ->whereNotNull('marca_id')
                ->select('marca_id', DB::raw('count(*) as total'))
                ->groupBy('marca_id')
                ->orderByDesc('total')
                ->orderBy('marca_id')
                ->limit(30)
                ->get();
            $marcaIds = $counts->pluck('marca_id')->toArray();
            if (empty($marcaIds)) return collect();
            $marcas = Marca::whereIn('id', $marcaIds)->get()->keyBy('id');
            return $counts->map(function ($item) use ($marcas) {
                $nombre = $marcas->get($item->marca_id)->nombre ?? '';
                if ($nombre === '') {
                    return ['nombre' => ''];
                }
                $slug = \Illuminate\Support\Str::slug($nombre);
                $logoUrl = null;
                foreach (['svg', 'png', 'jpg', 'webp'] as $ext) {
                    $rel = "/images/ferretec/marcas/{$slug}.{$ext}";
                    if (is_file(public_path(ltrim($rel, '/')))) {
                        $logoUrl = $rel;
                        break;
                    }
                }
                return ['nombre' => $nombre, 'logo_url' => $logoUrl, 'total' => (int) $item->total];
            })
            ->filter(fn ($m) => $m['nombre'] !== '' && mb_strtolower($m['nombre']) !== 'sin marca')
            ->sortByDesc(fn ($m) => ($m['logo_url'] ? 1000 : 0) + $m['total'])
            ->values();
        });

        // A backup may reference media files that were never included. Retain
        // their database records, but keep unavailable local slides out of the carousel.
        if (config('filesystems.default') !== 'azure') {
            $banners = $banners->filter(function ($banner) {
                $url = (string) ($banner->imagen_url ?? '');
                return !str_starts_with($url, '/storage/')
                    || is_file(storage_path('app/public/'.substr($url, 9)));
            })->values();
        }

        return [
            'categoriaProductos' => $categoriaProductos,
            'mejorSemana' => $mejorSemana,
            'masVendidos' => $masVendidos,
            'banners' => $banners,
            'topMarcas' => $topMarcas,
        ];
    }

    private function salesByProduct(): \Illuminate\Database\Query\Builder
    {
        $states = array_merge(OrderTransitions::REVENUE_STATES, array_map('ucfirst', OrderTransitions::REVENUE_STATES));
        $web = ReportDataset::apply(DB::table('pedido_item as i')->join('pedido as o', 'o.id', '=', 'i.pedido_id'), 'pedido', 'o')
            ->whereIn('o.estado', $states)->select('i.variante_id', 'i.cantidad');
        $pos = ReportDataset::apply(DB::table('venta_pos_items as i')->join('ventas_pos as o', 'o.id', '=', 'i.venta_pos_id'), 'ventas_pos', 'o')
            ->select('i.variante_id', 'i.cantidad');
        return DB::query()->fromSub($web->unionAll($pos), 'sales')
            ->join('variante as sold_variant', 'sold_variant.id', '=', 'sales.variante_id')
            ->groupBy('sold_variant.producto_id')
            ->selectRaw('sold_variant.producto_id, SUM(sales.cantidad) as unidades');
    }

    public function getCatalogData(array $filters): array
    {
        $categoriaParam = $filters['categoria'] ?? null;
        $subcategoriaParam = $filters['subcategoria'] ?? null;
        $marcaFilter = $filters['marca'] ?? null;
        $precioMin = $filters['precio_min'] ?? null;
        $precioMax = $filters['precio_max'] ?? null;
        $searchQuery = $filters['q'] ?? null;
        $onlyOfertas = ! empty($filters['ofertas']);
        $masVendidos = ! empty($filters['mas_vendidos']);
        $sort = $filters['sort'] ?? ($onlyOfertas ? 'descuento' : 'relevancia');

        $categorias = $this->getCachedBaseCategories();

        $query = Producto::where('activo', 1)->whereHas('categorias', fn ($q) => $q->where('categoria.activa', true))->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias', 'productoEspecificaciones']);

        $categoriaActiva = null;
        $subcategoriaActiva = null;

        // Resolver categorías con soporte recursivo de subcategorías (0 lazy loads)
        if (! empty($filters['categoria_id'])) {
            $selected = Categoria::where('activa', true)->find((int) $filters['categoria_id']);
            if ($selected) {
                $root = $this->getRootCategory($selected);
                $categoriaActiva = $root;
                $subcategoriaActiva = $selected->id === $root->id ? null : $selected;
                $catIds = $this->getAllCategoryDescendantIds($selected->id);
                $query->whereHas('categorias', fn ($q) => $q->whereIn('categoria.id', $catIds));
            } else {
                $query->whereRaw('1 = 0');
            }
        } elseif ($subcategoriaParam && $categoriaParam) {
            $catPadre = Categoria::where('activa', true)
                ->where(fn ($q) => $q->where('nombre', $categoriaParam)->orWhere('slug', $categoriaParam))->first();
            if ($catPadre) {
                $subcat = Categoria::where(fn ($q) => $q->where('nombre', $subcategoriaParam)->orWhere('slug', $subcategoriaParam))
                    ->where('categoria_padre_id', $catPadre->id)
                    ->where('activa', true)
                    ->first();
                if ($subcat) {
                    $subcategoriaActiva = $subcat;
                    $categoriaActiva = $catPadre;
                    $catIds = $this->getAllCategoryDescendantIds($subcat->id);
                    $query->whereHas('categorias', fn ($q) => $q->whereIn('categoria.id', $catIds));
                } else {
                    $query->whereRaw('1 = 0');
                }
            } else {
                $query->whereRaw('1 = 0');
            }
        } elseif ($subcategoriaParam) {
            $subcat = Categoria::where('activa', true)
                ->where(fn ($q) => $q->where('nombre', $subcategoriaParam)->orWhere('slug', $subcategoriaParam))->first();
            if ($subcat) {
                $root = $this->getRootCategory($subcat);
                $categoriaActiva = $root;
                $subcategoriaActiva = $subcat;
                $catIds = $this->getAllCategoryDescendantIds($subcat->id);
                $query->whereHas('categorias', fn ($q) => $q->whereIn('categoria.id', $catIds));
            } else {
                $query->whereRaw('1 = 0');
            }
        } elseif ($categoriaParam) {
            $cat = Categoria::where('activa', true)
                ->where(fn ($q) => $q->where('nombre', $categoriaParam)->orWhere('slug', $categoriaParam))->first();
            if ($cat) {
                $root = $this->getRootCategory($cat);
                $categoriaActiva = $root;
                $subcategoriaActiva = $cat->id === $root->id ? null : $cat;
                $catIds = $this->getAllCategoryDescendantIds($cat->id);
                $query->whereHas('categorias', fn ($q) => $q->whereIn('categoria.id', $catIds));
            } else {
                $query->whereRaw('1 = 0');
            }
        }

        if (! $categoriaActiva && ! $subcategoriaActiva && $searchQuery) {
            $matchedCat = Categoria::where('nombre', 'like', $searchQuery)->first();
            if ($matchedCat) {
                $root = $this->getRootCategory($matchedCat);
                $categoriaActiva = $root;
                $subcategoriaActiva = $matchedCat->id === $root->id ? null : $matchedCat;
            }
        }

        if ($searchQuery) {
            $this->applySmartSearch($query, $searchQuery);
        }

        // Facets come from the current category/search context, before applying
        // optional filters, so each choice remains discoverable.
        // Search relevance only affects the product list, not facet membership.
        // Carrying ORDER BY into aggregation/subqueries wastes work and can
        // violate ONLY_FULL_GROUP_BY when grouping the brand counts.
        $facetProducts = (clone $query)->withoutEagerLoads()->reorder()->select('producto.id');
        $technicalRows = DB::table('producto_especificaciones')
            ->whereIn('producto_id', $facetProducts)
            ->whereIn('clave', array_values(array_unique(array_merge(...array_values(self::TECHNICAL_FILTER_KEYS)))))
            ->whereRaw('LENGTH(valor) BETWEEN 1 AND 45')
            ->select('clave', 'valor')->selectRaw('COUNT(DISTINCT producto_id) as total')
            ->groupBy('clave', 'valor')->get();
        $technicalFilters = collect(self::TECHNICAL_FILTER_KEYS)->mapWithKeys(function ($keys, $name) use ($technicalRows) {
            $options = $technicalRows->filter(fn ($row) => in_array($row->clave, $keys, true))
                ->groupBy('valor')->map(fn ($rows, $value) => [
                    'value' => $value,
                    'count' => $rows->sum('total'),
                ])->sortByDesc('count')->take(30)->values();
            return [$name => $options];
        });

        foreach (self::TECHNICAL_FILTER_KEYS as $name => $keys) {
            if (! empty($filters[$name])) {
                $query->whereHas('productoEspecificaciones', fn ($specs) => $specs
                    ->whereIn('clave', $keys)->where('valor', $filters[$name]));
            }
        }

        $marcaCounts = (clone $query)->withoutEagerLoads()->reorder()
            ->whereNotNull('marca_id')
            ->select('marca_id', DB::raw('count(*) as count'))
            ->groupBy('marca_id')->toBase()
            ->get();

        $marcasIds = $marcaCounts->pluck('marca_id')->filter()->toArray();
        $marcas = empty($marcasIds) ? collect() : Marca::whereIn('id', $marcasIds)->get()->keyBy('id');

        $marcasDisponibles = $marcaCounts->map(function ($item) use ($marcas) {
            $marca = $marcas->get($item->marca_id);
            $nombre = $marca ? $marca->nombre : 'Sin marca';
            $logoUrl = null;
            if ($nombre !== 'Sin marca') {
                $slug = \Illuminate\Support\Str::slug($nombre);
                foreach (['svg', 'png', 'jpg', 'webp'] as $ext) {
                    $rel = "/images/ferretec/marcas/{$slug}.{$ext}";
                    if (is_file(public_path(ltrim($rel, '/')))) {
                        $logoUrl = $rel;
                        break;
                    }
                }
            }

            return [
                'nombre' => $nombre,
                'count' => $item->count,
                'logo_url' => $logoUrl,
            ];
        })->filter(fn ($m) => $m['nombre'] !== 'Sin marca')->sortByDesc('count')->values();

        if ($marcaFilter) {
            $query->whereHas('marca', fn ($q) => $q->where('nombre', $marcaFilter));
        }

        if (($precioMin !== null && $precioMin !== '') || ($precioMax !== null && $precioMax !== '')) {
            $displayPrice = fn () => \App\Services\Storefront\VariantPricing::displayQuery();
            if ($precioMin !== null && $precioMin !== '') $query->where($displayPrice(), '>=', (float) $precioMin);
            if ($precioMax !== null && $precioMax !== '') $query->where($displayPrice(), '<=', (float) $precioMax);
        }

        if ($onlyOfertas) {
            $query->where(\App\Services\Storefront\VariantPricing::displayQuery(true), '>', 0);
        }

        if (! empty($filters['disponibles'])) {
            $warehouseId = $this->ecommerceWarehouseId();
            $now = now()->toDateTimeString();
            $sessionId = (string) session()->getId();
            $query->whereHas('variantes', function ($variants) use ($warehouseId, $now, $sessionId) {
                $variants->where('activo', true)->whereRaw(
                    'EXISTS (
                        SELECT 1 FROM stock_almacen sa_f
                        WHERE sa_f.variante_id = variante.id
                          AND sa_f.almacen_id = ?
                          AND sa_f.cantidad > COALESCE((
                              SELECT SUM(r.cantidad) FROM reservas_stock r
                              WHERE r.variante_id = variante.id AND r.expires_at > ? AND r.session_id != ?
                          ), 0)
                    )',
                    [$warehouseId, $now, $sessionId]
                );
            });
        }

        if ($masVendidos) {
            $query->joinSub($this->salesByProduct(), 'catalog_sales', fn ($join) => $join->on('catalog_sales.producto_id', '=', 'producto.id'))
                ->select('producto.*');
        }

        // Priorizar siempre productos con stock disponible antes que los agotados,
        // incluso dentro del mismo nivel de coincidencia de búsqueda o criterio de orden.
        $this->applyInStockFirstOrder($query);

        if ($sort === 'precio_asc' || $sort === 'precio_desc') {
            $direction = $sort === 'precio_asc' ? 'asc' : 'desc';
            $query->orderBy(
                \App\Services\Storefront\VariantPricing::displayQuery(),
                $direction
            );
            $query->orderByDesc('producto.id');
        } elseif ($sort === 'descuento') {
            $query->orderByDesc(\App\Services\Storefront\VariantPricing::displayQuery(true));
            $query->orderByDesc('producto.id');
        } elseif ($masVendidos) {
            $query->orderByDesc('catalog_sales.unidades');
            $query->orderByDesc('producto.id');
        } else {
            $query->orderByDesc('producto.id');
        }

        $paginator = $query->paginate(24)->withQueryString();
        $productosModelos = collect($paginator->items());

        $varianteIds = $productosModelos->flatMap(fn ($p) => $p->variantes->pluck('id'))->filter()->toArray();
        $this->preloadStocks($varianteIds);

        $productosFormateados = $productosModelos->map(fn ($prod) => $this->formatProducto($prod))->values();

        $now = now()->toDateTimeString();
        $lateralBanners = DB::table('banners')
            ->where('activo', 1)
            ->where('posicion', 'lateral')
            ->where(function ($q) use ($now) {
                $q->whereNull('fecha_inicio')->orWhere('fecha_inicio', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('fecha_fin')->orWhere('fecha_fin', '>=', $now);
            })
            ->orderBy('orden')
            ->get();

        return [
            'productos' => [
                'data' => $productosFormateados,
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'links' => $paginator->linkCollection()->toArray(),
            ],
            'categorias' => $this->getCategoryMenu(),
            'marcasDisponibles' => $marcasDisponibles,
            'filtrosTecnicos' => $technicalFilters,
            'categoriaActiva' => $categoriaActiva ? $categoriaActiva->nombre : null,
            'subcategoriaActiva' => $subcategoriaActiva ? $subcategoriaActiva->nombre : null,
            'lateralBanners' => $lateralBanners,
        ];
    }

    public function getLiveSearchData(string $q): array
    {
        if (strlen($q) < 2) {
            return ['productos' => [], 'marcas' => [], 'categorias' => [], 'sugerencias' => []];
        }

        $query = Producto::where('activo', 1)->whereHas('categorias', fn ($q) => $q->where('categoria.activa', true))->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias']);
        $this->applySmartSearch($query, $q);
        $this->applyInStockFirstOrder($query);
        $query->orderByDesc('producto.id');

        $productos = $query->limit(8)->get();

        $varianteIds = $productos->take(6)->flatMap(fn ($p) => $p->variantes->pluck('id'))->filter()->toArray();
        $this->preloadStocks($varianteIds);

        $formateados = $productos->take(6)->map(fn ($p) => $this->formatProducto($p));

        $marcas = $productos->pluck('marca.nombre')->filter()->unique()->values();
        if ($marcas->count() < 3) {
            $topMarcas = Marca::withCount('productos')
                ->orderBy('productos_count', 'desc')
                ->limit(4)
                ->pluck('nombre');
            $marcas = $marcas->merge($topMarcas)->unique()->values();
        }
        $marcas = $marcas->take(4);

        $categorias = $productos->pluck('categorias')->flatten()->pluck('nombre')->filter()->unique()->values();
        if ($categorias->count() < 3) {
            $topCategorias = Categoria::whereNull('categoria_padre_id')
                ->where('activa', true)
                ->where(function ($q) {
                    $q->whereNotIn('slug', ['cyber-bombas', 'retiro-inmediato'])->orWhereNull('slug');
                })
                ->withCount('productos')
                ->orderBy('productos_count', 'desc')
                ->limit(4)
                ->pluck('nombre');
            $categorias = $categorias->merge($topCategorias)->unique()->values();
        }
        $categorias = $categorias->take(4);

        $sugerencias = [];
        if ($categorias->count() > 0) {
            $sugerencias[] = $q.' en '.$categorias->first();
        }
        if ($marcas->count() > 0) {
            $sugerencias[] = $marcas->first().' '.$q;
        }

        return [
            'productos' => $formateados,
            'marcas' => $marcas,
            'categorias' => $categorias,
            'sugerencias' => $sugerencias,
        ];
    }

    public function getProductData(string $slugOrId): array
    {
        $producto = Producto::with([
            'marca',
            'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'),
            'imagenes',
            'productoEspecificaciones',
            'categorias',
        ])
            ->where('activo', true)
            ->where(function ($query) use ($slugOrId) {
                $query->where('slug', $slugOrId)->orWhere('id', $slugOrId);
            })
            ->firstOrFail();

        $rootCat = $producto->categorias->first(fn ($c) => empty($c->categoria_padre_id));
        $subCat = $producto->categorias->first(fn ($c) => ! empty($c->categoria_padre_id));
        if (! $rootCat && $subCat) {
            $rootCat = $this->getRootCategory($subCat);
        }

        // 1. Productos relacionados ("Clientes también compraron"): priorizar misma subcategoría y completar con categoría raíz (hasta 8), priorizando stock disponible
        $relatedModels = collect();
        if ($subCat) {
            $subRelatedQuery = Producto::where('activo', 1)
                ->where('id', '!=', $producto->id)
                ->whereHas('categorias', fn ($q) => $q->where('categoria.id', $subCat->id))
                ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias']);
            $this->applyInStockFirstOrder($subRelatedQuery);
            $relatedModels = $subRelatedQuery->orderByDesc('producto.id')->limit(8)->get();
        }
        if ($relatedModels->count() < 8 && $rootCat) {
            $excludeIds = $relatedModels->pluck('id')->push($producto->id)->all();
            $rootFamilyIds = $this->getAllCategoryDescendantIds($rootCat->id);
            $extraRelatedQuery = Producto::where('activo', 1)
                ->whereNotIn('id', $excludeIds)
                ->whereHas('categorias', fn ($q) => $q->whereIn('categoria.id', $rootFamilyIds))
                ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias']);
            $this->applyInStockFirstOrder($extraRelatedQuery);
            $extraRelated = $extraRelatedQuery->orderByDesc('producto.id')->limit(8 - $relatedModels->count())->get();
            $relatedModels = $relatedModels->concat($extraRelated);
        }
        if ($relatedModels->count() < 4) {
            $excludeIds = $relatedModels->pluck('id')->push($producto->id)->all();
            $fallbackRelatedQuery = Producto::where('activo', 1)
                ->whereNotIn('id', $excludeIds)
                ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias']);
            $this->applyInStockFirstOrder($fallbackRelatedQuery);
            $fallbackRelated = $fallbackRelatedQuery->orderByDesc('producto.id')->limit(8 - $relatedModels->count())->get();
            $relatedModels = $relatedModels->concat($fallbackRelated);
        }

        // 2. Productos complementarios ("Arma tu pack de trabajo"): categorías afines al flujo del técnico
        $complementarySlugMap = [
            'maquinas-de-soldar' => ['caretas-y-accesorios-soldadura', 'amoladoras'],
            'cortadoras-de-plasma' => ['caretas-y-accesorios-soldadura', 'compresoras'],
            'caretas-y-accesorios-soldadura' => ['maquinas-de-soldar', 'amoladoras'],
            'soldadura-y-corte' => ['caretas-y-accesorios-soldadura', 'amoladoras'],
            'taladros' => ['atornilladores', 'medicion-y-niveles-laser', 'herramientas-a-bateria'],
            'rotomartillos' => ['amoladoras', 'medicion-y-niveles-laser', 'aspiradoras'],
            'demoledores' => ['amoladoras', 'aspiradoras', 'generadores'],
            'perforacion-y-demolicion' => ['medicion-y-niveles-laser', 'aspiradoras', 'amoladoras'],
            'amoladoras' => ['caretas-y-accesorios-soldadura', 'taladros', 'medicion-y-niveles-laser'],
            'amoladoras-y-desbaste' => ['caretas-y-accesorios-soldadura', 'taladros'],
            'corte-y-carpinteria' => ['aspiradoras', 'lijadoras-cepillos-ruteadoras', 'medicion-y-niveles-laser'],
            'atornilladores' => ['herramientas-a-bateria', 'medicion-y-niveles-laser'],
            'herramientas-a-bateria' => ['atornilladores', 'taladros'],
            'atornilladores-e-inalambricos' => ['herramientas-a-bateria', 'medicion-y-niveles-laser'],
            'compresoras' => ['equipos-para-pintar', 'pistolas-de-calor-y-sopladoras'],
            'aire-pintura-y-calor' => ['compresoras', 'equipos-para-pintar'],
            'generadores-y-bombeo' => ['maquinas-de-soldar', 'hidrolavadoras'],
            'limpieza-industrial' => ['pistolas-de-calor-y-sopladoras', 'equipos-para-pintar'],
        ];
        $activeSlugKey = $subCat?->slug ?? $rootCat?->slug ?? '';
        $targetCompSlugs = $complementarySlugMap[$activeSlugKey]
            ?? $complementarySlugMap[$rootCat?->slug ?? '']
            ?? ['medicion-y-niveles-laser', 'herramientas-a-bateria', 'caretas-y-accesorios-soldadura'];

        $excludeForComp = $relatedModels->pluck('id')->push($producto->id)->all();
        $complementaryQuery = Producto::where('activo', 1)
            ->whereNotIn('id', $excludeForComp)
            ->whereHas('categorias', fn ($q) => $q->whereIn('categoria.slug', $targetCompSlugs))
            ->with(['marca', 'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'), 'imagenes', 'categorias']);
        $this->applyInStockFirstOrder($complementaryQuery);
        $complementaryModels = $complementaryQuery->orderByDesc('producto.id')->limit(6)->get();

        $allModelsToPreload = collect([$producto])->concat($relatedModels)->concat($complementaryModels);
        $varianteIds = $allModelsToPreload->flatMap(fn ($p) => $p->variantes->pluck('id'))->filter()->unique()->values()->all();
        $this->preloadStocks($varianteIds);

        $recomendados = $relatedModels
            ->map(fn ($p) => $this->formatProducto($p))
            ->sortByDesc(fn ($p) => $p->stock > 0 ? 1 : 0)
            ->values();

        $complementarios = $complementaryModels
            ->map(fn ($p) => $this->formatProducto($p))
            ->filter(fn ($p) => $p->stock > 0)
            ->sortBy('precio_actual')
            ->take(3)
            ->values();

        return [
            'producto' => $this->formatProducto($producto, true),
            'pickupLocations' => $this->pickupOptionsMemo ??= \App\Services\Shipping\PickupService::options(),
            'detalles' => [
                'especificaciones' => $producto->productoEspecificaciones->map(fn ($pe) => ['nombre' => $pe->clave, 'valor' => $pe->valor])->values(),
                'todas_imagenes' => $producto->imagenes->pluck('url')->values(),
                'categoria_principal' => $rootCat ? ['id' => $rootCat->id, 'nombre' => $rootCat->nombre, 'slug' => $rootCat->slug] : null,
                'subcategoria' => $subCat ? ['id' => $subCat->id, 'nombre' => $subCat->nombre, 'slug' => $subCat->slug] : null,
            ],
            'recomendados' => $recomendados,
            'complementarios' => $complementarios,
            'categorias' => $this->getCategoryMenu(),
        ];
    }

    public function getTrackingData(string $codigo): ?array
    {
        $codigo = trim($codigo);
        if ($codigo === '') {
            return null;
        }

        $query = Pedido::with(['envio']);
        $query->where('codigo', $codigo);

        $pedido = $query->first();

        return $pedido ? [
            'id' => $pedido->id,
            'codigo' => $pedido->codigo,
            'estado' => $pedido->estado,
            'total' => (float) $pedido->total,
            'fecha' => $pedido->created_at ? $pedido->created_at->toDateTimeString() : null,
            'envio' => ($pedido->envio || $pedido->tracking_number) ? [
                'estado' => $pedido->envio?->estado,
                'tracking' => $pedido->tracking_number ?: $pedido->envio?->tracking,
                'courier' => $pedido->courier_name ?: $pedido->envio?->proveedor,
            ] : null,
        ] : null;
    }

    private function applySmartSearch(Builder $query, string $search): Builder
    {
        $search = mb_strtolower(trim($search), 'UTF-8');
        if (empty($search)) {
            return $query;
        }

        $stopWords = [' de ', ' para ', ' con ', ' el ', ' la ', ' los ', ' las ', ' un ', ' una ', ' unos ', ' unas ', ' en '];
        $cleanSearch = str_replace($stopWords, ' ', ' '.$search.' ');
        $cleanSearch = trim(preg_replace('/\s+/', ' ', $cleanSearch));

        $rawTerms = array_filter(explode(' ', $cleanSearch));
        $synonyms = [
            'soldadora' => ['soldar', 'maquina de soldar', 'inversora', 'mma', 'tig', 'mig'],
            'laptop' => ['notebook', 'portatil', 'portátil'],
            'notebook' => ['laptop', 'portatil', 'portátil'],
            'soldar' => ['soldadora', 'inversora'],
            'amoladora' => ['esmeril', 'miniesmeriladora', 'radial', 'angular'],
            'esmeril' => ['amoladora', 'rectificadora'],
            'taladro' => ['percutor', 'rotomartillo', 'atornillador'],
            'demoledor' => ['martillo', 'rotomartillo', 'cincelador'],
            'compresora' => ['compresor', 'aire'],
            'compresor' => ['compresora', 'aire'],
            'generador' => ['electrogeno', 'electrógeno', 'grupo'],
            'careta' => ['mascara', 'máscara', 'fotosensible'],
            'tronzadora' => ['cortadora', 'ingleteadora'],
            'sierra' => ['caladora', 'circular', 'ingleteadora'],
            'hidrolavadora' => ['lavadora', 'presion', 'presión'],
        ];

        $expandedTermsGroup = [];
        foreach ($rawTerms as $term) {
            $variations = [$term];
            if (strlen($term) > 3) {
                if (substr($term, -2) === 'es') {
                    $variations[] = substr($term, 0, -2);
                } elseif (substr($term, -1) === 's') {
                    $variations[] = substr($term, 0, -1);
                }
            }
            foreach ($variations as $var) {
                if (isset($synonyms[$var])) {
                    $variations = array_merge($variations, $synonyms[$var]);
                }
            }
            $expandedTermsGroup[] = array_unique($variations);
        }

        $query->where(function ($q) use ($expandedTermsGroup) {
            foreach ($expandedTermsGroup as $variations) {
                $q->where(function ($subQ) use ($variations) {
                    foreach ($variations as $var) {
                        $subQ->orWhere('producto.nombre', 'like', '%'.$var.'%')
                            ->orWhere('producto.descripcion', 'like', '%'.$var.'%');
                    }
                    // One relationship lookup per group, rather than per synonym.
                    $subQ->orWhereHas('marca', function ($m) use ($variations) {
                        $m->where(function ($names) use ($variations) {
                            foreach ($variations as $var) $names->orWhere('nombre', 'like', '%'.$var.'%');
                        });
                    })->orWhereHas('categorias', function ($c) use ($variations) {
                        $c->where(function ($names) use ($variations) {
                            foreach ($variations as $var) $names->orWhere('categoria.nombre', 'like', '%'.$var.'%');
                        });
                    });
                });
            }
        });

        $escapedSearch = DB::getPdo()->quote('%'.$search.'%');
        $exactSearch = DB::getPdo()->quote($search);
        $query->orderByRaw("CASE WHEN producto.nombre = {$exactSearch} THEN 1 WHEN producto.nombre LIKE {$escapedSearch} THEN 2 ELSE 3 END ASC");

        return $query;
    }

    /**
     * Categorías base cacheadas — reutilizadas por Catálogo, Producto y Home.
     */
    private function getCachedBaseCategories(): Collection
    {
        return Cache::remember('catalog_categorias_base', 3600, function () {
            return Categoria::whereNull('categoria_padre_id')
                ->where('activa', true)->orderBy('orden')->orderBy('id')
                ->where(function ($q) {
                    $q->whereNotIn('slug', ['cyber-bombas', 'retiro-inmediato'])->orWhereNull('slug');
                })
                ->with(['subcategorias' => fn ($q) => $q->where('activa', true)->orderBy('orden')])
                ->get();
        });
    }

    public function getCategoryMenu(): Collection
    {
        return Cache::remember('home_categorias_menu_v3', 3600, function () {
            $categories = Categoria::where('activa', true)->orderBy('orden')->orderBy('id')->get(['id', 'nombre', 'slug', 'categoria_padre_id']);
            $children = $categories->groupBy(fn ($category) => $category->categoria_padre_id ?? 0);
            $brands = DB::table('producto_categoria as pc')
                ->join('producto as p', 'p.id', '=', 'pc.producto_id')
                ->join('marca as m', 'm.id', '=', 'p.marca_id')
                ->where('p.activo', true)->whereNull('p.deleted_at')
                ->select('pc.categoria_id', 'm.id', 'm.nombre')->distinct()->orderBy('m.nombre')->get()->groupBy('categoria_id');
            $node = function ($category) use (&$node, $children, $brands) {
                return ['id' => $category->id, 'nombre' => $category->nombre, 'slug' => $category->slug,
                    'subcategorias' => ($children[$category->id] ?? collect())->map($node)->values(),
                    'marcas' => $category->categoria_padre_id ? [] : ($brands[$category->id] ?? collect())->map(fn ($brand) => ['id' => $brand->id, 'nombre' => $brand->nombre])->values()];
            };

            return ($children[0] ?? collect())->map($node)->values();
        });
    }

    private function ecommerceWarehouseId(): int
    {
        return $this->almacenEcommerceIdMemo ??= (int) ConfiguracionSitio::obtener('almacen_ecommerce_id', 1);
    }

    private function applyInStockFirstOrder(Builder $query, bool $includeReservations = true): Builder
    {
        $warehouseId = $this->ecommerceWarehouseId();

        if (! $includeReservations) {
            return $query->orderByRaw(
                'CASE WHEN EXISTS (
                    SELECT 1
                    FROM variante v_stk
                    INNER JOIN stock_almacen sa_stk
                        ON sa_stk.variante_id = v_stk.id
                        AND sa_stk.almacen_id = ?
                    WHERE v_stk.producto_id = producto.id
                        AND v_stk.activo = 1
                        AND v_stk.deleted_at IS NULL
                        AND sa_stk.cantidad > 0
                ) THEN 1 ELSE 0 END DESC',
                [$warehouseId]
            );
        }

        $now = now()->toDateTimeString();
        $sessionId = (string) session()->getId();

        return $query->orderByRaw(
            'CASE WHEN EXISTS (
                SELECT 1
                FROM variante v_stk
                INNER JOIN stock_almacen sa_stk
                    ON sa_stk.variante_id = v_stk.id
                    AND sa_stk.almacen_id = ?
                WHERE v_stk.producto_id = producto.id
                    AND v_stk.activo = 1
                    AND v_stk.deleted_at IS NULL
                    AND sa_stk.cantidad > COALESCE((
                        SELECT SUM(r_stk.cantidad)
                        FROM reservas_stock r_stk
                        WHERE r_stk.variante_id = v_stk.id
                            AND r_stk.expires_at > ?
                            AND r_stk.session_id != ?
                    ), 0)
            ) THEN 1 ELSE 0 END DESC',
            [$warehouseId, $now, $sessionId]
        );
    }

    private function prioritizeFormattedByStock(Collection $items): Collection
    {
        [$inStock, $outOfStock] = $items->partition(fn ($item) => ((int) ($item->stock ?? 0)) > 0);

        return $inStock->concat($outOfStock)->values();
    }

    private function preloadStocks(array $varianteIds): void
    {
        if (! $varianteIds) {
            return;
        }
        $warehouseId = $this->ecommerceWarehouseId();
        $stocks = DB::table('stock_almacen')
            ->where('almacen_id', $warehouseId)
            ->whereIn('variante_id', $varianteIds)
            ->pluck('cantidad', 'variante_id')
            ->all();
        $reserved = DB::table('reservas_stock')
            ->whereIn('variante_id', $varianteIds)
            ->where('expires_at', '>', now())
            ->where('session_id', '!=', session()->getId())
            ->selectRaw('variante_id, SUM(cantidad) as quantity')
            ->groupBy('variante_id')
            ->pluck('quantity', 'variante_id');
        foreach ($varianteIds as $id) {
            $this->ecommerceStocksMemo[$id] = max(0, (int) ($stocks[$id] ?? 0) - (int) ($reserved[$id] ?? 0));
        }
    }

    private function getRootCategory(Categoria $cat): Categoria
    {
        $rootId = $cat->id;
        while (true) {
            $parentId = DB::table('categoria')->where('id', $rootId)->value('categoria_padre_id');
            if (! $parentId) {
                break;
            }
            $rootId = (int) $parentId;
        }

        return $rootId === $cat->id ? $cat : (Categoria::find($rootId) ?? $cat);
    }

    private function getAllCategoryDescendantIds(int $categoryId): array
    {
        $ids = [$categoryId];
        $current = [$categoryId];
        while (true) {
            $next = DB::table('categoria')
                ->whereIn('categoria_padre_id', $current)
                ->where('activa', 1)
                ->whereNull('deleted_at')
                ->pluck('id')
                ->toArray();
            $next = array_diff($next, $ids);
            if (empty($next)) {
                break;
            }
            $ids = array_merge($ids, $next);
            $current = $next;
        }

        return $ids;
    }

    public function formatProducts(Collection $products): Collection
    {
        $this->preloadStocks($products->flatMap(fn($product)=>$product->variantes->pluck('id'))->unique()->all());
        return $products->map(fn($product)=>$this->formatProducto($product));
    }

    private function formatProducto(Producto $prod, bool $detail = false): object
    {
        $variants = $prod->variantes->sortBy(fn($v)=>[\App\Services\Storefront\VariantPricing::quote($v)['price'],$v->id]);
        $variante = $variants->first(fn ($v) => ($this->ecommerceStocksMemo[$v->id] ?? 0) > 0) ?? $variants->first();
        $precio_actual = $variante ? \App\Services\Storefront\VariantPricing::quote($variante)['price'] : 0;
        $imagen = $prod->imagenes->first();
        $imagen_url = $imagen ? $imagen->url : null;
        $reference = $variante ? max((float)$variante->precio_anterior,(float)$variante->precio) : 0;
        $precio_anterior = $reference > $precio_actual ? $reference : null;
        $descuento = $precio_anterior
            ? (int) round(100 * (1 - $precio_actual / $precio_anterior)) : 0;

        $stock = 0;
        if ($variante) {
            $vId = $variante->id;
            // Usar solo el memo precargado por preloadStocks(); si no está, asumir 0
            // en lugar de hacer una query individual (eliminando N+1)
            if (array_key_exists($vId, $this->ecommerceStocksMemo)) {
                $stock = $this->ecommerceStocksMemo[$vId];
            }
        }

        return (object) [
            'id' => $prod->id,
            'variante_id' => $variante?->id,
            'sku' => $variante?->sku,
            'peso' => $detail ? ($variante?->peso ? (float) $variante->peso : null) : null,
            'variantes' => $detail ? $prod->variantes->map(fn ($v) => ['variante_id'=>$v->id, 'sku'=>$v->sku, 'label'=>$v->sku,
                'precio_actual'=>\App\Services\Storefront\VariantPricing::quote($v)['price'], 'precio_anterior'=>max((float)$v->precio_anterior,(float)$v->precio) > \App\Services\Storefront\VariantPricing::quote($v)['price'] ? max((float)$v->precio_anterior,(float)$v->precio) : null,
                'stock'=>$this->ecommerceStocksMemo[$v->id] ?? 0])->values() : [],
            'nombre' => $prod->nombre,
            'slug' => $prod->slug ?? null,
            'descripcion' => $detail ? $prod->descripcion : null,
            'garantias' => $detail ? $prod->garantias : null,
            'marca' => $prod->marca ? $prod->marca->nombre : null,
            'dato_tecnico' => $prod->relationLoaded('productoEspecificaciones')
                ? $prod->productoEspecificaciones->first(fn ($spec) => in_array($spec->clave, ['POTENCIA', 'VOLTAJE', 'VOLTAJE EN VACÍO', 'Voltaje en vacío', 'Voltaje en vacio', 'USO', 'CAPACIDAD DE TANQUE'], true) && mb_strlen(trim($spec->valor)) <= 32)
                    ?->only(['clave', 'valor'])
                : null,
            'marca_id' => $prod->marca_id,
            'precio_actual' => $precio_actual,
            'imagen' => $imagen_url,
            'precio_anterior' => $precio_anterior,
            'descuento' => $descuento,
            'stock' => $stock,
            'categorias' => $prod->relationLoaded('categorias') ? $prod->categorias->pluck('slug')->toArray() : [],
            'retiro_tienda' => (bool) $prod->retiro_tienda && count($this->pickupOptionsMemo ??= \App\Services\Shipping\PickupService::options()) > 0,
            'envio_domicilio' => (bool) $prod->envio_domicilio,
        ];
    }
}
