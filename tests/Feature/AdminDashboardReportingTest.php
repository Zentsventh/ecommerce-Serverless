<?php

namespace Tests\Feature;

use App\Services\Admin\Dashboard\AnalyticsService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AdminDashboardReportingTest extends TestCase
{
    public function test_low_stock_uses_configured_thresholds_and_excludes_healthy_or_archived_products(): void
    {
        Schema::create('producto', function (Blueprint $t) {
            $t->id(); $t->string('nombre'); $t->boolean('activo'); $t->integer('marca_id')->nullable(); $t->softDeletes();
        });
        Schema::create('variante', function (Blueprint $t) {
            $t->id(); $t->integer('producto_id'); $t->integer('stock'); $t->integer('stock_minimo'); $t->softDeletes();
        });
        Schema::create('producto_imagen', function (Blueprint $t) {
            $t->id(); $t->integer('producto_id'); $t->integer('orden');
        });
        foreach ([1 => ['Bajo', true], 2 => ['Saludable', true], 3 => ['Archivado', false]] as $id => [$name, $active]) {
            DB::table('producto')->insert(['id' => $id, 'nombre' => $name, 'activo' => $active]);
        }
        DB::table('variante')->insert([
            ['producto_id' => 1, 'stock' => 8, 'stock_minimo' => 10, 'deleted_at' => null],
            ['producto_id' => 1, 'stock' => 999, 'stock_minimo' => 5, 'deleted_at' => now()],
            ['producto_id' => 2, 'stock' => 50, 'stock_minimo' => 5, 'deleted_at' => null],
            ['producto_id' => 3, 'stock' => 0, 'stock_minimo' => 5, 'deleted_at' => null],
        ]);
        $rows = app(AnalyticsService::class)->getLowStock();
        $this->assertSame([1], array_column($rows, 'id'));
        $this->assertSame(8, $rows[0]['stock']);
    }

    public function test_product_ranking_includes_all_variants_and_separates_equal_names(): void
    {
        Schema::create('producto', function (Blueprint $t) {
            $t->id();
            $t->string('nombre');
        });
        Schema::create('variante', function (Blueprint $t) {
            $t->id();
            $t->integer('producto_id');
        });
        Schema::create('ventas_pos', function (Blueprint $t) {
            $t->id();
            $t->timestamps();
        });
        Schema::create('pedido', function (Blueprint $t) {
            $t->id();
            $t->string('estado');
            $t->timestamps();
        });
        foreach (['venta_pos_items' => 'venta_pos_id', 'pedido_item' => 'pedido_id'] as $table => $parent) {
            Schema::create($table, function (Blueprint $t) use ($parent) {
                $t->id();
                $t->integer($parent);
                $t->integer('variante_id');
                $t->integer('cantidad');
                $t->decimal('precio_unitario');
            });
        }
        DB::table('producto')->insert([['id' => 1, 'nombre' => 'Mismo nombre'], ['id' => 2, 'nombre' => 'Mismo nombre']]);
        DB::table('ventas_pos')->insert(['id' => 1, 'created_at' => now()]);
        DB::table('pedido')->insert(['id' => 1, 'estado' => 'completado', 'created_at' => now()]);
        for ($id = 1; $id <= 18; $id++) {
            DB::table('variante')->insert(['id' => $id, 'producto_id' => 1]);
            DB::table('venta_pos_items')->insert(['venta_pos_id' => 1, 'variante_id' => $id, 'cantidad' => 1, 'precio_unitario' => 10]);
        }
        DB::table('variante')->insert(['id' => 19, 'producto_id' => 2]);
        DB::table('venta_pos_items')->insert(['venta_pos_id' => 1, 'variante_id' => 19, 'cantidad' => 3, 'precio_unitario' => 10]);
        DB::table('pedido_item')->insert(['pedido_id' => 1, 'variante_id' => 19, 'cantidad' => 1, 'precio_unitario' => 10]);
        $ranking = app(AnalyticsService::class)->getTopProducts(now()->toDateString(), now()->toDateString());
        $this->assertCount(2, $ranking);
        $this->assertSame([1, 2], array_column($ranking, 'id'));
        $this->assertSame([18, 4], array_column($ranking, 'cantidad'));
        $this->assertEquals([180, 40], array_column($ranking, 'ingresos'));
    }

    public function test_export_templates_accept_dashboard_arrays(): void
    {
        $data = [
            'startDate' => '2026-10-01', 'endDate' => '2026-10-04',
            'ventasWeb' => 100, 'ventasPos' => 200, 'ventasTotal' => 300, 'costosTotal' => 60, 'gananciaNeta' => 240,
            'pedidosCount' => 1, 'logoBase64' => null, 'stockBajo' => [],
            'pedidos' => [['codigo' => 'PED-1', 'usuario_nombre' => 'Cliente Prueba', 'created_at' => now(), 'estado' => 'completado', 'total' => 100]],
            'topProductosVendidos' => [['nombre' => 'Producto Prueba', 'cantidad' => 2, 'ingresos' => 100]],
        ];
        foreach (['pdf.dashboard', 'exports.dashboard'] as $view) {
            $html = view($view, $data)->render();
            $this->assertStringContainsString('PED-1', $html);
            $this->assertStringContainsString('Cliente Prueba', $html);
            $this->assertStringContainsString('Producto Prueba', $html);
        }
    }
}
