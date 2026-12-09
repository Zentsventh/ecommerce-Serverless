<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Users\StoreCustomerNoteRequest;
use App\Http\Requests\Admin\Users\StoreCustomerRequest;
use App\Http\Requests\Admin\Users\UpdateCustomerRequest;
use App\Models\ActividadLog;
use App\Models\ClienteNota;
use App\Models\Rol;
use App\Models\Usuario;
use App\Services\Admin\Users\UserManagementService;
use App\Services\GetCustomerProfileService;
use App\Support\Csv;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class CustomerController extends Controller
{
    public function apiProfile(int $id, GetCustomerProfileService $profileService): JsonResponse
    {
        return response()->json($profileService->execute($id));
    }

    public function __construct(
        private readonly UserManagementService $userService
    ) {}

    public function index(Request $request)
    {
        $filtros = $request->only(['buscar', 'estado', 'segmento', 'per_page']);
        $clientes = $this->userService->getCustomers($filtros);

        $clientes->getCollection()->transform(function ($customer) {
            $orderCount = $customer->pedidos_count ?? 0;
            $segmento = 'Activo';
            $color = '#2563eb';
            if ($orderCount === 0) {
                $segmento = 'Prospecto';
                $color = '#64748b';
            } elseif ($orderCount >= 5) {
                $segmento = 'VIP';
                $color = '#d97706';
            }
            $customer->segmento = ['nombre' => $segmento, 'color' => $color];

            return $customer;
        });

        return Inertia::render('Admin/Clientes/Index', [
            'clientes' => $clientes,
            'stats' => $this->userService->getCustomerStats(),
            'filtros' => $filtros,
        ]);
    }

    public function create()
    {
        return Inertia::render('Admin/Clientes/Create', [
            'roles' => Rol::all(),
        ]);
    }

    public function store(StoreCustomerRequest $request)
    {
        $this->userService->createUser($request->validated(), false);

        return redirect()->route('admin.clientes')->with('success', 'Usuario creado correctamente.');
    }

    public function edit(int $id)
    {
        return Inertia::render('Admin/Clientes/Edit', [
            'cliente' => Usuario::customers()->with('roles')->findOrFail($id),
            'roles' => Rol::all(),
        ]);
    }

    public function update(UpdateCustomerRequest $request, int $id)
    {
        $this->userService->updateUser(Usuario::customers()->findOrFail($id), $request->validated(), false);

        return redirect()->route('admin.clientes')->with('success', 'Usuario actualizado correctamente.');
    }

    public function destroy(int $id)
    {
        try {
            $this->userService->deleteUser(Usuario::customers()->findOrFail($id), auth('admin')->id() ?? 0);

            return redirect()->route('admin.clientes')->with('success', 'Usuario movido a la papelera.');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function bulkDestroy(Request $request)
    {
        $ids = $request->input('ids', []);
        if (empty($ids)) {
            return redirect()->back()->with('error', 'No se seleccionaron usuarios.');
        }

        try {
            $count = 0;
            foreach ($ids as $id) {
                $user = Usuario::customers()->find($id);
                if ($user) {
                    $this->userService->deleteUser($user, auth('admin')->id() ?? 0);
                    $count++;
                }
            }

            return redirect()->route('admin.clientes')->with('success', "{$count} usuarios movidos a la papelera.");
        } catch (\Exception $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function toggleBloqueo(int $id)
    {
        try {
            $this->userService->toggleBlockStatus(Usuario::customers()->findOrFail($id), auth('admin')->id() ?? 0);

            return redirect()->back()->with('success', 'Estado de cuenta actualizado correctamente.');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', $e->getMessage());
        }
    }

    public function resetPassword(int $id)
    {
        $newPassword = $this->userService->resetPassword(Usuario::customers()->findOrFail($id));

        return redirect()->back()->with('success', "Contraseña restablecida exitosamente. Clave temporal: {$newPassword} (Copia esta clave ahora; no se volverá a mostrar).");
    }

    public function show(int $id)
    {
        $cliente = Usuario::customers()->with([
            'notas' => function ($q) {
                $q->with('autor')->orderBy('created_at', 'desc');
            },
            'omnichannelContacts.conversations' => function ($q) {
                $q->orderBy('last_message_at', 'desc');
            },
            'carrito.items.producto',
            'listas.items.producto',
        ])->findOrFail($id);

        $pedidos = $cliente->pedidos()->with(['items.producto'])->orderBy('id', 'desc')->get();
        $cliente->setRelation('pedidos', $pedidos);

        $ltv = (float) $pedidos->filter(fn ($pedido) => in_array(strtolower($pedido->estado), \App\Services\Orders\OrderTransitions::REVENUE_STATES, true))->sum('total');

        return Inertia::render('Admin/Clientes/Show', [
            'cliente' => $cliente,
            'totalCompras' => $ltv,
            'totalPedidos' => $pedidos->count(),
        ]);
    }

    public function export(Request $request)
    {
        $filters = $request->validate([
            'scope' => 'nullable|in:resultados,todo',
            'buscar' => 'nullable|string|max:200',
            'estado' => 'nullable|in:activo,bloqueado',
            'segmento' => 'nullable|in:vip,activo,prospecto',
        ]);
        $clientes = $this->userService
            ->customerQuery(($filters['scope'] ?? 'todo') === 'resultados' ? $filters : [])
            ->lazyById(500);

        $rows = $clientes->map(fn ($c) => [
            $c->id,
            $c->nombres,
            $c->apellidos,
            $c->email,
            $c->telefono,
            $c->dni,
            $c->estado,
            $c->pedidos_count,
            $c->created_at,
        ]);

        return Csv::download(['ID', 'Nombres', 'Apellidos', 'Email', 'Teléfono', 'DNI', 'Estado', 'Pedidos', 'Registro'], $rows, 'clientes_'.date('Y-m-d').'.csv');
    }

    public function storeNota(StoreCustomerNoteRequest $request, int $id)
    {
        Usuario::customers()->findOrFail($id);
        ClienteNota::create([
            'cliente_id' => $id,
            'autor_id' => auth('admin')->id(),
            'nota' => $request->nota,
        ]);
        ActividadLog::log('Añadió una nota al cliente', 'usuario', $id);

        return redirect()->back()->with('success', 'Nota añadida correctamente.');
    }

    public function destroyNota(int $id, int $notaId)
    {
        Usuario::customers()->findOrFail($id);
        ClienteNota::where('cliente_id', $id)->findOrFail($notaId)->delete();

        return redirect()->back()->with('success', 'Nota eliminada correctamente.');
    }
}
