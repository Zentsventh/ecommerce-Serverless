<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OffsiteBackupRetentionTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->unsignedInteger('last_activity')->index();
        });
        Storage::fake('cloud-backup');
        config([
            'database_operations.offsite_disk' => 'cloud-backup',
            'database_operations.retention_days' => 30,
        ]);
    }

    public function test_remote_retention_removes_only_expired_verified_backups_and_keeps_two_verified(): void
    {
        \Carbon\Carbon::setTestNow('2026-12-10 12:00:00');
        $verified = [];
        foreach ([40, 35, 31, 29, 1] as $index => $age) {
            $name = 'backup-'.now()->subDays($age)->format('Ymd-His').'-'.str_pad(dechex($index), 6, '0', STR_PAD_LEFT);
            $this->putBackup($name, true, $age);
            $verified[] = $name;
        }
        $unverified = 'backup-'.now()->subDays(60)->format('Ymd-His').'-abcdef';
        $this->putBackup($unverified, false, 60);

        DB::table('sessions')->insert(['id' => 'expired-session', 'last_activity' => now()->subDays(2)->timestamp]);
        $this->artisan('store:prune-operational')->assertSuccessful();

        foreach (array_slice($verified, 0, 3) as $name) {
            Storage::disk('cloud-backup')->assertMissing('database-backups/'.$name.'.sql.gz.enc');
            Storage::disk('cloud-backup')->assertMissing('database-backups/'.$name.'.json');
        }
        foreach (array_slice($verified, 3) as $name) {
            Storage::disk('cloud-backup')->assertExists('database-backups/'.$name.'.sql.gz.enc');
            Storage::disk('cloud-backup')->assertExists('database-backups/'.$name.'.json');
        }
        Storage::disk('cloud-backup')->assertExists('database-backups/'.$unverified.'.sql.gz.enc');
        Storage::disk('cloud-backup')->assertExists('database-backups/'.$unverified.'.json');
        $this->assertSame(0, DB::table('sessions')->count());
    }

    public function test_runtime_database_user_bootstrap_refuses_non_mysql_connections(): void
    {
        config(['database.default' => 'sqlite']);

        $this->artisan('cloud:ensure-app-database-user')
            ->expectsOutput('Se requiere MySQL, un usuario de aplicación válido y una contraseña de al menos 32 caracteres.')
            ->assertFailed();
    }

    protected function tearDown(): void
    {
        \Carbon\Carbon::setTestNow();
        parent::tearDown();
    }

    private function putBackup(string $name, bool $verified, int $age): void
    {
        $basePath = 'database-backups/'.$name;
        Storage::disk('cloud-backup')->put($basePath.'.sql.gz.enc', 'encrypted');
        Storage::disk('cloud-backup')->put($basePath.'.json', json_encode([
            'file' => $name.'.sql.gz.enc',
            'created_at' => now()->subDays($age)->toIso8601String(),
            'last_restore_verified_at' => $verified ? now()->subDays($age)->toIso8601String() : null,
        ], JSON_THROW_ON_ERROR));
    }
}
