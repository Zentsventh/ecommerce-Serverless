<?php

declare(strict_types=1);

namespace App\Services\Orders;

use App\Models\Pedido;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class OrderQueryService
{
    /**
     * Retrieves paginated orders based on filters.
     *
     * @param array<string, mixed> $filters
     * @return LengthAwarePaginator
     */
    public function getPaginatedOrders(array $filters): LengthAwarePaginator
    {
        $query = $this->buildOrdersQuery($filters);
        $sort = in_array($filters['sort'] ?? '', ['asc', 'desc']) ? $filters['sort'] : 'desc';
        $requestedPerPage = (int) ($filters['per_page'] ?? 20);
        $perPage = in_array($requestedPerPage, [10, 20, 50], true) ? $requestedPerPage : 20;

        return $query->orderBy('created_at', $sort)->paginate($perPage)->withQueryString();
    }

    public function getStatusCounts(array $filters): array
    {
        // Replace the list projection so strict SQL modes only see grouped fields.
        $counts = $this->buildOrdersQuery($filters, false)
            ->without('usuario')
            ->select(DB::raw('LOWER(estado) as estado_key'), DB::raw('COUNT(*) as aggregate'))
            ->groupBy(DB::raw('LOWER(estado)'))
            ->pluck('aggregate', 'estado_key')
            ->map(fn ($count) => (int) $count)
            ->all();
        $counts['todos'] = array_sum($counts);

        return $counts;
    }

    /** @return Builder<Pedido> */
    public function getExportOrdersQuery(array $filters): Builder
    {
        return $this->buildOrdersQuery($filters);
    }

    /** @return Builder<Pedido> */
    private function buildOrdersQuery(array $filters, bool $includeStatus = true): Builder
    {
        $query = Pedido::query()
            ->select([
                'id',
                'codigo',
                'usuario_id',
                'total',
                'estado',
                'created_at'
            ])
            ->with(['usuario' => function ($q) {
                $q->select('id', 'nombres', 'apellidos', 'email');
            }]);

        if (!empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('codigo', 'like', "%{$search}%")
                    ->orWhere('documento_cliente', 'like', "%{$search}%")
                    ->orWhereHas('usuario', function ($u) use ($search) {
                        $u->where('nombres', 'like', "%{$search}%")
                            ->orWhere('apellidos', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%")
                            ->orWhere('dni', 'like', "%{$search}%");
                    });
            });
        }

        if ($includeStatus && !empty($filters['estado']) && in_array(strtolower((string) $filters['estado']), ['pendiente', 'pagado', 'procesando', 'enviado', 'completado', 'cancelado'], true)) {
            $query->whereRaw('LOWER(estado) = ?', [strtolower((string) $filters['estado'])]);
        }

        if (!empty($filters['date_start'])) {
            $query->whereDate('created_at', '>=', $filters['date_start']);
        }
        if (!empty($filters['date_end'])) {
            $query->whereDate('created_at', '<=', $filters['date_end']);
        }

        return $query;
    }

    public function getOrderForShow(int $id): Pedido
    {
        return Pedido::query()
            ->with([
                'usuario' => fn($q) => $q->select('id', 'nombres', 'apellidos', 'email', 'telefono'),
                'items.variante.producto:id,nombre',
                'items.variante.producto.imagenes' => fn ($q) => $q->orderBy('orden')->select('id', 'producto_id', 'url', 'orden'),
                'envio',
                'pago'
            ])
            ->findOrFail($id);
    }

    public function getOrderForUpdate(int $id): Pedido
    {
        return Pedido::query()->with(['envio', 'items', 'usuario', 'pago'])->findOrFail($id);
    }
    
    public function getOrderForRefund(int $id): Pedido
    {
        return Pedido::query()->with(['pago', 'items', 'usuario'])->findOrFail($id);
    }
    
    public function getOrderForInvoice(int $id): Pedido
    {
        return Pedido::query()->with(['usuario', 'items.variante.producto', 'envio', 'pago'])->findOrFail($id);
    }
}
