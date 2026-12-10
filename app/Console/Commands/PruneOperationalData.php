<?php
namespace App\Console\Commands;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PruneOperationalData extends Command
{
    protected $signature = 'store:prune-operational';
    protected $description = 'Eliminar sesiones caducadas; conservar documentos y eventos financieros';
    public function handle(): int
    {
        $expired = DB::table('sessions')->where('last_activity', '<', now()->subMinutes((int) config('session.lifetime'))->timestamp)->delete();
        $this->info('Sesiones caducadas eliminadas: '.$expired);
        $directory = realpath(storage_path('app/private/database-backups'));
        if ($directory !== false) {
            $verifiedFiles = array_values(array_filter(glob($directory.'/backup-*.json') ?: [], fn ($file) => !empty(json_decode(file_get_contents($file), true)['last_restore_verified_at'])));
            sort($verifiedFiles);
            $keep = array_slice($verifiedFiles, -2);
            foreach (glob($directory.'/backup-*.json') ?: [] as $file) {
                if (in_array($file, $keep, true)) continue;
                $manifest = json_decode(file_get_contents($file), true);
                // Retain unverified backups and all backups within the retention period.
                if (empty($manifest['last_restore_verified_at']) || \Carbon\Carbon::parse($manifest['created_at'])->greaterThan(now()->subDays((int) config('database_operations.retention_days')))) continue;
                $backup = realpath($directory.'/'.basename($manifest['file']));
                if ($backup && dirname($backup) === $directory && str_ends_with($backup, '.sql.gz.enc')) { unlink($backup); unlink($file); }
            }
        }
        $this->pruneOffsiteBackups();
        return self::SUCCESS;
    }

    private function pruneOffsiteBackups(): void
    {
        $diskName = config('database_operations.offsite_disk');
        if (! $diskName) return;

        $disk = Storage::disk($diskName);
        $manifests = [];
        foreach ($disk->files('database-backups') as $path) {
            $name = basename($path);
            if (! preg_match('/^backup-[0-9]{8}-[0-9]{6}-[a-f0-9]{6}\.json$/D', $name)) continue;
            $manifest = json_decode($disk->get($path), true, flags: JSON_THROW_ON_ERROR);
            if (! is_array($manifest) || ! isset($manifest['file'], $manifest['created_at'])) {
                throw new \RuntimeException('Manifiesto remoto de respaldo inválido: '.$name);
            }
            $manifests[$path] = $manifest;
        }

        $verified = array_filter($manifests, fn (array $manifest) => ! empty($manifest['last_restore_verified_at']));
        uasort($verified, fn (array $left, array $right) => strcmp($left['created_at'], $right['created_at']));
        $keep = array_fill_keys(array_slice(array_keys($verified), -2), true);
        $cutoff = now()->subDays((int) config('database_operations.retention_days'));

        foreach ($manifests as $path => $manifest) {
            if (isset($keep[$path]) || empty($manifest['last_restore_verified_at'])
                || \Carbon\Carbon::parse($manifest['created_at'])->greaterThan($cutoff)) {
                continue;
            }

            $backupName = basename((string) $manifest['file']);
            if (! preg_match('/^backup-[0-9]{8}-[0-9]{6}-[a-f0-9]{6}\.sql\.gz\.enc$/D', $backupName)) {
                throw new \RuntimeException('Nombre remoto de respaldo inválido en el manifiesto: '.basename($path));
            }
            $backupPath = 'database-backups/'.$backupName;
            foreach ([$backupPath, $path] as $deletePath) {
                if ($disk->exists($deletePath) && ! $disk->delete($deletePath)) {
                    throw new \RuntimeException('No se pudo eliminar el respaldo remoto vencido: '.basename($deletePath));
                }
            }
        }
    }
}
