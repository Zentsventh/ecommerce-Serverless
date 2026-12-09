<?php

declare(strict_types=1);

namespace Tests\MySQL;

use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class StrictModeTest extends TestCase
{
    public function test_mysql_connection_runs_with_strict_sql_mode(): void
    {
        $this->assertSame('mysql', DB::connection()->getDriverName());
        $this->assertTrue(config('database.connections.mysql.strict'));

        $mode = (string) DB::selectOne('SELECT @@SESSION.sql_mode AS mode')->mode;
        $this->assertStringContainsString('STRICT_TRANS_TABLES', $mode);
        $this->assertStringContainsString('ONLY_FULL_GROUP_BY', $mode);
    }
}
