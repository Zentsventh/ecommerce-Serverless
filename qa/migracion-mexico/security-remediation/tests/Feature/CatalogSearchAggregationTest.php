<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Services\Catalog\CatalogQueryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CatalogSearchAggregationTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_facets_do_not_inherit_relevance_order_and_results_keep_it(): void
    {
        $brand = DB::table('marca')->insertGetId(['nombre' => 'Marca de prueba']);
        $category = DB::table('categoria')->insertGetId(['nombre' => 'Herramientas', 'slug' => 'herramientas', 'activa' => true]);
        $exact = DB::table('producto')->insertGetId(['nombre' => 'taladro', 'sku_base' => 'T-'.Str::uuid(), 'marca_id' => $brand, 'activo' => true]);
        $partial = DB::table('producto')->insertGetId(['nombre' => 'taladro profesional', 'sku_base' => 'T-'.Str::uuid(), 'marca_id' => $brand, 'activo' => true]);
        DB::table('producto_categoria')->insert([
            ['producto_id' => $exact, 'categoria_id' => $category],
            ['producto_id' => $partial, 'categoria_id' => $category],
        ]);

        $queries = [];
        DB::listen(function ($event) use (&$queries): void {
            $queries[] = strtolower($event->sql);
        });

        $result = app(CatalogQueryService::class)->getCatalogData(['q' => 'taladro']);

        $this->assertSame([$exact, $partial], $result['productos']['data']->pluck('id')->all());
        $this->assertSame(2, $result['marcasDisponibles']->first()['count']);
        $facetQueries = array_values(array_filter($queries, fn ($sql) =>
            str_contains($sql, 'group by') && (str_contains($sql, 'marca_id') || str_contains($sql, 'producto_especificaciones'))
        ));
        $this->assertCount(2, $facetQueries);
        foreach ($facetQueries as $sql) {
            $this->assertStringNotContainsString('order by', $sql);
        }
    }
}
