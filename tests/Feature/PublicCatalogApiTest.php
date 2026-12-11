<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Producto;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class PublicCatalogApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_active_products_are_public(): void
    {
        $active = Producto::query()->create(['nombre' => 'Martillo de prueba', 'sku_base' => 'DEMO-ACTIVE', 'activo' => true]);
        $hidden = Producto::query()->create(['nombre' => 'Producto interno', 'sku_base' => 'DEMO-HIDDEN', 'activo' => false]);

        $this->getJson('/api/v1/products')->assertOk()->assertJsonFragment(['nombre' => 'Martillo de prueba'])
            ->assertDontSee('Producto interno')->assertDontSee('sku_base');
        $this->getJson('/api/v1/products/'.$active->id)->assertOk()->assertJsonMissingPath('sku_base');
        $this->getJson('/api/v1/products/'.$hidden->id)->assertNotFound();
    }

    public function test_category_and_search_responses_are_bounded(): void
    {
        $category = Categoria::query()->create(['nombre' => 'Herramientas']);
        $this->getJson('/api/v1/categories/'.$category->id)->assertOk()->assertJsonPath('nombre', 'Herramientas');
        $this->getJson('/api/v1/search?q=a')->assertUnprocessable();
        $this->getJson('/api/v1/search?q=martillo')->assertOk();
        $this->getJson('/api/v1/health')->assertOk()->assertJsonPath('status', 'ok');
    }
}
