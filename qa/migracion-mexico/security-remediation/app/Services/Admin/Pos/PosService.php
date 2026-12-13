<?php

declare(strict_types=1);

namespace App\Services\Admin\Pos;

use App\Models\ConfiguracionSitio;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class PosService
{
    public function getProducts(?string $search = null, ?string $categoria = null): Collection
    {
        $primaryCategories = DB::table('producto_categoria as pc')
            ->join('categoria as c', 'c.id', '=', 'pc.categoria_id')
            ->where('c.activa', true)
            ->whereNull('c.deleted_at')
            ->groupBy('pc.producto_id')
            ->selectRaw('pc.producto_id, COALESCE(MIN(CASE WHEN c.categoria_padre_id IS NULL THEN c.id END), MIN(c.id)) as root_categoria_id');

        $reservedSub = Schema::hasTable('reservas_stock')
            ? DB::table('reservas_stock')
                ->where('expires_at', '>', now())
                ->groupBy('variante_id')
                ->selectRaw('variante_id, SUM(cantidad) as reservado')
            : null;

        $query = DB::table('producto')
            ->join('variante', 'variante.producto_id', '=', 'producto.id')
            ->leftJoin('producto_imagen', function ($join) {
                $join->on('producto_imagen.producto_id', '=', 'producto.id')
                    ->where('producto_imagen.orden', '=', 0);
            })
            ->leftJoin('marca', 'marca.id', '=', 'producto.marca_id')
            ->leftJoinSub($primaryCategories, 'pcat', 'pcat.producto_id', '=', 'producto.id')
            ->leftJoin('categoria', 'categoria.id', '=', 'pcat.root_categoria_id')
            ->whereNull('producto.deleted_at')
            ->whereNull('variante.deleted_at')
            ->where('variante.stock', '>', 0)
            ->where('producto.activo', true)
            ->where('variante.activo', true);

        $availableStock = 'CAST(variante.stock AS SIGNED) - COALESCE(res.reservado, 0)';
        if ($reservedSub) {
            $query->leftJoinSub($reservedSub, 'res', 'res.variante_id', '=', 'variante.id')
                ->whereRaw($availableStock.' > 0');
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('producto.nombre', 'like', "%{$search}%")
                    ->orWhere('variante.sku', 'like', "%{$search}%");
            });
        }

        if ($categoria && $categoria !== 'Todas') {
            $query->where('categoria.nombre', $categoria);
        }

        return $query->select(
            'producto.id as producto_id',
            'producto.nombre',
            'variante.id as variante_id',
            'variante.sku',
            'variante.precio',
            DB::raw($reservedSub ? $availableStock.' as stock' : 'variante.stock as stock'),
            'variante.stock_minimo',
            'variante.stock_seguridad',
            'variante.atributos',
            'producto_imagen.url as imagen',
            'marca.nombre as marca_nombre',
            'categoria.nombre as categoria_nombre'
        )->orderBy('producto.nombre')->limit(300)->get()->unique('variante_id')->values();
    }

    public function processSale(array $data, int $userId): array
    {
        return DB::transaction(function () use ($data, $userId) {
            DB::table('usuario')->where('id', $userId)->lockForUpdate()->first();
            $operationKey = $data['operation_key'] ?? null;
            if (! $operationKey) {
                throw new \InvalidArgumentException('Falta el identificador de la operación. Recarga el POS.');
            }
            $hash = hash('sha256', json_encode($data, JSON_THROW_ON_ERROR));
            $existing = DB::table('ventas_pos')->where('operation_key', $operationKey)->first();
            if ($existing) {
                if ((int) $existing->cajero_id !== $userId || $existing->operation_hash !== $hash) {
                    throw new \InvalidArgumentException('El identificador ya corresponde a otra venta.');
                }

                return ['venta_id' => $existing->id, 'codigo_ticket' => $existing->codigo_ticket, 'total' => (float) $existing->total];
            }

            $subtotalBruto = 0;
            $itemsValidados = [];
            $variantIds = array_column($data['items'], 'variante_id');
            if (count($variantIds) !== count(array_unique($variantIds))) {
                throw new \InvalidArgumentException('Agrupa las cantidades de cada variante en una sola línea.');
            }
            $items = $data['items'];
            usort($items, fn ($a, $b) => $a['variante_id'] <=> $b['variante_id']);

            foreach ($items as $item) {
                if ((int) $item['cantidad'] < 1) {
                    throw new \InvalidArgumentException('La cantidad debe ser positiva.');
                }
                $variante = DB::table('variante')->where('id', $item['variante_id'])->where('activo', true)->whereNull('deleted_at')->lockForUpdate()->first();
                if (! $variante) {
                    throw new \Exception('Variante no encontrada.');
                }
                $producto = DB::table('producto')->where('id', $variante->producto_id)
                    ->whereNull('deleted_at')->where('activo', true)->first();
                if (! $producto) {
                    throw new \InvalidArgumentException('El producto no está disponible para venta.');
                }

                $cantidadLocal = (int) $variante->stock;
                if (Schema::hasTable('reservas_stock')) {
                    $cantidadLocal -= (int) DB::table('reservas_stock')
                        ->where('variante_id', $item['variante_id'])
                        ->where('expires_at', '>', now())
                        ->sum('cantidad');
                }

                if ($cantidadLocal < $item['cantidad']) {
                    throw new \Exception('Stock disponible insuficiente para el producto: '.$item['producto_nombre']);
                }

                $precioReal = $variante->precio;
                $subtotalBruto += $precioReal * $item['cantidad'];

                $itemsValidados[] = [
                    'variante_id' => $item['variante_id'],
                    'producto_nombre' => $producto->nombre,
                    'cantidad' => $item['cantidad'],
                    'precio_unitario' => $precioReal,
                    'costo_unitario' => $variante->precio_compra,
                    'sku' => $variante->sku,
                ];
            }

            $descuento = floatval($data['descuento'] ?? 0);
            if ($descuento < 0 || $descuento > $subtotalBruto) {
                throw new \InvalidArgumentException('El descuento debe estar entre cero y el importe de la venta.');
            }
            if ($descuento > 0 && ! auth('admin')->user()?->esAdmin() && ! auth('admin')->user()?->tienePermiso('pos.descontar')) {
                throw new \InvalidArgumentException('Necesitas autorización para aplicar descuentos.');
            }
            $total = round($subtotalBruto - $descuento, 2);
            $cliente_id = $this->resolveClient($data['cliente'] ?? null);

            $pagos = ! empty($data['pagos']) ? $data['pagos'] : [['metodo_pago_id' => $data['metodo_pago_id'], 'monto' => $total]];
            foreach ($pagos as $pago) {
                if (! isset($pago['monto'], $pago['metodo_pago_id']) || $pago['monto'] < 0 ||
                    ! DB::table('metodos_pago')->where('id', $pago['metodo_pago_id'])->where('activo', true)->exists()) {
                    throw new \InvalidArgumentException('Los pagos requieren un importe válido y un método activo.');
                }
            }

            if (isset($data['pagos']) && is_array($data['pagos']) && count($data['pagos']) > 0) {
                $sumaPagos = array_sum(array_column($data['pagos'], 'monto'));
                if (round((float) $sumaPagos, 2) !== round($total, 2)) {
                    throw new \Exception('La suma de los pagos múltiples no coincide con el total de la venta.');
                }
            }

            $igvPorcentaje = (float) (ConfiguracionSitio::obtener('igv_porcentaje', '18'));
            $factor = 1 + ($igvPorcentaje / 100);
            $subtotal = round($total / $factor, 2);
            $igv = round($total - $subtotal, 2);

            $nextCorrelativo = ((int) DB::table('ventas_pos')->lockForUpdate()->max('id')) + 1;
            $codigoTicket = 'TK-'.str_pad((string) $nextCorrelativo, 6, '0', STR_PAD_LEFT);
            while (DB::table('ventas_pos')->where('codigo_ticket', $codigoTicket)->exists()) {
                $nextCorrelativo++;
                $codigoTicket = 'TK-'.str_pad((string) $nextCorrelativo, 6, '0', STR_PAD_LEFT);
            }

            $ventaId = DB::table('ventas_pos')->insertGetId([
                'codigo_ticket' => $codigoTicket,
                'operation_key' => $operationKey,
                'operation_hash' => $hash,
                'invoice_snapshot' => json_encode(['cliente' => $data['cliente'] ?? [], 'igv_porcentaje' => $igvPorcentaje], JSON_THROW_ON_ERROR),
                'cajero_id' => $userId,
                'cliente_id' => $cliente_id,
                'metodo_pago_id' => $data['metodo_pago_id'],
                'subtotal' => $subtotal,
                'descuento' => $descuento,
                'igv' => $igv,
                'total' => $total,
                'tipo_comprobante' => 'ticket',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if (isset($data['pagos']) && is_array($data['pagos']) && count($data['pagos']) > 0) {
                foreach ($data['pagos'] as $pago) {
                    if ($pago['monto'] > 0) {
                        DB::table('venta_pos_pagos')->insert([
                            'venta_pos_id' => $ventaId,
                            'metodo_pago_id' => $pago['metodo_pago_id'],
                            'monto' => $pago['monto'],
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                }
            } else {
                DB::table('venta_pos_pagos')->insert([
                    'venta_pos_id' => $ventaId,
                    'metodo_pago_id' => $data['metodo_pago_id'],
                    'monto' => $total,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            foreach ($itemsValidados as $lineIndex => $item) {
                DB::table('venta_pos_items')->insert([
                    'venta_pos_id' => $ventaId,
                    'variante_id' => $item['variante_id'],
                    'producto_nombre' => $item['producto_nombre'],
                    'cantidad' => $item['cantidad'],
                    'precio_unitario' => $item['precio_unitario'],
                    'costo_unitario' => $item['costo_unitario'],
                    'sku' => $item['sku'],
                    'subtotal' => $item['precio_unitario'] * $item['cantidad'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                app(\App\Services\Inventario\InventoryService::class)->registrarMovimiento(
                    varianteId: $item['variante_id'],
                    cantidad: -$item['cantidad'],
                    tipo: 'salida',
                    motivo: 'Venta POS - '.$codigoTicket,
                    usuarioId: $userId,
                    referencia: null,
                    costoUnitario: $item['costo_unitario'] === null ? null : (float) $item['costo_unitario'],
                    operationKey: 'pos:'.$ventaId.':'.$lineIndex
                );
            }

            return ['venta_id' => $ventaId, 'codigo_ticket' => $codigoTicket, 'total' => $total];
        });
    }

    private function resolveClient(?array $clienteData): ?int
    {
        if (! $clienteData || (empty($clienteData['numero_documento']) && empty($clienteData['nombre_razon_social']) && empty($clienteData['telefono']) && empty($clienteData['correo']))) {
            return null;
        }

        $documentType = strtoupper(trim($clienteData['tipo_documento'] ?? 'DNI'));
        $documentNumber = strtoupper(trim($clienteData['numero_documento'] ?? ''));
        if ($documentNumber === '') {
            $documentType = 'SIN_DOCUMENTO';
            $documentNumber = 'POS-'.strtoupper(\Illuminate\Support\Str::random(16));
        }
        $clientUsers = DB::table('usuario')->whereNull('deleted_at')->where('tipo_documento', $documentType)->where('dni', $documentNumber)->pluck('id');
        $userId = $clientUsers->count() === 1 ? $clientUsers->first() : null;
        $clienteRow = DB::table('clientes')->where('tipo_documento', $documentType)->where('numero_documento', $documentNumber)->first();
        if ($clienteRow) {
            DB::table('clientes')->where('id', $clienteRow->id)->update([
                'nombre_razon_social' => $clienteData['nombre_razon_social'] ?? $clienteRow->nombre_razon_social,
                'direccion' => $clienteData['direccion'] ?? $clienteRow->direccion,
                'nombres' => ($clienteData['nombres'] ?? null) ?: $clienteRow->nombres,
                'apellidos' => ($clienteData['apellidos'] ?? null) ?: $clienteRow->apellidos,
                'telefono' => ($clienteData['telefono'] ?? null) ?: $clienteRow->telefono,
                'correo' => ($clienteData['correo'] ?? null) ?: $clienteRow->correo,
                'updated_at' => now(),
            ]);

            return $clienteRow->id;
        }

        return DB::table('clientes')->insertGetId([
            'tipo_documento' => $documentType,
            'usuario_id' => $userId,
            'numero_documento' => $documentNumber,
            'nombre_razon_social' => $clienteData['nombre_razon_social'] ?? 'Sin Nombre',
            'direccion' => $clienteData['direccion'] ?? '',
            'nombres' => $clienteData['nombres'] ?? null,
            'apellidos' => $clienteData['apellidos'] ?? null,
            'telefono' => $clienteData['telefono'] ?? null,
            'correo' => $clienteData['correo'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function findClientFromApi(string $tipoDocumento, string $numeroDocumento): array
    {
        $tipoDocumento = strtoupper(trim($tipoDocumento));
        $numeroDocumento = trim($numeroDocumento);

        $cliente = DB::table('clientes')->where('numero_documento', $numeroDocumento)->first();
        if ($cliente) {
            return [
                'success' => true,
                'origen' => 'local',
                'data' => [
                    'nombre_razon_social' => $cliente->nombre_razon_social,
                    'direccion' => $cliente->direccion,
                    'tipo_documento' => $cliente->tipo_documento,
                ],
            ];
        }

        if ($tipoDocumento === 'DNI') {
            $usuario = DB::table('usuario')->whereNull('deleted_at')->where('dni', $numeroDocumento)->first();
            if ($usuario) {
                $dir = DB::table('direccion_usuario')->where('usuario_id', $usuario->id)->orderByDesc('es_principal')->value('direccion') ?? '';

                return [
                    'success' => true,
                    'origen' => 'local',
                    'data' => [
                        'nombre_razon_social' => trim($usuario->nombres.' '.$usuario->apellidos),
                        'direccion' => (string) $dir,
                        'tipo_documento' => 'DNI',
                    ],
                ];
            }
        }

        $apiResult = app(\App\Services\Api\DocumentApiService::class)->consultar($tipoDocumento, $numeroDocumento);
        if (! empty($apiResult['success']) && is_array($apiResult['data'] ?? null)) {
            $apiData = $apiResult['data'];
            $nombre = $tipoDocumento === 'RUC'
                ? trim((string) ($apiData['nombre_o_razon_social'] ?? ''))
                : trim(
                    (string) ($apiData['nombres'] ?? '').' '.
                    (string) ($apiData['apellido_paterno'] ?? '').' '.
                    (string) ($apiData['apellido_materno'] ?? '')
                );

            if ($nombre !== '') {
                return [
                    'success' => true,
                    'origen' => 'api',
                    'data' => [
                        'nombre_razon_social' => preg_replace('/\s+/', ' ', $nombre),
                        'direccion' => (string) ($apiData['direccion'] ?? ''),
                        'tipo_documento' => $tipoDocumento,
                    ],
                ];
            }
        }

        return [
            'success' => false,
            'error' => $apiResult['message'] ?? 'No encontrado en API, ingrese los datos manualmente.',
        ];
    }
}
