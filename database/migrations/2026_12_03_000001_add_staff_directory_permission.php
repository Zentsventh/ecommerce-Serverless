<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('permiso')->updateOrInsert(
            ['nombre' => 'trabajadores.ver'],
            ['descripcion' => 'Consultar el directorio y los accesos de trabajadores', 'updated_at' => now()]
        );
    }

    public function down(): void
    {
        // Preserve role assignments if the migration is rolled back.
    }
};
