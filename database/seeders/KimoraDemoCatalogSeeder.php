<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Categoria;
use App\Models\InventarioMovimiento;
use App\Models\Marca;
use App\Models\Producto;
use App\Models\ProductoImagen;
use App\Models\Variante;
use App\Services\Inventario\InventoryService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class KimoraDemoCatalogSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new \RuntimeException('El catálogo de demostración solo puede cargarse en local o testing.');
        }

        $brand = Marca::firstOrCreate(['nombre' => 'KIMORA Demo']);
        $warehouseId = (int) \App\Models\ConfiguracionSitio::obtener('almacen_ecommerce_id', 1);
        if (! DB::table('almacenes')->where('id', $warehouseId)->exists()) {
            DB::table('almacenes')->insert([
                'id' => $warehouseId, 'nombre' => 'KIMORA Demo · Almacén', 'activo' => true,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        $products = [
            ['SOL200', 'Soldadora inverter 200 A de demostración', 'maquinas-de-soldar', 899.90, 4, '/images/preview-kimora/herramientas.png'],
            ['CARETA', 'Careta fotosensible de demostración', 'caretas-y-accesorios-soldadura', 149.90, 12, '/images/preview-kimora/seguridad.png'],
            ['TAL650', 'Taladro percutor 650 W de demostración', 'taladros', 219.90, 10, '/images/preview-kimora/taladro.png'],
            ['ROTO800', 'Rotomartillo SDS Plus 800 W de demostración', 'rotomartillos', 379.90, 8, '/images/preview-kimora/taladro.png'],
            ['AMO850', 'Amoladora angular 850 W de demostración', 'amoladoras', 189.90, 15, '/images/preview-kimora/herramientas.png'],
            ['SIE1400', 'Sierra circular 1400 W de demostración', 'sierras-circulares-y-caladoras', 329.90, 6, '/images/preview-kimora/herramientas.png'],
            ['COM24', 'Compresora de aire 24 L de demostración', 'compresoras', 799.90, 3, '/images/preview-kimora/pintura.png'],
            ['HID1600', 'Hidrolavadora 1600 W de demostración', 'hidrolavadoras', 459.90, 5, '/images/preview-kimora/herramientas.png'],
        ];

        foreach ($products as [$code, $name, $categorySlug, $price, $targetStock, $image]) {
            $category = Categoria::where('slug', $categorySlug)->first();
            if (! $category) {
                DB::table('categoria')->insert([
                    'nombre' => str_replace('-', ' ', ucfirst($categorySlug)),
                    'slug' => $categorySlug,
                    'activa' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $category = Categoria::where('slug', $categorySlug)->firstOrFail();
            }
            $sku = 'DEMO-KIM-'.$code;
            $product = Producto::firstOrCreate(['sku_base' => $sku], [
                'nombre' => $name,
                'marca_id' => $brand->id,
                'descripcion' => 'Artículo de demostración. Precio y existencias ficticios para probar la tienda; deben reemplazarse antes de vender.',
                'activo' => true,
                'retiro_tienda' => false,
                'envio_domicilio' => true,
            ]);
            $product->categorias()->sync(array_filter([$category->id, $category->categoria_padre_id]));
            ProductoImagen::firstOrCreate(['producto_id' => $product->id, 'url' => $image], ['orden' => 0]);

            $variant = Variante::firstOrCreate(['sku' => $sku], [
                'producto_id' => $product->id,
                'precio' => $price,
                'precio_compra' => round($price * 0.65, 2),
                'activo' => true,
                'stock' => 0,
            ]);
            $operationKey = 'demo-kimora-opening:'.$variant->id;
            if (! InventarioMovimiento::where('operation_key', $operationKey)->exists()) {
                app(InventoryService::class)->registrarMovimiento(
                    varianteId: $variant->id,
                    cantidad: $targetStock,
                    tipo: 'entrada',
                    motivo: 'Inventario ficticio de demostración; no representa existencias físicas',
                    operationKey: $operationKey
                );
            }
        }
    }
}
