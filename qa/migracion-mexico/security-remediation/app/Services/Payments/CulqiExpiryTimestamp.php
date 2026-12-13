<?php

declare(strict_types=1);

namespace App\Services\Payments;

use DateTimeImmutable;
use DateTimeInterface;

final class CulqiExpiryTimestamp
{
    public function from(mixed $value): int
    {
        if ($value instanceof DateTimeInterface) {
            return $value->getTimestamp();
        }

        if (! is_string($value)
            || preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $value) !== 1) {
            return now()->getTimestamp();
        }

        $date = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $value);
        $errors = DateTimeImmutable::getLastErrors();

        if (! $date
            || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))
            || $date->format('Y-m-d H:i:s') !== $value) {
            return now()->getTimestamp();
        }

        return $date->getTimestamp();
    }
}
