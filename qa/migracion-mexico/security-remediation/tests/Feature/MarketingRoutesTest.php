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

    public function test_banner_admin_routes_are_retired(): void
    {
        $this->get('/admin/banners')->assertNotFound();
        $this->post('/admin/banners', [])->assertNotFound();
        $this->delete('/admin/banners/1')->assertNotFound();
    }

    public function test_coupon_admin_routes_are_retired(): void
    {
        $this->get('/admin/cupones')->assertNotFound();
        $this->post('/admin/cupones', [])->assertNotFound();
        $this->put('/admin/cupones/1', [])->assertNotFound();
        $this->delete('/admin/cupones/1')->assertNotFound();
    }

}
