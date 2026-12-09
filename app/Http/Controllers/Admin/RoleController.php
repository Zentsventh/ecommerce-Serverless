<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Roles\StoreRoleRequest;
use App\Http\Requests\Admin\Roles\UpdateRoleRequest;
use App\Services\Admin\Roles\RolePermissionService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Support\Facades\DB;

class RoleController extends Controller
{
    public function __construct(
        private readonly RolePermissionService $roleService
    ) {}

    public function index(Request $request)
    {
        $filtros = $request->only('buscar');
        return Inertia::render('Admin/Roles/Index', [
            'roles' => $this->roleService->getRoles($filtros),
            'filtros' => $filtros
        ]);
    }

    public function create()
    {
        return Inertia::render('Admin/Roles/Create', [
            'permisos' => $this->roleService->panelPermissions()
        ]);
    }

    public function store(StoreRoleRequest $request)
    {
        $this->roleService->createRole($request->validated());
        return redirect()->route('admin.roles')->with('success', 'Rol creado exitosamente.');
    }

    public function edit(int $id)
    {
        $rol = Rol::with(['permisos' => fn ($q) => $q->whereIn('nombre', RolePermissionService::PANEL_PERMISSIONS)])->findOrFail($id);
        abort_if($rol->nombre === 'cliente', 404);
        return Inertia::render('Admin/Roles/Edit', [
            'rol' => $rol,
            'permisos' => $this->roleService->panelPermissions(),
            'staff' => Usuario::staff()->with('roles:id,nombre')->orderBy('nombres')->get(['id', 'nombres', 'apellidos', 'email'])->map(fn ($user) => [
                'id' => $user->id, 'nombres' => $user->nombres, 'apellidos' => $user->apellidos, 'email' => $user->email,
                'assigned' => $user->roles->contains('id', $rol->id),
            ]),
        ]);
    }

    public function assignStaff(Request $request, int $id)
    {
        $data = $request->validate(['user_id' => 'required|integer', 'assigned' => 'required|boolean']);
        $rol = Rol::findOrFail($id);
        abort_if(in_array($rol->nombre, ['admin', 'cliente'], true), 403);
        DB::transaction(function () use ($rol, $data) {
            $user = Usuario::staff()->whereKey($data['user_id'])->lockForUpdate()->firstOrFail();
            if ($data['assigned']) {
                $user->roles()->syncWithoutDetaching([$rol->id]);
            } else {
                if ($user->roles()->where('nombre', '!=', 'cliente')->count() <= 1 && $user->roles()->whereKey($rol->id)->exists()) {
                    throw \Illuminate\Validation\ValidationException::withMessages(['user_id' => 'El trabajador debe conservar al menos un rol administrativo.']);
                }
                $user->roles()->detach($rol->id);
            }
            \App\Services\Operations\OperationEvents::record('role.assignment_changed', 'usuario', $user->id, ['role_id' => $rol->id, 'assigned' => (bool) $data['assigned']]);
        });
        return back()->with('success', 'Asignación de rol actualizada.');
    }

    public function update(UpdateRoleRequest $request, int $id)
    {
        $this->roleService->updateRole(Rol::findOrFail($id), $request->validated());
        return redirect()->route('admin.roles')->with('success', 'Rol actualizado exitosamente.');
    }

    public function destroy(int $id)
    {
        try {
            $this->roleService->deleteRole(Rol::findOrFail($id));
            return redirect()->route('admin.roles')->with('success', 'Rol eliminado exitosamente.');
        } catch (\Exception $e) {
            return redirect()->route('admin.roles')->with('error', $e->getMessage());
        }
    }
}
