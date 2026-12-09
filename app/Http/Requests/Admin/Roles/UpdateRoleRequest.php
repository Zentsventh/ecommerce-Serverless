<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin\Roles;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth('admin')->check();
    }

    public function rules(): array
    {
        $id = $this->route('role') ?? $this->route('id');
        return [
            'nombre' => 'required|string|max:50|unique:rol,nombre,' . $id,
            'descripcion' => 'required|string|max:255',
            'permisos' => 'nullable|array',
            'permisos.*' => ['integer', \Illuminate\Validation\Rule::exists('permiso', 'id')->whereIn('nombre', \App\Services\Admin\Roles\RolePermissionService::PANEL_PERMISSIONS)]
        ];
    }

    public function messages(): array
    {
        return [
            'nombre.unique' => 'Ya existe un rol con este nombre.'
        ];
    }
}
