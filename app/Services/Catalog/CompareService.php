<?php

declare(strict_types=1);

namespace App\Services\Catalog;

use App\Models\Producto;

class CompareService
{
    /**
     * @param  array<int>  $compareIds
     * @return array<string, mixed>
     */
    public function getCompareData(array $compareIds): array
    {
        $productos = collect();
        if (count($compareIds) > 0) {
            $productos = Producto::whereIn('id', $compareIds)
                ->where('activo', true)
                ->with([
                    'marca',
                    'imagenes',
                    'variantes' => fn ($q) => $q->where('activo', true)->orderBy('precio')->orderBy('id'),
                    'productoEspecificaciones',
                ])
                ->get();

            $display = app(CatalogQueryService::class)->formatProducts($productos)->keyBy('id');

            $productos = $productos->map(function ($prod) use ($display) {
                $formatted = $display[$prod->id] ?? null;
                $specs = $prod->productoEspecificaciones->map(function ($pe) {
                    return [
                        'nombre' => trim((string) $pe->clave),
                        'valor' => trim((string) $pe->valor),
                    ];
                })->filter(fn ($sp) => $sp['nombre'] !== '' && $sp['valor'] !== '')->values()->toArray();

                // Si no hay filas en producto_especificaciones, extraer pares CLAVE: Valor de la descripción HTML/texto
                if (count($specs) === 0 && ! empty($prod->descripcion)) {
                    $plain = html_entity_decode(strip_tags(str_ireplace(['</li>', '</p>', '<br>', '<br/>'], "\n", (string) $prod->descripcion)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
                    foreach (preg_split('/\r?\n/', $plain) ?: [] as $line) {
                        $cleanLine = trim(preg_replace('/^[\s•\-*\x{00A0}]+/u', '', $line) ?? '');
                        if (preg_match('/^([^:]{2,32}):\s*(.+)$/u', $cleanLine, $matches)) {
                            $key = mb_strtoupper(trim($matches[1]), 'UTF-8');
                            if ($key !== 'MARCA') {
                                $specs[] = ['nombre' => $key, 'valor' => trim($matches[2])];
                            }
                        }
                    }
                }

                return [
                    'id' => $prod->id,
                    'slug' => $prod->slug,
                    'variante_id' => $formatted?->variante_id,
                    'sku' => $formatted?->sku,
                    'stock' => (int) ($formatted?->stock ?? 0),
                    'nombre' => $prod->nombre,
                    'marca' => ($prod->marca && ! preg_match('/^(sin marca|gen[eé]rico)$/iu', $prod->marca->nombre)) ? $prod->marca->nombre : 'KIMORA',
                    'precio' => (float) ($formatted?->precio_actual ?? 0),
                    'imagen' => $prod->imagenes->first()?->url,
                    'descripcion' => $prod->descripcion,
                    'especificaciones' => $specs,
                ];
            });
        }

        $todasEspecificaciones = [];
        foreach ($productos as $prod) {
            foreach ($prod['especificaciones'] as $esp) {
                if (! in_array($esp['nombre'], $todasEspecificaciones, true)) {
                    $todasEspecificaciones[] = $esp['nombre'];
                }
            }
        }

        return [
            'productos' => $productos,
            'especificacionesUnicas' => array_slice($todasEspecificaciones, 0, 18),
        ];
    }
}
