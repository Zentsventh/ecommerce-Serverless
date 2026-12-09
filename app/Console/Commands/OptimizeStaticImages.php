<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

final class OptimizeStaticImages extends Command
{
    protected $signature = 'images:optimize-assets {--apply : Generar archivos y manifiesto} {--refresh-products : Reparar variantes de productos existentes} {--partition= : Partición n/total para reparaciones paralelas}';
    protected $description = 'Optimiza los recursos de la tienda sin borrar ni sobrescribir sus originales.';

    public function handle(): int
    {
        $partition = $this->option('partition');
        $shard = 0;
        $shards = 1;
        if ($partition !== null) {
            if (!preg_match('#^(\d+)/(\d+)$#D', (string) $partition, $parts)
                || (int) $parts[2] < 1 || (int) $parts[1] >= (int) $parts[2] || ! $this->option('refresh-products')) {
                $this->error('Usa --partition=n/total junto con --refresh-products.');
                return self::FAILURE;
            }
            $shard = (int) $parts[1];
            $shards = (int) $parts[2];
        }
        $root = public_path('images');
        $manifest = [];
        $before = $after = $count = 0;
        $manager = new ImageManager(new Driver(), autoOrientation: true, decodeAnimation: false, strip: true);
        $names = ['1' => 'rotomartillos-y-demoledores', '2' => 'herramientas-electricas',
            '3' => 'ofertas-herramientas', '4' => 'equipos-taller-limpieza', '5' => 'hidrolavadoras-compresoras'];
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            $relative = str_replace('\\', '/', substr($file->getPathname(), strlen($root) + 1));
            if (str_starts_with($relative, 'optimized/') || !preg_match('/\.(png|jpe?g)$/i', $relative)) continue;
            if ($shards > 1 && (crc32($relative) % $shards) !== $shard) continue;
            $info = @getimagesize($file->getPathname());
            if (!$info || $info[0] * $info[1] > 16000000) {
                $this->warn('Omitido: '.$relative);
                continue;
            }
            $product = str_contains($relative, '/productos/') || str_contains($relative, '/categorias/');
            $category = $product ? 'products' : 'assets';
            $name = pathinfo($relative, PATHINFO_FILENAME);
            if (preg_match('#^banners/[1-5]\.png$#', $relative)) $name = $names[$name];
            $hash = substr(hash_file('sha256', $file->getPathname()), 0, 24);
            $base = '/images/optimized/'.$category.'/'.Str::slug($name).'-'.$hash.'-v1';
            $sizes = $product ? [320, 640, 960, 1600] : [1920];
            $target = $base.($product ? '-1600.webp' : '-banner.webp');
            $count++;
            $before += $file->getSize();
            if (!$this->option('apply')) continue;
            $original = null;
            foreach ($sizes as $size) {
                $url = $base.($product ? '-'.$size.'.webp' : '-banner.webp');
                $destination = public_path(ltrim($url, '/'));
                if (!is_file($destination) || ($product && $this->option('refresh-products') && max($info[0], $info[1]) < $size)) {
                    $original ??= $manager->read($file->getPathname());
                    $image = clone $original;
                    if ($product) $image->scale(width: $size, height: $size)->resizeCanvas($size, $size, background: 'ffffff');
                    else $image->scaleDown(width: 1920, height: 1920);
                    if (!is_dir(dirname($destination))) mkdir(dirname($destination), 0755, true);
                    $temporary = $destination.'.tmp';
                    $image->toWebp($product && $size <= 640 ? 76 : 82)->save($temporary);
                    if (!rename($temporary, $destination)) throw new \RuntimeException('No se pudo publicar '.$url);
                }
            }
            $after += filesize(public_path(ltrim($target, '/')));
            $manifest['/images/'.$relative] = $target;
            unset($original, $image);
        }
        if ($this->option('apply') && ! $this->option('refresh-products')) {
            ksort($manifest);
            $path = public_path('images/optimized/manifest.json');
            if (!is_dir(dirname($path))) mkdir(dirname($path), 0755, true);
            file_put_contents($path.'.tmp', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n");
            if (!rename($path.'.tmp', $path)) throw new \RuntimeException('No se pudo publicar el manifiesto.');
        }
        $this->info("Recursos: {$count}; bytes originales: {$before}; bytes de versiones principales: {$after}.");
        return self::SUCCESS;
    }
}
