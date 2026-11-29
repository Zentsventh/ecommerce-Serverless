<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            foreach ([
                'categoria' => 'meta_title',
                'producto' => 'meta_title',
                'pages' => 'sections',
            ] as $table => $field) {
                if (!Schema::hasTable($table) || !Schema::hasColumn($table, $field)) continue;
                foreach (DB::table($table)->whereNotNull($field)->get(['id', $field]) as $row) {
                    $value = str_replace(['KIMURA', 'Kimura', 'kimura'], ['KIMORA', 'Kimora', 'kimora'], $row->{$field});
                    if ($value !== $row->{$field}) {
                        DB::table($table)->where('id', $row->id)->update([$field => $value]);
                    }
                }
            }

            if (Schema::hasTable('configuracion_sitio')) {
                foreach (DB::table('configuracion_sitio')->where('clave', 'like', 'page_%')->get(['clave', 'valor']) as $row) {
                    $value = str_replace(['KIMURA', 'Kimura', 'kimura'], ['KIMORA', 'Kimora', 'kimora'], (string) $row->valor);
                    if ($value !== $row->valor) {
                        DB::table('configuracion_sitio')->where('clave', $row->clave)->update(['valor' => $value]);
                    }
                }
            }

            if (Schema::hasTable('chatbot_knowledge_sources')) {
                $text = 'INVERSIONES KIMORA E.I.R.L. es el negocio para el que se prepara esta tienda de ferretería. El catálogo mostrado es una referencia visual basada en Ferretec. Disponibilidad, precios, marcas, garantías, direcciones de atención y condiciones de envío deben confirmarse con el negocio antes de ofrecerlos como definitivos.';
                DB::table('chatbot_knowledge_sources')->where('title', 'Catálogo de referencia - Inversiones Kimora')->update(['content' => $text, 'updated_at' => now()]);
            }
        });
    }

    public function down(): void
    {
        // El contenido comercial posterior no se debe sobrescribir con textos anteriores.
    }
};
