<?php

declare(strict_types=1);

namespace App\Services\Payments;

/** Exact conversion for PEN amounts stored as decimal strings. */
final class MinorUnits
{
    public static function fromDecimal(string $amount): int
    {
        $amount = trim($amount);
        if (preg_match('/^(0|[1-9][0-9]*)(?:\.([0-9]{1,2}))?$/D', $amount, $matches) !== 1) {
            throw new \InvalidArgumentException('El importe no tiene un formato monetario válido.');
        }

        $whole = filter_var($matches[1], FILTER_VALIDATE_INT);
        $fraction = (int) str_pad($matches[2] ?? '', 2, '0');
        if ($whole === false || $whole > intdiv(PHP_INT_MAX - $fraction, 100)) {
            throw new \InvalidArgumentException('El importe excede el rango admitido.');
        }

        return ($whole * 100) + $fraction;
    }

    public static function toDecimal(int $amount): string
    {
        if ($amount < 0) {
            throw new \InvalidArgumentException('El importe no puede ser negativo.');
        }

        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }
}
