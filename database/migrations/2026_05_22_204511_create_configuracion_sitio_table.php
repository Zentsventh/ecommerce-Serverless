<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('configuracion_sitio', function (Blueprint $table) {
            $table->id();
            $table->string('clave', 50)->unique();
            $table->text('valor')->nullable();
            $table->string('descripcion', 255)->nullable();
        });

        // Seed initial config
        DB::table('configuracion_sitio')->insert([
            [
                'clave' => 'logo_url',
                'valor' => '/images/logo-kimura.png',
                'descripcion' => 'Logo principal del sitio'
            ],
            [
                'clave' => 'nombre_sitio',
                'valor' => 'INVERSIONES KIMORA',
                'descripcion' => 'Nombre del sitio web'
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('configuracion_sitio');
    }
};
