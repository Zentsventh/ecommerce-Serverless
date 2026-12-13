<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Services\Catalog\CatalogQueryService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CatalogSearchAggregationTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Only the disposable GitHub Actions service is permitted. Never run any
        // migrations, DROP, TRUNCATE, or destructive cleanup in this test.
        if (getenv('GITHUB_ACTIONS') !== 'true'
            || config('database.default') !== 'mysql'
            || config('database.connections.mysql.host') !== '127.0.0.1'
            || config('database.connections.mysql.database') !== 'ferreteria_test') {
            throw new \RuntimeException('This fixture only runs against the disposable GitHub Actions service.');
        }
        $this->assertStringStartsWith('8.0.21', DB::selectOne('SELECT VERSION() AS version')->version);
        $this->assertStringContainsString('ONLY_FULL_GROUP_BY', DB::selectOne('SELECT @@SESSION.sql_mode AS mode')->mode);

        $schema = [
            'CREATE TABLE marca (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(255), deleted_at TIMESTAMP NULL)',
            'CREATE TABLE categoria (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(255), slug VARCHAR(255), activa BOOLEAN, categoria_padre_id BIGINT UNSIGNED NULL, orden INT DEFAULT 0, deleted_at TIMESTAMP NULL)',
            'CREATE TABLE producto (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(255), descripcion TEXT NULL, sku_base VARCHAR(255), marca_id BIGINT UNSIGNED, activo BOOLEAN, retiro_tienda BOOLEAN DEFAULT 0, envio_domicilio BOOLEAN DEFAULT 1, deleted_at TIMESTAMP NULL, created_at TIMESTAMP NULL)',
            'CREATE TABLE producto_categoria (producto_id BIGINT UNSIGNED, categoria_id BIGINT UNSIGNED)',
            'CREATE TABLE producto_especificaciones (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, producto_id BIGINT UNSIGNED, clave VARCHAR(255), valor VARCHAR(255))',
            'CREATE TABLE variante (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, producto_id BIGINT UNSIGNED, activo BOOLEAN, precio DECIMAL(12,2), deleted_at TIMESTAMP NULL)',
            'CREATE TABLE producto_imagen (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, producto_id BIGINT UNSIGNED, orden INT DEFAULT 0)',
            'CREATE TABLE stock_almacen (variante_id BIGINT UNSIGNED, almacen_id BIGINT UNSIGNED, cantidad INT)',
            'CREATE TABLE reservas_stock (variante_id BIGINT UNSIGNED, cantidad INT, expires_at DATETIME, session_id VARCHAR(255))',
            'CREATE TABLE configuracion_sitio (clave VARCHAR(255), valor TEXT NULL)',
            'CREATE TABLE banners (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, activo BOOLEAN, posicion VARCHAR(255), fecha_inicio DATETIME NULL, fecha_fin DATETIME NULL, orden INT DEFAULT 0)',
        ];
        foreach ($schema as $sql) {
            DB::statement($sql);
        }
    }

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
