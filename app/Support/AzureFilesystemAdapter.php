<?php

declare(strict_types=1);

namespace App\Support;

use AzureOss\Storage\BlobFlysystem\AzureBlobStorageAdapter;
use Illuminate\Filesystem\FilesystemAdapter;
use League\Flysystem\Config;

/** Laravel's URL hooks use getUrl/getTemporaryUrl, while this Flysystem adapter uses publicUrl/temporaryUrl. */
final class AzureFilesystemAdapter extends FilesystemAdapter
{
    public function url($path): string
    {
        if (!($this->config['is_public'] ?? false)) {
            throw new \RuntimeException('Private Blob files require temporaryUrl().');
        }

        /** @var AzureBlobStorageAdapter $adapter */
        $adapter = $this->adapter;
        return $adapter->publicUrl((string) $path, new Config($this->config));
    }

    public function temporaryUrl($path, $expiration, array $options = []): string
    {
        /** @var AzureBlobStorageAdapter $adapter */
        $adapter = $this->adapter;
        return $adapter->temporaryUrl((string) $path, $expiration, new Config($options));
    }
}
