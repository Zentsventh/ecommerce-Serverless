<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class InventarioMovimiento extends Model
{
    use HasFactory;

    protected $table = 'inventario_movimientos';

    protected $fillable = [
        'variante_id',
        'almacen_id',
        'usuario_id',
        'tipo',
        'cantidad',
        'stock_anterior',
        'stock_nuevo',
        'costo_unitario',
        'motivo',
        'referencia_tipo',
        'referencia_id',
        'operation_key',
    ];

    protected $casts = [
        'cantidad' => 'integer',
        'stock_anterior' => 'integer',
        'stock_nuevo' => 'integer',
        'costo_unitario' => 'decimal:4',
    ];

    public function getMotivoAttribute(?string $value): ?string
    {
        // Historical journal entries are immutable; recover only these exact
        // descriptions verified against the original database backup.
        return match ($value) {
            'Abastecimiento de lote oficial - Almac??n Central Ate' => 'Abastecimiento de lote oficial - Almacén Central Ate',
            'Rebalanceo de inventario seg??n presupuesto m??ximo S/ 50,000' => 'Rebalanceo de inventario según presupuesto máximo S/ 50,000',
            default => $value,
        };
    }

    /** @return BelongsTo<Variante, $this> */
    public function variante(): BelongsTo
    {
        return $this->belongsTo(Variante::class, 'variante_id');
    }

    /** @return BelongsTo<Usuario, $this> */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'usuario_id');
    }

    /**
     * Get the parent reference model (e.g. Pedido, VentaPos, Comprobante).
     */
    public function referencia(): MorphTo
    {
        return $this->morphTo();
    }
}
