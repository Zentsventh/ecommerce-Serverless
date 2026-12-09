<?php

declare(strict_types=1);

namespace App\Services\Analytics;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

final class StorefrontMetrics
{
    private const EVENTS = ['search', 'search_empty', 'filters', 'cart_add', 'checkout_start', 'checkout_review', 'checkout_payment'];

    public static function record(string $event): void
    {
        if (! in_array($event, self::EVENTS, true)) return;
        try {
            if (! Schema::hasTable('storefront_daily_metrics')) return;
            $key = ['day' => now()->toDateString(), 'event' => $event];
            DB::table('storefront_daily_metrics')->insertOrIgnore([...$key, 'total' => 0]);
            DB::table('storefront_daily_metrics')->where($key)->increment('total');
        } catch (\Throwable $exception) {
            // La analítica no debe interrumpir una compra.
            report($exception);
        }
    }

    public static function lastThirtyDays(): ?array
    {
        if (! Schema::hasTable('storefront_daily_metrics')) return null;
        $activity = DB::table('storefront_daily_metrics')->where('day', '>=', now()->subDays(29)->toDateString())
            ->where('day', '<=', now()->toDateString())->groupBy('event')
            ->selectRaw('event, SUM(total) as total')->pluck('total', 'event')->map(fn ($value) => (int) $value)->all();
        if (Schema::hasTable('payment_reconciliations')) {
            $activity['paid_orders'] = DB::table('payment_reconciliations')->where('status', 'applied')
                ->where('updated_at', '>=', now()->subDays(29)->startOfDay())
                ->where('updated_at', '<=', now())->distinct()->count('pedido_id');
        }
        return $activity;
    }
}
