<?php

use App\Http\Controllers\Admin\AdminAuthController;
use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\BannerController;
use App\Http\Controllers\Admin\BrandController;
use App\Http\Controllers\Admin\CategoryController;
use App\Http\Controllers\Admin\ChatbotKnowledgeController;
use App\Http\Controllers\Admin\CuponController;
use App\Http\Controllers\Admin\CustomerController;
use App\Http\Controllers\Admin\CustomerImportController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\FeatureFlagController;
use App\Http\Controllers\Admin\InventarioController;
use App\Http\Controllers\Admin\MetodoPagoController;
use App\Http\Controllers\Admin\NotificationController;
use App\Http\Controllers\Admin\Omnichannel\InboxController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\PageController as AdminPageController;
use App\Http\Controllers\Admin\PosController;
use App\Http\Controllers\Admin\ProductController;
use App\Http\Controllers\Admin\PromocionController;
use App\Http\Controllers\Admin\RoleController;
use App\Http\Controllers\Admin\SelectorController;
use App\Http\Controllers\Admin\SettingController;
use App\Http\Controllers\Admin\StaffController;
use App\Http\Controllers\Admin\StorefrontOperationsController;
use App\Http\Controllers\Admin\StorefrontSettingController;
use App\Http\Controllers\Admin\ZonaController;
use App\Http\Controllers\AnaliticasController;
use App\Http\Controllers\Api\Omnichannel\ConversationApiController;
use App\Http\Controllers\Api\Omnichannel\WhatsAppWebhookController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\CompareController;
use App\Http\Controllers\GuestOrderController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\ListaDeseoController;
use App\Http\Controllers\NiubizController;
use App\Http\Controllers\PageController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\ShippingController;
use App\Http\Controllers\SitemapController;
use App\Http\Controllers\StorePasswordController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// ==========================================
// RUTAS PÚBLICAS Y DE TIENDA
// ==========================================

Route::controller(HomeController::class)->group(function () {
    Route::get('/', 'index')->name('home');
    Route::get('/catalogo', 'catalogo')->name('catalogo');
    Route::get('/api/search/live', 'liveSearch')->middleware('throttle:90,1,store-search:')->name('api.search.live');
    Route::get('/producto/{slug}', 'producto')->name('producto');
    Route::get('/seguimiento', 'seguimiento')->middleware('throttle:30,1')->name('seguimiento');
});

Route::get('/sitemap.xml', [SitemapController::class, 'index'])->name('sitemap');
Route::get('/csrf-token', fn () => response()->json(['token' => csrf_token()])->header('Cache-Control', 'private, no-store'))->middleware('throttle:60,1');

Route::post('/chatbot/message', [ChatbotController::class, 'message'])->middleware('throttle:15,1')->name('chatbot.message');
Route::get('/chatbot/poll', [ChatbotController::class, 'pollMessages'])->middleware('throttle:60,1,store-chatbot-poll:')->name('chatbot.poll');
Route::get('/chatbot/history', [ChatbotController::class, 'history'])->middleware('throttle:30,1,store-chatbot-history:')->name('chatbot.history');
Route::post('/chatbot/close', [ChatbotController::class, 'closeConversation'])->middleware('throttle:15,1')->name('chatbot.close');

Route::controller(PageController::class)->group(function () {
    Route::get('/nosotros', 'nosotros')->name('nosotros');
    Route::get('/trabaja-con-nosotros', 'trabajaConNosotros')->name('trabaja');
    Route::get('/terminos', 'terminos')->name('terminos');
    Route::get('/privacidad', 'privacidad')->name('privacidad');
    Route::get('/ayuda', 'ayuda')->name('ayuda');
    Route::get('/devoluciones', 'devoluciones')->name('devoluciones');
    Route::get('/faq', 'faq')->name('faq');
});

// ==========================================
// AUTENTICACIÓN
// ==========================================

Route::controller(AuthController::class)->group(function () {
    Route::get('/login', 'showLogin')->name('login');
    Route::post('/login', 'login')->middleware('throttle:5,1');
    Route::get('/registro', 'showRegister')->name('registro');
    Route::post('/registro', 'register')->middleware('throttle:5,1');
    Route::any('/logout', 'logout')->name('logout');
});

