<?php

namespace Tests\Feature;

use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MarketingRoutesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $role = Rol::firstOrCreate(['nombre' => 'admin'], ['descripcion' => 'Administrador']);
        foreach (['gestionar_ajustes', 'gestionar_cupones'] as $name) {
            $permission = Permiso::firstOrCreate(['nombre' => $name], ['descripcion' => 'Pruebas']);
            $role->permisos()->syncWithoutDetaching([$permission->id]);
        }
        $user = Usuario::factory()->create();
        $user->roles()->attach($role->id);
        $this->actingAs($user, 'admin');
    }

    public function test_banner_can_be_created_toggled_and_removed(): void
    {
        Storage::fake('public');

        $this->get('/admin/banners')->assertOk();
        $this->post('/admin/banners', [
            'titulo' => 'Oferta de prueba',
            'posicion' => 'hero',
            'imagen' => UploadedFile::fake()->image('banner.jpg'),
        ])->assertSessionHasNoErrors();

        $banner = DB::table('banners')->where('titulo', 'Oferta de prueba')->first();
        $this->assertNotNull($banner);
        $this->assertStringStartsWith('/storage/banners/', $banner->imagen_url);
        Storage::disk('public')->assertExists(substr($banner->imagen_url, strlen('/storage/')));

        $this->post('/admin/banners/'.$banner->id, ['activo' => '0'])->assertSessionHasNoErrors();
        $this->assertSame(0, (int) DB::table('banners')->where('id', $banner->id)->value('activo'));
        $this->delete('/admin/banners/'.$banner->id)->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('banners', ['id' => $banner->id]);
    }

    public function test_coupon_can_be_created_edited_and_removed(): void
    {
        $this->get('/admin/cupones')->assertOk();
        $this->post('/admin/cupones', [
            'codigo' => 'PRUEBA10', 'tipo' => 'porcentaje', 'valor' => 10,
        ])->assertSessionHasNoErrors();

        $couponId = DB::table('cupones')->where('codigo', 'PRUEBA10')->value('id');
        $this->assertNotNull($couponId);
        $this->put('/admin/cupones/'.$couponId, [
            'codigo' => 'PRUEBA20', 'tipo' => 'porcentaje', 'valor' => 20,
        ])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('cupones', ['id' => $couponId, 'codigo' => 'PRUEBA20']);
        $this->delete('/admin/cupones/'.$couponId)->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('cupones', ['id' => $couponId]);
    }
}
