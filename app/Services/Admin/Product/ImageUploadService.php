<?php

declare(strict_types=1);

namespace App\Services\Admin\Product;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class ImageUploadService
{
    public function uploadProductImage(UploadedFile $imageFile, int $productId, string $name): string
    {
        return app(\App\Services\Media\OptimizedImageService::class)
            ->store($imageFile, 'productos/'.$productId, $name);
    }
    
    public function formatExistingImageUrl(string $imageUrl): string
    {
        $imageUrl = trim($imageUrl);

        // Keep external sources intact; reducing them to a local path breaks their host.
        if (preg_match('/^https?:\/\//i', $imageUrl)) {
            return $imageUrl;
        }

        // Database storage paths are relative to the configured public disk.
        if (str_starts_with($imageUrl, '/storage/')) {
            $path = ltrim(substr($imageUrl, strlen('/storage/')), '/');
            $this->copyLegacyPrivateImageToPublic($path);
            return $path;
        }
        if (str_starts_with($imageUrl, 'storage/')) {
            $path = ltrim(substr($imageUrl, strlen('storage/')), '/');
            $this->copyLegacyPrivateImageToPublic($path);
            return $path;
        }

        // Public assets such as the unavailable-image fallback are root-relative.
        if (str_starts_with($imageUrl, '/')) {
            return $imageUrl;
        }

        $path = ltrim($imageUrl, '/');
        $this->copyLegacyPrivateImageToPublic($path);

        return $path;
    }

    /** Copies old product uploads from Laravel's private disk into public storage. */
    public function copyLegacyPrivateImageToPublic(string $path): void
    {
        if ($path === '' || str_contains($path, '..')) {
            return;
        }

        $public = Storage::disk('public');
        $private = Storage::disk('local');
        if ($public->exists($path) || ! $private->exists($path)) {
            return;
        }

        $stream = $private->readStream($path);
        if (! is_resource($stream)) {
            return;
        }

        try {
            if (!$public->writeStream($path, $stream)) {
                throw new \RuntimeException('No se pudo recuperar la imagen anterior.');
            }
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }
    }
}