Route::middleware('guest')->controller(StorePasswordController::class)->group(function () {
    Route::get('/recuperar-contrasena', 'requestPage')->name('password.request');
    Route::post('/recuperar-contrasena', 'send')->middleware('throttle:3,1')->name('password.email');
    Route::get('/restablecer-contrasena/{token}', 'resetPage')->name('password.reset');
    Route::post('/restablecer-contrasena', 'reset')->middleware('throttle:5,1')->name('password.update');
});

Route::controller(GoogleAuthController::class)->prefix('auth/google')->group(function () {
    Route::get('/', 'redirect')->name('google.redirect');
    Route::get('/callback', 'callback')->name('google.callback');
});

// ==========================================
// EXPERIENCIA DE COMPRA (CARRITO Y PAGOS)
// ==========================================

Route::controller(CartController::class)->prefix('cart')->group(function () {
    Route::post('/add', 'add')->middleware('throttle:10,1,store-cart-add:')->name('cart.add')->block(30, 30);
    Route::post('/update', 'update')->middleware('throttle:60,1,store-cart-mutate:')->name('cart.update')->block(30, 30);
    Route::post('/remove', 'remove')->middleware('throttle:60,1,store-cart-mutate:')->name('cart.remove')->block(30, 30);
    Route::post('/clear', 'clear')->middleware('throttle:60,1,store-cart-mutate:')->name('cart.clear')->block(30, 30);
});

Route::get('/carrito', fn () => Inertia::render('Cart'))->name('cart.page');
Route::get('/mi-compra/{codigo}', [GuestOrderController::class, 'show'])->middleware(['signed', 'throttle:30,1'])->name('store.order.access');
Route::post('/mi-compra/{codigo}/continuar', [GuestOrderController::class, 'resume'])->middleware(['signed', 'throttle:10,1'])->name('store.order.resume');

Route::controller(ShippingController::class)->prefix('api/shipping')->group(function () {
    Route::post('/calculate', 'calculate')->middleware('throttle:60,1,store-shipping:')->name('shipping.calculate');
    Route::post('/validate-address', 'validateAddress')->name('shipping.validate-address');
});

Route::controller(CheckoutController::class)->group(function () {
    Route::get('/checkout', 'checkout')->name('checkout');
    Route::post('/api/checkout/apply-coupon', 'applyCoupon');
});

Route::controller(NiubizController::class)->group(function () {
    Route::post('/api/checkout/niubiz/session', 'createSession')->middleware('throttle:20,1,store-payment:')->block(60, 60);
    Route::post('/api/checkout/niubiz/authorize', 'authorizeTransaction')->middleware('signed')->name('checkout.niubiz.authorize')->block(60, 60);
    Route::get('/api/checkout/niubiz/authorize', 'recoverAuthorization')->middleware(['signed', 'throttle:20,1,store-payment-recovery:'])->block(60, 60);
    Route::get('/checkout/niubiz/success', 'success')->name('checkout.niubiz.success');
});

Route::controller(CompareController::class)->prefix('comparador')->group(function () {
    Route::get('/', 'index')->name('comparador.index');
    Route::post('/add', 'add')->name('comparador.add');
    Route::post('/remove', 'remove')->name('comparador.remove');
    Route::post('/clear', 'clear')->name('comparador.clear');
});

// ==========================================
// PERFIL DE USUARIO PRIVADO
// ==========================================

