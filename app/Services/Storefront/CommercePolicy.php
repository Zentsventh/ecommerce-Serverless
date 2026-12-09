<?php

declare(strict_types=1);

namespace App\Services\Storefront;

use App\Models\ConfiguracionSitio;

final class CommercePolicy
{
    public static function number(string $key, float $default): float
    {
        return max(0, (float) ConfiguracionSitio::obtener($key, (string) $default));
    }

    public static function summary(): array
    {
        return [
            'max_quantity' => (int) self::number('store_max_quantity', 10),
            'minimum_payment' => self::number('store_minimum_payment', 2),
            'free_shipping_enabled' => ConfiguracionSitio::obtener('envio_gratis', '1') === '1',
            'free_shipping_threshold' => self::number('store_free_shipping_threshold', 299),
            'shipping_base' => self::number('store_shipping_base', 12),
            'shipping_extra_kg' => self::number('store_shipping_extra_kg', 2),
            'delivery_min_business_days' => (int) self::number('store_delivery_min_days', 1),
            'delivery_max_business_days' => (int) self::number('store_delivery_max_days', 4),
            'delivery_area' => \App\Services\Shipping\LimaCoverage::LABEL,
            'delivery_districts' => \App\Services\Shipping\LimaCoverage::DISTRICTS,
            'return_window_days' => (int) self::number('store_return_window_days', 30),
            'points_per_sol' => 10,
            'coupon_points_combinable' => ConfiguracionSitio::obtener('store_coupon_points_combinable', '1') === '1',
            'shipping_threshold_basis' => 'subtotal_before_discounts',
            'reservation_minutes' => 15,
            'exchange_mode' => 'return_and_new_order',
        ];
    }

    /**
     * Fuente centralizada de identidad corporativa, contacto, logística y SEO.
     *
     * @return array<string, mixed>
     */
    public static function corporateIdentity(): array
    {
        $legalName = trim((string) ConfiguracionSitio::obtener('business_legal_name', 'INVERSIONES KIMORA E.I.R.L.'));
        $tradeName = trim((string) ConfiguracionSitio::obtener('business_trade_name', ConfiguracionSitio::obtener('nombre_tienda', 'KIMORA Ferretería')));
        $ruc = trim((string) ConfiguracionSitio::obtener('business_ruc', '20547867352'));
        $taxpayerType = trim((string) ConfiguracionSitio::obtener('business_taxpayer_type', 'Empresa Individual de Responsabilidad Limitada'));
        $fiscalAddress = trim((string) ConfiguracionSitio::obtener('business_fiscal_address', ConfiguracionSitio::obtener('direccion_tienda', 'Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima, Lima, Perú')));
        $taxpayerStatus = trim((string) ConfiguracionSitio::obtener('business_taxpayer_status', 'Activo'));
        $taxpayerCondition = trim((string) ConfiguracionSitio::obtener('business_taxpayer_condition', 'Habido'));
        $activitiesStart = trim((string) ConfiguracionSitio::obtener('business_activities_start', '21/10/2026'));

        $storedIdentity = trim((string) ConfiguracionSitio::obtener('business_identity', ''));
        $composedIdentity = self::composeBusinessIdentity([
            'business_legal_name' => $legalName,
            'business_trade_name' => $tradeName,
            'business_ruc' => $ruc,
            'business_taxpayer_type' => $taxpayerType,
            'business_fiscal_address' => $fiscalAddress,
            'business_taxpayer_status' => $taxpayerStatus,
            'business_taxpayer_condition' => $taxpayerCondition,
            'business_activities_start' => $activitiesStart,
        ]);

        $pickupAddress = trim((string) ConfiguracionSitio::obtener('pickup_address', ''));
        if ($pickupAddress === '') {
            $pickupAddress = $fiscalAddress;
        }

        return [
            'business_legal_name' => $legalName,
            'business_trade_name' => $tradeName,
            'business_ruc' => $ruc,
            'business_taxpayer_type' => $taxpayerType,
            'business_fiscal_address' => $fiscalAddress,
            'business_taxpayer_status' => $taxpayerStatus,
            'business_taxpayer_condition' => $taxpayerCondition,
            'business_activities_start' => $activitiesStart,
            'business_identity' => $storedIdentity !== '' ? $storedIdentity : $composedIdentity,
            'email_contacto' => trim((string) ConfiguracionSitio::obtener('email_contacto', '')),
            'telefono_contacto' => trim((string) ConfiguracionSitio::obtener('telefono_contacto', '')),
            'whatsapp_url' => trim((string) ConfiguracionSitio::obtener('whatsapp_url', '')),
            'facebook_url' => trim((string) ConfiguracionSitio::obtener('facebook_url', '')),
            'instagram_url' => trim((string) ConfiguracionSitio::obtener('instagram_url', '')),
            'contact_hours' => trim((string) ConfiguracionSitio::obtener('contact_hours', '')),
            'pickup_enabled' => ConfiguracionSitio::obtener('pickup_enabled', '0') === '1',
            'pickup_address' => $pickupAddress,
            'pickup_hours' => trim((string) ConfiguracionSitio::obtener('pickup_hours', '')),
            'delivery_eta' => preg_replace('/\s*[·|,-]*\s*provincias[^.]*\.?/iu', '', trim((string) ConfiguracionSitio::obtener('delivery_eta', 'Lima Metropolitana: entrega de 1 a 4 días hábiles tras confirmar el pago.'))),
            'return_policy' => trim((string) ConfiguracionSitio::obtener('return_policy', '')),
            'seo_title' => trim((string) ConfiguracionSitio::obtener('seo_title', ($tradeName ?: 'KIMORA Ferretería').' | Herramientas y maquinaria')),
            'seo_description' => trim((string) ConfiguracionSitio::obtener('seo_description', 'Máquinas de soldar, taladros, rotomartillos, amoladoras, compresoras y herramientas profesionales con entrega en Lima Metropolitana y retiro en tienda Ate.')),
            'logo_url' => ConfiguracionSitio::obtener('logo_url', '/images/logo-kimura-color.png'),
            'logo_blanco_url' => ConfiguracionSitio::obtener('logo_blanco_url', '/images/logo-kimura-blanco.png'),
        ];
    }

