<?php

// Export only the fields needed for the visual guide; no customer data is exported.
// This script performs reads only; it never seeds or changes the application database.
require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$inventory = $app->make(App\Services\Admin\Warehouse\InventoryAuditService::class)
    ->getDashboardData(['periodo' => 'todo']);
$movements = App\Models\InventarioMovimiento::with('variante.producto')
    ->orderByDesc('created_at')->limit(20)->get()
    ->map(fn ($movement) => [
        'id' => $movement->id, 'created_at' => $movement->created_at,
        'tipo' => $movement->tipo, 'cantidad' => $movement->cantidad,
        'stock_anterior' => $movement->stock_anterior, 'stock_nuevo' => $movement->stock_nuevo,
        'motivo' => $movement->motivo,
        'variante' => ['sku' => $movement->variante?->sku, 'producto' => ['nombre' => $movement->variante?->producto?->nombre]],
    ])->all();
$promotions = App\Models\Promocion::withCount('productos')->orderByDesc('id')->get();
$catalog = $app->make(App\Services\Admin\Catalog\CatalogManagementService::class);
$marketing = $app->make(App\Services\Admin\Marketing\MarketingService::class);
$shipping = $app->make(App\Services\Admin\Settings\ShippingAndPaymentService::class);
$store = $app->make(App\Services\Catalog\CatalogQueryService::class);
$storeCatalog = $store->getCatalogData([]);
$productId = collect($storeCatalog['productos']['data'])->first(fn ($product) => ($product->stock ?? 0) > 0)?->id;
if (! $productId) {
    throw new RuntimeException('No se encontró un producto disponible para la captura.');
}
$products = App\Models\Producto::with(['marca', 'imagenes', 'variantes', 'categorias'])
    ->orderByDesc('id')->paginate(20);
$roles = $app->make(App\Services\Admin\Roles\RolePermissionService::class)->getRoles([]);
$role = App\Models\Rol::with('permisos')->where('nombre', 'cajero')->first();
$roleUsers = App\Models\Rol::with('permisos')->whereIn('nombre', ['admin', 'administracion', 'cajero', 'almacen', 'atencion_digital'])
    ->get()->mapWithKeys(fn ($role) => [$role->nombre => ['id' => $role->id, 'nombres' => 'Persona', 'roles' => [['nombre' => $role->nombre]], 'permisos' => $role->permisos->pluck('nombre')]]);
$orders = $app->make(App\Services\Orders\OrderQueryService::class)->getPaginatedOrders([]);
$orders->getCollection()->transform(fn ($order) => [
    'id' => $order->id, 'codigo' => $order->codigo, 'total' => $order->total,
    'estado' => $order->estado, 'created_at' => $order->created_at,
    'usuario' => ['nombres' => 'Cliente', 'apellidos' => 'reservado', 'email' => 'cliente@example.test'],
]);
$users = $app->make(App\Services\Admin\Users\UserManagementService::class);
$customers = $users->getCustomers([]);
$customers->getCollection()->transform(fn ($user) => [
    'id' => $user->id, 'nombres' => 'Cliente', 'apellidos' => 'reservado',
    'email' => 'cliente@example.test', 'telefono' => '—', 'dni' => '—',
    'estado' => $user->estado, 'created_at' => $user->created_at,
    'pedidos_count' => $user->pedidos_count, 'pedidos_sum_total' => $user->pedidos_sum_total,
]);
$staff = $users->getStaff([]);
$staff->getCollection()->transform(fn ($user) => [
    'id' => $user->id, 'nombres' => 'Trabajador', 'apellidos' => 'reservado',
    'email' => 'personal@example.test', 'telefono' => '—', 'dni' => '—',
    'estado' => $user->estado, 'created_at' => $user->created_at,
    'roles' => $user->roles->map(fn ($role) => ['nombre' => $role->nombre]),
]);
$audits = App\Models\Audit::orderByDesc('created_at')->paginate(15);
$audits->getCollection()->transform(fn ($audit) => [
    'id' => $audit->id, 'event' => $audit->event, 'auditable_type' => $audit->auditable_type,
    'auditable_id' => $audit->auditable_id, 'created_at' => $audit->created_at,
    'user' => ['nombres' => 'Usuario reservado', 'email' => 'personal@example.test'],
    'ip_address' => 'Dirección reservada', 'user_agent' => 'Dispositivo reservado',
]);
$reviews = App\Models\Resena::with('producto')->orderByDesc('created_at')->paginate(15);
$reviews->getCollection()->transform(fn ($review) => [
    'id' => $review->id, 'producto' => $review->producto?->only(['id', 'nombre']),
    'usuario' => ['nombres' => 'Cliente', 'apellidos' => 'reservado', 'email' => 'cliente@example.test'],
    'calificacion' => $review->calificacion, 'comentario' => 'Comentario reservado',
    'aprobado' => $review->aprobado, 'created_at' => $review->created_at,
]);
$settings = $app->make(App\Services\Admin\Settings\SystemConfigurationService::class)->getSettings();
$safeSettings = $settings->only(['nombre_sitio', 'pago_tarjeta', 'pago_transferencia', 'envio_gratis', 'igv_porcentaje']);
$corporate = App\Services\Storefront\CommercePolicy::corporateIdentity();
foreach (['business_legal_name', 'business_trade_name', 'business_ruc', 'business_taxpayer_type', 'business_fiscal_address', 'business_taxpayer_status', 'business_taxpayer_condition', 'business_activities_start', 'store_max_quantity', 'store_minimum_payment', 'store_free_shipping_threshold', 'store_shipping_base', 'store_shipping_extra_kg', 'store_delivery_min_days', 'store_delivery_max_days', 'store_return_window_days'] as $key) {
    $corporate[$key] = App\Models\ConfiguracionSitio::obtener($key, $corporate[$key] ?? '');
}
$corporate['pages'] = [];

