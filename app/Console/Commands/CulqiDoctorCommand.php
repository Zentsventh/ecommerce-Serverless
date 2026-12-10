<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\Payments\CulqiConfiguration;
use App\Services\Payments\CulqiGateway;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

final class CulqiDoctorCommand extends Command
{
    protected $signature = 'culqi:doctor';
    protected $description = 'Valida la configuracion segura y conectividad de Culqi Sandbox.';

    public function handle(CulqiConfiguration $configuration, CulqiGateway $gateway): int
    {
        $errors = false;
        $this->line('Entorno configurado: '.($configuration->mode() === 'test' ? 'Sandbox' : 'no permitido'));
        $this->line('Llaves Sandbox validas: '.($configuration->status()['credentials_present'] ? 'si' : 'no'));
        $this->line('Culqi habilitado: '.($configuration->enabled() ? 'si' : 'no'));
        $this->line('Webhook Basic Auth configurado: '.(config('services.culqi.webhook_username') && config('services.culqi.webhook_password') ? 'si' : 'no'));

        try {
            DB::select('SELECT 1');
            $this->info('Base de datos: disponible');
        } catch (Throwable) {
            $this->error('Base de datos: no disponible');
            $errors = true;
        }

        if (! $configuration->enabled()) {
            $this->warn('Conectividad Culqi omitida: configura exclusivamente llaves pk_test_ y sk_test_.');
            return $errors ? self::FAILURE : self::INVALID;
        }

        try {
            $result = $gateway->checkConnection();
            if ($result['status'] === 200) {
                $this->info('API Culqi: disponible (consulta de solo lectura)');
            } else {
                $this->error('API Culqi: respuesta HTTP '.$result['status']);
                $errors = true;
            }
        } catch (Throwable $exception) {
            $this->error('API Culqi: error de conexion ('.class_basename($exception).')');
            $errors = true;
        }

        return $errors ? self::FAILURE : self::SUCCESS;
    }
}