    /**
     * Compone la cadena `business_identity` manteniendo compatibilidad hacia atrás con módulos existentes.
     *
     * @param  array<string, mixed>  $fields
     */
    public static function composeBusinessIdentity(array $fields): string
    {
        $parts = [];

        $legalName = trim((string) ($fields['business_legal_name'] ?? ''));
        $tradeName = trim((string) ($fields['business_trade_name'] ?? ''));
        $ruc = trim((string) ($fields['business_ruc'] ?? ''));
        $taxpayerType = trim((string) ($fields['business_taxpayer_type'] ?? ''));
        $fiscalAddress = trim((string) ($fields['business_fiscal_address'] ?? ''));
        $status = trim((string) ($fields['business_taxpayer_status'] ?? ''));
        $condition = trim((string) ($fields['business_taxpayer_condition'] ?? ''));
        $start = trim((string) ($fields['business_activities_start'] ?? ''));

        if ($legalName !== '') {
            $parts[] = $legalName;
        }
        if ($tradeName !== '' && strcasecmp($tradeName, $legalName) !== 0) {
            $parts[] = 'Nombre comercial: '.$tradeName;
        }
        if ($ruc !== '') {
            $parts[] = 'RUC: '.$ruc;
        }
        if ($taxpayerType !== '') {
            $parts[] = 'Tipo: '.$taxpayerType;
        }
        if ($fiscalAddress !== '') {
            $parts[] = 'Domicilio fiscal: '.$fiscalAddress;
        }
        if ($status !== '' || $condition !== '') {
            $parts[] = trim('Estado: '.$status.($condition !== '' ? ' · Condición: '.$condition : ''));
        }
        if ($start !== '') {
            $parts[] = 'Inicio de actividades: '.$start;
        }

        return implode(' | ', $parts);
    }
}
