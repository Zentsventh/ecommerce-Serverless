<?php

namespace Tests\Feature;

use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ManualLibraryTest extends TestCase
{
    use RefreshDatabase;

    private function staff(string $role, bool $permission = false): Usuario
    {
        $user = Usuario::factory()->create();
        $rol = Rol::firstOrCreate(['nombre' => $role], ['descripcion' => $role]);
        if ($permission) {
            $permiso = Permiso::firstOrCreate(['nombre' => 'gestionar_ajustes'], ['descripcion' => 'Configuración']);
            $rol->permisos()->syncWithoutDetaching([$permiso->id]);
        }
        $user->roles()->attach($rol->id);

        return $user;
    }

    public function test_guests_cannot_read_or_download_manuals(): void
    {
        $this->get('/admin/manuales')->assertRedirect('/admin/login');
        $this->get('/admin/manuales/usuario/pdf')->assertRedirect('/admin/login');
        $this->get('/admin/manuales/imagen/inventario.png')->assertRedirect('/admin/login');
    }

    public function test_customers_are_denied_even_with_configuration_permission(): void
    {
        $this->actingAs($this->staff('cliente', true), 'admin');
        $this->get('/admin/manuales')->assertForbidden();
        $this->get('/admin/manuales/roles/pdf')->assertForbidden();
    }

    public function test_inactive_staff_cannot_access_their_manual(): void
    {
        $user = $this->staff('cajero');
        $user->update(['estado' => 'inactivo']);
        $this->actingAs($user, 'admin');
        $this->get('/admin/manuales')->assertForbidden();
        $this->get('/admin/manuales/rol-cajero/pdf')->assertForbidden();
    }

    public function test_authorized_staff_can_read_the_complete_library(): void
    {
        $this->actingAs($this->staff('administracion', true), 'admin')
            ->get('/admin/manuales')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Manuales/Index')
                ->has('library.books', 9)
                ->has('library.categories', 5)
                ->has('library.journey', 7)
                ->has('library.books.0.chapters', 12)
                ->where('library.books.0.chapters.0.id', 'portada')
                ->has('library.books.0.chapters.0.screens.0.callouts', 3)
                ->has('library.books.1.chapters', 29)
                ->where('library.books.1.chapters.21.id', 'funciones-detalle')
                ->where('library.books.1.chapters.21.permissionGranted', false)
                ->has('library.books.2.chapters', 5)
                ->has('library.books.3.chapters', 5)
                ->has('library.books.4.chapters', 37)
                ->has('library.books.5.chapters', 31)
                ->has('library.books.6.chapters', 21)
                ->has('library.books.7.chapters', 18)
                ->has('library.books.8.chapters', 25));
    }

    public function test_staff_can_read_their_role_guide_but_not_other_role_pdfs(): void
    {
        $user = $this->staff('cajero');
        $this->actingAs($user, 'admin')
            ->get('/admin/manuales')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('library.books', 2)
                ->where('library.books.0.id', 'rol-cajero')
                ->where('library.books.0.assigned', true)
                ->where('library.books.0.chapters.1.permission', 'pos.vender')
                ->where('library.books.0.chapters.1.permissionGranted', false)
                ->where('library.books.1.id', 'tienda'));
        $this->get('/admin/manuales/rol-cajero/pdf')->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->get('/admin/manuales/completo/pdf')->assertNotFound();
        $this->get('/admin/manuales/rol-admin/pdf')->assertNotFound();
        $this->get('/admin/manuales/usuario/pdf')->assertNotFound();
    }

    public function test_custom_roles_receive_a_guide_based_on_their_actual_permissions(): void
    {
        $user = $this->staff('supervisor_personalizado');
        $permission = Permiso::firstOrCreate(['nombre' => 'inventario.gestionar'], ['descripcion' => 'Inventario']);
        $user->roles()->first()->permisos()->attach($permission);
        $this->actingAs($user, 'admin')->get('/admin/manuales')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('library.books.0.id', 'mi-funcion')
                ->has('library.books.0.chapters', 3)
                ->where('library.books.0.chapters.1.id', 'inventario')
                ->where('library.books.0.chapters.1.permissionGranted', true));
        $this->get('/admin/manuales/mi-funcion/pdf')->assertOk();
        $this->get('/admin/manuales/rol-almacen/pdf')->assertNotFound();
    }

    public function test_multiple_roles_and_effective_permissions_are_reflected(): void
    {
        $user = $this->staff('cajero');
        $warehouse = Rol::firstOrCreate(['nombre' => 'almacen'], ['descripcion' => 'Almacén']);
        $user->roles()->attach($warehouse->id);
        $permission = Permiso::firstOrCreate(['nombre' => 'inventario.gestionar'], ['descripcion' => 'Inventario']);
        $warehouse->permisos()->attach($permission);

        $this->actingAs($user, 'admin')->get('/admin/manuales')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('library.books', 3)
                ->where('library.books.0.id', 'rol-cajero')
                ->where('library.books.1.id', 'rol-almacen')
                ->where('library.books.1.chapters.1.permissionGranted', true));
        $this->get('/admin/manuales/rol-almacen/pdf')->assertOk();
        $this->get('/admin/manuales/rol-atencion-digital/pdf')->assertNotFound();
    }

    public function test_visual_guides_and_journey_targets_exist(): void
    {
        $library = json_decode(file_get_contents(resource_path('manuals/library.json')), true, 512, JSON_THROW_ON_ERROR);
        $additional = require resource_path('manuals/complete-guide.php');
        foreach ($library['books'] as &$book) {
            if (isset($additional[$book['id']])) {
                $book['chapters'] = array_merge($book['chapters'], $additional[$book['id']]);
            }
        }
        unset($book);
        $roleBooks = (static function (array $library): array {
            return require resource_path('manuals/role-guides.php');
        })($library);
        $books = collect(array_merge($library['books'], $roleBooks))->keyBy('id');

        foreach ($library['journey'] as $step) {
            $this->assertTrue($books->has($step['book']));
            $this->assertTrue(collect($books[$step['book']]['chapters'])->contains('id', $step['chapter']));
        }

        foreach ($books as $book) {
            $this->assertCount(count($book['chapters']), collect($book['chapters'])->pluck('id')->unique());
            foreach ($book['chapters'] as $chapter) {
                $this->assertNotEmpty($chapter['screens']);
                foreach ($chapter['screens'] as $screen) {
                    $this->assertFileExists(resource_path('manuals/images/'.basename($screen['src'])));
                    $this->assertFileExists(resource_path('manuals/images/'.preg_replace('/\.png$/', '.jpg', basename($screen['src']))));
                    $this->assertNotEmpty($screen['callouts']);
                }
            }
        }
    }

    public function test_manual_images_are_scoped_to_the_staff_library(): void
    {
        $this->actingAs($this->staff('cajero'), 'admin');
        $this->get('/admin/manuales/imagen/panel-rol-cajero.png')->assertOk()->assertHeader('content-type', 'image/png');
        $this->get('/admin/manuales/imagen/panel-rol-admin.png')->assertNotFound();
        $this->get('/admin/manuales/imagen/desconocida.png')->assertNotFound();
    }

    public function test_a_reader_cannot_obtain_images_for_ungranted_chapters(): void
    {
        $this->actingAs($this->staff('cajero'), 'admin');
        $this->get('/admin/manuales/imagen/pos-cajero.png')->assertNotFound();
        $this->get('/admin/manuales')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('library.books.0.chapters.1.permissionGranted', false)
            ->has('library.books.0.chapters.1.screens', 0));
    }

    public function test_role_permissions_control_manual_images_and_their_source_dates(): void
    {
        $user = $this->staff('cajero');
        $permission = Permiso::firstOrCreate(['nombre' => 'pos.vender'], ['descripcion' => 'Venta']);
        $user->roles()->first()->permisos()->attach($permission);
        $this->actingAs($user, 'admin');
        $this->get('/admin/manuales/imagen/pos-cajero.png')->assertOk();
        $this->get('/admin/manuales')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('library.books.0.chapters.1.permissionGranted', true)
            ->has('library.books.0.chapters.1.screens', 1));
    }

    public function test_configuration_permission_does_not_reveal_role_administration_images(): void
    {
        $this->actingAs($this->staff('administracion', true), 'admin');
        $this->get('/admin/manuales/imagen/roles.png')->assertNotFound();
        $this->get('/admin/manuales/imagen/permisos.png')->assertNotFound();
    }

    public function test_admin_downloads_real_pdf_for_each_book_and_unknown_books_are_rejected(): void
    {
        $this->actingAs($this->staff('admin'), 'admin');
        foreach (['completo', 'tienda', 'usuario', 'roles', 'operaciones', 'rol-admin', 'rol-administracion', 'rol-cajero', 'rol-almacen', 'rol-atencion-digital'] as $id) {
            $response = $this->get('/admin/manuales/'.$id.'/pdf');
            $response->assertOk()->assertHeader('content-type', 'application/pdf');
            $this->assertStringContainsString('attachment;', (string) $response->headers->get('content-disposition'));
            $content = (string) $response->getContent();
            $this->assertStringStartsWith('%PDF-', $content);
            $this->assertGreaterThanOrEqual(2, preg_match_all('#/Subtype\s*/Image#', $content));
            $this->assertMatchesRegularExpression('#/BaseFont\s*/[A-Z]+\+CMUSerif#', $content);
        }
        $this->get('/admin/manuales/desconocido/pdf')->assertNotFound();
    }
}
