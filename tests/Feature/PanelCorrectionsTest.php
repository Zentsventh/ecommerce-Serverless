<?php

namespace Tests\Feature;

use App\Models\Pedido;
use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use App\Services\Analytics\AnalyticsService;
use App\Services\Admin\Product\ProductManagementService;
use App\Services\Orders\RefundOrderService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class PanelCorrectionsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): Usuario
    {
        $user = Usuario::factory()->create();
        $user->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        return $user;
    }

    public function test_reports_include_pos_and_exclude_guest_orders_from_customer_retention(): void
    {
        $this->travelTo(now()->setDate(2026, 3, 31)->startOfDay());
        $customer = Usuario::factory()->create();
        $orderIds = [];
        foreach ([[$customer->id, 100], [null, 200], [null, 300]] as $index => [$id, $total]) {
            DB::table('pedido')->insert(['codigo' => 'TEST-'.$index, 'usuario_id' => $id, 'subtotal' => $total, 'total' => $total, 'estado' => 'pagado', 'created_at' => now(), 'updated_at' => now()]);
            $orderIds[] = DB::table('pedido')->where('codigo', 'TEST-'.$index)->value('id');
        }
        DB::table('ventas_pos')->insert(['codigo_ticket' => 'TEST-POS', 'subtotal' => 50, 'total' => 50, 'tipo_comprobante' => 'ticket', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('refund_requests')->insert([
            'pedido_id' => $orderIds[0],
            'request_key' => (string) Str::uuid(),
            'amount' => 25,
            'status' => 'confirmed',
            'requested_by' => $customer->id,
        ]);
        $metrics = app(AnalyticsService::class)->getDashboardMetrics();
        $this->assertSame(650.0, $metrics['kpis']['ingresosBrutos']);
        $this->assertSame(25.0, $metrics['kpis']['reembolsosConfirmados']);
        $this->assertSame(625.0, $metrics['kpis']['ventasNetas']);
        $this->assertSame(650.0, $metrics['chartVentas'][5]['total']);
        $this->assertCount(6, array_unique(array_column($metrics['chartVentas'], 'mes')));
        $this->assertEquals(0, $metrics['retention']['repeatRate']);
        $this->assertEquals(100, $metrics['retention']['clv']);
    }

    public function test_product_cost_is_saved_and_product_pagination_is_validated(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin, 'admin');
        $brand = DB::table('marca')->insertGetId(['nombre' => 'Marca']);
        $product = app(ProductManagementService::class)->createProduct(['nombre' => 'Producto', 'marca_id' => $brand, 'precio' => 12, 'precio_compra' => 4.25, 'stock' => 0], $admin->id);
        $this->assertDatabaseHas('variante', ['producto_id' => $product->id, 'precio_compra' => 4.25]);

        $this->get('/admin/products?per_page=20')->assertOk()->assertInertia(fn ($page) => $page
            ->where('productos.per_page', 20)
            ->where('filters.per_page', '20'));
        $this->get('/admin/products?per_page=15')->assertSessionHasErrors('per_page');
        $this->get('/admin/products?sort=columna_inexistente')->assertSessionHasErrors('sort');
    }

    public function test_search_works_without_the_removed_dashboard_permission(): void
    {
        $user = Usuario::factory()->create();
        $role = Rol::firstOrCreate(['nombre' => 'buscador']);
        $role->permisos()->attach(Permiso::firstOrCreate(['nombre' => 'ver_usuarios']));
        $user->roles()->attach($role);
        $customer = Usuario::factory()->create(['nombres' => 'ZetaUnico']);
        $this->actingAs($user, 'admin')->getJson('/admin/buscar?q=ZetaUnico')->assertOk()->assertJsonPath('usuarios.0.id', $customer->id)->assertJsonCount(0, 'productos');
    }

    public function test_role_assignment_is_limited_to_existing_staff_and_preserves_other_roles(): void
    {
        $admin = $this->admin();
        $staff = Usuario::factory()->create();
        $base = Rol::firstOrCreate(['nombre' => 'empleado']);
        $extra = Rol::firstOrCreate(['nombre' => 'acceso_extra']);
        $staff->roles()->attach($base);
        $customer = Usuario::factory()->create();
        $this->actingAs($admin, 'admin')->post('/admin/roles/'.$extra->id.'/asignaciones', ['user_id' => $staff->id, 'assigned' => true])->assertSessionHasNoErrors();
        $this->assertTrue($staff->roles()->whereKey($base->id)->exists());
        $this->assertTrue($staff->roles()->whereKey($extra->id)->exists());
        $this->post('/admin/roles/'.$extra->id.'/asignaciones', ['user_id' => $customer->id, 'assigned' => true])->assertNotFound();
        $this->post('/admin/roles/'.$base->id.'/asignaciones', ['user_id' => $staff->id, 'assigned' => false])->assertSessionHasNoErrors();
        $this->post('/admin/roles/'.$extra->id.'/asignaciones', ['user_id' => $staff->id, 'assigned' => false])->assertSessionHasErrors('user_id');
        $adminRole = Rol::where('nombre', 'admin')->firstOrFail();
        $this->post('/admin/roles/'.$adminRole->id.'/asignaciones', ['user_id' => $staff->id, 'assigned' => true])->assertForbidden();
        $this->actingAs($staff, 'admin')->post('/admin/roles/'.$extra->id.'/asignaciones', ['user_id' => $staff->id, 'assigned' => true])->assertForbidden();
    }

    public function test_role_editor_filters_obsolete_permissions_without_revoking_existing_ones(): void
    {
        $admin = $this->admin();
        $role = Rol::firstOrCreate(['nombre' => 'editor_prueba'], ['descripcion' => 'Editor']);
        $legacy = Permiso::firstOrCreate(['nombre' => 'gestionar_cupones']);
        $current = Permiso::firstOrCreate(['nombre' => 'ver_productos']);
        $role->permisos()->attach([$legacy->id, $current->id]);
        $this->actingAs($admin, 'admin')->get('/admin/roles/'.$role->id.'/edit')->assertOk()
            ->assertInertia(fn ($page) => $page->component('Admin/Roles/Edit')->where('rol.permisos.0.nombre', 'ver_productos'));
        $this->put('/admin/roles/'.$role->id, ['nombre' => $role->nombre, 'descripcion' => 'Editor', 'permisos' => []])->assertSessionHasNoErrors();
        $this->assertTrue($role->permisos()->whereKey($legacy->id)->exists());
        $this->assertFalse($role->permisos()->whereKey($current->id)->exists());
    }

    public function test_ticket_shows_the_saved_tax_rate_and_discount(): void
    {
        $admin = $this->admin();
        $id = DB::table('ventas_pos')->insertGetId(['codigo_ticket' => 'TEST-TICKET', 'cajero_id' => $admin->id, 'subtotal' => 90, 'igv' => 9, 'descuento' => 10, 'total' => 99, 'tipo_comprobante' => 'ticket', 'invoice_snapshot' => json_encode(['igv_porcentaje' => 10])]);
        $this->actingAs($admin, 'admin')->get('/admin/pos/ticket/'.$id)->assertOk()->assertSee('IGV (10%)')->assertSee('DESCUENTO:');
    }

    public function test_refund_confirmation_rejects_a_difference_of_one_cent(): void
    {
        $admin = $this->admin();
        $order = Pedido::factory()->create();
        $id = DB::table('refund_requests')->insertGetId(['pedido_id' => $order->id, 'request_key' => (string) Str::uuid(), 'amount' => 10, 'status' => 'pending', 'requested_by' => $admin->id]);
        try {
            app(RefundOrderService::class)->confirmRequest($order, $id, ['amount' => 10.01, 'provider_reference' => 'ref', 'evidence' => 'evidence'], $admin->id);
            $this->fail('The amount must match exactly.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('amount', $exception->errors());
        }
        $this->assertDatabaseHas('refund_requests', ['id' => $id, 'status' => 'pending']);
    }
}
