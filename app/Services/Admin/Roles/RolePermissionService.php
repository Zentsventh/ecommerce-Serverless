<?php

declare(strict_types=1);

namespace App\Services\Admin\Roles;

use App\Models\Rol;
use App\Models\Permiso;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RolePermissionService
{
    public const PANEL_PERMISSIONS = [
        'ver_analiticas', 'ver_productos', 'crear_producto', 'editar_producto', 'eliminar_producto',
        'gestionar_categorias', 'inventario.gestionar', 'pos.vender', 'pos.descontar',
        'ver_pedidos', 'editar_pedido', 'ver_usuarios', 'editar_usuario', 'usuarios.gestionar',
        'gestionar_omnichannel', 'trabajadores.ver',
    ];

    public function panelPermissions()
    {
        return Permiso::whereIn('nombre', self::PANEL_PERMISSIONS)->orderBy('nombre')->get();
    }
    public function getRoles(array $filters): LengthAwarePaginator
    {
        $query = Rol::withCount('usuarios')->where('nombre', '!=', 'cliente');

        if (! empty($filters['buscar'])) {
            $buscar = $filters['buscar'];
            $query->where(function ($q) use ($buscar) {
                $q->where('nombre', 'like', "%{$buscar}%")
                    ->orWhere('descripcion', 'like', "%{$buscar}%");
            });
        }

        return $query->paginate(12)->withQueryString();
    }

    public function createRole(array $data): Rol
    {
        abort_unless(auth('admin')->user()?->esAdmin(), 403);

        return DB::transaction(function () use ($data) {
            $rol = Rol::create([
                'nombre' => strtolower($data['nombre']),
                'descripcion' => $data['descripcion'],
            ]);

            if (! empty($data['permisos'])) {
                $rol->permisos()->attach($data['permisos']);
            }
            \App\Services\Operations\OperationEvents::record('role.created', 'rol', $rol->id, ['permissions' => array_values($data['permisos'] ?? [])]);

            return $rol;
        });
    }

    public function updateRole(Rol $rol, array $data): Rol
    {
        if (in_array($rol->nombre, ['admin', 'administracion', 'cliente', 'cajero', 'almacen', 'atencion_digital'], true) && strtolower($data['nombre']) !== $rol->nombre) {
            throw ValidationException::withMessages(['nombre' => 'No se puede renombrar un rol base.']);
        }

        abort_unless(auth('admin')->user()?->esAdmin(), 403);

        return DB::transaction(function () use ($rol, $data) {
            $rol->update([
                'nombre' => strtolower($data['nombre']),
                'descripcion' => $data['descripcion'],
            ]);

            if ($rol->nombre !== 'admin') {
                $legacy = $rol->permisos()->whereNotIn('nombre', self::PANEL_PERMISSIONS)->pluck('permiso.id')->all();
                $rol->permisos()->sync(array_unique(array_merge($legacy, $data['permisos'] ?? [])));
            }
            \App\Services\Operations\OperationEvents::record('role.permissions_changed', 'rol', $rol->id, ['permissions' => array_values($data['permisos'] ?? [])]);

            return $rol;
        });
    }

    public function deleteRole(Rol $rol): void
    {
        abort_unless(auth('admin')->user()?->esAdmin(), 403);
        if ($rol->nombre === 'cliente' || $rol->usuarios()->exists()) {
            throw ValidationException::withMessages(['rol' => 'No se puede eliminar un rol base o asignado a usuarios.']);
        }
        if (in_array($rol->nombre, ['admin', 'administracion', 'cajero', 'almacen', 'atencion_digital'])) {
            throw new \Exception('No se pueden eliminar los roles base del sistema.');
        }

        DB::transaction(function () use ($rol) {
            \App\Services\Operations\OperationEvents::record('role.deleted', 'rol', $rol->id, ['role' => $rol->nombre]);
            $rol->permisos()->detach();
            $rol->usuarios()->detach();
            $rol->delete();
        });
    }
}
