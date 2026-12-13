<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImageMaintenanceTest extends TestCase
{
    private string $migrationBackupDirectory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrationBackupDirectory = sys_get_temp_dir().DIRECTORY_SEPARATOR.'image-maintenance-'.\Illuminate\Support\Str::uuid();
        config(['images.migration_backup_path' => $this->migrationBackupDirectory]);
        Storage::fake('public');
        Storage::fake('local');
        Schema::create('producto', function (Blueprint $table) { $table->id(); $table->string('nombre'); });
        Schema::create('producto_imagen', function (Blueprint $table) {
            $table->id(); $table->integer('producto_id'); $table->string('url');
        });
        DB::table('producto')->insert(['id' => 1, 'nombre' => 'Taladro profesional']);
    }

    protected function tearDown(): void
    {
        \Illuminate\Support\Facades\File::deleteDirectory($this->migrationBackupDirectory);
        parent::tearDown();
    }

    public function test_migration_is_opt_in_idempotent_and_keeps_originals_and_remote_references(): void
    {
        $file = UploadedFile::fake()->image('legacy.png', 400, 200);
        Storage::disk('public')->put('productos/legacy.png', file_get_contents($file->getPathname()));
        DB::table('producto_imagen')->insert([
            ['id' => 1, 'producto_id' => 1, 'url' => '/storage/productos/legacy.png'],
            ['id' => 2, 'producto_id' => 1, 'url' => 'https://external.test/image.png'],
        ]);
        $this->artisan('images:optimize-products')->assertSuccessful();
        $this->assertSame('/storage/productos/legacy.png', DB::table('producto_imagen')->where('id', 1)->value('url'));
        $this->artisan('images:optimize-products', ['--apply' => true])->assertSuccessful();
        $path = DB::table('producto_imagen')->where('id', 1)->value('url');
        $this->assertStringStartsWith('productos/1/taladro-profesional-', $path);
        Storage::disk('public')->assertExists('productos/legacy.png');
        $this->assertSame('https://external.test/image.png', DB::table('producto_imagen')->where('id', 2)->value('url'));
        $this->artisan('images:optimize-products', ['--apply' => true])->assertSuccessful();
        $this->assertCount(5, Storage::disk('public')->allFiles());
    }

    public function test_cleanup_retains_shared_variants_and_only_reports_old_managed_orphans(): void
    {
        $base = 'productos/1/taladro-0123456789abcdef01234567-v1-';
        $orphan = 'productos/1/otro-0123456789abcdef01234567-v1-640.webp';
        foreach ([$base.'320.webp', $base.'1600.webp', $orphan, 'productos/legacy.png'] as $path) {
            Storage::disk('public')->put($path, 'fixture');
            touch(Storage::disk('public')->path($path), now()->subDays(40)->timestamp);
        }
        DB::table('producto_imagen')->insert(['producto_id' => 1, 'url' => '/storage/'.$base.'320.webp']);
        $this->artisan('images:quarantine-unused')
            ->expectsOutput($orphan)
            ->expectsOutput('1 archivos sin referencias. Solo auditoría; usa --apply durante mantenimiento para moverlos.')
            ->assertSuccessful();
        $this->assertCount(4, Storage::disk('public')->allFiles());
        $this->artisan('images:quarantine-unused', ['--apply' => true])->assertFailed();
        $this->assertCount(4, Storage::disk('public')->allFiles());
    }
}
