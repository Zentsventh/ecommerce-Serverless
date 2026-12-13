<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminExportScopeTest extends TestCase
{
    use RefreshDatabase;

    public function test_results_exports_honor_current_filters_and_all_exports_ignore_them(): void
    {
        $admin = Usuario::factory()->create();
        $admin->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        $this->actingAs($admin, 'admin');

        foreach (['Filtrado Uno', 'Otro Producto'] as $index => $name) {
            $productId = DB::table('producto')->insertGetId([
                'nombre' => $name,
                'sku_base' => 'EXP-'.$index,
                'activo' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            DB::table('variante')->insert([
                'producto_id' => $productId,
                'sku' => 'EXP-V-'.$index,
                'precio' => 10,
                'stock' => 12,
                'stock_minimo' => 5,
                'stock_seguridad' => 8,
                'stock_maximo' => 100,
                'activo' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $productsFiltered = $this->get('/admin/products/exportar?scope=resultados&search=Filtrado')
            ->assertOk()->streamedContent();
        $productsAll = $this->get('/admin/products/exportar?scope=todo&search=Filtrado')
            ->assertOk()->streamedContent();
        $this->assertStringContainsString('Filtrado Uno', $productsFiltered);
        $this->assertStringNotContainsString('Otro Producto', $productsFiltered);
        $this->assertStringContainsString('Stock físico', $productsFiltered);
        $this->assertStringContainsString('Otro Producto', $productsAll);

        $customerFiltered = Usuario::factory()->create(['nombres' => 'Cliente Filtrado']);
        Usuario::factory()->create(['nombres' => 'Cliente Otro']);
        $customers = $this->get('/admin/clientes/exportar?scope=resultados&buscar=Filtrado')
            ->assertOk()->streamedContent();
        $this->assertStringContainsString('Cliente Filtrado', $customers);
        $this->assertStringNotContainsString('Cliente Otro', $customers);

        DB::table('pedido')->insert([
            ['codigo' => 'PED-FILTRADO', 'usuario_id' => $customerFiltered->id, 'subtotal' => 20, 'total' => 20, 'estado' => 'pagado', 'created_at' => now(), 'updated_at' => now()],
            ['codigo' => 'PED-OTRO', 'usuario_id' => $customerFiltered->id, 'subtotal' => 20, 'total' => 20, 'estado' => 'pendiente', 'created_at' => now(), 'updated_at' => now()],
        ]);
        $ordersFiltered = $this->get('/admin/pedidos/exportar?scope=resultados&estado=pagado')
            ->assertOk()->streamedContent();
        $ordersAll = $this->get('/admin/pedidos/exportar?scope=todo&estado=pagado')
            ->assertOk()->streamedContent();
        $this->assertStringContainsString('PED-FILTRADO', $ordersFiltered);
        $this->assertStringNotContainsString('PED-OTRO', $ordersFiltered);
        $this->assertStringContainsString('PED-OTRO', $ordersAll);
    }
}
