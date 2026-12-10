<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\ManualPdfService;
use Inertia\Inertia;

class ManualController extends Controller
{
    private function library(bool $includeImageVersions = true): array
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

        $storeBook = collect($library['books'])->firstWhere('id', 'tienda');
        if (is_array($storeBook)) {
            $storeBook['id'] = 'tienda-cliente';
            $storeBook['role'] = 'cliente';
            $storeBook['category'] = 'funciones';
            $storeBook['volume'] = 'Guía pública';
            $storeBook['title'] = 'Tienda para el cliente';
            $storeBook['description'] = 'Recorrido real de la tienda: explorar, elegir, pagar y seguir el pedido.';
            $storeBook['assigned'] = false;
            foreach ($storeBook['chapters'] as &$storeChapter) {
                $storeChapter['permission'] = null;
                $storeChapter['permissionGranted'] = true;
            }
            unset($storeChapter);
            $roleBooks[] = $storeBook;
        }

        foreach ($roleBooks as &$roleBook) {
            $roleBook['assigned'] = $roles->contains($roleBook['role']);
            foreach ($roleBook['chapters'] as &$chapter) {
                $chapter['permissionGranted'] = (! ($chapter['adminOnly'] ?? false) || $isAdmin)
                    && ($chapter['permission'] === null || $isAdmin || $permissions->contains($chapter['permission']));
            }
            unset($chapter);

            $roleBook['chapters'] = array_values(array_filter(
                $roleBook['chapters'],
                static fn (array $chapter): bool => ($chapter['permissionGranted'] ?? true) === true
                    || ($chapter['id'] ?? '') === 'acceso'
            ));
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
                'bandeja-detalle' => 'gestionar_omnichannel', 'reportes' => 'ver_analiticas',
                'trabajadores-detalle' => 'trabajadores.ver',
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
            $library['books'] = array_merge($roleBooks, $customBook ? [$customBook] : []);
        } else {
            if ($customBook) {
                $ownBooks[] = $customBook;
            }
            $customerStoreBook = collect($roleBooks)->firstWhere('id', 'tienda-cliente');
            if (is_array($customerStoreBook)) {
                $ownBooks[] = $customerStoreBook;
            }
            $library['books'] = array_values($ownBooks);
        }

        $manifestPath = resource_path('manuals/images/manifest.json');
        $manifest = is_file($manifestPath) ? json_decode(file_get_contents($manifestPath), true) : [];
        $sources = collect($manifest['screens'] ?? [])->keyBy('id');
        $screenVersions = [];
        if ($includeImageVersions) {
            foreach ($sources->keys() as $imageId) {
                $imagePath = resource_path('manuals/images/'.$imageId.'.png');
                $screenVersions[$imageId] = is_file($imagePath) ? substr(hash_file('sha256', $imagePath), 0, 16) : 'missing';
            }
        }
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
                $chapter['screens'] = array_values(array_filter($chapter['screens'], function ($screen) use ($isAdmin, $permissions, $sources) {
                    $id = basename($screen['src'], '.png');
                    if (! $sources->has($id)) {
                        return false;
                    }
                    if (in_array($id, ['roles', 'permisos'], true)) {
                        return $isAdmin;
                    }
                    if ($id === 'trabajadores') {
                        return $isAdmin || $permissions->contains('trabajadores.ver');
                    }

                    return true;
                }));
                foreach ($chapter['screens'] as &$screen) {
                    $id = basename($screen['src'], '.png');
                    $screen['version'] = $screenVersions[$id] ?? 'missing';
                    $metadata = $sources->get($id);
                    $label = match ($metadata['source'] ?? null) {
                        'live' => 'captura directa de la aplicación',
                        'local' => 'Datos de la base local',
                        'anonymized' => 'captura directa con datos personales ocultos',
                        'example' => 'Datos de ejemplo',
                        default => null,
                    };
                    if ($label) {
                        $captured = $metadata['captured'] ?? $manifest['captured'] ?? null;
                        $date = $captured ? date('d/m/Y', strtotime($captured)) : '';
                        $screen['caption'] = 'Captura de la interfaz · '.$label.($date ? ' · '.$date : '');
                        if (str_starts_with($id, 'panel-rol-')) {
                            $screen['caption'] .= ' · Captura real con permisos administrativos, como referencia visual y no como sesión de ese rol; el menú y las acciones dependen de los permisos asignados.';
                        }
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

        $library['categories'] = [['id' => 'funciones', 'title' => 'Guías por función', 'description' => 'Procedimientos visibles para cada puesto del panel de control.']];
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
        $permitted = collect($this->library(false)['books'])
            ->flatMap(fn ($book) => $book['chapters'])
            ->flatMap(fn ($chapter) => $chapter['screens'] ?? [])
            ->contains(fn ($screen) => ($screen['src'] ?? null) === $src);
        abort_unless($permitted, 404);
        $file = resource_path('manuals/images/'.$image);
        abort_unless(is_file($file), 404);

        return response()->file($file, ['Cache-Control' => 'private, max-age=31536000, immutable']);
    }

    public function download(string $manual, ManualPdfService $pdfService)
    {
        $rendered = $pdfService->render($this->library(false), $manual);

        return response($rendered['content'], 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$rendered['filename'].'"',
        ]);
    }
}
