<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\Media\OptimizedImageService;
use Illuminate\Console\Command;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

final class OptimizeProductImages extends Command
{
    protected $signature = 'images:optimize-products {--apply : Guardar variantes y actualizar referencias} {--product= : Procesar un producto}';
    protected $description = 'Audita o migra imágenes locales al formato optimizado; conserva los originales y omite URLs remotas.';

    public function handle(OptimizedImageService $optimizer): int
    {
        $backupDirectory = config('images.migration_backup_path', storage_path('app/private/image-migrations'));
        $backup = $this->option('apply') ? rtrim($backupDirectory, '/\\').DIRECTORY_SEPARATOR.now()->format('Ymd-His').'-'.Str::uuid().'.jsonl' : null;
        if ($backup && !is_dir(dirname($backup)) && !mkdir(dirname($backup), 0750, true) && !is_dir(dirname($backup))) {
            throw new \RuntimeException('No se pudo crear el respaldo de referencias.');
        }
        $manifestFile = public_path('images/optimized/manifest.json');
        $manifest = is_file($manifestFile) ? json_decode(file_get_contents($manifestFile), true, 512, JSON_THROW_ON_ERROR) : [];
        $query = DB::table('producto_imagen')->join('producto', 'producto.id', '=', 'producto_imagen.producto_id')
            ->select('producto_imagen.id', 'producto_imagen.producto_id', 'producto_imagen.url', 'producto.nombre');
        if ($this->option('product')) {
            $query->where('producto.id', (int) $this->option('product'));
        }
        $counts = ['ready' => 0, 'optimized' => 0, 'skipped' => 0, 'failed' => 0];
        $query->chunkById(100, function ($rows) use ($optimizer, &$counts, $backup, $manifest) {
            foreach ($rows as $row) {
                $path = $this->localFile($row->url);
                if (!$path) {
                    $counts['skipped']++;
                    $this->warn("Imagen {$row->id}: archivo ausente o remoto; referencia conservada.");
                    continue;
                }
                // A previously optimized image is already final. Decoding it again
                // wastes memory and can make an idempotent run fail in a warm process.
                if (preg_match('/-[a-f0-9]{24}-v1-(?:1600|banner)\.webp$/', $path)) {
                    $counts['skipped']++;
                    continue;
                }
                try {
                    $file = new UploadedFile($path, basename($path), null, null, true);
                    $optimizer->validateFile($file);
                    $counts['ready']++;
                    if (!$this->option('apply')) continue;
                    $mapped = $manifest[$row->url] ?? null;
                    $newPath = $mapped && is_file(public_path(ltrim($mapped, '/')))
                        ? $mapped : $optimizer->store($file, 'productos/'.$row->producto_id, $row->nombre);
                    $record = json_encode(['id' => $row->id, 'old_url' => $row->url, 'new_url' => $newPath], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
                    if (file_put_contents($backup, $record, FILE_APPEND | LOCK_EX) === false) {
                        throw new \RuntimeException('No se pudo respaldar la referencia; no se actualizó el registro.');
                    }
                    $counts['optimized'] += DB::table('producto_imagen')->where('id', $row->id)
                        ->where('url', $row->url)->update(['url' => $newPath]);
                } catch (\Throwable $exception) {
                    $counts['failed']++;
                    $this->error("Imagen {$row->id}: ".$exception->getMessage());
                }
            }
        }, 'producto_imagen.id', 'id');
        if ($this->option('apply')) Cache::forget('store_image_paths_v1');
        $this->line(json_encode($counts, JSON_THROW_ON_ERROR));
        if ($backup && is_file($backup)) $this->info('Respaldo de referencias: '.$backup);
        if (!$this->option('apply')) $this->info('Solo auditoría. Usa --apply para migrar; no se eliminan originales.');
        return $counts['failed'] ? self::FAILURE : self::SUCCESS;
    }

    private function localFile(string $url): ?string
    {
        if (preg_match('#^https?://#i', $url)) {
            if (parse_url($url, PHP_URL_HOST) !== parse_url(config('app.url'), PHP_URL_HOST)) return null;
            $url = parse_url($url, PHP_URL_PATH) ?: '';
        }
        if (str_contains($url, '..') || str_contains($url, '\\') || str_contains($url, '%') || str_contains($url, "\0")) return null;
        $relative = preg_replace('#^/?storage/#', '', $url);
        $candidates = str_starts_with($url, '/images/')
            ? [[public_path('images'), substr($url, 8)]]
            : [[Storage::disk('public')->path(''), ltrim($relative, '/')], [storage_path('app/private'), ltrim($relative, '/')]];
        foreach ($candidates as [$root, $file]) {
            $realRoot = realpath($root);
            $realFile = realpath($root.DIRECTORY_SEPARATOR.$file);
            if ($realRoot && $realFile && is_file($realFile)
                && str_starts_with($realFile, $realRoot.DIRECTORY_SEPARATOR)) return $realFile;
        }
        return null;
    }
}
