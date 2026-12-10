<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOrderStateRequest;
use App\Services\Orders\ExportOrderService;
use App\Services\Orders\OrderQueryService;
use App\Services\Orders\RefundOrderService;
use App\Services\Orders\UpdateOrderStatusService;
use App\Services\Payments\CulqiRefundService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    public function __construct(
        private readonly OrderQueryService $orderQueryService,
        private readonly UpdateOrderStatusService $updateOrderStatusService,
        private readonly RefundOrderService $refundOrderService,
        private readonly CulqiRefundService $culqiRefundService,
        private readonly ExportOrderService $exportOrderService
    ) {}

    public function index(Request $request): Response
    {
        $pedidos = $this->orderQueryService->getPaginatedOrders($request->all());

        return Inertia::render('Admin/Pedidos/Index', [
            'pedidos' => $pedidos,
            'statusCounts' => $this->orderQueryService->getStatusCounts($request->all()),
            'filtros' => [
                'search' => $request->search,
                'estado' => $request->estado,
                'date_start' => $request->date_start,
                'date_end' => $request->date_end,
                'sort' => $request->input('sort', 'desc'),
                'per_page' => $request->input('per_page', '20'),
            ],
        ]);
    }

    public function show(int $id): Response
    {
        $pedido = $this->orderQueryService->getOrderForShow($id);

        return Inertia::render('Admin/Pedidos/Show', [
            'pedido' => $pedido,
            'paymentReviews' => DB::table('payment_reconciliations')->where('pedido_id', $pedido->id)->whereIn('status', ['authorizing', 'requires_action', 'approved', 'needs_review'])->select('purchase_number', 'amount', 'status', 'provider', 'created_at')->get(),
            'refunds' => DB::table('refund_requests')->where('pedido_id', $pedido->id)->orderByDesc('id')->get(),
            'paymentProvider' => $pedido->pago?->metodo,
        ]);
    }

    public function updateEstado(UpdateOrderStateRequest $request, int $id)
    {
        $pedido = $this->orderQueryService->getOrderForUpdate($id);

        try {
            $this->updateOrderStatusService->execute($pedido, $request->validated());

            return redirect()->back()->with('success', 'Estado del pedido y envío actualizado.');
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', $e instanceof \InvalidArgumentException ? $e->getMessage() : 'Ocurrió un error al actualizar el estado del pedido.');
        }
    }

    public function reembolsar(Request $request, int $id)
    {
        $pedido = $this->orderQueryService->getOrderForRefund($id);

        if ($pedido->pago?->metodo === 'culqi') {
            $data = $request->validate([
                'amount' => ['required', 'regex:/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/'],
                'reason' => ['required', 'in:solicitud_comprador,fraudulento,duplicado,error_operativo'],
                'verified' => ['required', 'accepted'],
            ]);
            $result = $this->culqiRefundService->refund($pedido, $data['amount'], $data['reason'], (int) auth('admin')->id());
            return back()->with($result['success'] ? 'success' : 'error', $result['message']);
        }

        $result = $this->refundOrderService->execute($pedido);

        if (! $result['success']) {
            return redirect()->back()->with('error', $result['message']);
        }

        return redirect()->back()->with('success', $result['message']);
    }

    public function confirmarSolicitud(Request $request, int $id, int $refundId)
    {
        $data = $request->validate([
            'provider_reference' => 'required|string|max:128',
            'amount' => 'required|numeric|gt:0',
            'evidence' => 'required|string|min:20|max:5000',
            'verified' => 'required|accepted',
        ]);
        $this->refundOrderService->confirmRequest(
            $this->orderQueryService->getOrderForRefund($id),
            $refundId,
            $data,
            (int) auth('admin')->id()
        );

        return back()->with('success', 'Devolución de dinero confirmada con evidencia.');
    }

    public function export(Request $request)
    {
        $filters = $request->validate([
            'scope' => 'nullable|in:resultados,todo',
            'search' => 'nullable|string|max:200',
            'estado' => 'nullable|in:pendiente,pagado,procesando,enviado,completado,cancelado',
            'date_start' => 'nullable|date_format:Y-m-d',
            'date_end' => 'nullable|date_format:Y-m-d|after_or_equal:date_start',
        ]);

        return $this->exportOrderService->exportDownload(
            ($filters['scope'] ?? 'todo') === 'resultados' ? $filters : []
        );
    }
}
