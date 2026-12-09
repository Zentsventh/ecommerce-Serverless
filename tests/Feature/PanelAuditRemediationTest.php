<?php

namespace Tests\Feature;

use App\Models\{CrmDeal, Page, Permiso, Promocion, Rol, Usuario};
use App\Services\CrmAnalyticsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Http, Mail, Queue};
use Tests\TestCase;

class PanelAuditRemediationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests(); Mail::fake(); Queue::fake();
        config(['audit.enabled' => false, 'inertia.ssr.enabled' => false, 'feature_flags.cms_pages.state' => 'ACTIVE']);
        \Illuminate\Support\Facades\DB::table('feature_flags')->where('id', 'cms_pages')->update(['state' => 'ACTIVE']);
    }

    private function staff(string $role = 'admin', array $permissions = []): Usuario
    {
        $user = Usuario::factory()->create();
        $role = Rol::firstOrCreate(['nombre' => $role], ['descripcion' => 'Pruebas']);
        foreach ($permissions as $name) {
            $permission = Permiso::firstOrCreate(['nombre' => $name], ['descripcion' => 'Pruebas']);
            $role->permisos()->syncWithoutDetaching([$permission->id]);
        }
        $user->roles()->attach($role->id);
        return $user;
    }

    public function test_promotion_admin_routes_are_retired(): void
    {
        $this->actingAs($this->staff(), 'admin');
        $this->get('/admin/promociones/1/edit')->assertNotFound();
        $this->put('/admin/promociones/1', [])->assertNotFound();
        $this->delete('/admin/promociones/1')->assertNotFound();
    }

    public function test_public_cms_sanitizes_content_and_admin_editor_is_retired(): void
    {
        Page::create(['slug'=>'nosotros', 'title'=>'Nosotros', 'is_active'=>true, 'sections'=>[['heading'=>'Historia', 'body'=>'<p onclick="alert(1)">Hola <strong>mundo</strong></p><script>alert(1)</script>']]]);
        $this->get('/nosotros')->assertOk()->assertInertia(fn ($page) => $page->where('sections.0.body', '<p>Hola <strong>mundo</strong></p>'));
        $this->actingAs($this->staff(), 'admin')->post('/admin/pages', [])->assertNotFound();
    }

    public function test_public_cms_sanitizes_legacy_content(): void
    {
        Page::create(['slug'=>'nosotros', 'title'=>'Anterior', 'is_active'=>true, 'sections'=>[['heading'=>'Historia', 'body'=>'<p onmouseover="alert(1)">Texto</p>']]]);
        $this->get('/nosotros')->assertInertia(fn ($page) => $page->where('sections.0.body', '<p>Texto</p>'));
        $this->actingAs($this->staff(), 'admin')->post('/admin/pages', [])->assertNotFound();
    }

    public function test_unpublished_cms_content_is_not_exposed(): void
    {
        $page = Page::create(['slug'=>'faq', 'title'=>'Privada', 'is_active'=>false, 'sections'=>[['heading'=>'Private', 'body'=>'Secreto editorial']]]);
        $this->get('/faq')->assertOk()->assertDontSee('Secreto editorial');
        $this->actingAs($this->staff(), 'admin')->put('/admin/pages/'.$page->id, [])->assertNotFound();
    }

    public function test_customer_editor_cannot_modify_staff_accounts(): void
    {
        $actor = $this->staff('editor', ['editar_usuario']);
        $target = $this->staff('almacen');
        $this->actingAs($actor, 'admin');
        $data = ['nombres' => 'Editado', 'apellidos' => $target->apellidos, 'email' => $target->email];
        $this->put('/admin/trabajadores/'.$target->id, $data)->assertForbidden();
        $this->put('/admin/clientes/'.$target->id, $data)->assertNotFound();
        $this->assertNotSame('Editado', $target->fresh()->nombres);
    }

    public function test_all_registered_admin_actions_exist(): void
    {
        foreach (app('router')->getRoutes() as $route) {
            if (!str_starts_with($route->uri(), 'admin') || !str_contains($route->getActionName(), '@')) continue;
            [$class, $method] = explode('@', $route->getActionName());
            $this->assertTrue(method_exists($class, $method), $route->uri().' => '.$route->getActionName());
        }
    }
}
