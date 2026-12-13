<?php

declare(strict_types=1);

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FerretecCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('data/ferretec/catalog_organized.json');
        if (! is_file($path)) {
            return;
        }

        $payload = json_decode((string) file_get_contents($path), true);
        if (! is_array($payload) || empty($payload['products'])) {
            return;
        }

        $now = now();

        // 1. Marcas
        $brandIdByName = [];
        foreach (DB::table('marca')->get(['id', 'nombre']) as $m) {
            $brandIdByName[mb_strtolower(trim($m->nombre))] = (int) $m->id;
        }
        foreach ($payload['brands'] ?? [] as $b) {
            $key = mb_strtolower(trim((string) ($b['nombre'] ?? '')));
            if ($key !== '' && ! isset($brandIdByName[$key])) {
                $brandIdByName[$key] = (int) DB::table('marca')->insertGetId([
                    'nombre' => $b['nombre'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        // 2. Categorías
        $catIdBySlug = DB::table('categoria')->pluck('id', 'slug')->map(fn ($v) => (int) $v)->all();
        foreach ($payload['categories'] ?? [] as $idx => $root) {
            $rSlug = $root['slug'];
            if (! isset($catIdBySlug[$rSlug])) {
                $catIdBySlug[$rSlug] = (int) DB::table('categoria')->insertGetId([
                    'nombre' => $root['nombre'],
                    'slug' => $rSlug,
                    'descripcion' => $root['descripcion'] ?? null,
                    'categoria_padre_id' => null,
                    'activa' => 1,
                    'orden' => $idx + 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
            $sIdx = 1;
            foreach ($root['subcategorias'] ?? [] as $sSlug => $sub) {
                if (! isset($catIdBySlug[$sSlug])) {
                    $catIdBySlug[$sSlug] = (int) DB::table('categoria')->insertGetId([
                        'nombre' => $sub['nombre'],
                        'slug' => $sSlug,
                        'descripcion' => $sub['descripcion'] ?? null,
                        'categoria_padre_id' => $catIdBySlug[$rSlug],
                        'activa' => 1,
                        'orden' => $sIdx,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
                $sIdx++;
            }
        }

        // 3. Productos faltantes (idempotente por slug)
        $existingSlugs = DB::table('producto')->whereNull('deleted_at')->pluck('id', 'slug')->all();
        $garantiaBase = "Garantía oficial de fábrica de 12 meses contra defectos de fabricación, respaldada por servicio técnico autorizado en el Perú.\nCambios o devoluciones dentro de los primeros 7 días calendario con comprobante electrónico y empaque original.";

        foreach ($payload['products'] as $item) {
            $slug = (string) ($item['slug'] ?? '');
            if ($slug === '' || isset($existingSlugs[$slug])) {
                continue;
            }

            $brandKey = mb_strtolower(trim((string) ($item['marca'] ?? '')));
            $marcaId = $brandIdByName[$brandKey] ?? null;

            $skuBase = $item['sku_base'] ?? ($item['variantes'][0]['sku'] ?? ('KIM-'.strtoupper(substr(md5($slug), 0, 6))));

            $prodId = (int) DB::table('producto')->insertGetId([
                'nombre' => $item['nombre'],
                'slug' => $slug,
                'sku_base' => $skuBase,
                'descripcion' => $item['descripcion'] ?: ('<p><strong>'.e($item['nombre']).'</strong> para trabajo profesional e industrial.</p>'),
                'garantias' => $garantiaBase,
                'marca_id' => $marcaId,
                'activo' => 1,
                'envio_domicilio' => 1,
                'retiro_tienda' => 1,
                'fuente_url' => $item['fuente_url'] ?? null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            foreach ([$item['root_category'] ?? null, $item['sub_category'] ?? null] as $cSlug) {
                if ($cSlug && isset($catIdBySlug[$cSlug])) {
                    DB::table('producto_categoria')->insertOrIgnore([
                        'producto_id' => $prodId,
                        'categoria_id' => $catIdBySlug[$cSlug],
                    ]);
                }
            }

            foreach ($item['imagenes'] ?? [] as $iOrder => $imgUrl) {
                DB::table('producto_imagen')->insert([
                    'producto_id' => $prodId,
                    'url' => $imgUrl,
                    'orden' => $iOrder,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            foreach ($item['variantes'] ?? [] as $v) {
                $peso = (float) ($v['peso'] ?? 3.5);
                if ($peso <= 0) {
                    $peso = 3.5;
                }
                $precio = (float) ($v['precio'] ?? 0);
                DB::table('variante')->insert([
                    'producto_id' => $prodId,
                    'sku' => $v['sku'] ?? $skuBase,
                    'precio' => $precio,
                    'precio_compra' => ! empty($v['precio_compra']) ? (float) $v['precio_compra'] : round($precio * 0.72, 2),
                    'precio_anterior' => ! empty($v['precio_anterior']) ? (float) $v['precio_anterior'] : null,
                    'stock' => 10,
                    'peso' => $peso,
                    'shipping_length_cm' => 38.0,
                    'shipping_width_cm' => 26.0,
                    'shipping_height_cm' => 28.0,
                    'activo' => 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            foreach ($item['especificaciones'] ?? [] as $clave => $valor) {
                DB::table('producto_especificaciones')->insert([
                    'producto_id' => $prodId,
                    'clave' => (string) $clave,
                    'valor' => (string) $valor,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }
}
