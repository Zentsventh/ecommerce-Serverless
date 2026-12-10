<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

final class ImportCloudSql extends Command
{
    protected $signature = 'cloud:import-sql {--blob= : Private Blob path} {--sha256= : Expected SHA-256}';
    protected $description = 'Import a reviewed SQL dump into an empty Azure MySQL database';

    public function handle(): int
    {
        $blob = (string) $this->option('blob');
        $expected = strtolower((string) $this->option('sha256'));
        if (!preg_match('#^imports/[a-zA-Z0-9._/-]+\.sql$#D', $blob) || str_contains($blob, '..')
            || !preg_match('/^[a-f0-9]{64}$/D', $expected)) {
            $this->error('Se requieren ruta imports/*.sql y SHA-256 válido.');
            return self::FAILURE;
        }
        if (config('database.default') !== 'mysql' || config('filesystems.disks.local.driver') !== 'azure') {
            $this->error('Importación permitida solo con MySQL y Blob privado.');
            return self::FAILURE;
        }
        $tables = DB::selectOne('SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema = ?', [config('database.connections.mysql.database')]);
        if ((int) $tables->total !== 0) {
            $this->error('La base de destino debe estar vacía.');
            return self::FAILURE;
        }
        $input = Storage::disk('local')->readStream($blob);
        if (!is_resource($input)) {
            $this->error('No se pudo leer el Blob privado.');
            return self::FAILURE;
        }
        $dump = tempnam(sys_get_temp_dir(), 'kimora-sql-');
        $output = fopen($dump, 'wb');
        try {
            stream_copy_to_stream($input, $output);
            fclose($output);
            $output = null;
            if (!hash_equals($expected, hash_file('sha256', $dump))) {
                $this->error('SHA-256 del archivo no coincide.');
                return self::FAILURE;
            }
            $db = config('database.connections.mysql');
            $credentials = tempnam(sys_get_temp_dir(), 'kimora-mysql-');
            try {
                $quoted = static fn (string $s): string => '"'.str_replace(['\\', '"', "\n", "\r"], ['\\\\', '\\"', '\\n', '\\r'], $s).'"';
                file_put_contents($credentials, "[client]\nuser=".$quoted((string) $db['username'])."\npassword=".$quoted((string) $db['password'])."\nhost=".$quoted((string) $db['host'])."\nport=".(int) $db['port']."\nssl-ca=/etc/ssl/certs/ca-certificates.crt\nssl-verify-server-cert\n");
                chmod($credentials, 0600);
                $proc = proc_open(['mariadb', '--defaults-extra-file='.$credentials, (string) $db['database']], [0 => ['file', $dump, 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
                if (!is_resource($proc)) {
                    throw new \RuntimeException('No se pudo iniciar el cliente MySQL.');
                }
                fclose($pipes[1]);
                $stderr = stream_get_contents($pipes[2]);
                fclose($pipes[2]);
                if (proc_close($proc) !== 0) {
                    throw new \RuntimeException('Importación fallida: '.substr($stderr, 0, 1000));
                }
                $this->info('Importación completada. Revisa conteos y ejecuta migraciones.');
                return self::SUCCESS;
            } finally {
                @unlink($credentials);
            }
        } finally {
            fclose($input);
            if (is_resource($output)) fclose($output);
            @unlink($dump);
        }
    }
}
