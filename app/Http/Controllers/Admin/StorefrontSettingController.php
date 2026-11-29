<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActividadLog;
use App\Models\ConfiguracionSitio;
use App\Services\Operations\OperationEvents;
use App\Services\Storefront\CommercePolicy;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StorefrontSettingController extends Controller
{
    private const PAGES = ['nosotros', 'trabaja-con-nosotros', 'terminos', 'privacidad', 'ayuda', 'devoluciones', 'faq'];

    private const POLICY = [
        'store_max_quantity' => 10,
        'store_minimum_payment' => 2,
        'store_free_shipping_threshold' => 299,
        'store_shipping_base' => 12,
        'store_shipping_extra_kg' => 2,
        'store_delivery_min_days' => 1,
        'store_delivery_max_days' => 4,
        'store_return_window_days' => 30,
    ];

    private const CORPORATE_FIELDS = [
        'business_legal_name',
        'business_trade_name',
        'business_ruc',
        'business_taxpayer_type',
        'business_fiscal_address',
        'business_taxpayer_status',
        'business_taxpayer_condition',
        'business_activities_start',
    ];

    public function index()
    {
        $corporate = CommercePolicy::corporateIdentity();
        $settings = [];

        foreach (['telefono_contacto', 'email_contacto', 'facebook_url', 'instagram_url', 'contact_hours', 'pickup_hours', 'pickup_address', 'delivery_eta', 'return_policy', 'business_identity', 'seo_title', 'seo_description'] as $key) {
            $settings[$key] = ConfiguracionSitio::obtener($key, $corporate[$key] ?? '');
        }

        foreach (self::CORPORATE_FIELDS as $field) {
            $settings[$field] = ConfiguracionSitio::obtener($field, $corporate[$field] ?? '');
        }

        if (! $settings['pickup_address']) {
            $settings['pickup_address'] = ConfiguracionSitio::obtener('direccion_tienda', $corporate['business_fiscal_address'] ?? '');
        }

        if (! $settings['business_identity']) {
            $settings['business_identity'] = CommercePolicy::composeBusinessIdentity($settings);
        }

        $settings['pickup_enabled'] = ConfiguracionSitio::obtener('pickup_enabled', '0') === '1';

        foreach (self::POLICY as $key => $default) {
            $settings[$key] = (float) ConfiguracionSitio::obtener($key, (string) $default);
        }

        foreach (['envio_gratis', 'store_coupon_points_combinable'] as $key) {
            $settings[$key] = ConfiguracionSitio::obtener($key, '1') === '1';
        }

        $settings['pages'] = [];
        foreach (self::PAGES as $slug) {
            $settings['pages'][$slug] = \App\Models\Page::where('slug', $slug)->value('sections')
                ?: json_decode(ConfiguracionSitio::obtener('page_'.$slug, '[]'), true) ?: [];
        }

        return inertia('Admin/Tienda/Settings', [
            'settings' => $settings,
            'pickupWarehouse' => [
                'nombre' => $settings['business_trade_name'] ?: ConfiguracionSitio::obtener('nombre_tienda', 'KIMORA Ferretería'),
                'direccion' => $settings['pickup_address'],
                'activo' => true,
            ],
        ]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'business_legal_name' => 'nullable|string|max:255',
            'business_trade_name' => 'nullable|string|max:255',
            'business_ruc' => ['nullable', 'string', 'regex:/^(10|20)\d{9}$/'],
            'business_taxpayer_type' => 'nullable|string|max:180',
            'business_fiscal_address' => 'nullable|string|max:500',
            'business_taxpayer_status' => 'nullable|string|max:60',
            'business_taxpayer_condition' => 'nullable|string|max:60',
            'business_activities_start' => ['nullable', 'string', 'regex:/^\d{2}\/\d{2}\/\d{4}$/'],
            'business_identity' => 'nullable|string|max:1000',
            'telefono_contacto' => ['nullable', 'string', 'regex:/^\+?[0-9\s-]{7,20}$/'],
            'email_contacto' => 'nullable|email|max:254',
            'facebook_url' => 'nullable|url:http,https|max:500',
            'instagram_url' => 'nullable|url:http,https|max:500',
            'pickup_enabled' => 'required|boolean',
            'pickup_hours' => 'required_if:pickup_enabled,true|nullable|string|max:300',
            'pickup_address' => 'nullable|string|max:300',
            'contact_hours' => 'nullable|string|max:300',
            'delivery_eta' => 'nullable|string|max:500',
            'return_policy' => 'nullable|string|max:3000',
            'seo_title' => 'nullable|string|max:160',
            'seo_description' => 'nullable|string|max:320',
            'pages' => 'required|array',
            'pages.*' => 'array|max:20',
            'pages.*.*.heading' => 'required|string|max:150',
            'pages.*.*.body' => 'required|string|max:10000',
            'store_max_quantity' => 'sometimes|integer|min:1|max:100',
            'store_minimum_payment' => 'sometimes|numeric|min:2|max:10000',
            'store_free_shipping_threshold' => 'sometimes|numeric|min:1|max:100000',
            'store_shipping_base' => 'sometimes|numeric|min:0|max:10000',
            'store_shipping_extra_kg' => 'sometimes|numeric|min:0|max:10000',
            'store_delivery_min_days' => 'sometimes|integer|min:1|max:365',
            'store_delivery_max_days' => 'sometimes|integer|min:1|max:365|gte:store_delivery_min_days',
            'store_return_window_days' => 'sometimes|integer|min:1|max:365',
            'envio_gratis' => 'sometimes|boolean',
            'store_coupon_points_combinable' => 'sometimes|boolean',
        ], [
            'business_ruc.regex' => 'El RUC debe contener 11 dígitos numéricos válidos (iniciando en 10 o 20).',
            'business_activities_start.regex' => 'La fecha de inicio de actividades debe tener el formato DD/MM/AAAA.',
            'telefono_contacto.regex' => 'Ingresa un número telefónico válido (7 a 20 caracteres).',
            'email_contacto.email' => 'Ingresa un correo electrónico de atención válido.',
            'facebook_url.url' => 'La dirección de Facebook debe ser una URL válida (https://...).',
            'instagram_url.url' => 'La dirección de Instagram debe ser una URL válida (https://...).',
        ]);

        // Si se enviaron los campos corporativos separados, recomponer automáticamente `business_identity`
        $hasSeparatedFields = collect(self::CORPORATE_FIELDS)->contains(
            fn (string $key) => array_key_exists($key, $data) && trim((string) ($data[$key] ?? '')) !== ''
        );

        if ($hasSeparatedFields) {
            $currentCorporate = CommercePolicy::corporateIdentity();
            $mergedCorporate = [];
            foreach (self::CORPORATE_FIELDS as $field) {
                $mergedCorporate[$field] = array_key_exists($field, $data)
                    ? trim((string) ($data[$field] ?? ''))
                    : ($currentCorporate[$field] ?? '');
            }
            $data['business_identity'] = CommercePolicy::composeBusinessIdentity($mergedCorporate);
        }

        if ($data['pickup_enabled']) {
            $address = trim((string) ($data['pickup_address']
                ?? $data['business_fiscal_address']
                ?? ConfiguracionSitio::obtener('pickup_address', ConfiguracionSitio::obtener('direccion_tienda', ''))));
            if (! $address) {
                throw ValidationException::withMessages(['pickup_enabled' => 'Configura la dirección de la tienda antes de habilitar el retiro.']);
            }
        }

        DB::transaction(function () use ($data) {
            foreach (Arr::except($data, ['pages', 'pickup_enabled', 'envio_gratis', 'store_coupon_points_combinable']) as $key => $value) {
                ConfiguracionSitio::establecer($key, $value ?? '');
            }

            // Sincronizar llaves transversales del sistema (POS, facturación, cabecera y logística)
            if (! empty($data['business_legal_name'])) {
                ConfiguracionSitio::establecer('nombre_sitio', trim((string) $data['business_legal_name']));
            }
            if (! empty($data['business_trade_name'])) {
                ConfiguracionSitio::establecer('nombre_tienda', trim((string) $data['business_trade_name']));
            }
            if (! empty($data['business_fiscal_address'])) {
                ConfiguracionSitio::establecer('direccion_tienda', trim((string) $data['business_fiscal_address']));
                if (empty($data['pickup_address'])) {
                    ConfiguracionSitio::establecer('pickup_address', trim((string) $data['business_fiscal_address']));
                }
            }
            if (array_key_exists('contact_hours', $data) && $data['contact_hours'] !== null) {
                ConfiguracionSitio::establecer('horario_atencion', trim((string) $data['contact_hours']));
            }
            if (array_key_exists('store_free_shipping_threshold', $data)) {
                ConfiguracionSitio::establecer('envio_gratis_minimo', number_format((float) $data['store_free_shipping_threshold'], 2, '.', ''));
            }

            foreach (['envio_gratis', 'store_coupon_points_combinable'] as $key) {
                if (array_key_exists($key, $data)) {
                    ConfiguracionSitio::establecer($key, $data[$key] ? '1' : '0');
                }
            }

            ConfiguracionSitio::establecer('pickup_enabled', $data['pickup_enabled'] ? '1' : '0');

            foreach (self::PAGES as $slug) {
                $sections = $data['pages'][$slug] ?? [];
                ConfiguracionSitio::establecer('page_'.$slug, json_encode($sections, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
                $page = \App\Models\Page::where('slug', $slug)->lockForUpdate()->first();
                if ($page) {
                    $page->update(['sections' => $sections]);
                }
            }

            ActividadLog::log(
                'Actualizó la información comercial y parámetros operativos de la tienda',
                'configuracion_sitio',
                null,
                Arr::except($data, ['pages'])
            );

            OperationEvents::record('storefront.settings_updated', 'configuracion_sitio', 0, [
                'business_ruc' => $data['business_ruc'] ?? null,
                'business_trade_name' => $data['business_trade_name'] ?? null,
                'free_shipping_threshold' => $data['store_free_shipping_threshold'] ?? null,
            ]);
        });

        return back()->with('success', 'Información comercial y retiro actualizados.');
    }
}
