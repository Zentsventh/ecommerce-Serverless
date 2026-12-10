<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Services\Payments\CulqiConfiguration;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

final class PaymentsController
{
    public function __construct(private readonly CulqiConfiguration $culqiConfiguration) {}

    public function index(Request $request)
    {
        $filters = $this->validateFilters($request);
        $query = $this->transactionsQuery($filters);
        $transactions = (clone $query)->orderByDesc('payments.id')->paginate(25)->withQueryString();
        $stats = DB::table('payment_reconciliations')
            ->selectRaw("SUM(CASE WHEN status = 'applied' THEN 1 ELSE 0 END) as paid_count")
            ->selectRaw("SUM(CASE WHEN status IN ('prepared', 'authorizing', 'requires_action') THEN 1 ELSE 0 END) as pending_count")
            ->selectRaw("SUM(CASE WHEN status = 'needs_review' THEN 1 ELSE 0 END) as review_count")
            ->selectRaw("SUM(CASE WHEN status = 'declined' THEN 1 ELSE 0 END) as declined_count")
            ->selectRaw("SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) as expired_count")
            ->selectRaw("SUM(CASE WHEN status = 'applied' THEN amount ELSE 0 END) as gross_amount")
            ->first();
        $refundStats = DB::table('refund_requests')->where('status', 'confirmed')
            ->selectRaw('COUNT(*) as refund_count')->selectRaw('COALESCE(SUM(amount), 0) as refund_amount')->first();
        $decided = (int) ($stats->paid_count ?? 0) + (int) ($stats->declined_count ?? 0);
        $gross = (string) ($stats->gross_amount ?? '0.00');
        $refundAmount = (string) ($refundStats->refund_amount ?? '0.00');

        return Inertia::render('Admin/Pagos/Index', [
            'transactions' => $transactions,
            'filters' => $filters,
            'summary' => [
                'paid_count' => (int) ($stats->paid_count ?? 0),
                'pending_count' => (int) ($stats->pending_count ?? 0),
                'review_count' => (int) ($stats->review_count ?? 0),
                'declined_count' => (int) ($stats->declined_count ?? 0),
                'expired_count' => (int) ($stats->expired_count ?? 0),
                'refund_count' => (int) ($refundStats->refund_count ?? 0),
                'gross_amount' => $gross,
                'refund_amount' => $refundAmount,
                'net_before_fees' => number_format((float) $gross - (float) $refundAmount, 2, '.', ''),
                'approval_rate' => $decided > 0 ? round(((int) ($stats->paid_count ?? 0) / $decided) * 100, 1) : null,
                'commission' => null,
            ],
            'culqi' => $this->culqiConfiguration->status(),
            'webhookUrl' => route('api.webhooks.culqi'),
            'lastReconciliationAt' => DB::table('payment_reconciliations')->where('provider', 'culqi')->max('updated_at'),
            'lastSanitizedError' => DB::table('payment_reconciliations')->where('provider', 'culqi')->whereNotNull('error')->orderByDesc('updated_at')->value('error'),
        ]);
    }

