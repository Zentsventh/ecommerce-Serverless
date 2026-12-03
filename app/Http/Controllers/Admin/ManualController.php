<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\ManualPdfService;
use Inertia\Inertia;

class ManualController extends Controller
{
    private function library(): array
    {
        $library = json_decode(file_get_contents(resource_path('manuals/library.json')), true, 512, JSON_THROW_ON_ERROR);
        $additional = require resource_path('manuals/complete-guide.php');
        foreach ($library['books'] as &$book) {
            if ($book['id'] === 'tienda') {
                $book['chapters'] = array_merge($additional['tienda'], $book['chapters']);
            } elseif ($book['id'] === 'usuario') {
                $book['chapters'] = array_merge($book['chapters'], $additional['usuario']);
            }
        }
        unset($book);
        $user = auth('admin')->user();
        $roles = $user->roles()->pluck('nombre');
        $permissions = $user->getAllPermisos();
        $isAdmin = $roles->contains('admin');
        $hasFullLibrary = $isAdmin || $permissions->contains('gestionar_ajustes');
        $roleBooks = (static function (array $library): array {
            return require resource_path('manuals/role-guides.php');
        })($library);

        foreach ($roleBooks as &$roleBook) {
            $roleBook['assigned'] = $roles->contains($roleBook['role']);
            foreach ($roleBook['chapters'] as &$chapter) {
                $chapter['permissionGranted'] = (! ($chapter['adminOnly'] ?? false) || $isAdmin)
                    && ($chapter['permission'] === null || $isAdmin || $permissions->contains($chapter['permission']));
            }
            unset($chapter);
        }
        unset($roleBook);

        $ownBooks = array_values(array_filter($roleBooks, fn ($book) => $roles->contains($book['role'])));
        $customBook = null;
        $hasCustomRole = $roles->contains(fn ($name) => ! in_array($name, ['admin', 'administracion', 'cajero', 'almacen', 'atencion_digital', 'cliente'], true));
        if ($hasCustomRole || $ownBooks === []) {
            // Select the available module guides without assuming a custom role's job title.
            $panel = collect($library['books'])->firstWhere('id', 'usuario');
            $modulePermissions = [
                'catalogo' => 'ver_productos', 'inventario' => 'inventario.gestionar',
                'pedidos' => 'ver_pedidos', 'pos' => 'pos.vender', 'atencion' => 'ver_usuarios',
                'configuracion' => 'gestionar_ajustes', 'campanas' => 'gestionar_cupones',
                'envio-pago' => 'gestionar_ajustes', 'chatbot' => 'gestionar_ajustes', 'auditoria' => 'gestionar_ajustes',
            ];
            $chapters = [$panel['chapters'][0]];
            foreach ($panel['chapters'] as $chapter) {
                $permission = $chapter['permission'] ?? $modulePermissions[$chapter['id']] ?? null;
                if ($permission && (! ($chapter['adminOnly'] ?? false) || $isAdmin) && ($isAdmin || $permissions->contains($permission))) {
                    $chapter['permission'] = $permission;
                    $chapter['permissionGranted'] = true;
                    $chapters[] = $chapter;
                }
            }
            $customBook = ['id' => 'mi-funcion', 'category' => 'funciones', 'volume' => 'Guía por función',
                'title' => 'Mi función', 'description' => 'Procesos documentados que coinciden con tus permisos.', 'assigned' => true,
                'color' => 'ink', 'chapters' => $chapters];
        }

        if ($hasFullLibrary) {
            $library['books'] = array_merge($library['books'], $roleBooks, $customBook ? [$customBook] : []);
        } else {
            if ($customBook) {
                $ownBooks[] = $customBook;
            }
            $store = collect($library['books'])->firstWhere('id', 'tienda');
            $library['books'] = array_merge($ownBooks, [$store]);
        }

        $manifestPath = resource_path('manuals/images/manifest.json');
        $manifest = is_file($manifestPath) ? json_decode(file_get_contents($manifestPath), true) : [];
        $sources = collect($manifest['screens'] ?? [])->keyBy('id');
        foreach ($library['books'] as &$book) {
            foreach ($book['chapters'] as &$chapter) {
                if ($book['id'] === 'roles') {
                    $chapter['adminOnly'] = true;
                }
                if (! empty($chapter['permission']) || ! empty($chapter['adminOnly'])) {
                    $chapter['permissionGranted'] = (! ($chapter['adminOnly'] ?? false) || $isAdmin)
                        && (empty($chapter['permission']) || $isAdmin || $permissions->contains($chapter['permission']));
                }
                if (($chapter['permissionGranted'] ?? true) === false) {
                    $chapter['screens'] = [];
                }
                $chapter['screens'] = array_values(array_filter($chapter['screens'], function ($screen) use ($isAdmin, $permissions) {
                    $id = basename($screen['src'], '.png');
                    if (in_array($id, ['roles', 'permisos'], true)) {
                        return $isAdmin;
                    }
                    if ($id === 'trabajadores') {
                        return $isAdmin || $permissions->contains('trabajadores.ver');
                    }

                    return true;
                }));
                foreach ($chapter['screens'] as &$screen) {
                    $metadata = $sources->get(basename($screen['src'], '.png'));
                    $label = match ($metadata['source'] ?? null) {
                        'local' => 'Datos de la base local',
                        'anonymized' => 'Datos de la base local con identidades reservadas',
                        'example' => 'Datos de ejemplo',
                        default => null,
                    };
                    if ($label) {
                        $captured = $metadata['captured'] ?? $manifest['captured'] ?? null;
                        $date = $captured ? date('d/m/Y', strtotime($captured)) : '';
                        $screen['caption'] = 'Captura de la interfaz · '.$label.($date ? ' · '.$date : '');
                        $id = basename($screen['src'], '.png');
                        if (($book['category'] ?? '') === 'funciones'
                            && str_starts_with($metadata['component'] ?? '', 'Admin/')
                            && ! str_starts_with($id, 'panel-rol-')
                            && ! in_array($id, ['pos-cajero', 'inventario-almacen', 'kardex-almacen', 'inbox-atencion', 'pedidos-atencion'], true)) {
                            $screen['caption'] .= ' · Vista con permisos administrativos; las acciones pueden variar según la cuenta.';
                        }
                    }
                }
                unset($screen);
            }
            unset($chapter);
        }
        unset($book);

        $library['categories'][] = ['id' => 'funciones', 'title' => 'Guías por función', 'description' => 'Procedimientos para cada puesto del equipo.'];
        $ids = collect($library['books'])->pluck('id');
        $library['journey'] = array_values(array_filter($library['journey'], fn ($step) => $ids->contains($step['book'])));
        $library['fullLibrary'] = $hasFullLibrary;

        return $library;
    }

    public function index()
    {
        return Inertia::render('Admin/Manuales/Index', ['library' => $this->library()]);
    }

    public function image(string $image)
    {
        $src = '/images/manuals/'.$image;
        $permitted = collect($this->library()['books'])
            ->flatMap(fn ($book) => $book['chapters'])
            ->flatMap(fn ($chapter) => $chapter['screens'] ?? [])
            ->contains(fn ($screen) => ($screen['src'] ?? null) === $src);
        abort_unless($permitted, 404);
        $file = resource_path('manuals/images/'.$image);
        abort_unless(is_file($file), 404);

        return response()->file($file, ['Cache-Control' => 'private, max-age=3600']);
    }

    public function download(string $manual, ManualPdfService $pdfService)
    {
        $rendered = $pdfService->render($this->library(), $manual);

        return response($rendered['content'], 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$rendered['filename'].'"',
        ]);
    }
}
