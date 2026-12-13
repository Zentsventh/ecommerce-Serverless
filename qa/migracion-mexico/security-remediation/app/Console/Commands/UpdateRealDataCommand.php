<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class UpdateRealDataCommand extends Command
{
    protected $signature = 'data:real';
    protected $description = 'Comando de datos comerciales heredados, deshabilitado.';

    public function handle(): int
    {
        $this->error('Este comando de datos heredados está deshabilitado. Actualiza KIMORA desde Ajustes y el catálogo actual.');
        return self::FAILURE;
    }
}
