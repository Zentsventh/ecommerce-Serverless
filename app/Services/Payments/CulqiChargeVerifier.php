<?php

declare(strict_types=1);

namespace App\Services\Payments;

final class CulqiChargeVerifier
{
    /** @param array<string, mixed> $charge */
    public function matches(array $charge, object $attempt, string $chargeId): bool
    {
        $amount = filter_var($charge['amount'] ?? null, FILTER_VALIDATE_INT);
        $currency = $charge['currency_code'] ?? $charge['currency'] ?? null;

        return ($charge['object'] ?? null) === 'charge'
            && ($charge['id'] ?? null) === $chargeId
            && is_string($attempt->provider_reference ?? null)
            && hash_equals($attempt->provider_reference, $chargeId)
            && $amount === (int) $attempt->amount_minor
            && $currency === (string) $attempt->currency
            && data_get($charge, 'outcome.type') === 'venta_exitosa'
            && hash_equals((string) $attempt->purchase_number, (string) data_get($charge, 'metadata.purchase_number'));
    }
}
