<?php

declare(strict_types=1);

namespace App\Services\Admin\Product;

use Illuminate\Http\UploadedFile;
use Intervention\Image\ImageManager;
use Intervention\Image\Drivers\Gd\Driver;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageUploadService
{
    public function __construct(
        private readonly ImageManager $manager = new ImageManager(new Driver())
    ) {}

    public function uploadProductImage(UploadedFile $imageFile): string
    {
        $filename = Str::uuid() . '.webp';
        $image = $this->manager->read($imageFile->getPathname());
        $encoded = $image->toWebp(80);
        
        // Product photos are public storefront assets, independent from the
        // private default disk used for sensitive application files.
        Storage::disk('public')->put('productos/' . $filename, $encoded->toString());
        
        return 'productos/' . $filename;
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
            $public->writeStream($path, $stream);
        } finally {
            fclose($stream);
        }
    }
}
