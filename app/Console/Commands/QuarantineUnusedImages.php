<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

final class QuarantineUnusedImages extends Command
{
    protected $signature = 'images:quarantine-unused {--apply : Mover archivos sin referencias a cuarentena privada} {--days=30 : Antigüedad mínima, al menos 7 días}';
    protected $description = 'Audita archivos generados sin uso. Nunca elimina originales, archivos heredados ni URLs externas.';

    public function handle(): int
    {
        if ($this->option('apply') && !app()->isDownForMaintenance()) {
            $this->error('Activa mantenimiento antes de mover archivos para evitar subidas concurrentes.');
            return self::FAILURE;
        }
        $disk = Storage::disk('public');
        $cutoff = now()->subDays(max(7, (int) $this->option('days')))->timestamp;
        $count = 0;
        // A family is retained while ANY variant is referenced. This also covers shared photos.
        $references = DB::table('producto_imagen')->pluck('url')->all();
        if (Schema::hasTable('banners')) {
            foreach (['imagen_url', 'imagen_mobile_url'] as $column) {
                if (Schema::hasColumn('banners', $column)) {
                    $references = array_merge($references, DB::table('banners')->pluck($column)->all());
                }
            }
        }
        $used = [];
        foreach ($references as $reference) {
            if (preg_match('#((?:productos/[1-9][0-9]*/|banners/)[^/?]+-[a-f0-9]{24}-v1)-(?:320|640|960|1600|banner)\.webp#', $reference ?? '', $match)) {
                $used[$match[1]] = true;
            }
        }
        foreach (['productos', 'banners'] as $directory) {
            foreach ($disk->allFiles($directory) as $path) {
                if (!preg_match('#^((?:productos/[1-9][0-9]*/|banners/)[^/]+-[a-f0-9]{24}-v1)-(?:320|640|960|1600|banner)\.webp$#D', $path, $match)
                    || isset($used[$match[1]]) || $disk->lastModified($path) >= $cutoff) continue;
                $count++;
                $this->line($path);
                if ($this->option('apply')) {
                    $destination = storage_path('app/private/image-quarantine/'.now()->format('Y-m-d').'/'.$path);
                    if (!is_dir(dirname($destination)) && !mkdir(dirname($destination), 0750, true) && !is_dir(dirname($destination))) {
                        throw new \RuntimeException('No se pudo crear la cuarentena.');
                    }
                    if (file_exists($destination) || !rename($disk->path($path), $destination)) {
                        throw new \RuntimeException('No se pudo mover a cuarentena: '.$path);
                    }
                }
            }
        }
        $this->info($count.' archivos sin referencias. '.($this->option('apply') ? 'Movidos a cuarentena recuperable.' : 'Solo auditoría; usa --apply durante mantenimiento para moverlos.'));
        return self::SUCCESS;
    }
}
