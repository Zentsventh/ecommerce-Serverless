<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Exports\DashboardExport;
use App\Http\Controllers\Controller;
use App\Models\ConfiguracionSitio;
use App\Models\Pedido;
use App\Models\Producto;
use App\Services\Admin\Warehouse\ProductStockSummary;
use App\Services\Admin\Dashboard\AnalyticsService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class DashboardController extends Controller
{
    public function __construct(
        private readonly AnalyticsService $analyticsService
    ) {}

    public function index(Request $request)
    {
        $user = $request->user('admin');
        if (! app(AdminAuthController::class)->destination($user)) {
            return redirect()->route('admin.login');
        }

        $summary = [];
        if ($user->tienePermiso('ver_pedidos')) {
            $summary['pendientes'] = Pedido::whereRaw('LOWER(estado) = ?', ['pendiente'])->count();
            $summary['pagados'] = Pedido::whereRaw('LOWER(estado) = ?', ['pagado'])->count();
            $summary['preparacion'] = Pedido::whereRaw('LOWER(estado) = ?', ['procesando'])->count();
        }
        if ($user->tienePermiso('ver_productos')) {
            $stock = ProductStockSummary::attach(Producto::query());
            $summary['stock_bajo'] = ProductStockSummary::filter(clone $stock, 'stock_bajo')->count();
            $summary['agotados'] = ProductStockSummary::filter(clone $stock, 'agotados')->count();
        }

        return Inertia::render('Admin/Inicio', [
            'summary' => $summary,
        ]);
    }

    public function globalSearch(Request $request)
    {
        $request->validate(['q' => 'nullable|string|max:200']);
        $q = (string) $request->query('q', '');
        if (! $q) {
            return response()->json(['productos' => [], 'pedidos' => [], 'usuarios' => []]);
        }

        return response()->json($this->analyticsService->searchGlobal($q, auth()->user()));
    }

    public function exportarPdf(Request $request)
    {
        $this->validateReportFilters($request);
        $startDate = $request->query('start_date', now()->subDays(30)->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());
        $status = $request->query('status');
        $q = $request->query('q');

        $stats = $this->analyticsService->getDashboardStats($startDate, $endDate, 'created_at', 'desc', $status, $q);

        $logoUrl = ConfiguracionSitio::obtener('logo_url');
        $logoBase64 = null;
        $candidates = [];
        if ($logoUrl) {
            $candidates[] = public_path(ltrim($logoUrl, '/'));
            $candidates[] = storage_path('app/public/'.str_replace('public/', '', ltrim($logoUrl, '/')));
        }
        $candidates[] = public_path('images/logofactura.png');
        $candidates[] = public_path('images/logo-kimura.png');
        foreach ($candidates as $candidate) {
            if (is_file($candidate)) {
                $logoBase64 = 'data:'.mime_content_type($candidate).';base64,'.base64_encode(file_get_contents($candidate));
                break;
            }
        }

        $data = [
            'startDate' => $startDate,
            'endDate' => $endDate,
            'ventasWeb' => $stats['ventasWeb'],
            'ventasPos' => $stats['ventasPos'],
            'ventasTotal' => $stats['ventasTotal'],
            'costosTotal' => $stats['costosTotal'],
            'gananciaNeta' => $stats['gananciaNeta'],
            'pedidosCount' => $stats['totalPedidos'],
            'pedidos' => $stats['pedidosRecientes'],
            'logoBase64' => $logoBase64,
            'stockBajo' => array_slice($this->analyticsService->getLowStock(8), 0, 8),
            'topProductosVendidos' => $this->analyticsService->getTopProducts($startDate, $endDate),
        ];

        return Pdf::loadView('pdf.dashboard', $data)
            ->setPaper('A4', 'portrait')
            ->download('reporte_dashboard_'.date('Y-m-d').'.pdf');
    }

    public function exportarExcel(Request $request)
    {
        $this->validateReportFilters($request);
        $startDate = $request->query('start_date', now()->subDays(30)->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());
        $status = $request->query('status');
        $q = $request->query('q');

        $stats = $this->analyticsService->getDashboardStats($startDate, $endDate, 'created_at', 'desc', $status, $q);

        $data = [
            'startDate' => $startDate,
            'endDate' => $endDate,
            'ventasTotal' => $stats['ventasTotal'],
            'costosTotal' => $stats['costosTotal'],
            'gananciaNeta' => $stats['gananciaNeta'],
            'pedidosCount' => $stats['totalPedidos'],
            'pedidos' => $stats['pedidosRecientes'],
            'topProductosVendidos' => $this->analyticsService->getTopProducts($startDate, $endDate),
        ];

        return Excel::download(
            new DashboardExport($data),
            'reporte_dashboard_'.date('Y-m-d').'.xlsx'
        );
    }

    private function validateReportFilters(Request $request): void
    {
        $request->validate([
            'start_date' => 'sometimes|required|date_format:Y-m-d',
            'end_date' => 'sometimes|required|date_format:Y-m-d|after_or_equal:start_date',
            'status' => 'nullable|in:pendiente,pagado,procesando,enviado,completado,cancelado',
            'q' => 'nullable|string|max:200',
        ]);
    }
}
