<?php

declare(strict_types=1);

namespace App\Services\Shipping;

use App\Models\ConfiguracionSitio;
use App\Models\Variante;
use Illuminate\Validation\ValidationException;

final class PickupService
{
    public static function options(): array
    {
        if (ConfiguracionSitio::obtener('pickup_enabled', '0') !== '1') {
            return [];
        }
        $hours = (string) ConfiguracionSitio::obtener('pickup_hours', '');
        $address = (string) ConfiguracionSitio::obtener('pickup_address', ConfiguracionSitio::obtener('direccion_tienda', ''));
        if (! $address || ! $hours) {
            return [];
        }
        $name = (string) ConfiguracionSitio::obtener('nombre_tienda', 'Tienda Principal KIMORA');

        return [['id' => 1, 'name' => $name ?: 'Tienda Principal KIMORA', 'address' => $address, 'hours' => $hours]];
    }

    public static function validateCart(array $items, string $mode): void
    {
        foreach ($items as $item) {
            $variant = Variante::with('producto')->find($item['variante_id'] ?? null);
            $field = $mode === 'tienda' ? 'retiro_tienda' : 'envio_domicilio';
            if (! $variant?->producto || ! (bool) ($variant->producto->getAttribute($field) ?? true)) {
                throw ValidationException::withMessages(['deliveryType' => 'La modalidad elegida no está disponible para todos los productos.']);
            }
        }
    }

    public static function select(int $id): array
    {
        foreach (self::options() as $option) {
            if ($option['id'] === $id) {
                return $option;
            }
        }
        throw ValidationException::withMessages(['shippingAddress.pickup_location_id' => 'Selecciona una sede de retiro disponible.']);
    }
}
