<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Users\StoreStaffRequest;
use App\Http\Requests\Admin\Users\UpdateStaffRequest;
use App\Models\Rol;
use App\Models\Usuario;
use App\Services\Admin\Users\UserManagementService;
use App\Support\Csv;
use Illuminate\Http\Request;
use Inertia\Inertia;

class StaffController extends Controller
{
    public function __construct(
        private readonly UserManagementService $userService
    ) {}

    public function index(Request $request)
    {
        $filtros = $request->only('buscar');
        $trabajadores = $this->userService->getStaff($filtros);

        return Inertia::render('Admin/Trabajadores/Index', [
            'trabajadores' => $trabajadores,
            'filtros' => $filtros,
        ]);
    }

    public function create()
    {
        return Inertia::render('Admin/Trabajadores/Create', [
            'roles' => Rol::where('nombre', '!=', 'cliente')->orderBy('id')->get(),
        ]);
    }

    public function store(StoreStaffRequest $request)
    {
        $this->userService->createUser($request->validated(), true);

        return redirect()->route('admin.trabajadores')->with('success', 'Trabajador creado correctamente.');
    }

    public function edit(int $id)
    {
        return Inertia::render('Admin/Trabajadores/Edit', [
            'trabajador' => Usuario::staff()->with('roles')->findOrFail($id),
            'roles' => Rol::where('nombre', '!=', 'cliente')->orderBy('id')->get(),
        ]);
    }

    public function update(UpdateStaffRequest $request, int $id)
    {
        $this->userService->updateUser(Usuario::staff()->findOrFail($id), $request->validated(), true);

        return redirect()->route('admin.trabajadores')->with('success', 'Trabajador actualizado correctamente.');
    }

    public function destroy(int $id)
    {
        try {
            $this->userService->deleteUser(Usuario::staff()->findOrFail($id), auth('admin')->id() ?? 0);

            return redirect()->route('admin.trabajadores')->with('success', 'Trabajador movido a la papelera.');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function toggleBloqueo(int $id)
    {
        try {
            $this->userService->toggleBlockStatus(Usuario::staff()->findOrFail($id), auth('admin')->id() ?? 0);

            return redirect()->back()->with('success', 'Estado de cuenta actualizado correctamente.');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function resetPassword(int $id)
    {
        $newPassword = $this->userService->resetPassword(Usuario::staff()->findOrFail($id));

        return redirect()->back()->with('success', "Contraseña restablecida exitosamente. Clave temporal: {$newPassword} (Copia esta clave ahora; no se volverá a mostrar).");
    }

    public function show(int $id)
    {
        $trabajador = Usuario::staff()->with('roles.permisos')->findOrFail($id);

        return Inertia::render('Admin/Trabajadores/Show', [
            'trabajador' => $trabajador,
        ]);
    }

    public function export()
    {
        $trabajadores = Usuario::with('roles')->whereHas('roles', function ($q) {
            $q->where('nombre', '!=', 'cliente');
        })->lazyById(500);

        $rows = $trabajadores->map(fn ($t) => [
            'TRB-'.str_pad((string) $t->id, 5, '0', STR_PAD_LEFT),
            $t->nombres,
            $t->apellidos,
            $t->email,
            $t->telefono,
            $t->dni,
            $t->roles->pluck('descripcion')->implode(', '),
            $t->estado,
            $t->created_at,
        ]);

        return Csv::download(['Código', 'Nombres', 'Apellidos', 'Email', 'Teléfono', 'DNI', 'Área / Rol', 'Estado', 'Fecha de Alta'], $rows, 'trabajadores_'.date('Y-m-d').'.csv');
    }
}
