<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use App\Services\Payments\CulqiRefundService;
use Illuminate\Support\Str;
use Tests\TestCase;

class CulqiPaymentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        config([
            'audit.enabled' => false,
            'services.shippo.key' => null,
            'services.culqi.enabled' => true,
            'services.culqi.mode' => 'test',
            'services.culqi.card_enabled' => true,
            'services.culqi.yape_enabled' => false,
            'services.culqi.public_key' => 'pk_test_fixture123',
            'services.culqi.secret_key' => 'sk_test_fixture123',
            'services.culqi.api_url' => 'https://api.culqi.com/v2',
            'services.culqi.webhook_username' => 'webhook-user',
            'services.culqi.webhook_password' => 'webhook-password',
            'session.driver' => 'database',
        ]);
        session()->start();
    }

    public function test_culqi_checkout_preparation_is_sandbox_only_and_never_returns_the_secret_key(): void
    {
        [$product, $variant] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        Http::fake();

        $quote = $this->createQuote();

        $this->assertSame('test', $quote['mode']);
        $this->assertSame('pk_test_fixture123', $quote['publicKey']);
        $this->assertArrayNotHasKey('secretKey', $quote);
        $this->assertIsInt($quote['amount']);
        $this->assertStringStartsWith('CULQI-', $quote['purchaseNumber']);
        $this->assertDatabaseHas('payment_reconciliations', [
            'purchase_number' => $quote['purchaseNumber'],
            'provider' => 'culqi',
            'status' => 'prepared',
            'currency' => 'PEN',
            'payment_method' => 'card',
        ]);
        Http::assertNothingSent();
    }

    public function test_verified_charge_applies_the_order_once_and_rejects_duplicate_authorization(): void
    {
        [$product, $variant, $warehouse] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        $quote = $this->createQuote();
        $attemptRow = DB::table('payment_reconciliations')->where('purchase_number', $quote['purchaseNumber'])->first();
        $this->assertNotNull($attemptRow);
        $this->assertSame(hash('sha256', session()->getId()), $attemptRow->checkout_session_hash);
        $this->fakeSuccessfulCharge(200);

        $authorization = $this->postJson('/api/checkout/culqi/authorize', [
            'purchaseNumber' => $quote['purchaseNumber'],
            'paymentMethod' => 'card',
            'token' => 'tkn_test_fixture123',
            'deviceId' => '8019959c-fab1-49eb-bbbe-b846d308d8df',
        ])->assertOk()->json();

        $this->assertSame('approved', $authorization['status']);
        $this->assertStringContainsString('/checkout/culqi/success', $authorization['redirectUrl']);
        $attempt = DB::table('payment_reconciliations')->where('purchase_number', $quote['purchaseNumber'])->first();
        $this->assertSame('applied', $attempt->status);
        $this->assertSame('Pagado', DB::table('pedido')->where('id', $attempt->pedido_id)->value('estado'));
        $this->assertSame(2, (int) DB::table('stock_almacen')->where('almacen_id', $warehouse)->where('variante_id', $variant)->value('cantidad'));
        $this->assertDatabaseHas('transacciones_pago', ['pedido_id' => $attempt->pedido_id, 'pasarela' => 'culqi', 'estado' => 'exitoso']);
        $this->get($authorization['redirectUrl'])->assertOk();

        $this->postJson('/api/checkout/culqi/authorize', [
            'purchaseNumber' => $quote['purchaseNumber'],
            'paymentMethod' => 'card',
            'token' => 'tkn_test_fixture123',
            'deviceId' => '8019959c-fab1-49eb-bbbe-b846d308d8df',
        ])->assertOk()->assertJsonPath('status', 'approved');
        $this->assertSame(1, DB::table('inventario_movimientos')->count());
        Http::assertSentCount(2);
    }

    public function test_yape_sandbox_creates_a_culqi_order_and_applies_a_verified_yape_charge(): void
    {
        config(['services.culqi.yape_enabled' => true]);
        [$product, $variant] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        $chargeRequest = null;
        Http::fake(function (Request $request) use (&$chargeRequest) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/orders')) {
                return Http::response([
                    'id' => 'ord_test_yapefixture123AB', 'object' => 'order', 'state' => 'pending',
                ], 201);
            }
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/charges')) {
                $chargeRequest = $request->data();
                return Http::response([
                    'id' => 'chr_test_yapefixture123', 'object' => 'charge',
                ], 201);
            }
            if ($request->method() === 'GET' && str_ends_with($request->url(), '/charges/chr_test_yapefixture123')) {
                return Http::response([
                    'id' => 'chr_test_yapefixture123',
                    'object' => 'charge',
                    'amount' => $chargeRequest['amount'],
                    'currency_code' => 'PEN',
                    'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'],
                    'metadata' => $chargeRequest['metadata'],
                ], 200);
            }

            return Http::response([], 404);
        });

        $quote = $this->createQuote();
        $this->assertTrue($quote['methods']['yape']);
        $this->assertSame('ord_test_yapefixture123AB', $quote['orderId']);
        Http::assertSent(fn (Request $request) => $request->method() === 'POST'
            && str_ends_with($request->url(), '/orders')
            && $request['amount'] === $quote['amount']
            && $request['currency_code'] === 'PEN');

        $this->postJson('/api/checkout/culqi/authorize', [
            'purchaseNumber' => $quote['purchaseNumber'],
            'paymentMethod' => 'yape',
            'token' => 'ype_test_yapetoken123',
        ])->assertOk()->assertJsonPath('status', 'approved');

        $attempt = DB::table('payment_reconciliations')->where('purchase_number', $quote['purchaseNumber'])->firstOrFail();
        $this->assertSame('yape', $attempt->payment_method);
        $this->assertSame('applied', $attempt->status);
        $this->assertSame('ype_test_yapetoken123', $chargeRequest['source_id']);
        $this->assertArrayNotHasKey('antifraud_details', $chargeRequest);
    }

    public function test_culqi_three_ds_reuses_the_same_token_and_device_before_settlement(): void
    {
        [$product, $variant] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        $quote = $this->createQuote();
        $chargeRequests = 0;
        Http::fake(function (Request $request) use (&$chargeRequests) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/charges')) {
                $chargeRequests++;
                if ($chargeRequests === 1) return Http::response(['status' => 'requires_action'], 200);
                $data = $request->data();
                return Http::response([
                    'id' => 'chr_test_3dsfixture', 'object' => 'charge', 'amount' => $data['amount'],
                    'currency_code' => 'PEN', 'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'],
                    'metadata' => $data['metadata'],
                ], 201);
            }
            if ($request->method() === 'GET' && str_ends_with($request->url(), '/charges/chr_test_3dsfixture')) {
                $create = collect(Http::recorded())->first(fn (array $pair) => $pair[0]->method() === 'POST');
                $data = $create[0]->data();
                return Http::response([
                    'id' => 'chr_test_3dsfixture', 'object' => 'charge', 'amount' => $data['amount'],
                    'currency_code' => 'PEN', 'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'],
                    'metadata' => $data['metadata'],
                ], 200);
            }
            return Http::response([], 404);
        });

        $base = [
            'purchaseNumber' => $quote['purchaseNumber'],
            'paymentMethod' => 'card',
            'token' => 'tkn_test_fixture123',
            'deviceId' => '8019959c-fab1-49eb-bbbe-b846d308d8df',
        ];
        $this->postJson('/api/checkout/culqi/authorize', $base)->assertOk()->assertJsonPath('status', 'requires_action');
        $this->assertDatabaseHas('payment_reconciliations', ['purchase_number' => $quote['purchaseNumber'], 'status' => 'requires_action']);

        $this->postJson('/api/checkout/culqi/authorize', $base + ['threeDs' => [
            'eci' => '05', 'xid' => 'test-xid', 'cavv' => 'test-cavv', 'protocolVersion' => '2.1.0',
            'directoryServerTransactionId' => 'test-directory-id',
        ]])->assertOk()->assertJsonPath('status', 'approved');

        $this->assertSame(2, $chargeRequests);
        $this->assertDatabaseHas('payment_reconciliations', ['purchase_number' => $quote['purchaseNumber'], 'status' => 'applied']);
    }

    public function test_provider_amount_mismatch_stays_in_review_and_cannot_be_charged_again(): void
    {
        [$product, $variant] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        $quote = $this->createQuote();
        $posts = 0;
        Http::fake(function (Request $request) use (&$posts, $quote) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/charges')) {
                $posts++;
                return Http::response([
                    'id' => 'chr_test_mismatch', 'object' => 'charge', 'amount' => $quote['amount'],
                    'currency_code' => 'PEN', 'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'],
                    'metadata' => ['purchase_number' => $quote['purchaseNumber']],
                ], 200);
            }

            if ($request->method() === 'GET' && str_ends_with($request->url(), '/charges/chr_test_mismatch')) {
                return Http::response([
                    'id' => 'chr_test_mismatch', 'object' => 'charge', 'amount' => $quote['amount'] + 1,
                    'currency_code' => 'PEN', 'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'],
                    'metadata' => ['purchase_number' => $quote['purchaseNumber']],
                ], 200);
            }

            return Http::response([], 404);
        });

        $payload = [
            'purchaseNumber' => $quote['purchaseNumber'], 'paymentMethod' => 'card', 'token' => 'tkn_test_fixture123',
            'deviceId' => '8019959c-fab1-49eb-bbbe-b846d308d8df',
        ];
        $this->postJson('/api/checkout/culqi/authorize', $payload)->assertStatus(409);
        $this->assertDatabaseHas('payment_reconciliations', ['purchase_number' => $quote['purchaseNumber'], 'status' => 'needs_review']);
        $this->assertDatabaseHas('pedido', [
            'id' => DB::table('payment_reconciliations')->where('purchase_number', $quote['purchaseNumber'])->value('pedido_id'),
            'estado' => 'Pendiente',
        ]);
        $this->postJson('/api/checkout/culqi/authorize', $payload)->assertStatus(409);
        $this->assertSame(1, $posts);
    }

    public function test_live_credentials_are_rejected_by_the_sandbox_checkout(): void
    {
        config([
            'services.culqi.public_key' => 'pk_live_fixture123',
            'services.culqi.secret_key' => 'sk_live_fixture123',
        ]);

        Http::fake();
        $this->postJson('/api/checkout/culqi/session', $this->checkoutPayload())
            ->assertStatus(503)
            ->assertJsonPath('code', 'gateway_unavailable');

        Http::assertNothingSent();
    }

    public function test_partial_refund_is_verified_and_keeps_inventory_unchanged(): void
    {
        [$product, $variant] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        $quote = $this->createQuote();
        Http::fake(function (Request $request) use ($quote) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/charges')) {
                return Http::response($request->data() + [
                    'id' => 'chr_test_fixture', 'object' => 'charge', 'state' => 'exitosa',
                    'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'], 'currency_code' => 'PEN',
                ], 201);
            }
            if ($request->method() === 'GET' && str_ends_with($request->url(), '/charges/chr_test_fixture')) {
                return Http::response($this->chargeBody($quote), 200);
            }
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/refunds')) {
                return Http::response([
                    'id' => 'ref_test_fixture123', 'object' => 'refund',
                    'charge_id' => 'chr_test_fixture', 'amount' => 2500, 'status' => 'completed',
                ], 201);
            }
            if ($request->method() === 'GET' && str_ends_with($request->url(), '/refunds/ref_test_fixture123')) {
                return Http::response([
                    'id' => 'ref_test_fixture123', 'object' => 'refund',
                    'charge_id' => 'chr_test_fixture', 'amount' => 2500, 'status' => 'completed',
                ], 200);
            }

            return Http::response([], 404);
        });

        $this->postJson('/api/checkout/culqi/authorize', [
            'purchaseNumber' => $quote['purchaseNumber'], 'paymentMethod' => 'card', 'token' => 'tkn_test_fixture123',
            'deviceId' => '8019959c-fab1-49eb-bbbe-b846d308d8df',
        ])->assertOk();

        $attempt = DB::table('payment_reconciliations')->where('purchase_number', $quote['purchaseNumber'])->firstOrFail();
        $order = \App\Models\Pedido::findOrFail($attempt->pedido_id);
        $actor = DB::table('usuario')->insertGetId([
            'nombres' => 'Admin', 'apellidos' => 'Prueba', 'email' => Str::uuid().'@example.test', 'password_hash' => 'test',
        ]);
        $result = app(CulqiRefundService::class)->refund($order, '25.00', 'solicitud_comprador', $actor);

        $this->assertTrue($result['success'], $result['message']);
        $this->assertDatabaseHas('refund_requests', [
            'pedido_id' => $order->id, 'amount' => '25.00', 'status' => 'confirmed', 'provider_reference' => 'ref_test_fixture123',
        ]);
        $this->assertDatabaseHas('pago', ['pedido_id' => $order->id, 'estado' => 'reembolso_parcial']);
        $this->assertSame(1, DB::table('inventario_movimientos')->count());
    }

    public function test_culqi_webhook_requires_basic_auth_and_duplicate_delivery_has_no_duplicate_effects(): void
    {
        [$product, $variant] = $this->productWithStock();
        $this->postJson('/cart/add', ['producto_id' => $product, 'variante_id' => $variant, 'cantidad' => 1])->assertOk();
        $quote = $this->createQuote();
        $chargeBody = $this->chargeBody($quote);
        Http::fake(function (Request $request) use ($chargeBody) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/charges')) {
                return Http::response($request->data() + [
                    'id' => 'chr_test_fixture', 'object' => 'charge', 'state' => 'exitosa',
                    'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'], 'currency_code' => 'PEN',
                ], 201);
            }
            if ($request->method() === 'GET' && str_ends_with($request->url(), '/charges/chr_test_fixture')) {
                return Http::response($chargeBody, 200);
            }
            return Http::response([], 404);
        });
        $this->postJson('/api/checkout/culqi/authorize', [
            'purchaseNumber' => $quote['purchaseNumber'], 'paymentMethod' => 'card', 'token' => 'tkn_test_fixture123',
            'deviceId' => '8019959c-fab1-49eb-bbbe-b846d308d8df',
        ])->assertOk();
        $event = ['id' => 'evt_sandbox_fixture', 'type' => 'charge.creation.succeeded', 'data' => ['object' => [
            'id' => 'chr_test_fixture', 'metadata' => ['purchase_number' => $quote['purchaseNumber']],
        ]]];

        $this->postJson('/api/webhooks/culqi', $event)->assertUnauthorized();
        $this->withBasicAuth('webhook-user', 'webhook-password')->postJson('/api/webhooks/culqi', $event)->assertOk();
        $this->withBasicAuth('webhook-user', 'webhook-password')->postJson('/api/webhooks/culqi', $event)
            ->assertOk()->assertJsonPath('duplicate', true);

        $this->assertDatabaseHas('webhook_logs', ['provider' => 'culqi', 'type' => 'charge.creation.succeeded', 'status' => 'processed']);
        $this->assertSame(1, DB::table('inventario_movimientos')->count());
        Http::assertSentCount(3);
    }

    private function productWithStock(): array
    {
        $warehouse = DB::table('almacenes')->insertGetId(['nombre' => 'Almacén de prueba', 'activo' => true]);
        \App\Models\ConfiguracionSitio::establecer('almacen_ecommerce_id', $warehouse);
        $product = DB::table('producto')->insertGetId(['nombre' => 'Producto de prueba', 'sku_base' => 'P-'.Str::uuid(), 'activo' => true]);
        $variant = DB::table('variante')->insertGetId([
            'producto_id' => $product, 'sku' => 'V-'.Str::uuid(), 'precio' => 100, 'precio_compra' => 20,
            'activo' => true, 'stock' => 3, 'peso' => 1,
        ]);
        DB::table('stock_almacen')->insert(['almacen_id' => $warehouse, 'variante_id' => $variant, 'cantidad' => 3]);

        return [$product, $variant, $warehouse];
    }

    private function checkoutPayload(): array
    {
        return [
            'email' => 'buyer@example.test', 'deliveryType' => 'domicilio', 'facturacion' => ['comprobante' => 'Ticket'],
            'shippingAddress' => [
                'nombres' => 'Ana', 'apellidos' => 'Prueba', 'celular' => '987654321', 'doc' => '12345678',
                'direccion' => 'Av. Prueba 123', 'distrito' => 'Lima', 'guardarDireccion' => false,
            ],
        ];
    }

    private function createQuote(): array
    {
        $response = $this->postJson('/api/checkout/culqi/session', $this->checkoutPayload())->assertOk();
        $this->withCookie(config('session.cookie'), session()->getId());
        $this->withCredentials();

        return $response->json();
    }

    private function chargeBody(array $quote): array
    {
        return [
            'id' => 'chr_test_fixture', 'object' => 'charge', 'amount' => $quote['amount'], 'currency_code' => 'PEN',
            'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'],
            'metadata' => ['purchase_number' => $quote['purchaseNumber']],
        ];
    }

    private function fakeSuccessfulCharge(int $statusCode = 201): void
    {
        Http::fake(function (Request $request) use ($statusCode) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/charges')) {
                return Http::response($request->data() + [
                    'id' => 'chr_test_fixture', 'object' => 'charge',
                    'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'], 'currency_code' => 'PEN',
                ], $statusCode);
            }
            if ($request->method() === 'GET' && str_ends_with($request->url(), '/charges/chr_test_fixture')) {
                $previous = collect(Http::recorded())->first(fn (array $pair) => $pair[0]->method() === 'POST');
                return Http::response($previous[0]->data() + [
                    'id' => 'chr_test_fixture', 'object' => 'charge',
                    'outcome' => ['type' => 'venta_exitosa', 'code' => 'AUT0000'], 'currency_code' => 'PEN',
                ], 200);
            }
            return Http::response([], 404);
        });
    }
}
