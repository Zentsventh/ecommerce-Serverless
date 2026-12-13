<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Services\Payments\CulqiExpiryTimestamp;
use Carbon\Carbon;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

final class CulqiExpiryTimestampTest extends TestCase
{
    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_it_parses_a_valid_database_timestamp(): void
    {
        $expiry = new CulqiExpiryTimestamp();
        $expected = strtotime('2026-12-10 12:30:00');

        $this->assertSame($expected, $expiry->from('2026-12-10 12:30:00'));
        $this->assertSame($expected, $expiry->from(new DateTimeImmutable('2026-12-10 12:30:00')));
    }

    public function test_missing_and_invalid_expiry_values_fail_closed_at_the_current_time(): void
    {
        Carbon::setTestNow('2026-12-10 12:00:00');
        $expected = Carbon::getTestNow()->getTimestamp();
        $expiry = new CulqiExpiryTimestamp();

        foreach ([null, '', 'not-a-date', '2026-02-30 12:00:00', 'tomorrow'] as $value) {
            $this->assertSame($expected, $expiry->from($value));
        }
        $this->assertSame($expected, $expiry->from(data_get([], 'expires_at')));
    }
}
