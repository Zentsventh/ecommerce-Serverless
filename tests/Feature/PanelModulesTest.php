<?php

namespace Tests\Feature;

use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PanelModulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_open_the_eight_selected_modules_and_removed_modules_are_unavailable(): void
    {
        $admin = Usuario::factory()->create();
        $admin->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        $this->actingAs($admin, 'admin');

        $this->get('/admin')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Inicio'));
        foreach (['analiticas', 'products', 'inventario', 'pedidos', 'pos', 'clientes', 'roles', 'inbox', 'manuales', 'trabajadores'] as $module) {
            $this->get('/admin/'.$module)->assertOk();
        }
        foreach (['categorias', 'marcas', 'reviews', 'cupones', 'promociones', 'banners', 'zonas', 'metodos-pago', 'ajustes', 'audit-logs', 'feature-flags', 'tienda/operaciones', 'chatbot/conocimiento'] as $module) {
            $this->get('/admin/'.$module)->assertNotFound();
        }
    }

    public function test_staff_lands_on_a_selected_module_they_can_access(): void
    {
        $user = Usuario::factory()->create();
        $role = Rol::firstOrCreate(['nombre' => 'panel_test']);
        $role->permisos()->attach(Permiso::firstOrCreate(['nombre' => 'ver_usuarios']));
        $user->roles()->attach($role);
        $this->actingAs($user, 'admin')->get('/admin')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Inicio')->missing('summary.stock_bajo'));
    }
}
