<?php

namespace Tests\Feature;

use App\Models\ProductoImagen;
use App\Rules\ProductImageInput;
use App\Services\Admin\Product\ImageUploadService;
use App\Services\Media\OptimizedImageService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class OptimizedImagesTest extends TestCase
{
    public function test_upload_generates_named_responsive_files_and_reuses_identical_content(): void
    {
        Storage::fake('public');
        Storage::fake('local');
        $file = UploadedFile::fake()->image('camera.png', 2000, 1000);
        $service = app(OptimizedImageService::class);
        $path = $service->store($file, 'productos/15', 'Taladro Bosch / Percusión');
        $this->assertMatchesRegularExpression('#^productos/15/taladro-bosch-percusion-[a-f0-9]{24}-v1-1600.webp$#', $path);
        foreach ([320, 640, 960, 1600] as $size) {
            $variant = str_replace('-1600.webp', '-'.$size.'.webp', $path);
            $dimensions = getimagesize(Storage::disk('public')->path($variant));
            $this->assertSame([$size, $size, IMAGETYPE_WEBP], array_slice($dimensions, 0, 3));
        }
        $this->assertSame($path, $service->store($file, 'productos/15', 'Taladro Bosch / Percusión'));
        $this->assertCount(4, Storage::disk('public')->allFiles());
        $originals = Storage::disk('local')->allFiles('image-originals/productos/15');
        $this->assertCount(1, $originals);
        $this->assertSame(hash_file('sha256', $file->getPathname()), hash_file('sha256', Storage::disk('local')->path($originals[0])));
        config(['filesystems.default' => 'azure']);
        $this->assertSame(Storage::disk('public')->url($path), (new ProductoImagen(['url' => $path]))->url);
    }

    public function test_banner_retains_aspect_ratio_and_has_bounded_dimensions(): void
    {
        Storage::fake('public');
        Storage::fake('local');
        $path = app(OptimizedImageService::class)->store(UploadedFile::fake()->image('banner.png', 2400, 800), 'banners', 'Campaña diciembre', false);
        $dimensions = getimagesize(Storage::disk('public')->path($path));
        $this->assertSame([1920, 640], array_slice($dimensions, 0, 2));
    }

    public function test_small_product_source_fills_large_variant_instead_of_sitting_in_white_space(): void
    {
        Storage::fake('public');
        Storage::fake('local');
        $path = tempnam(sys_get_temp_dir(), 'product-image-');
        $image = imagecreatetruecolor(80, 40);
        imagefill($image, 0, 0, imagecolorallocate($image, 220, 20, 20));
        imagepng($image, $path);
        imagedestroy($image);
        try {
            $file = new UploadedFile($path, 'small.png', 'image/png', null, true);
            $target = app(OptimizedImageService::class)->store($file, 'productos/15', 'Producto pequeño');
            $variant = Storage::disk('public')->path(str_replace('-1600.webp', '-640.webp', $target));
            $output = imagecreatefromwebp($variant);
            $rgb = imagecolorsforindex($output, imagecolorat($output, 40, 320));
            imagedestroy($output);
            $this->assertGreaterThan(150, $rgb['red']);
            $this->assertLessThan(70, $rgb['green']);
        } finally {
            unlink($path);
        }
    }

    public function test_invalid_content_never_creates_an_asset(): void
    {
        Storage::fake('public');
        try {
            app(OptimizedImageService::class)->store(UploadedFile::fake()->createWithContent('fake.png', '<?php echo 1;'), 'productos/1', 'Prueba');
            $this->fail('Invalid image accepted');
        } catch (ValidationException $e) {
            $this->assertCount(0, Storage::disk('public')->allFiles());
        }
    }

    public function test_failed_write_does_not_return_a_successful_path(): void
    {
        $disk = \Mockery::mock(\Illuminate\Filesystem\FilesystemAdapter::class);
        $disk->shouldReceive('exists')->andReturn(false);
        $disk->shouldReceive('put')->once()->andReturn(false);
        $disk->shouldReceive('delete')->once()->andReturn(true);
        Storage::shouldReceive('disk')->with('public')->andReturn($disk);
        $this->expectException(\RuntimeException::class);
        app(OptimizedImageService::class)->store(UploadedFile::fake()->image('test.png'), 'productos/1', 'Prueba');
    }

    public function test_failed_original_preservation_does_not_report_success(): void
    {
        Storage::fake('public');
        $public = Storage::disk('public');
        $private = \Mockery::mock(\Illuminate\Filesystem\FilesystemAdapter::class);
        $private->shouldReceive('exists')->once()->andReturn(false);
        $private->shouldReceive('writeStream')->once()->andReturn(false);
        $private->shouldReceive('delete')->once()->andReturn(true);
        Storage::shouldReceive('disk')->with('public')->andReturn($public);
        Storage::shouldReceive('disk')->with('local')->andReturn($private);
        $this->expectException(\RuntimeException::class);
        app(OptimizedImageService::class)->store(UploadedFile::fake()->image('test.png'), 'productos/1', 'Prueba');
    }

    public function test_original_can_be_preserved_when_storage_closes_the_stream(): void
    {
        Storage::fake('public');
        $public = Storage::disk('public');
        $private = \Mockery::mock(\Illuminate\Filesystem\FilesystemAdapter::class);
        $private->shouldReceive('exists')->once()->andReturn(false);
        $private->shouldReceive('writeStream')->once()->andReturnUsing(function ($path, $stream) {
            fclose($stream);
            return true;
        });
        $private->shouldReceive('move')->once()->andReturn(true);
        $private->shouldReceive('delete')->once()->andReturn(true);
        Storage::shouldReceive('disk')->with('public')->andReturn($public);
        Storage::shouldReceive('disk')->with('local')->andReturn($private);

        $path = app(OptimizedImageService::class)->store(UploadedFile::fake()->image('test.png'), 'productos/1', 'Prueba');
        $this->assertStringEndsWith('-1600.webp', $path);
    }

    public function test_legacy_image_can_be_copied_when_storage_closes_the_stream(): void
    {
        $public = \Mockery::mock(\Illuminate\Filesystem\FilesystemAdapter::class);
        $private = \Mockery::mock(\Illuminate\Filesystem\FilesystemAdapter::class);
        $public->shouldReceive('exists')->once()->andReturn(false);
        $private->shouldReceive('exists')->once()->andReturn(true);
        $private->shouldReceive('readStream')->once()->andReturnUsing(fn () => fopen('php://temp', 'r+'));
        $public->shouldReceive('writeStream')->once()->andReturnUsing(function ($path, $stream) {
            fclose($stream);
            return true;
        });
        Storage::shouldReceive('disk')->with('public')->andReturn($public);
        Storage::shouldReceive('disk')->with('local')->andReturn($private);

        $this->assertSame('productos/1/foto.jpg', app(ImageUploadService::class)->formatExistingImageUrl('/storage/productos/1/foto.jpg'));
    }

    public function test_path_and_url_validation_rejects_unsafe_references(): void
    {
        foreach (['../secret.png', 'productos/../../secret.png', 'javascript:alert(1)', '//evil.test/a.png', 'productos\\..\\a.png', '/storage/%2e%2e/a.png'] as $path) {
            $this->assertTrue(Validator::make(['image' => $path], ['image' => new ProductImageInput])->fails(), $path);
        }
        foreach (['productos/photo.webp', '/storage/productos/photo.webp', '/images/logo.svg', 'https://example.com/photo.jpg'] as $path) {
            $this->assertFalse(Validator::make(['image' => $path], ['image' => new ProductImageInput])->fails(), $path);
        }
    }

    public function test_excessive_dimensions_are_rejected_before_decoding(): void
    {
        $file = UploadedFile::fake()->image('wide.png', 8001, 1);
        $this->expectException(ValidationException::class);
        app(OptimizedImageService::class)->validateFile($file);
    }

    public function test_image_is_rejected_when_php_memory_limit_is_too_low(): void
    {
        $file = UploadedFile::fake()->image('large.png', 1500, 1500);
        $previous = ini_get('memory_limit');
        try {
            $limitMb = (int) ceil(memory_get_usage(true) / (1024 * 1024)) + 8;
            ini_set('memory_limit', $limitMb.'M');
            app(OptimizedImageService::class)->validateFile($file);
            $this->fail('Image should be rejected before decoding when memory is insufficient.');
        } catch (ValidationException $exception) {
            $this->assertStringContainsString('memoria disponible', $exception->getMessage());
        } finally {
            ini_set('memory_limit', $previous);
        }
    }
}
