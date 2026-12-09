<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Exact labels verified against the original catalog. Never infer missing
        // characters in customer data, descriptions, or immutable journals.
        $labels = [
            '???ELEVACI??N DE BOMBA' => '﻿ELEVACIÓN DE BOMBA',
            '???FRECUENCIA' => '﻿FRECUENCIA',
            '???MAX. TASA DE FLUJO' => '﻿MAX. TASA DE FLUJO',
            '???PESO' => '﻿PESO',
            '??NICO MANTENIMIENTO' => 'ÚNICO MANTENIMIENTO',
            '??REA DE VISUALIZACI??N' => 'ÁREA DE VISUALIZACIÓN',
            '??rea Visor' => 'Área Visor',
            '1?? 127V' => '1Ø 127V',
            '1?? 220V' => '1Ø 220V',
            '3?? 220/380/440V' => '3Ø 220/380/440V',
            'ALTURA DE SUCCI??N' => 'ALTURA DE SUCCIÓN',
            'AMPERAJE M??XIMO' => 'AMPERAJE MÁXIMO',
            'AUTOM??TICO RECOMENDADO' => 'AUTOMÁTICO RECOMENDADO',
            'C??digo' => 'Código',
            'CA??DA DEL ARCO' => 'CAÍDA DEL ARCO',
            'CAPACIDAD DEL DEP??SITO DE COMBUSTIBLE' => 'CAPACIDAD DEL DEPÓSITO DE COMBUSTIBLE',
            'CARACTER??STICAS' => 'CARACTERÍSTICAS',
            'Categor??a' => 'Categoría',
            'Ciclo de trabajo (40?? C 10min)' => 'Ciclo de trabajo (40° C 10min)',
            'CLASE DE AISLACI??N' => 'CLASE DE AISLACIÓN',
            'CLASE DE PROTECCI??N' => 'CLASE DE PROTECCIÓN',
            'CLASIFICACI??N ??PTICA' => 'CLASIFICACIÓN ÓPTICA',
            'CLASIFICACI??N ??PTICA CE' => 'CLASIFICACIÓN ÓPTICA CE',
            'CONEXI??N A LA RED' => 'CONEXIÓN A LA RED',
            'DI??METRO DE ALAMBRE' => 'DIÁMETRO DE ALAMBRE',
            'Di??metro de electrodo' => 'Diámetro de electrodo',
            'DI??METRO DEL ALAMBRE' => 'DIÁMETRO DEL ALAMBRE',
            'DI??METRO DEL ELECTRODO' => 'DIÁMETRO DEL ELECTRODO',
            'DOBLE ALIMENTACI??N' => 'DOBLE ALIMENTACIÓN',
            'EST??NDAR Y CERTIFICACIONES CE' => 'ESTÁNDAR Y CERTIFICACIONES CE',
            'FUENTE DE ALIMENTACI??N' => 'FUENTE DE ALIMENTACIÓN',
            'FUENTE DE ENERG??A' => 'FUENTE DE ENERGÍA',
            'Funci??n' => 'Función',
            'GARANT??A' => 'GARANTÍA',
            'GRADO DE PROTECCI??N' => 'GRADO DE PROTECCIÓN',
            'Magnetismo m??x.' => 'Magnetismo máx.',
            'MANGO ANTIVIBRACI??N' => 'MANGO ANTIVIBRACIÓN',
            'MARCA DE CERTIFICACI??N Y NORMAS CE' => 'MARCA DE CERTIFICACIÓN Y NORMAS CE',
            'MAX. ALTURA DE SUCCI??N' => 'MAX. ALTURA DE SUCCIÓN',
            'MULTIPROP??SITO' => 'MULTIPROPÓSITO',
            'N??MERO DE SENSORES' => 'NÚMERO DE SENSORES',
            'PRESI??N' => 'PRESIÓN',
            'PRESI??N DE ARRANQUE AUTOM??TICO' => 'PRESIÓN DE ARRANQUE AUTOMÁTICO',
            'PRESI??N M??XIMA EN (BAR)' => 'PRESIÓN MÁXIMA EN (BAR)',
            'PRESI??N M??XIMA EN (PSI)' => 'PRESIÓN MÁXIMA EN (PSI)',
            'Protecci??n Uv / Ir' => 'Protección Uv / Ir',
            'PROTECCI??N UV/R' => 'PROTECCIÓN UV/R',
            'Refrigeraci??n' => 'Refrigeración',
            'REGULACI??N DIN' => 'REGULACIÓN DIN',
            'RUIDO M??XIMO' => 'RUIDO MÁXIMO',
            'SISTEMA ANTIVIBRACI??N' => 'SISTEMA ANTIVIBRACIÓN',
            'TAMA??O DEL MADRIL Atornillador de Impacto' => 'TAMAÑO DEL MADRIL Atornillador de Impacto',
            'TAMA??O ROLLO EN KILOS' => 'TAMAÑO ROLLO EN KILOS',
            'TENSI??N' => 'TENSIÓN',
            'TENSI??N DE CIRCUITO ABIERTO EN ELECTRODO' => 'TENSIÓN DE CIRCUITO ABIERTO EN ELECTRODO',
            'TENSI??N DE CIRCUITO ABIERTO EN MIG/MAG' => 'TENSIÓN DE CIRCUITO ABIERTO EN MIG/MAG',
            'TIEMPO DE CONMUTACI??N (CLARO A OSCURO)' => 'TIEMPO DE CONMUTACIÓN (CLARO A OSCURO)',
            'TIEMPO DE CONMUTACI??N (DE CLARO A OSCURO)' => 'TIEMPO DE CONMUTACIÓN (DE CLARO A OSCURO)',
            'TIEMPO DE CONMUTACI??N (DE OSCURO A CLARO)' => 'TIEMPO DE CONMUTACIÓN (DE OSCURO A CLARO)',
            'TIPO DE AISLACI??N' => 'TIPO DE AISLACIÓN',
            'Tipo de conexi??n' => 'Tipo de conexión',
            'VELOCIDAD DE ROTACI??N' => 'VELOCIDAD DE ROTACIÓN',
            'VOLTAJE DE OPERACI??N' => 'VOLTAJE DE OPERACIÓN',
            'VOLTAJE EN VAC??O' => 'VOLTAJE EN VACÍO',
        ];
        $categories = [
            'maquinas-de-soldar' => ['M??quinas de Soldar', 'Máquinas de Soldar'],
            'perforacion-y-demolicion' => ['Perforaci??n y Demolici??n', 'Perforación y Demolición'],
            'corte-y-carpinteria' => ['Corte y Carpinter??a', 'Corte y Carpintería'],
            'atornilladores-e-inalambricos' => ['Atornilladores y Bater??a', 'Atornilladores y Batería'],
            'herramientas-a-bateria' => ['Bater??as y Cargadores 20V', 'Baterías y Cargadores 20V'],
            'medicion-y-niveles-laser' => ['Niveles L??ser y Medici??n', 'Niveles Láser y Medición'],
            'generadores' => ['Generadores El??ctricos', 'Generadores Eléctricos'],
        ];

        DB::transaction(function () use ($labels, $categories): void {
            if (Schema::hasTable('categoria')) {
                foreach ($categories as $slug => [$damaged, $original]) {
                    $rows = DB::table('categoria')->where('slug', $slug)->lockForUpdate()->get(['id', 'nombre']);
                    foreach ($rows as $row) {
                        if ($row->nombre === $damaged) {
                            DB::table('categoria')->where('id', $row->id)->update(['nombre' => $original]);
                        }
                    }
                }
            }
            if (Schema::hasTable('producto_especificaciones')) {
                DB::table('producto_especificaciones')->whereIn('clave', array_keys($labels))
                    ->orderBy('id')->chunkById(200, function ($rows) use ($labels): void {
                        foreach ($rows as $row) {
                            if (array_key_exists($row->clave, $labels)) {
                                DB::table('producto_especificaciones')->where('id', $row->id)->where('clave', $row->clave)->update(['clave' => $labels[$row->clave]]);
                            }
                        }
                    });
            }
        });

        foreach (['catalog_categorias_base', 'home_categorias_menu_v3', 'home_categorias'] as $key) {
            Cache::forget($key);
        }
    }

    public function down(): void
    {
        // Do not reintroduce text corruption on rollback.
    }
};
