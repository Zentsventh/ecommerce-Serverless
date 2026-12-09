<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Catalog\StoreCategoryRequest;
use App\Services\Admin\Catalog\CatalogManagementService;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    public function __construct(
        private readonly CatalogManagementService $catalogService
    ) {}

    public function storeApi(StoreCategoryRequest $request)
    {
        $categoria = $this->catalogService->createCategory($request->validated());
        return response()->json([
            'success' => true,
            'categoria' => $categoria
        ]);
    }

    public function storeBrandApi(Request $request)
    {
        $user = auth('admin')->user();
        abort_unless(
            $user && ($user->esAdmin() || $user->tienePermiso('crear_producto') || $user->tienePermiso('editar_producto') || $user->tienePermiso('gestionar_categorias')),
            403
        );

        $validated = $request->validate([
            'nombre' => 'required|string|max:100|unique:marca,nombre',
        ]);

        $marca = $this->catalogService->createBrand(['nombre' => trim($validated['nombre'])]);

        return response()->json([
            'success' => true,
            'marca' => $marca,
        ]);
    }

}
