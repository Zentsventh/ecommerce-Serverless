<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

final class EnsureAppDatabaseUser extends Command
{
    protected $signature = 'cloud:ensure-app-database-user';
    protected $description = 'Create the least-privilege MySQL account used by Laravel at runtime';

    public function handle(): int
    {
        $username = (string) config('database.app_user');
        $password = (string) config('database.app_password');
        $database = (string) config('database.connections.mysql.database');
        $adminUsername = (string) config('database.connections.mysql.username');

        if (config('database.default') !== 'mysql'
            || $username !== 'kimora_app'
            || $username === $adminUsername
            || ! preg_match('/^[A-Za-z0-9_]+$/D', $database)
            || strlen($password) < 32) {
            $this->error('Se requiere MySQL, un usuario de aplicación válido y una contraseña de al menos 32 caracteres.');
            return self::FAILURE;
        }

        $pdo = DB::connection('mysql')->getPdo();
        $quotedUsername = $pdo->quote($username);
        $quotedHost = $pdo->quote('%');
        $quotedPassword = $pdo->quote($password);

        if ($quotedUsername === false || $quotedHost === false || $quotedPassword === false) {
            throw new \RuntimeException('No se pudieron escapar de forma segura las credenciales del usuario MySQL.');
        }

        $account = $quotedUsername.'@'.$quotedHost;
        $pdo->exec('CREATE USER IF NOT EXISTS '.$account.' IDENTIFIED BY '.$quotedPassword);
        $pdo->exec('ALTER USER '.$account.' IDENTIFIED BY '.$quotedPassword);
        $pdo->exec('REVOKE ALL PRIVILEGES, GRANT OPTION FROM '.$account);
        $pdo->exec('GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE, SHOW VIEW ON `'.$database.'`.* TO '.$account);

        $this->info('La cuenta de aplicación de privilegios mínimos está lista.');
        return self::SUCCESS;
    }
}
