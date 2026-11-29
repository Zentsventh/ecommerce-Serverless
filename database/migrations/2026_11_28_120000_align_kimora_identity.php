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
                $settings = [
                    'nombre_sitio' => 'INVERSIONES KIMORA',
                    'nombre_tienda' => 'KIMORA',
                    'business_identity' => 'INVERSIONES KIMORA E.I.R.L. | RUC: 20547867352 | Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima',
                    'email_contacto' => 'admin@kimora.com',
                    'seo_title' => 'KIMORA | Ferretería y herramientas',
                    'seo_description' => 'Herramientas, soldadura, perforación y equipos para tus proyectos en INVERSIONES KIMORA.',
                    'seo_keywords' => 'ferretería, herramientas, soldadura, perforación, kimora',
                    'facebook_url' => '',
                    'instagram_url' => '',
                    'tiktok_url' => '',
                    'telefono_contacto' => '',
                    'whatsapp_url' => '',
                    'direccion_tienda' => '',
                ];
                foreach ($settings as $key => $value) {
                    DB::table('configuracion_sitio')->updateOrInsert(['clave' => $key], ['valor' => $value]);
                }
                $old = ['Inversiones Kimura', 'INVERSIONES KIMURA', 'KIMURA', 'ventas@inversioneskimura.pe', 'rrhh@inversioneskimura.pe'];
                $new = ['Inversiones Kimora', 'INVERSIONES KIMORA', 'KIMORA', 'admin@kimora.com', 'admin@kimora.com'];
                foreach (DB::table('configuracion_sitio')->where('clave', 'like', 'page_%')->get(['clave', 'valor']) as $row) {
                    $value = str_replace($old, $new, (string) $row->valor);
                    if ($value !== $row->valor) {
                        DB::table('configuracion_sitio')->where('clave', $row->clave)->update(['valor' => $value]);
                    }
                }
            }

            if (Schema::hasTable('pages')) {
                foreach (DB::table('pages')->get(['id', 'sections']) as $page) {
                    $sections = str_replace(
                        ['Inversiones Kimura', 'INVERSIONES KIMURA', 'KIMURA', 'ventas@inversioneskimura.pe', 'rrhh@inversioneskimura.pe'],
                        ['Inversiones Kimora', 'INVERSIONES KIMORA', 'KIMORA', 'admin@kimora.com', 'admin@kimora.com'],
                        (string) $page->sections
                    );
                    if ($sections !== $page->sections) {
                        DB::table('pages')->where('id', $page->id)->update(['sections' => $sections, 'updated_at' => now()]);
                    }
                }
            }

            foreach (['almacenes', 'sucursales'] as $table) {
                if (!Schema::hasTable($table)) continue;
                foreach (DB::table($table)->get(['id', 'nombre']) as $row) {
                    $name = str_replace(['Kimura', 'KIMURA', 'Novape', 'NOVAPE'], ['Kimora', 'KIMORA', 'Kimora', 'KIMORA'], $row->nombre);
                    if ($name !== $row->nombre) {
                        DB::table($table)->where('id', $row->id)->update(['nombre' => $name, 'updated_at' => now()]);
                    }
                }
            }

            if (Schema::hasTable('usuario')) {
                foreach (['admin@novape.com' => 'admin2@kimora.com', 'cajero@novape.com' => 'cajero@kimora.com', 'almacen@novape.com' => 'almacen@kimora.com'] as $old => $new) {
                    if (!DB::table('usuario')->where('email', $new)->exists()) {
                        DB::table('usuario')->where('email', $old)->update(['email' => $new, 'updated_at' => now()]);
                    }
                }
            }

            if (Schema::hasTable('chatbot_knowledge_sources') && Schema::hasTable('chatbot_knowledge_chunks')) {
                $source = DB::table('chatbot_knowledge_sources')->where('title', 'like', '%Kimura%')->first();
                if ($source) {
                    DB::table('chatbot_knowledge_sources')->where('id', $source->id)->update(['title' => 'Catálogo de referencia - Inversiones Kimora']);
                    $text = 'INVERSIONES KIMORA E.I.R.L. es el negocio para el que se prepara esta tienda de ferretería. El catálogo mostrado es una referencia visual basada en Ferretec; disponibilidad, precios, marcas, garantías, direcciones de atención y condiciones de envío deben confirmarse con el negocio antes de ofrecerlos como definitivos.';
                    DB::table('chatbot_knowledge_chunks')->where('source_id', $source->id)->update([
                        'content' => $text,
                        'search_text' => mb_strtolower($text),
                        'embedding' => null,
                        'embedding_model' => null,
                    ]);
                }
            }
        });
    }

    public function down(): void
    {
        // Brand and contact data can change after this migration; do not restore stale identities.
    }
};
