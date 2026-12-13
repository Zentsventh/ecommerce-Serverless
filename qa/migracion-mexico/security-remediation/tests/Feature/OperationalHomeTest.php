<?php

namespace Tests\Feature;

use App\Models\Pedido;
use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use App\Services\Admin\Product\ProductManagementService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class OperationalHomeTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_metrics_match_the_linked_lists(): void
    {
        $admin = Usuario::factory()->create();
        $admin->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        $brand = DB::table('marca')->insertGetId(['nombre' => 'Marca']);
        foreach ([0, 3, 6] as $stock) {
            $product = app(ProductManagementService::class)->createProduct(['nombre' => 'Producto '.$stock, 'marca_id' => $brand, 'precio' => 12, 'stock' => 0], $admin->id);
            DB::table('variante')->where('producto_id', $product->id)->update(['stock' => $stock]);
        }
        Pedido::factory()->create(['estado' => 'Pendiente']);
        Pedido::factory()->create(['estado' => 'pagado']);
        Pedido::factory()->create(['estado' => 'procesando']);
        $this->actingAs($admin, 'admin');

        $this->get('/admin')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Inicio')
            ->where('summary.pendientes', 1)->where('summary.pagados', 1)->where('summary.preparacion', 1)
            ->where('summary.stock_bajo', 2)->where('summary.agotados', 1));
        $this->get('/admin/products?estado=stock_bajo')->assertOk()->assertInertia(fn ($page) => $page->where('productos.total', 2));
        $this->get('/admin/products?estado=agotados')->assertOk()->assertInertia(fn ($page) => $page->where('productos.total', 1));
        $this->get('/admin/pedidos?estado=pendiente')->assertOk()->assertInertia(fn ($page) => $page
            ->where('pedidos.total', 1)->where('statusCounts.pendiente', 1)->where('statusCounts.todos', 3));
    }

    public function test_status_counts_only_select_grouped_and_aggregate_columns(): void
    {
        Pedido::factory()->create(['estado' => 'pendiente']);
        $queries = [];
        DB::listen(function ($query) use (&$queries) { $queries[] = $query->sql; });
        $counts = app(\App\Services\Orders\OrderQueryService::class)->getStatusCounts([]);
        $grouped = collect($queries)->first(fn ($sql) => str_contains(strtolower($sql), 'group by'));

        $this->assertSame(1, $counts['pendiente']);
        $this->assertNotNull($grouped);
        $this->assertStringNotContainsString('"id"', $grouped);
        $this->assertStringNotContainsString('"codigo"', $grouped);
        $this->assertStringContainsString('LOWER(estado)', $grouped);
        $this->assertStringContainsString('COUNT(*)', $grouped);
    }

    public function test_home_respects_permissions_and_status_counts_respect_other_filters(): void
    {
        $staff = Usuario::factory()->create();
        $role = Rol::firstOrCreate(['nombre' => 'seguimiento_pedidos']);
        $role->permisos()->attach(Permiso::firstOrCreate(['nombre' => 'ver_pedidos']));
        $staff->roles()->attach($role);
        Pedido::factory()->create(['codigo' => 'ENCONTRAR-A', 'estado' => 'Pendiente']);
        Pedido::factory()->create(['codigo' => 'ENCONTRAR-B', 'estado' => 'pagado']);
        Pedido::factory()->create(['codigo' => 'OTRO-C', 'estado' => 'pendiente']);
        $this->actingAs($staff, 'admin');
        $this->get('/admin')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Inicio')
            ->where('summary.pendientes', 2)->missing('summary.stock_bajo')->missing('summary.agotados'));
        $this->get('/admin/products')->assertForbidden();
        $this->get('/admin/pedidos?search=ENCONTRAR&estado=pagado')->assertOk()->assertInertia(fn ($page) => $page
            ->where('pedidos.total', 1)->where('statusCounts.todos', 2)->where('statusCounts.pendiente', 1)->where('statusCounts.pagado', 1));
    }
}