    public function export(Request $request)
    {
        $filters = $this->validateFilters($request);
        $query = $this->transactionsQuery($filters)->orderByDesc('payments.id');

        return response()->streamDownload(function () use ($query): void {
            $output = fopen('php://output', 'w');
            fputcsv($output, ['Fecha', 'Pedido', 'Cliente', 'Correo', 'Proveedor', 'Metodo', 'Entorno', 'Referencia interna', 'Referencia proveedor', 'Moneda', 'Importe', 'Estado']);
            foreach ($query->cursor() as $row) {
                fputcsv($output, array_map($this->safeCsvCell(...), [
                    $row->created_at, $row->order_code, trim(($row->customer_name ?? '').' '.($row->customer_surname ?? '')),
                    $row->customer_email, $row->provider, $row->payment_method, $row->environment ?? 'sin_clasificar',
                    $row->purchase_number, $row->provider_reference, $row->currency, $row->amount, $row->status,
                ]));
            }
            fclose($output);
        }, 'pagos-kimora-'.now()->format('Ymd-His').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function show(int $payment)
    {
        $transaction = DB::table('payment_reconciliations as payments')
            ->join('pedido as orders', 'orders.id', '=', 'payments.pedido_id')
            ->leftJoin('usuario as customers', 'customers.id', '=', 'orders.usuario_id')
            ->where('payments.id', $payment)
            ->select([
                'payments.id', 'payments.pedido_id', 'payments.purchase_number', 'payments.provider', 'payments.provider_reference',
                'payments.payment_method', 'payments.environment', 'payments.amount', 'payments.amount_minor', 'payments.currency',
                'payments.status', 'payments.created_at', 'payments.updated_at', 'payments.approved_at', 'payments.expires_at',
                'payments.review_due_at', 'orders.codigo as order_code', 'orders.estado as order_status', 'orders.total as order_total',
                'orders.usuario_id', 'customers.nombres as customer_name', 'customers.apellidos as customer_surname', 'customers.email as customer_email',
            ])->first();
        abort_unless($transaction, 404);

        if ($transaction->provider !== 'culqi') {
            $transaction->provider_reference = null;
        }
        $attempts = DB::table('payment_reconciliations')->where('pedido_id', $transaction->pedido_id)->orderByDesc('id')
            ->get([
                'id', 'purchase_number', 'provider', 'provider_reference', 'payment_method', 'environment',
                'amount', 'amount_minor', 'currency', 'status', 'created_at', 'approved_at', 'expires_at',
            ])->map(static function (object $attempt): object {
                if ($attempt->provider !== 'culqi') {
                    $attempt->provider_reference = null;
                }
                return $attempt;
            });
        $webhooks = DB::table('webhook_logs')->where('provider', $transaction->provider)->where(function (Builder $query) use ($transaction): void {
            if ($transaction->provider_reference) $query->where('external_reference', $transaction->provider_reference);
            $query->orWhere('payload', 'like', '%'.$transaction->purchase_number.'%');
        })->orderByDesc('id')->get([
            'id', 'provider', 'event_id', 'type', 'status', 'attempt_count', 'external_reference',
            'received_at', 'processed_at', 'created_at',
        ]);

        return Inertia::render('Admin/Pagos/Show', [
            'transaction' => $transaction,
            'attempts' => $attempts,
            'webhooks' => $webhooks,
            'refunds' => DB::table('refund_requests')->where('pedido_id', $transaction->pedido_id)->orderByDesc('id')->get([
                'id', 'amount', 'status', 'confirmed_at', 'created_at', 'updated_at',
            ]),
            'providerTransactions' => DB::table('transacciones_pago')->where('pedido_id', $transaction->pedido_id)->orderByDesc('id')->get([
                'id', 'pasarela', 'monto', 'estado', 'created_at',
            ]),
        ]);
    }

    /** @return array<string, mixed> */
    private function validateFilters(Request $request): array
    {
        return $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'provider' => ['nullable', 'in:culqi,niubiz'],
            'status' => ['nullable', 'in:prepared,authorizing,requires_action,approved,applied,declined,expired,needs_review'],
            'method' => ['nullable', 'in:card,yape,pagoefectivo,mobile_wallet,cuotealo'],
            'environment' => ['nullable', 'in:test,live,unknown'],
            'customer' => ['nullable', 'string', 'max:120'],
            'order' => ['nullable', 'string', 'max:100'],
            'reference' => ['nullable', 'string', 'max:120'],
            'external_reference' => ['nullable', 'string', 'max:128'],
        ]);
    }

    /** @param array<string, mixed> $filters */
    private function transactionsQuery(array $filters): Builder
    {
        return DB::table('payment_reconciliations as payments')
            ->join('pedido as orders', 'orders.id', '=', 'payments.pedido_id')
            ->leftJoin('usuario as customers', 'customers.id', '=', 'orders.usuario_id')
            ->select([
                'payments.id', 'payments.purchase_number', 'payments.provider', 'payments.provider_reference',
                'payments.payment_method', 'payments.environment', 'payments.amount', 'payments.currency', 'payments.status',
                'payments.error', 'payments.created_at', 'payments.approved_at', 'orders.codigo as order_code',
                'orders.id as order_id', 'orders.usuario_id', 'orders.estado as order_status',
                'customers.nombres as customer_name', 'customers.apellidos as customer_surname', 'customers.email as customer_email',
            ])
            ->when($filters['from'] ?? null, fn (Builder $query, string $date) => $query->whereDate('payments.created_at', '>=', $date))
            ->when($filters['to'] ?? null, fn (Builder $query, string $date) => $query->whereDate('payments.created_at', '<=', $date))
            ->when($filters['provider'] ?? null, fn (Builder $query, string $provider) => $query->where('payments.provider', $provider))
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('payments.status', $status))
            ->when($filters['method'] ?? null, fn (Builder $query, string $method) => $query->where('payments.payment_method', $method))
            ->when($filters['environment'] ?? null, function (Builder $query, string $environment): void {
                $environment === 'unknown'
                    ? $query->whereNull('payments.environment')
                    : $query->where('payments.environment', $environment);
            })
            ->when($filters['customer'] ?? null, function (Builder $query, string $customer): void {
                $query->where(fn (Builder $query) => $query->where('customers.nombres', 'like', '%'.$customer.'%')
                    ->orWhere('customers.apellidos', 'like', '%'.$customer.'%')->orWhere('customers.email', 'like', '%'.$customer.'%'));
            })
            ->when($filters['order'] ?? null, function (Builder $query, string $order): void {
                $query->where(fn (Builder $query) => $query->where('orders.codigo', 'like', '%'.$order.'%')
                    ->orWhere('orders.id', 'like', '%'.$order.'%'));
            })
            ->when($filters['reference'] ?? null, fn (Builder $query, string $reference) => $query->where('payments.purchase_number', 'like', '%'.$reference.'%'))
            ->when($filters['external_reference'] ?? null, fn (Builder $query, string $reference) => $query->where('payments.provider_reference', 'like', '%'.$reference.'%'));
    }

    private function safeCsvCell(mixed $value): string
    {
        $cell = (string) ($value ?? '');
        return preg_match('/^[=+\-@]/', $cell) === 1 ? "'".$cell : $cell;
    }
}
