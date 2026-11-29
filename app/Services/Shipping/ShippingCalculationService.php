<?php

declare(strict_types=1);

namespace App\Services\Shipping;

use App\Models\Variante;

class ShippingCalculationService
{
    public function calculateCost(array $cart, array $addressData): array
    {
        LimaCoverage::validate($addressData);
        if (empty($cart)) {
            throw \Illuminate\Validation\ValidationException::withMessages(['cart' => 'Agrega productos antes de calcular el envío.']);
        }

        $pesoTotalKg = 0;
        $subtotal = 0;
        $weightsKnown = true;

        foreach ($cart as $item) {
            $productId = $item['id'];
            $variants = Variante::where('producto_id', $productId)->where('activo', true)->whereHas('producto', fn ($query) => $query->where('activo', true));
            if (! empty($item['variante_id'])) {
                $variants->whereKey($item['variante_id']);
            }
            $variant = $variants->orderBy('precio')->orderBy('id')->first();
            $quantity = (int) ($item['cantidad'] ?? 0);
            if (! $variant || $quantity < 1 || $quantity > \App\Services\Storefront\CommercePolicy::summary()['max_quantity']) {
                throw \Illuminate\Validation\ValidationException::withMessages(['cart' => 'Revisa los productos y cantidades del carrito.']);
            }

            $pesoUnidad = (float) $variant->peso;
            $subtotal += \App\Services\Storefront\VariantPricing::quote($variant)['price'] * $quantity;
            if ($pesoUnidad <= 0) {
                $weightsKnown = false;
                $pesoUnidad = 0;
            }
            $pesoTotalKg += $pesoUnidad * $quantity;
        }

        $policy = \App\Services\Storefront\CommercePolicy::summary();
        $free = $policy['free_shipping_enabled'] && $subtotal >= $policy['free_shipping_threshold'];
        $costoEnvio = $free ? 0.0 : $policy['shipping_base'] + ($weightsKnown ? max(0, ceil($pesoTotalKg - 1)) * $policy['shipping_extra_kg'] : 0);

        $result = [
            'costo' => $costoEnvio,
            'peso_total' => $weightsKnown ? $pesoTotalKg : null,
            'tariff_basis' => $weightsKnown ? 'recorded_weight' : 'flat_missing_weight',
            'courier' => 'Entrega Kimora',
            'currency' => 'PEN',
            'source' => $free ? 'free_shipping' : 'store',
            'delivery_window' => [
                'min_business_days' => $policy['delivery_min_business_days'],
                'max_business_days' => $policy['delivery_max_business_days'],
                'starts_after' => 'payment_confirmation',
            ],
            'shipping_threshold_basis' => 'subtotal_before_discounts',
            'test' => false,
        ];

        session(['checkout_shipping_cost' => $result['costo']]);

        return $result;
    }

    public function validateAddress(array $data): array
    {
        LimaCoverage::validate([
            'departamento' => $data['departamento'] ?? 'LIMA',
            'provincia' => $data['provincia'] ?? 'LIMA',
            'distrito' => $data['distrito'] ?? '',
        ]);

        return ['is_valid' => true, 'messages' => [], 'validation_source' => 'store'];
    }
}
