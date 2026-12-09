<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Pos\ProcessPosSaleRequest;
use App\Models\ConfiguracionSitio;
use App\Services\Admin\Pos\PosService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class PosController extends Controller
{
    public function __construct(
        private readonly PosService $posService
    ) {}

    public function index()
    {
        $productos = $this->posService->getProducts();
        $metodosPago = DB::table('metodos_pago')->where('activo', true)->get();
        $categorias = DB::table('categoria')->where('activa', true)->whereNull('categoria_padre_id')->orderBy('nombre')->pluck('nombre');

        $ventasHoy = DB::table('ventas_pos')->whereDate('created_at', now()->toDateString())->sum('total');
        $ticketsHoy = DB::table('ventas_pos')->whereDate('created_at', now()->toDateString())->count();

        return Inertia::render('Admin/Pos/Index', [
            'productos' => $productos,
            'categorias' => $categorias,
            'metodosPago' => $metodosPago,
            'ventasHoy' => (float) $ventasHoy,
            'ticketsHoy' => $ticketsHoy,
            'logoUrl' => ConfiguracionSitio::obtener('logo_url'),
            'igv_porcentaje' => (float) ConfiguracionSitio::obtener('igv_porcentaje', '18'),
        ]);
    }

    public function historial(Request $request)
    {
        $query = DB::table('ventas_pos')
            ->leftJoin('usuario', 'usuario.id', '=', 'ventas_pos.cajero_id')
            ->leftJoin('clientes', 'clientes.id', '=', 'ventas_pos.cliente_id')
            ->leftJoin('metodos_pago', 'metodos_pago.id', '=', 'ventas_pos.metodo_pago_id')
            ->select(
                'ventas_pos.id',
                'ventas_pos.codigo_ticket',
                'ventas_pos.total',
                'ventas_pos.created_at',
                'ventas_pos.tipo_comprobante',
                'usuario.nombres as cajero_nombre',
                'clientes.nombre_razon_social as cliente_nombre',
                'metodos_pago.nombre as metodo_pago'
            );

        if (! auth()->user()->esAdmin()) {
            $query->where('ventas_pos.cajero_id', auth()->id());
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('ventas_pos.codigo_ticket', 'like', "%{$search}%")
                    ->orWhere('clientes.nombre_razon_social', 'like', "%{$search}%");
            });
        }

        return Inertia::render('Admin/Pos/Historial', [
            'historial' => $query->orderBy('ventas_pos.created_at', 'desc')->paginate(15),
            'filters' => $request->only(['search']),
            'logoUrl' => ConfiguracionSitio::obtener('logo_url'),
        ]);
    }

    public function heldSales(Request $request)
    {
        $sales = DB::table('pos_held_sales')->where('usuario_id', $request->user('admin')->id)
            ->orderByDesc('id')->get(['id', 'snapshot', 'created_at'])
            ->map(fn ($row) => ['id' => $row->id, 'snapshot' => json_decode($row->snapshot, true), 'created_at' => $row->created_at]);

        return response()->json(['data' => $sales]);
    }

    public function holdSale(Request $request)
    {
        $data = $request->validate([
            'operation_key' => 'required|string|max:80|regex:/^[a-zA-Z0-9_-]+$/',
            'snapshot' => 'required|array',
            'snapshot.carrito' => 'required|array|min:1|max:200',
            'snapshot.carrito.*.variante_id' => 'required|integer|min:1',
            'snapshot.carrito.*.producto_nombre' => 'required|string|max:255',
            'snapshot.carrito.*.precio_unitario' => 'required|numeric|min:0',
            'snapshot.carrito.*.cantidad' => 'required|integer|min:1',
            'snapshot.carrito.*.stock' => 'required|integer|min:0',
            'snapshot.carrito.*.sku' => 'nullable|string|max:255',
            'snapshot.carrito.*.imagen' => 'nullable|string|max:2048',
            'snapshot.clienteDoc' => 'nullable|string|max:20',
            'snapshot.clienteTipo' => 'nullable|in:DNI,CE,PAS,RUC,OTRO',
            'snapshot.clienteNombre' => 'nullable|string|max:255',
            'snapshot.clienteApellidos' => 'nullable|string|max:100',
            'snapshot.clienteTelefono' => 'nullable|string|max:50',
            'snapshot.clienteCorreo' => 'nullable|email|max:150',
            'snapshot.clienteDireccion' => 'nullable|string|max:500',
            'snapshot.descuentoTipo' => 'required|in:fijo,porcentaje',
            'snapshot.descuentoValor' => 'nullable|numeric|min:0',
            'snapshot.metodoPagoId' => 'nullable|integer',
            'snapshot.total' => 'required|numeric|min:0',
            'snapshot.saleOperationKey' => 'nullable|uuid',
        ]);
        $userId = (int) $request->user('admin')->id;
        $data['snapshot']['saleOperationKey'] ??= \Ramsey\Uuid\Uuid::uuid5(\Ramsey\Uuid\Uuid::NAMESPACE_URL, 'kimora-held:'.$userId.':'.$data['operation_key'])->toString();
        $now = now();
        DB::table('pos_held_sales')->insertOrIgnore([
            'usuario_id' => $userId, 'operation_key' => $data['operation_key'],
            'snapshot' => json_encode($data['snapshot'], JSON_THROW_ON_ERROR), 'created_at' => $now, 'updated_at' => $now,
        ]);
        $row = DB::table('pos_held_sales')->where('usuario_id', $userId)->where('operation_key', $data['operation_key'])->first();

        abort_unless($row && json_decode($row->snapshot, true) == $data['snapshot'], 409);

        return response()->json(['id' => $row->id]);
    }

    public function deleteHeldSale(Request $request, int $id)
    {
        $deleted = DB::table('pos_held_sales')->where('usuario_id', $request->user('admin')->id)->where('id', $id)->delete();
        abort_unless($deleted, 404);

        return response()->noContent();
    }

    public function registrarVenta(ProcessPosSaleRequest $request)
    {
        try {
            $result = $this->posService->processSale($request->validated(), auth()->id());

            return redirect()->back()->with('success', "Venta {$result['codigo_ticket']} registrada. Total: S/ {$result['total']}")->with('venta_id', $result['venta_id']);
        } catch (\InvalidArgumentException $e) {
            return redirect()->back()->withErrors(['venta' => $e->getMessage()]);
        } catch (\Throwable $e) {
            Log::error('POS sale failed', ['exception' => $e]);
            return redirect()->back()->withErrors(['venta' => 'No se pudo registrar la venta. Verifica los datos e intenta nuevamente.']);
        }
    }

    public function buscarCliente(Request $request)
    {
        if (! $request->query('numero_documento')) {
            return response()->json(['error' => 'Documento requerido'], 400);
        }

        return response()->json($this->posService->findClientFromApi($request->query('tipo_documento', 'DNI'), $request->query('numero_documento')));
    }

    public function imprimirTicket($id)
    {
        $venta = DB::table('ventas_pos')
            ->leftJoin('clientes', 'ventas_pos.cliente_id', '=', 'clientes.id')
            ->leftJoin('usuario', 'ventas_pos.cajero_id', '=', 'usuario.id')
            ->select('ventas_pos.*', 'clientes.nombre_razon_social as cliente_nombre', 'clientes.numero_documento as cliente_doc', 'clientes.direccion as cliente_direccion', 'usuario.nombres as cajero_nombre')
            ->where('ventas_pos.id', $id)
            ->first();

        if (! $venta) {
            abort(404, 'Ticket no encontrado');
        }

        abort_unless(auth()->user()->esAdmin() || (int) $venta->cajero_id === (int) auth()->id(), 403);
        $snapshot = $venta->invoice_snapshot ? json_decode($venta->invoice_snapshot, true) : [];
        foreach (['nombre_razon_social' => 'cliente_nombre', 'numero_documento' => 'cliente_doc', 'direccion' => 'cliente_direccion'] as $source => $target) {
            if (isset($snapshot['cliente'][$source])) {
                $venta->$target = $snapshot['cliente'][$source];
            }
        }
        $items = DB::table('venta_pos_items')->where('venta_pos_id', $id)->get();

        return view('admin.pos.ticket', [
            'venta' => $venta,
            'items' => $items,
            'igvPorcentaje' => $snapshot['igv_porcentaje'] ?? 18,
            'logoUrl' => ConfiguracionSitio::obtener('logo_url'),
            'nombreTienda' => ConfiguracionSitio::obtener('nombre_tienda') ?: 'KIMORA STORE',
        ]);
    }

    public function buscarProductos(Request $request)
    {
        $productos = $this->posService->getProducts(
            $request->input('search'),
            $request->input('categoria')
        );

        return response()->json(['success' => true, 'data' => $productos]);
    }
}
