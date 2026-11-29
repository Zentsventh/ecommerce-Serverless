<?php

declare(strict_types=1);

namespace App\Services\Inventory;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

final class StockAvailability
{
    // Caller holds the variant lock; every inventory writer shares that lock.
    public static function reserved(int $variantId, ?string $exceptSessionId = null): int
    {
        if (! Schema::hasTable('reservas_stock')) {
            return 0;
        }

        return (int) DB::table('reservas_stock')
            ->where('variante_id', $variantId)
            ->where('expires_at', '>', now())
            ->when($exceptSessionId, fn ($query) => $query->where('session_id', '!=', $exceptSessionId))
            ->sum('cantidad');
    }

    public static function assertRemaining(int $variantId, int $remaining, ?string $exceptSessionId = null): void
    {
        if ($remaining < self::reserved($variantId, $exceptSessionId)) {
            throw ValidationException::withMessages(['cantidad' => 'La operación consumiría stock reservado para pedidos web.']);
        }
    }
}