$path = storage_path('app/manual-capture/real-data.json');
if (! is_dir(dirname($path))) {
    mkdir(dirname($path), 0775, true);
}
file_put_contents($path, json_encode([
    'inventario' => $inventory,
    'kardex' => ['movimientos' => ['data' => $movements, 'links' => []]],
    'campanas' => ['promociones' => $promotions],
    'categorias' => ['categorias' => $catalog->getCategories()],
    'marcas' => ['marcas' => $catalog->getBrands()],
    'productos' => ['productos' => $products, 'categorias' => $catalog->getCategories(), 'marcas' => $catalog->getBrands()],
    'cupones' => ['cupones' => $marketing->getCoupons()],
    'banners' => ['banners' => $marketing->getBanners()],
    'zonas' => ['zonas' => $shipping->getZones()],
    // Payment details can contain account identifiers, so keep only display fields.
    'metodos' => ['metodos' => $shipping->getPaymentMethods()->map(fn ($method) => ['id' => $method->id, 'nombre' => $method->nombre, 'tipo' => $method->tipo, 'activo' => $method->activo, 'comision_porcentaje' => $method->comision_porcentaje, 'detalles' => null])],
    'pos' => [
        'productos' => $app->make(App\Services\Admin\Pos\PosService::class)->getProducts(),
        'metodosPago' => $shipping->getPaymentMethods()->where('activo', true)->map(fn ($method) => ['id' => $method->id, 'nombre' => $method->nombre, 'tipo' => $method->tipo])->values(),
        'categorias' => App\Models\Categoria::where('activa', true)->whereNull('categoria_padre_id')->orderBy('nombre')->pluck('nombre'),
        'ventasHoy' => (float) Illuminate\Support\Facades\DB::table('ventas_pos')->whereDate('created_at', now()->toDateString())->sum('total'),
        'ticketsHoy' => Illuminate\Support\Facades\DB::table('ventas_pos')->whereDate('created_at', now()->toDateString())->count(),
        'igv_porcentaje' => (float) App\Models\ConfiguracionSitio::obtener('igv_porcentaje', '18'),
    ],
    'roles' => ['roles' => $roles],
    'permisos' => ['rol' => $role, 'permisos' => App\Models\Permiso::all()],
    'analiticas' => $app->make(App\Services\Analytics\AnalyticsService::class)->getDashboardMetrics(),
    'pedidos' => ['pedidos' => $orders],
    'clientes' => ['clientes' => $customers, 'stats' => $users->getCustomerStats()],
    'trabajadores' => ['trabajadores' => $staff],
    'auditoria' => ['audits' => $audits],
    'resenas' => ['reviews' => $reviews],
    'paginas' => ['pages' => App\Models\Page::orderBy('id')->get(['id', 'title', 'slug', 'is_active'])],
    'funcionalidades' => ['features' => $app->make(App\Services\Features\FeatureFlags::class)->all(), 'states' => App\Services\Features\FeatureFlags::STATES],
    'informacion' => ['settings' => $corporate],
    'ajustes' => ['configuraciones' => $safeSettings],
    '_roleUsers' => $roleUsers,
    '_featureFlags' => $app->make(App\Services\Features\FeatureFlags::class)->publicStates(),
    'inicio-tienda' => $store->getHomeData(),
    'catalogo' => $storeCatalog,
    'producto' => $store->getProductData((string) $productId),
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
echo "Datos de catálogo y administración exportados para la captura.\n";