Route::middleware('auth')->group(function () {
    Route::post('/producto/{product}/resenas', [ReviewController::class, 'store'])->whereNumber('product')->middleware('throttle:5,1');
    Route::controller(ProfileController::class)->prefix('perfil')->group(function () {
        Route::get('/', 'index')->name('perfil');
        Route::get('/compras/{codigo}', 'showOrder')->name('perfil.compras.show');
        Route::post('/update', 'update')->middleware('throttle:5,1')->name('perfil.update');
        Route::post('/celular/solicitar-codigo', 'requestPhoneUpdateOtp')->middleware('throttle:3,1')->name('perfil.celular.solicitar');
        Route::post('/celular/verificar-codigo', 'verifyPhoneUpdateOtp')->middleware('throttle:10,1')->name('perfil.celular.verificar');
        Route::post('/password', 'updatePassword')->middleware('throttle:5,1')->name('perfil.password');

        // Direcciones
        Route::post('/direccion', 'storeDireccion')->middleware('throttle:5,1')->name('perfil.direccion.store');
        Route::post('/direccion/{id}/principal', 'setPrincipalDireccion')->name('perfil.direccion.principal');
        Route::delete('/direccion/{id}', 'destroyDireccion')->name('perfil.direccion.destroy');

        // Tarjetas y Cuenta
        Route::post('/tarjetas', 'storeTarjeta')->middleware('throttle:5,1')->name('perfil.tarjetas.store');
        Route::delete('/tarjetas/{id}', 'destroyTarjeta')->name('perfil.tarjetas.destroy');
        Route::delete('/sesiones/{id}', 'destroySession')->name('perfil.sesiones.destroy');
        Route::delete('/cuenta', 'destroyAccount')->name('perfil.cuenta.destroy');
    });

    Route::controller(ListaDeseoController::class)->group(function () {
        Route::get('/wishlist/lists', 'getLists')->name('wishlist.lists');
        Route::post('/wishlist/toggle', 'toggleWishlist')->name('wishlist.toggle');
        Route::post('/wishlist/sync', 'syncWishlists')->name('wishlist.sync');
        Route::post('/perfil/listas', 'storeLista')->name('perfil.listas.store');
        Route::delete('/perfil/listas/{id}', 'destroyLista')->name('perfil.listas.destroy');
        Route::post('/perfil/listas/items', 'storeListaItem')->name('perfil.listas.items.store');
        Route::delete('/perfil/listas/items/{id}', 'destroyListaItem')->name('perfil.listas.items.destroy');
    });

    Route::get('/perfil/seguimiento', [ShippingController::class, 'trackPage'])->name('perfil.seguimiento');
});

// ==========================================
// ADMIN DASHBOARD
// ==========================================

Route::controller(AdminAuthController::class)->prefix('admin')->group(function () {
    Route::get('/login', 'showLogin')->name('admin.login');
    Route::post('/login', 'login')->middleware(['throttle:10,1']);
    Route::post('/logout', 'logout')->name('admin.logout')->middleware('auth:admin');
});

