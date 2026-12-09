<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CatalogTextMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_migration_repairs_only_exact_verified_labels_and_is_idempotent(): void
    {
        $category = DB::table('categoria')->insertGetId(['nombre' => 'Perforaci??n y Demolici??n', 'slug' => 'perforacion-y-demolicion']);
        $customCategory = DB::table('categoria')->insertGetId(['nombre' => 'Perforaci??n personalizada', 'slug' => 'otra-categoria']);
        $product = DB::table('producto')->insertGetId(['nombre' => 'Ejemplo', 'sku_base' => 'MIG-TEST']);
        $known = DB::table('producto_especificaciones')->insertGetId(['producto_id' => $product, 'clave' => 'Categor??a', 'valor' => 'Herramientas']);
        $unknown = DB::table('producto_especificaciones')->insertGetId(['producto_id' => $product, 'clave' => 'Dato ?? personalizado', 'valor' => 'Conservar']);

        $migration = require database_path('migrations/2026_12_05_000001_repair_verified_catalog_text.php');
        $migration->up();
        $migration->up();

        $this->assertDatabaseHas('categoria', ['id' => $category, 'nombre' => 'Perforación y Demolición']);
        $this->assertDatabaseHas('categoria', ['id' => $customCategory, 'nombre' => 'Perforaci??n personalizada']);
        $this->assertDatabaseHas('producto_especificaciones', ['id' => $known, 'clave' => 'Categoría']);
        $this->assertDatabaseHas('producto_especificaciones', ['id' => $unknown, 'clave' => 'Dato ?? personalizado']);
    }
}
