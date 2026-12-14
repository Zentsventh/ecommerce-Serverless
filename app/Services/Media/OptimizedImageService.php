<?php

declare(strict_types=1);

namespace App\Services\Media;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

/** Immutable, content-addressed public assets. No remote downloads or request-time resizing. */
final class OptimizedImageService
{
    public const PRODUCT_SIZES = [320, 640, 960, 1600];
    public const MAX_PIXELS = 16000000;

    public function store(UploadedFile $file, string $directory, string $name, bool $product = true): string
    {
        $this->validateFile($file);
        if (!preg_match('#^(productos/[1-9][0-9]*|banners)$#D', $directory)) {
            throw new \InvalidArgumentException('Directorio de imágenes inválido.');
        }

        $slug = Str::slug(Str::limit($name, 100, '')) ?: 'imagen';
        // Version the processing recipe so a future algorithm never overwrites cached assets.
        $hash = substr(hash_file('sha256', $file->getPathname()), 0, 24);
        $base = $directory.'/'.$slug.'-'.$hash.'-v1';
        $target = $base.($product ? '-1600.webp' : '-banner.webp');
        $disk = Storage::disk('public');
        $sizes = $product ? self::PRODUCT_SIZES : [1920];
        $paths = array_map(fn ($size) => $base.($product ? '-'.$size.'.webp' : '-banner.webp'), $sizes);
        if (collect($paths)->every(fn ($path) => $disk->exists($path))) {
            $this->preserveOriginal($file, $base);
            return $target;
        }

        $manager = new ImageManager(new Driver(), autoOrientation: true, decodeAnimation: false, strip: true);
        try {
            $original = $manager->read($file->getPathname());
        } catch (\Throwable $e) {
            throw ValidationException::withMessages(['imagenes' => 'No se pudo leer la imagen. Usa JPG, PNG o WebP válido.']);
        }

        foreach ($sizes as $index => $size) {
            $path = $paths[$index];
            if ($disk->exists($path)) {
                continue;
            }
            $image = clone $original;
            if ($product) {
                // Fill the requested canvas so small source photos remain legible.
                $image->scale(width: $size, height: $size)->resizeCanvas($size, $size, background: 'ffffff');
            } else {
                $image->scaleDown(width: 1920, height: 1920);
            }
            $bytes = $image->toWebp($product && $size <= 640 ? 76 : 82)->toString();
            $temporary = $path.'.'.Str::uuid().'.tmp';
            try {
                if (!$disk->put($temporary, $bytes) || !$disk->move($temporary, $path)) {
                    throw new \RuntimeException('No se pudo guardar la imagen. Revisa el espacio y los permisos del almacenamiento.');
                }
            } finally {
                $disk->delete($temporary);
            }
            unset($image, $bytes);
        }

        $this->preserveOriginal($file, $base);
        return $target;
    }

    private function preserveOriginal(UploadedFile $file, string $base): void
    {
        $type = getimagesize($file->getPathname())[2];
        $extension = match ($type) {
            IMAGETYPE_JPEG => 'jpg',
            IMAGETYPE_PNG => 'png',
            IMAGETYPE_WEBP => 'webp',
        };
        $disk = Storage::disk('local');
        $path = 'image-originals/'.$base.'.'.$extension;
        if ($disk->exists($path)) {
            return;
        }
        $temporary = $path.'.'.Str::uuid().'.tmp';
        $stream = fopen($file->getPathname(), 'rb');
        if ($stream === false) {
            throw new \RuntimeException('No se pudo leer el original de la imagen.');
        }
        try {
            if (!$disk->writeStream($temporary, $stream, ['visibility' => 'private']) || !$disk->move($temporary, $path)) {
                throw new \RuntimeException('No se pudo conservar el original de la imagen.');
            }
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
            $disk->delete($temporary);
        }
    }

    public function validateFile(UploadedFile $file): void
    {
        $info = @getimagesize($file->getPathname());
        if (!$file->isValid() || $file->getSize() > 5 * 1024 * 1024 || !$info
            || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)
            || $info[0] > 8000 || $info[1] > 8000 || $info[0] * $info[1] > self::MAX_PIXELS) {
            throw ValidationException::withMessages(['imagenes' => 'Usa JPG, PNG o WebP de hasta 5 MB, 8000 píxeles por lado y 16 megapíxeles.']);
        }
        // GD may need several decoded copies plus an output canvas. Reject before
        // decoding when the configured PHP limit cannot accommodate a safe margin.
        $limit = ini_parse_quantity((string) ini_get('memory_limit'));
        $required = ($info[0] * $info[1] * 12) + (32 * 1024 * 1024);
        if ($limit > 0 && memory_get_usage(true) + $required > $limit) {
            throw ValidationException::withMessages(['imagenes' => 'La imagen es demasiado grande para la memoria disponible del servidor. Reduce sus dimensiones y vuelve a intentarlo.']);
        }
    }
}