Route::prefix('admin')->middleware(['auth:admin', 'admin.staff', 'throttle:60,1'])->group(function () {
    Route::get('/manuales', [\App\Http\Controllers\Admin\ManualController::class, 'index'])->name('admin.manuales');
    Route::get('/manuales/imagen/{image}', [\App\Http\Controllers\Admin\ManualController::class, 'image'])->where('image', '[a-zA-Z0-9_-]+\.png')->name('admin.manuales.image');
    Route::get('/manuales/{manual}/pdf', [\App\Http\Controllers\Admin\ManualController::class, 'download'])->name('admin.manuales.pdf');
    Route::get('/feature-flags', [FeatureFlagController::class, 'index'])->middleware('permiso:gestionar_ajustes')->name('admin.feature_flags');
    Route::put('/feature-flags/{id}', [FeatureFlagController::class, 'update'])->middleware('permiso:gestionar_ajustes')->name('admin.feature_flags.update');
    Route::get('/tienda/operaciones', [StorefrontOperationsController::class, 'index'])->middleware('permiso:editar_pedido');
    Route::post('/tienda/pagos/{id}/resolver', [StorefrontOperationsController::class, 'reconcile'])->whereNumber('id')->middleware('permiso:editar_pedido');
    Route::post('/tienda/tareas/{id}/resolver', [StorefrontOperationsController::class, 'resolveTask'])->whereNumber('id')->middleware('permiso:editar_pedido');
    Route::post('/tienda/notificaciones/{id}/resolver', [StorefrontOperationsController::class, 'resolveNotification'])->whereNumber('id')->middleware('permiso:editar_pedido');
    Route::get('/tienda/configuracion', [StorefrontSettingController::class, 'index'])->middleware('permiso:gestionar_ajustes');
    Route::post('/tienda/configuracion', [StorefrontSettingController::class, 'update'])->middleware('permiso:gestionar_ajustes');
    Route::get('/reviews', [ReviewController::class, 'index'])->middleware('permiso:ver_productos');
    Route::post('/reviews/{id}/toggle', [ReviewController::class, 'toggle'])->whereNumber('id')->middleware('permiso:editar_producto');
    Route::delete('/reviews/{id}', [ReviewController::class, 'destroy'])->whereNumber('id')->middleware('permiso:eliminar_producto');

    Route::controller(DashboardController::class)->group(function () {
        Route::get('/', 'dashboard')->name('admin.dashboard')->middleware('permiso:ver_dashboard');
        Route::get('/pedidos/exportar-pdf', 'exportarPdf')->name('admin.pedidos.exportar_pdf')->middleware('permiso:ver_analiticas');
        Route::get('/pedidos/exportar-excel', 'exportarExcel')->name('admin.pedidos.exportar_excel')->middleware('permiso:ver_analiticas');
        Route::get('/buscar', 'globalSearch')->name('admin.buscar')->middleware('permiso:ver_dashboard');
    });

    Route::get('/analiticas', [AnaliticasController::class, 'index'])->name('admin.analiticas')->middleware('permiso:ver_analiticas');
    Route::get('/audit-logs', [AuditLogController::class, 'index'])->name('admin.audits')->middleware('permiso:gestionar_ajustes');

    // Notificaciones
    Route::controller(NotificationController::class)->prefix('notificaciones')->group(function () {
        Route::get('/', 'index')->name('admin.notificaciones');
        Route::post('/{id}/read', 'markAsRead')->name('admin.notificaciones.read');
        Route::post('/read-all', 'markAllAsRead')->name('admin.notificaciones.read_all');
    });

    // Importación de Clientes
    Route::controller(CustomerImportController::class)->prefix('clientes/importar')->middleware('permiso:usuarios.gestionar')->group(function () {
        Route::get('/', 'index')->name('admin.clientes.import');
        Route::post('/preview', 'preview')->name('admin.clientes.import.preview');
        Route::post('/process', 'process')->name('admin.clientes.import.process');
    });

    Route::controller(SelectorController::class)->group(function () {
        Route::get('/selectores/variantes', 'variants')->middleware('permiso:inventario.gestionar');
    });

    Route::controller(ProductController::class)->prefix('products')->group(function () {
        Route::get('/', 'index')->name('admin.products')->middleware('permiso:ver_productos');
        Route::get('/create', 'create')->name('admin.products.create')->middleware('permiso:crear_producto');
        Route::post('/', 'store')->name('admin.products.store')->middleware('permiso:crear_producto');
        Route::get('/exportar', 'export')->name('admin.exportar.productos')->middleware('permiso:ver_productos');
        Route::get('/{id}', 'show')->name('admin.products.show')->where('id', '[0-9]+')->middleware('permiso:ver_productos');
        Route::get('/{id}/edit', 'edit')->name('admin.products.edit')->middleware('permiso:editar_producto');
        Route::put('/{id}', 'update')->name('admin.products.update')->middleware('permiso:editar_producto');
        Route::delete('/{id}', 'destroy')->name('admin.products.destroy')->middleware('permiso:eliminar_producto');
    });

    Route::controller(CategoryController::class)->prefix('categorias')->middleware('permiso:gestionar_categorias')->group(function () {
        Route::get('/', 'index')->name('admin.categorias');
        Route::get('/create', 'create')->name('admin.categorias.create');
        Route::post('/', 'store')->name('admin.categorias.store');
        Route::post('/api', 'storeApi')->name('api.categorias.store');
        Route::get('/{id}/edit', 'edit')->name('admin.categorias.edit');
        Route::put('/{id}', 'update')->name('admin.categorias.update');
        Route::delete('/{id}', 'destroy')->name('admin.categorias.destroy');
    });

    Route::controller(PosController::class)->prefix('pos')->middleware('permiso:pos.vender')->group(function () {
        Route::get('/', 'index')->name('admin.pos');
        Route::get('/buscar-productos', 'buscarProductos')->name('admin.pos.buscar_productos');
        Route::get('/historial', 'historial')->name('admin.pos.historial');
        Route::post('/venta', 'registrarVenta')->name('admin.pos.venta');
        Route::get('/buscar-cliente', 'buscarCliente')->name('admin.pos.buscar_cliente');
        Route::get('/ticket/{id}', 'imprimirTicket')->name('admin.pos.ticket');
    });

    Route::controller(InventarioController::class)->prefix('inventario')->middleware('permiso:inventario.gestionar')->group(function () {
        Route::get('/', 'dashboard')->name('admin.inventario');
        Route::get('/movimientos', 'movimientos')->name('admin.inventario.movimientos');
        Route::post('/movimientos', 'ajustarStock')->name('admin.inventario.movimientos.store');
    });

    Route::controller(ZonaController::class)->prefix('zonas')->middleware('permiso:gestionar_ajustes')->group(function () {
        Route::get('/', 'index')->name('admin.zonas.index');
        Route::post('/', 'store')->name('admin.zonas.store');
        Route::put('/{id}', 'update')->name('admin.zonas.update');
        Route::delete('/{id}', 'destroy')->name('admin.zonas.destroy');
    });

    Route::controller(MetodoPagoController::class)->prefix('metodos-pago')->middleware('permiso:gestionar_ajustes')->group(function () {
        Route::get('/', 'index')->name('admin.metodospago.index');
        Route::post('/', 'store')->name('admin.metodospago.store');
        Route::put('/{id}', 'update')->name('admin.metodospago.update');
        Route::delete('/{id}', 'destroy')->name('admin.metodospago.destroy');
    });

    Route::controller(BrandController::class)->prefix('marcas')->middleware('permiso:gestionar_marcas')->group(function () {
        Route::get('/', 'index')->name('admin.marcas');
        Route::get('/create', 'create')->name('admin.marcas.create');
        Route::post('/', 'store')->name('admin.marcas.store');
        Route::get('/{id}/edit', 'edit')->name('admin.marcas.edit');
        Route::put('/{id}', 'update')->name('admin.marcas.update');
        Route::delete('/{id}', 'destroy')->name('admin.marcas.destroy');
    });

    Route::resource('cupones', CuponController::class)->middleware('permiso:gestionar_cupones');
    Route::resource('promociones', PromocionController::class)
        ->parameters(['promociones' => 'promocion'])->except('show')->middleware('permiso:gestionar_cupones');
    Route::resource('pages', AdminPageController::class)
        ->except('show')->middleware('permiso:gestionar_ajustes');

    Route::controller(OrderController::class)->prefix('pedidos')->group(function () {
        Route::get('/', 'index')->name('admin.pedidos')->middleware('permiso:ver_pedidos');
        Route::get('/exportar', 'export')->name('admin.exportar.pedidos')->middleware('permiso:ver_pedidos');
        Route::get('/{id}', 'show')->name('admin.pedidos.show')->middleware('permiso:ver_pedidos');
        Route::put('/{id}/estado', 'updateEstado')->name('admin.pedidos.update_estado')->middleware('permiso:editar_pedido');
        Route::post('/{id}/reembolsar', 'reembolsar')->name('admin.pedidos.reembolsar')->middleware('permiso:editar_pedido');
        Route::post('/{id}/reembolsos/{refundId}/confirmar', 'confirmarSolicitud')->whereNumber('refundId')->middleware('permiso:editar_pedido');
    });

    Route::controller(SettingController::class)->prefix('ajustes')->middleware('permiso:gestionar_ajustes')->group(function () {
        Route::get('/', 'index')->name('admin.ajustes');
        Route::post('/', 'update')->name('admin.ajustes.update');
        Route::get('/permisos', 'rolesIndex')->name('admin.roles.index');
        Route::post('/permisos/sync', 'rolesSyncPermisos')->name('admin.roles.sync');
        Route::post('/roles', 'storeRole')->name('admin.ajustes.roles.store');
        Route::delete('/roles/{id}', 'destroyRole')->name('admin.ajustes.roles.destroy');
    });

    Route::controller(BannerController::class)->prefix('banners')->middleware('permiso:gestionar_ajustes')->group(function () {
        Route::get('/', 'index')->name('admin.banners.index');
        Route::post('/', 'store')->name('admin.banners.store');
        Route::post('/{id}', 'update')->name('admin.banners.update');
        Route::delete('/{id}', 'destroy')->name('admin.banners.destroy');
    });

    Route::controller(CustomerController::class)->prefix('clientes')->group(function () {
        Route::get('/', 'index')->name('admin.clientes')->middleware('permiso:ver_usuarios');
        Route::get('/exportar', 'export')->name('admin.exportar.clientes')->middleware('permiso:ver_usuarios');
        Route::get('/create', 'create')->name('admin.clientes.create')->middleware('permiso:editar_usuario');
        Route::post('/', 'store')->name('admin.clientes.store')->middleware('permiso:editar_usuario');
        Route::post('/bulk-delete', 'bulkDestroy')->name('admin.clientes.bulk_destroy')->middleware('permiso:editar_usuario');
        Route::get('/{id}', 'show')->name('admin.clientes.show')->middleware('permiso:ver_usuarios');
        Route::get('/{id}/api-profile', 'apiProfile')->name('admin.clientes.api_profile')->middleware('permiso:ver_usuarios');
        Route::get('/{id}/edit', 'edit')->name('admin.clientes.edit')->middleware('permiso:editar_usuario');
        Route::put('/{id}', 'update')->name('admin.clientes.update')->middleware('permiso:editar_usuario');
        Route::delete('/{id}', 'destroy')->name('admin.clientes.destroy')->middleware('permiso:editar_usuario');
        Route::post('/{id}/bloquear', 'toggleBloqueo')->name('admin.clientes.bloquear')->middleware('permiso:editar_usuario');
        Route::post('/{id}/reset-password', 'resetPassword')->name('admin.clientes.reset_password')->middleware('permiso:editar_usuario');
        Route::post('/{id}/notas', 'storeNota')->name('admin.clientes.notas.store')->middleware('permiso:editar_usuario');
        Route::delete('/{id}/notas/{notaId}', 'destroyNota')->name('admin.clientes.notas.destroy')->middleware('permiso:editar_usuario');
    });

    Route::controller(StaffController::class)->prefix('trabajadores')->group(function () {
        Route::get('/', 'index')->name('admin.trabajadores')->middleware('permiso:trabajadores.ver');
        Route::get('/exportar', 'export')->name('admin.exportar.trabajadores')->middleware('permiso:trabajadores.ver');
        Route::get('/create', 'create')->name('admin.trabajadores.create')->middleware('admin.only');
        Route::post('/', 'store')->name('admin.trabajadores.store')->middleware('admin.only');
        Route::get('/{id}', 'show')->name('admin.trabajadores.show')->middleware('permiso:trabajadores.ver');
        Route::get('/{id}/edit', 'edit')->name('admin.trabajadores.edit')->middleware('admin.only');
        Route::put('/{id}', 'update')->name('admin.trabajadores.update')->middleware('admin.only');
        Route::delete('/{id}', 'destroy')->name('admin.trabajadores.destroy')->middleware('admin.only');
        Route::post('/{id}/bloquear', 'toggleBloqueo')->name('admin.trabajadores.bloquear')->middleware('admin.only');
        Route::post('/{id}/reset-password', 'resetPassword')->name('admin.trabajadores.reset_password')->middleware('admin.only');
    });

    Route::controller(RoleController::class)->prefix('roles')->middleware('admin.only')->group(function () {
        Route::get('/', 'index')->name('admin.roles');
        Route::get('/create', 'create')->name('admin.roles.create');
        Route::post('/', 'store')->name('admin.roles.store');
        Route::get('/{id}/edit', 'edit')->name('admin.roles.edit');
        Route::put('/{id}', 'update')->name('admin.roles.update');
        Route::delete('/{id}', 'destroy')->name('admin.roles.destroy');
    });

    // ==========================================
    // OMNICHANNEL INBOX & CHATBOT IA
    // ==========================================
    Route::middleware('permiso:gestionar_ajustes')->controller(ChatbotKnowledgeController::class)->group(function () {
        Route::get('/chatbot/conocimiento', 'index')->name('admin.chatbot.knowledge');
        Route::get('/api/chatbot-knowledge', 'sources');
        Route::post('/api/chatbot-knowledge', 'store');
        Route::post('/api/chatbot-knowledge/preview', 'preview');
        Route::get('/api/chatbot-knowledge/prompts', 'prompts');
        Route::post('/api/chatbot-knowledge/prompts', 'storePrompt');
        Route::get('/api/chatbot-knowledge/prompts/{id}', 'showPrompt')->whereNumber('id');
        Route::put('/api/chatbot-knowledge/prompts/{id}', 'updatePrompt')->whereNumber('id');
        Route::delete('/api/chatbot-knowledge/prompts/{id}', 'destroyPrompt')->whereNumber('id');
        Route::get('/api/chatbot-knowledge/test-sessions', 'testSessions');
        Route::get('/api/chatbot-knowledge/test-sessions/{id}', 'showTestSession')->whereNumber('id');
        Route::put('/api/chatbot-knowledge/test-sessions/{id}', 'updateTestSession')->whereNumber('id');
        Route::delete('/api/chatbot-knowledge/test-sessions/{id}', 'destroyTestSession')->whereNumber('id');
        Route::get('/api/chatbot-knowledge/{id}', 'show')->whereNumber('id');
        Route::put('/api/chatbot-knowledge/{id}', 'update')->whereNumber('id');
        Route::delete('/api/chatbot-knowledge/{id}', 'destroy')->whereNumber('id');
        Route::get('/api/chatbot-knowledge/settings', 'settings');
        Route::put('/api/chatbot-knowledge/settings', 'updateSettings');
        Route::post('/api/chatbot-knowledge/{id}/reindex', 'reindex')->whereNumber('id');
        Route::post('/api/chatbot-knowledge/test', 'testReply');
    });

    Route::middleware(['permiso:gestionar_omnichannel'])->group(function () {
        Route::get('/inbox', [InboxController::class, 'index'])->name('admin.inbox');

        // API del Inbox (JSON, usadas por React via fetch)
        Route::prefix('api/omnichannel')->group(function () {
            Route::get('/conversations', [ConversationApiController::class, 'conversations']);
            Route::get('/conversations/{conversation}/messages', [ConversationApiController::class, 'messages']);
            Route::post('/conversations/{conversation}/messages', [ConversationApiController::class, 'sendMessage'])->middleware('throttle:inbox-send');
            Route::post('/conversations/{conversation}/assign', [ConversationApiController::class, 'assignAgent']);
            Route::post('/conversations/{conversation}/unassign', [ConversationApiController::class, 'unassignAgent']);
            Route::post('/conversations/{conversation}/resolve', [ConversationApiController::class, 'resolveConversation']);
            Route::post('/conversations/{conversation}/reopen', [ConversationApiController::class, 'reopenConversation']);
            Route::post('/conversations/{conversation}/transfer-to-bot', [ConversationApiController::class, 'transferToBot']);
            Route::post('/conversations/{conversation}/notes', [ConversationApiController::class, 'addInternalNote']);
            Route::post('/conversations/{conversation}/priority', [ConversationApiController::class, 'updatePriority']);
            Route::get('/conversations/{conversation}/contact-profile', [ConversationApiController::class, 'contactProfile']);
            Route::get('/canned-responses', [ConversationApiController::class, 'cannedResponses']);

            // Enterprise routes
            Route::post('/conversations/{conversation}/transfer', [ConversationApiController::class, 'transferConversation']);
            Route::post('/conversations/{conversation}/close', [ConversationApiController::class, 'closeConversation']);
            Route::get('/agent-status', [ConversationApiController::class, 'getAgentStatus']);
            Route::post('/agent-status', [ConversationApiController::class, 'updateAgentStatus']);
            Route::get('/supervisor/dashboard', [ConversationApiController::class, 'supervisorDashboard']);
            Route::get('/available-agents', [ConversationApiController::class, 'availableAgents']);
        });
    });
});

// ==========================================
// WEBHOOKS OMNICHANNEL (Público — sin auth)
// ==========================================
Route::prefix('api/webhooks')->group(function () {
    Route::get('/whatsapp', [WhatsAppWebhookController::class, 'verify']);
    Route::post('/whatsapp', [WhatsAppWebhookController::class, 'handle'])->middleware('throttle:600,1');
});
