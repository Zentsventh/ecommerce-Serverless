<?php

namespace Tests\Feature;

use App\Http\Controllers\ReviewController;
use App\Jobs\DeliverStorefrontTask;
use App\Models\Pedido;
use App\Models\Usuario;
use App\Services\Admin\Operations\PanelHealthService;
use App\Services\Marketing\MarketingConsent;
use App\Services\Orders\OrderLoyaltyService;
use App\Services\Orders\PartialRefundService;
use App\Services\Orders\PaymentReconciliationService;
use App\Services\Orders\StorefrontTaskService;
use App\Services\Orders\UpdateOrderStatusService;
use App\Services\Shipping\PickupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class StorefrontOperationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake(); Mail::fake(); Http::preventStrayRequests();
        config(['audit.enabled' => false, 'inertia.ssr.enabled' => false]);
    }

    private function order(?Usuario $user = null, string $state = 'pagado'): Pedido
    {
        return Pedido::create(['usuario_id' => $user?->id, 'codigo' => 'TEST-'.Str::uuid(), 'subtotal' => 100,
            'total' => 100, 'estado' => $state, 'costo_envio' => 0,
            'direccion_envio_snapshot' => ['email' => 'guest@example.com', 'nombres' => 'Guest']]);
    }

    private function variant(): int
    {
        $product = DB::table('producto')->insertGetId(['nombre' => 'Producto prueba', 'sku_base' => 'P-'.Str::uuid(), 'activo' => true]);
        return DB::table('variante')->insertGetId(['producto_id' => $product, 'sku' => 'V-'.Str::uuid(), 'precio' => 50, 'activo' => true]);
    }

    public function test_interrupted_delivery_is_not_automatically_resent(): void
    {
        StorefrontTaskService::record('interrupted', 'confirmation_email', null, 'guest@example.com');
        $id = DB::table('storefront_tasks')->value('id');
        DB::table('storefront_tasks')->where('id', $id)->update(['status' => 'processing', 'started_at' => now()->subMinutes(11)]);
        StorefrontTaskService::recover();
        (new DeliverStorefrontTask($id))->handle();
        $this->assertDatabaseHas('storefront_tasks', ['id' => $id, 'status' => 'needs_review']);
        Mail::assertNothingSent();
    }

    public function test_tracking_is_persisted_in_both_views_and_guests_receive_a_notification(): void
    {
        $order = $this->order(null, 'procesando');
        DB::table('pago')->insert(['pedido_id' => $order->id, 'metodo' => 'niubiz', 'estado' => 'completado', 'monto' => 100]);
        $service = app(UpdateOrderStatusService::class);
        $data = ['estado' => 'enviado', 'tracking_number' => 'TRACK-123', 'courier_name' => 'Courier prueba', 'estado_envio' => 'Enviado'];
        $service->execute($order, $data);
        $this->assertDatabaseHas('pedido', ['id' => $order->id, 'tracking_number' => 'TRACK-123']);
        $this->assertDatabaseHas('envio', ['pedido_id' => $order->id, 'tracking' => 'TRACK-123', 'proveedor' => 'Courier prueba']);
        $this->assertDatabaseHas('order_notification_outbox', ['pedido_id' => $order->id, 'destination' => 'guest@example.com']);
        $service->execute($order, $data);
        $this->assertDatabaseCount('order_notification_outbox', 1);
    }

    public function test_awarded_points_are_reversed_only_once_after_partial_and_full_refunds(): void
    {
        $user = Usuario::factory()->create(['loyalty_points' => 0, 'custom_fields'=>['store_consent'=>['loyalty_program'=>true]]]);
        $order = $this->order($user);
        OrderLoyaltyService::completed($order);
        OrderLoyaltyService::completed($order);
        $this->assertSame(10, (int) $user->fresh()->loyalty_points);
        DB::transaction(fn () => OrderLoyaltyService::partialRefund($order, 50));
        DB::transaction(fn () => OrderLoyaltyService::partialRefund($order, 50));
        $this->assertSame(5, (int) $user->fresh()->loyalty_points);
        DB::transaction(fn () => OrderLoyaltyService::reversed($order));
        DB::transaction(fn () => OrderLoyaltyService::reversed($order));
        $this->assertSame(0, (int) $user->fresh()->loyalty_points);
    }

    public function test_an_approved_payment_cannot_be_reclassified_as_declined(): void
    {
        $order = $this->order();
        $id = DB::table('payment_reconciliations')->insertGetId(['pedido_id' => $order->id, 'purchase_number' => '000000101',
            'status' => 'approved', 'amount' => 100, 'reference_hash' => hash('sha256', 'token'), 'created_at' => now()->subMinutes(10), 'updated_at' => now()]);
        $this->expectException(ValidationException::class);
        app(PaymentReconciliationService::class)->resolve($id, ['result' => 'declined', 'amount' => 100, 'currency' => 'PEN', 'provider_reference' => 'REF', 'evidence' => 'test'], 1);
    }

    public function test_declined_quotes_get_a_new_purchase_number_and_uncertain_payments_block_another_charge(): void
    {
        $order = $this->order(null, 'pendiente'); $variant = $this->variant();
        $cart = [['id' => DB::table('variante')->where('id', $variant)->value('producto_id'), 'variante_id' => $variant, 'cantidad' => 2, 'precio' => 50]];
        $service = \Mockery::mock(\App\Services\Checkout\CheckoutService::class);
        $service->shouldReceive('validateAndCalculateTotal')->twice()->andReturn(['total' => 100, 'totalConDescuento' => 112,
            'descuentoMonto' => 0, 'puntosUsados' => 0, 'couponId' => null, 'cart' => $cart]);
        $service->shouldReceive('reserveStock')->twice(); $service->shouldReceive('createPendingOrder')->twice()->andReturn($order);
        $this->app->instance(\App\Services\Checkout\CheckoutService::class, $service);
        config(['services.niubiz.env' => 'sandbox', 'services.shippo.key' => null]);
        Http::fake(['*/api.security/*' => Http::response('security-fixture'), '*/api.ecommerce/*' => Http::response(['sessionKey' => 'session-fixture'])]);
        $payload = ['email' => 'guest@example.com', 'facturacion' => ['comprobante' => 'Ticket'], 'deliveryType' => 'domicilio',
            'shippingAddress' => ['nombres' => 'Ana', 'apellidos' => 'Prueba', 'celular' => '987654321', 'doc' => '12345678', 'direccion' => 'Av. Prueba 123', 'distrito' => 'Ate']];
        $first = $this->withSession(['cart' => $cart, 'checkout_pedido' => $order->codigo])->postJson('/api/checkout/niubiz/session', $payload)->assertOk();
        $attempt = DB::table('payment_reconciliations')->where('purchase_number',$first->json('purchaseNumber'))->value('id');
        $this->assertDatabaseHas('payment_reconciliations',['id'=>$attempt,'status'=>'prepared']);
        DB::table('payment_reconciliations')->where('id',$attempt)->update(['status'=>'declined','reference_hash'=>hash('sha256','old-token')]);
        $second = $this->postJson('/api/checkout/niubiz/session', $payload)->assertOk();
        $this->assertNotSame($first->json('purchaseNumber'), $second->json('purchaseNumber'));
        Http::assertSentCount(4);
        DB::table('payment_reconciliations')->where('id', $attempt)->update(['status' => 'needs_review']);
        $this->postJson('/api/checkout/niubiz/session', $payload)->assertStatus(409);
        Http::assertSentCount(4);
    }

    public function test_operations_and_settings_require_staff_and_render_for_an_admin(): void
    {
        $this->getJson('/admin/tienda/operaciones')->assertUnauthorized();
        $admin = Usuario::factory()->create();
        $role = DB::table('rol')->where('nombre', 'admin')->value('id') ?: DB::table('rol')->insertGetId(['nombre' => 'admin']);
        DB::table('usuario_rol')->insert(['usuario_id' => $admin->id, 'rol_id' => $role]);
        $this->actingAs($admin, 'admin')->get('/admin/tienda/operaciones')->assertOk();
        $this->get('/admin/tienda/configuracion')->assertOk();
        $this->get('/admin/reviews')->assertOk();

        $pagesPayload = [
            'nosotros' => [['heading' => 'Quiénes somos', 'body' => '<p>KIMORA Ferretería</p>']],
            'trabaja-con-nosotros' => [['heading' => 'Talento', 'body' => '<p>Postula</p>']],
            'terminos' => [['heading' => 'Términos', 'body' => '<p>Condiciones</p>']],
            'privacidad' => [['heading' => 'Privacidad', 'body' => '<p>Protección</p>']],
            'ayuda' => [['heading' => 'Ayuda', 'body' => '<p>Soporte</p>']],
            'devoluciones' => [['heading' => 'Devoluciones', 'body' => '<p>Garantía</p>']],
            'faq' => [['heading' => 'FAQ', 'body' => '<p>Preguntas</p>']],
        ];

        $this->post('/admin/tienda/configuracion', [
            'business_legal_name' => 'INVERSIONES KIMORA E.I.R.L.',
            'business_trade_name' => 'KIMORA Ferretería',
            'business_ruc' => '20547867352',
            'business_taxpayer_type' => 'Empresa Individual de Responsabilidad Limitada',
            'business_fiscal_address' => 'Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima, Lima, Perú',
            'business_taxpayer_status' => 'Activo',
            'business_taxpayer_condition' => 'Habido',
            'business_activities_start' => '21/10/2026',
            'email_contacto' => 'ventas@kimora.pe',
            'telefono_contacto' => '+51 986 784 384',
            'facebook_url' => 'https://www.facebook.com/inversioneskimora',
            'instagram_url' => 'https://www.instagram.com/inversioneskimora',
            'pickup_enabled' => true,
            'pickup_address' => 'Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima, Lima, Perú',
            'pickup_hours' => 'Lun - Sáb de 9:00 AM a 6:30 PM',
            'store_free_shipping_threshold' => 1000,
            'pages' => $pagesPayload,
        ])->assertRedirect();

        $this->assertSame('INVERSIONES KIMORA E.I.R.L.', \App\Models\ConfiguracionSitio::obtener('business_legal_name'));
        $this->assertSame('KIMORA Ferretería', \App\Models\ConfiguracionSitio::obtener('business_trade_name'));
        $this->assertSame('20547867352', \App\Models\ConfiguracionSitio::obtener('business_ruc'));
        $this->assertSame('1000.00', \App\Models\ConfiguracionSitio::obtener('envio_gratis_minimo'));
        $this->assertStringContainsString('RUC: 20547867352', (string) \App\Models\ConfiguracionSitio::obtener('business_identity'));
    }

    public function test_only_completed_buyers_can_publish_reviews(): void
    {
        $user = Usuario::factory()->create(); $order = $this->order($user);
        $variant = $this->variant(); $product = DB::table('variante')->where('id', $variant)->value('producto_id');
        DB::table('pedido_item')->insert(['pedido_id' => $order->id, 'variante_id' => $variant, 'cantidad' => 1, 'precio_unitario' => 50]);
        $this->assertFalse(ReviewController::eligible($product, $user->id));
        $order->update(['estado' => 'completado']);
        $this->assertTrue(ReviewController::eligible($product, $user->id));
        $this->assertFalse(ReviewController::eligible($product, Usuario::factory()->create()->id));
        $this->actingAs($user)->post('/producto/'.$product.'/resenas', ['calificacion' => 5, 'comentario' => 'Excelente producto de prueba'])->assertRedirect();
        $this->assertDatabaseHas('resenas', ['producto_id' => $product, 'usuario_id' => $user->id, 'aprobado' => false]);
    }

    public function test_pickup_requires_a_real_address_and_hours(): void
    {
        \App\Models\ConfiguracionSitio::establecer('pickup_enabled', '1');
        $this->assertSame([], PickupService::options());
        $this->expectException(ValidationException::class);
        PickupService::select(999);
    }

    public function test_order_confirmation_email_builds_mime_with_inline_logo_and_pdf(): void
    {
        $order = $this->order();
        $this->app->forgetInstance('mail.manager');
        Mail::clearResolvedInstances();
        config(['mail.default' => 'array']);

        (new \App\Jobs\SendOrderConfirmationJob($order->id, 'buyer@example.com'))->handle();

        $messages = Mail::mailer('array')->getSymfonyTransport()->messages();
        $this->assertCount(1, $messages);
        $raw = $messages[0]->toString();
        $this->assertStringContainsString('kimora-logo-mono@kimora.local', $raw);
        $this->assertStringContainsString('Resumen-'.$order->codigo.'.pdf', $raw);
    }
}
