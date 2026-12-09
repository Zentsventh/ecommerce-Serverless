<?php
namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\ConfiguracionSitio;
use App\Models\Producto;
use App\Models\Usuario;
use App\Services\Admin\Product\ProductManagementService;
use App\Services\Admin\Warehouse\InventoryAuditService;
use App\Services\Admin\Warehouse\ProductStockSummary;
use App\Services\Admin\Warehouse\WarehouseService;
use App\Services\Inventario\InventoryService;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class DatabaseHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp(); Queue::fake(); Http::preventStrayRequests(); config(['audit.enabled' => false, 'inertia.ssr.enabled' => false]);
    }

    private function fixture(int $stock = 10): array
    {
        $warehouse = DB::table('almacenes')->insertGetId(['nombre' => 'Principal', 'activo' => true]);
        ConfiguracionSitio::establecer('almacen_ecommerce_id', $warehouse);
        $product = DB::table('producto')->insertGetId(['nombre' => 'Producto', 'sku_base' => 'P-'.Str::uuid(), 'activo' => true]);
        $variant = DB::table('variante')->insertGetId(['producto_id' => $product, 'sku' => 'V-'.Str::uuid(), 'precio' => 20, 'precio_compra' => 3, 'stock' => $stock, 'activo' => true]);
        DB::table('stock_almacen')->insert(['variante_id' => $variant, 'almacen_id' => $warehouse, 'cantidad' => $stock]);
        return [$warehouse, $variant, $product];
    }

    private function user(): Usuario
    {
        return Usuario::create(['nombres' => 'Staff', 'apellidos' => 'Prueba', 'email' => Str::uuid().'@example.com', 'password_hash' => bcrypt('test-fixture')]);
    }

    public function test_product_stock_summary_uses_available_stock_and_configured_threshold(): void
    {
        [, , $product] = $this->fixture(10);
        $variantId = DB::table('variante')->where('producto_id', $product)->value('id');
        DB::table('variante')->where('id', $variantId)->update([
            'stock_minimo' => 5,
            'stock_seguridad' => 8,
            'stock_maximo' => 100,
        ]);
        DB::table('reservas_stock')->insert([
            'session_id' => 'stock-summary-test',
            'variante_id' => $variantId,
            'cantidad' => 4,
            'expires_at' => now()->addMinutes(10),
        ]);

        $summary = ProductStockSummary::attach(Producto::query()->whereKey($product))->firstOrFail();

        $this->assertSame(10, (int) $summary->stock_fisico);
        $this->assertSame(4, (int) $summary->stock_reservado);
        $this->assertSame(6, (int) $summary->stock_disponible);
        $this->assertTrue(
            ProductStockSummary::filter(ProductStockSummary::attach(Producto::query()), 'stock_bajo')
                ->whereKey($product)
                ->exists()
        );
    }

    public function test_manual_adjustment_endpoint_uses_the_writer_and_records_an_actor(): void
    {
        [$warehouse, $variant] = $this->fixture(); $user = $this->user();
        $this->withoutMiddleware()->actingAs($user, 'admin')->from('/admin/inventario/movimientos')
            ->post('/admin/inventario/movimientos', ['variante_id' => $variant, 'almacen_id' => $warehouse, 'tipo' => 'salida', 'cantidad' => 2, 'motivo' => 'Conteo verificado', 'operation_key' => (string) Str::uuid()])
            ->assertRedirect('/admin/inventario/movimientos')->assertSessionHas('success');
        $this->assertDatabaseHas('stock_almacen', ['variante_id' => $variant, 'cantidad' => 8]);
        $this->assertDatabaseHas('operation_events', ['event' => 'inventory.movement', 'actor_id' => $user->id]);
    }

    public function test_shared_writer_rejects_consuming_other_customers_reservations_without_side_effects(): void
    {
        [$warehouse, $variant] = $this->fixture();
        DB::table('reservas_stock')->insert(['session_id' => 'other', 'variante_id' => $variant, 'cantidad' => 8, 'expires_at' => now()->addMinutes(5)]);
        try { app(InventoryService::class)->registrarMovimiento($variant, -6, 'ajuste', 'Merma'); $this->fail('Debe preservar reservas.'); }
        catch (ValidationException $e) { $this->assertArrayHasKey('cantidad', $e->errors()); }
        $this->assertDatabaseHas('stock_almacen', ['variante_id' => $variant, 'cantidad' => 10]);
        $this->assertDatabaseCount('inventario_movimientos', 0);
    }

    public function test_order_can_consume_its_reservation_and_still_preserves_other_orders(): void
    {
        [$warehouse, $variant] = $this->fixture();
        foreach (['own' => 6, 'other' => 4] as $session => $quantity) DB::table('reservas_stock')->insert(['session_id' => $session, 'variante_id' => $variant, 'cantidad' => $quantity, 'expires_at' => now()->addMinutes(5)]);
        app(InventoryService::class)->registrarMovimiento($variant, -6, 'salida', 'Pedido', operationKey: 'web:test', reservationSessionId: 'own');
        $this->assertDatabaseHas('stock_almacen', ['variante_id' => $variant, 'cantidad' => 4]);
    }

    public function test_retry_is_idempotent_and_cannot_reuse_a_key_with_another_quantity(): void
    {
        [$warehouse, $variant] = $this->fixture(); $writer = app(InventoryService::class);
        $first = $writer->registrarMovimiento($variant, 3, 'entrada', 'Recepción', operationKey: 'operation:test');
        $second = $writer->registrarMovimiento($variant, 3, 'entrada', 'Recepción', operationKey: 'operation:test');
        $this->assertSame($first->id, $second->id); $this->assertDatabaseHas('stock_almacen', ['variante_id' => $variant, 'cantidad' => 13]);
        $this->expectException(ValidationException::class);
        $writer->registrarMovimiento($variant, 4, 'entrada', 'Recepción', operationKey: 'operation:test');
    }

    public function test_database_rejects_two_canonical_payments_for_one_order(): void
    {
        $order = DB::table('pedido')->insertGetId(['codigo' => 'ORDER', 'subtotal' => 10, 'total' => 10, 'estado' => 'pendiente']);
        DB::table('pago')->insert(['pedido_id' => $order, 'monto' => 10, 'metodo' => 'test', 'estado' => 'pendiente']);
        $this->expectException(QueryException::class);
        DB::table('pago')->insert(['pedido_id' => $order, 'monto' => 10, 'metodo' => 'test', 'estado' => 'pendiente']);
    }

    public function test_category_cannot_be_reparented_below_its_descendant(): void
    {
        $parent = Categoria::create(['nombre' => 'Padre']); $child = Categoria::create(['nombre' => 'Hijo', 'categoria_padre_id' => $parent->id]);
        $this->expectException(ValidationException::class); $parent->update(['categoria_padre_id' => $child->id]);
    }

    public function test_journal_entries_cannot_be_deleted_even_through_query_builder(): void
    {
        [$warehouse, $variant] = $this->fixture();
        $movement = app(InventoryService::class)->registrarMovimiento($variant, 1, 'entrada', 'Recepción');
        $this->expectException(QueryException::class);
        DB::table('inventario_movimientos')->where('id', $movement->id)->delete();
    }

    public function test_database_allows_many_secondary_addresses_but_only_one_primary(): void
    {
        $user = $this->user();
        foreach ([false, false, true] as $principal) DB::table('direccion_usuario')->insert(['usuario_id' => $user->id, 'direccion' => 'Dirección de prueba', 'principal' => $principal]);
        $this->assertDatabaseCount('direccion_usuario', 3);
        $this->expectException(QueryException::class);
        DB::table('direccion_usuario')->insert(['usuario_id' => $user->id, 'direccion' => 'Otra dirección', 'principal' => true]);
    }

    public function test_inventory_pagination_keeps_totals_for_the_entire_result(): void
    {
        [$warehouse, $variant, $product] = $this->fixture();
        for ($i = 0; $i < 55; $i++) DB::table('variante')->insert(['producto_id' => $product, 'sku' => 'PAGE-'.$i, 'precio' => 1, 'stock' => 1, 'activo' => true]);
        $result = app(InventoryAuditService::class)->getDashboardData(['per_page' => 50]);
        $this->assertCount(50, $result['productos']->items()); $this->assertSame(56, $result['productos']->total());
        $this->assertEquals(65, $result['kpis']->stock_disponible);
    }

    public function test_inventory_charts_and_ranking_use_the_selected_period_closing_stock(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-06 12:00:00'));
        [$warehouse, $variant] = $this->fixture(10);
        foreach ([['2026-11-10 12:00:00', 5, 2, 7], ['2026-12-02 12:00:00', 3, 7, 10]] as [$date, $quantity, $before, $after]) {
            DB::table('inventario_movimientos')->insert([
                'variante_id' => $variant, 'almacen_id' => $warehouse, 'tipo' => 'entrada',
                'cantidad' => $quantity, 'stock_anterior' => $before, 'stock_nuevo' => $after,
                'costo_unitario' => 3, 'created_at' => $date, 'updated_at' => $date,
            ]);
        }

        foreach (['producto', 'categoria'] as $grouping) {
            $result = app(InventoryAuditService::class)->getDashboardData(['periodo' => 'mes_anterior', 'agrupacion' => $grouping]);
            $this->assertSame(2, $result['flowKpis']['inicial']['unidades']);
            $this->assertSame(5, $result['flowKpis']['entradas']['unidades']);
            $this->assertSame(7, $result['flowKpis']['existencias']['unidades']);
            $this->assertSame(7, $result['topItems'][0]['valor']);
            $this->assertSame(7, $result['comparativa'][0]['existencias']);
            $this->assertEquals(21, $result['comparativa'][0]['valor_final']);
            $this->assertSame(10, $result['stockAnalysis']['fisico']);
        }
        $this->withoutMiddleware()->actingAs($this->user(), 'admin')
            ->get('/admin/inventario?periodo=mes_anterior&agrupacion=producto')
            ->assertOk()->assertInertia(fn (\Inertia\Testing\AssertableInertia $page) => $page
                ->component('Admin/Inventario/Dashboard')
                ->where('filters.periodo', 'mes_anterior')
                ->where('flowKpis.existencias.unidades', 7)
                ->where('topItems.0.valor', 7)
                ->where('stockAnalysis.fisico', 10));
    }

    public function test_inventory_card_filters_use_available_stock_and_keep_summary_totals(): void
    {
        [, $normal, $product] = $this->fixture(10);
        DB::table('variante')->where('id', $normal)->update(['stock_minimo' => 2, 'stock_seguridad' => 2]);
        $low = DB::table('variante')->insertGetId(['producto_id' => $product, 'sku' => 'LOW-'.Str::uuid(), 'precio' => 1, 'stock' => 6, 'stock_minimo' => 3, 'stock_seguridad' => 6, 'activo' => true]);
        $reserved = DB::table('variante')->insertGetId(['producto_id' => $product, 'sku' => 'RES-'.Str::uuid(), 'precio' => 1, 'stock' => 4, 'activo' => true]);
        DB::table('reservas_stock')->insert(['session_id' => 'inventory-card-filters', 'variante_id' => $reserved, 'cantidad' => 4, 'expires_at' => now()->addMinutes(10)]);
        $service = app(InventoryAuditService::class);

        $result = $service->getDashboardData(['estado' => 'bajo']);
        $this->assertSame(['total' => 3, 'disponible' => 2, 'bajo' => 1, 'agotado' => 1], $result['cardCounts']);
        $this->assertSame(1, $result['productos']->total());
        $this->assertEquals($low, $result['productos']->items()[0]->id);
        $this->assertEquals(20, $result['kpis']->stock_disponible);
        $result = $service->getDashboardData(['estado' => 'agotado']);
        $this->assertEquals($reserved, $result['productos']->items()[0]->id);

        $this->withoutMiddleware()->actingAs($this->user(), 'admin')
            ->get('/admin/inventario?estado=bajo')
            ->assertOk()->assertInertia(fn (\Inertia\Testing\AssertableInertia $page) => $page
                ->where('filters.estado', 'bajo')->where('productos.total', 1)->where('cardCounts.agotado', 1));
    }

    public function test_kardex_can_be_filtered_to_a_single_variant(): void
    {
        [$warehouse, $first, $product] = $this->fixture();
        $second = DB::table('variante')->insertGetId(['producto_id' => $product, 'sku' => 'OTHER-'.Str::uuid(), 'precio' => 1, 'stock' => 1, 'activo' => true]);
        foreach ([$first, $second] as $variant) DB::table('inventario_movimientos')->insert([
            'variante_id' => $variant, 'almacen_id' => $warehouse, 'tipo' => 'entrada', 'cantidad' => 1,
            'stock_anterior' => 0, 'stock_nuevo' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->withoutMiddleware()->actingAs($this->user(), 'admin')
            ->get('/admin/inventario/movimientos?variante_id='.$first)
            ->assertOk()->assertInertia(fn (\Inertia\Testing\AssertableInertia $page) => $page
                ->where('movimientos.total', 1)->where('movimientos.data.0.variante_id', $first)
                ->where('selectedVariant.id', $first));
    }
}
