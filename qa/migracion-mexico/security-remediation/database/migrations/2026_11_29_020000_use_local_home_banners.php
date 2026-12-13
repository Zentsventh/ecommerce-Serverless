<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('banners')) {
            return;
        }

        $banners = [
            ['Rotomartillos y demoledores', '/images/preview-kimora/banner-ferreteria.png'],
            ['Amoladoras, taladros y sierras', '/images/ferretec/banners/banner-ferretec-herramientas.png'],
            ['Ofertas en herramientas eléctricas', '/images/ferretec/banners/banner-ferretec-soldadura.png'],
            ['Equipos para taller y limpieza', null],
            ['Hidrolavadoras, compresoras y sopladoras', null],
        ];

        DB::transaction(function () use ($banners): void {
            foreach ($banners as $index => [$title, $previousUrl]) {
                $url = '/images/banners/'.($index + 1).'.png';
                if (! is_file(public_path(ltrim($url, '/')))) {
                    throw new RuntimeException('Falta la imagen del banner: '.$url);
                }

                $existing = DB::table('banners')->where('imagen_url', $url)->first();
                if (! $existing && $previousUrl) {
                    $existing = DB::table('banners')->where('imagen_url', $previousUrl)->first();
                }

                $values = [
                    'titulo' => $title,
                    'imagen_url' => $url,
                    'imagen_mobile_url' => null,
                    'enlace_url' => '/catalogo',
                    'posicion' => 'hero',
                    'orden' => $index + 1,
                    'activo' => true,
                    'fecha_inicio' => null,
                    'fecha_fin' => null,
                    'updated_at' => now(),
                ];

                if ($existing) {
                    DB::table('banners')->where('id', $existing->id)->update($values);
                } else {
                    DB::table('banners')->insert($values + ['created_at' => now()]);
                }
            }
        });

        Cache::forget('home_banners');
    }

    public function down(): void
    {
        // Keep banners that may have been edited in the administration panel.
    }
};
