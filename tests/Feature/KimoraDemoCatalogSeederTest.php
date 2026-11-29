<?php

namespace Tests\Feature;

use Database\Seeders\KimoraDemoCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class KimoraDemoCatalogSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_catalog_can_be_seeded_twice_without_duplicating_stock(): void
    {
        $this->seed(KimoraDemoCatalogSeeder::class);
        $this->seed(KimoraDemoCatalogSeeder::class);

        $this->assertSame(8, DB::table('producto')->where('sku_base', 'like', 'DEMO-KIM-%')->count());
        $this->assertSame(8, DB::table('inventario_movimientos')->where('operation_key', 'like', 'demo-kimora-opening:%')->count());
        $this->assertSame(63, (int) DB::table('variante')->where('sku', 'like', 'DEMO-KIM-%')->sum('stock'));
    }
}
