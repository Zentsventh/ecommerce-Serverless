<?php

namespace Tests\Feature;

use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffRoleAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    private function worker(string $role, array $permissions = []): Usuario
    {
        $user = Usuario::factory()->create();
        $rol = Rol::firstOrCreate(['nombre' => $role], ['descripcion' => 'Prueba']);
        foreach ($permissions as $name) {
            $permission = Permiso::firstOrCreate(['nombre' => $name], ['descripcion' => 'Prueba']);
            $rol->permisos()->syncWithoutDetaching([$permission->id]);
        }
        $user->roles()->attach($rol);
        return $user;
    }

    public function test_customer_permissions_do_not_grant_staff_or_role_access(): void
    {
        $actor = $this->worker('editor', ['ver_usuarios', 'editar_usuario', 'usuarios.gestionar', 'ver_dashboard']);
        $target = $this->worker('almacen');
        $this->actingAs($actor, 'admin');
        $this->get('/admin')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Inicio')->missing('costosTotal')->missing('gananciaNeta')->missing('summary.stock_bajo'));
        $this->get('/admin/trabajadores')->assertForbidden();
        $this->get('/admin/roles')->assertForbidden();
        $this->get('/admin/pedidos/exportar-pdf')->assertForbidden();
        $this->get('/admin/pedidos/exportar-excel')->assertForbidden();
        $this->post('/admin/trabajadores/'.$target->id.'/reset-password')->assertForbidden();
        $this->get('/admin/clientes/'.$target->id)->assertNotFound();
        $this->get('/admin/clientes/'.$target->id.'/api-profile')->assertNotFound();
        $this->post('/admin/clientes/'.$target->id.'/reset-password')->assertNotFound();
    }

    public function test_staff_directory_read_permission_does_not_allow_account_management(): void
    {
        $actor = $this->worker('observador', ['trabajadores.ver']);
        $target = $this->worker('almacen');
        $this->actingAs($actor, 'admin');
        $this->get('/admin/trabajadores')->assertOk();
        $this->get('/admin/trabajadores/'.$target->id)->assertOk();
        $this->get('/admin/trabajadores/create')->assertForbidden();
        $this->post('/admin/trabajadores/'.$target->id.'/bloquear')->assertForbidden();
    }

    public function test_admin_can_manage_staff_but_cannot_assign_customer_role_to_staff(): void
    {
        $admin = $this->worker('admin');
        $client = Rol::firstOrCreate(['nombre' => 'cliente'], ['descripcion' => 'Cliente']);
        $this->actingAs($admin, 'admin');
        $this->get('/admin/trabajadores')->assertOk();
        $this->get('/admin/roles')->assertOk();
        $this->post('/admin/trabajadores', [
            'nombres' => 'Prueba', 'apellidos' => 'Usuario', 'email' => 'staff@example.test',
            'password' => 'password1234', 'roles' => [$client->id],
        ])->assertSessionHasErrors('roles.0');
        $this->assertDatabaseMissing('usuario', ['email' => 'staff@example.test']);
    }

    public function test_customer_scope_excludes_users_who_also_have_a_staff_role(): void
    {
        $staff = $this->worker('almacen');
        $clientRole = Rol::firstOrCreate(['nombre' => 'cliente'], ['descripcion' => 'Cliente']);
        $staff->roles()->attach($clientRole);
        $customer = Usuario::factory()->create();
        $this->assertFalse(Usuario::customers()->whereKey($staff->id)->exists());
        $this->assertTrue(Usuario::customers()->whereKey($customer->id)->exists());
    }
}
