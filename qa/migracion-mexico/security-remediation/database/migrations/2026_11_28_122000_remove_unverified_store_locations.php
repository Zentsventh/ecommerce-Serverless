<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            if (Schema::hasTable('configuracion_sitio')) {
                foreach ([
                    'pickup_enabled' => '0',
                    'pickup_hours' => '',
                    'contact_hours' => '',
                    'delivery_eta' => 'Cobertura y plazos de entrega por confirmar antes de iniciar ventas.',
                    'return_policy' => 'Condiciones de cambios, devoluciones y garantías por confirmar con INVERSIONES KIMORA antes de iniciar ventas.',
                ] as $key => $value) {
                    DB::table('configuracion_sitio')->updateOrInsert(['clave' => $key], ['valor' => $value]);
                }
            }

            if (Schema::hasTable('almacenes')) {
                foreach ([
                    1 => 'KIMORA · Almacén de referencia 1',
                    2 => 'KIMORA · Almacén de referencia 2',
                    3 => 'KIMORA · Almacén de referencia 3',
                ] as $id => $name) {
                    DB::table('almacenes')->where('id', $id)->update([
                        'nombre' => $name,
                        'direccion' => null,
                        'updated_at' => now(),
                    ]);
                }
            }
        });
    }

    public function down(): void
    {
        // No restaurar direcciones ni condiciones comerciales sin verificar.
    }
};
