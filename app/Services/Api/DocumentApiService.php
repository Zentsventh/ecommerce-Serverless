<?php

declare(strict_types=1);

namespace App\Services\Api;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DocumentApiService
{
    public function consultar(string $tipo, string $numero): array
    {
        if (! in_array($tipo, ['DNI', 'RUC'], true)
            || ! preg_match($tipo === 'DNI' ? '/^\d{8}$/' : '/^\d{11}$/', $numero)) {
            return $this->failure('invalid_format', 'Ingresa un número de documento válido.');
        }

        $token = config('services.apiperu.token');
        $baseUrl = rtrim((string) config('services.apiperu.document_url'), '/');
        if (! is_string($token) || $token === '' || $token === 'SIMULACION_TOKEN' || $baseUrl === '') {
            return $this->failure('not_configured', 'La consulta automática no está configurada. Completa tus datos manualmente.');
        }

        try {
            $request = Http::withToken($token)
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(15);

            if (str_contains($baseUrl, 'apis.net.pe') || str_contains($baseUrl, 'decolecta.com')) {
                $path = $tipo === 'DNI' ? '/reniec/dni' : '/sunat/ruc';
                $response = $request->get($baseUrl.$path, ['numero' => $numero]);
            } else {
                $path = $tipo === 'DNI' ? '/dni' : '/ruc';
                $response = $request->post($baseUrl.$path, [strtolower($tipo) => $numero]);
            }

            if ($response->status() === 401 || $response->status() === 403) {
                Log::warning('Proveedor de documentos rechazó la configuración.', ['status' => $response->status()]);

                return $this->failure('provider_auth_failed', 'La consulta automática no está disponible. Completa tus datos manualmente.');
            }
            if ($response->status() === 404) {
                $body = $response->json();
                if (is_array($body) && ($body['code'] ?? null) === 'document_not_found') {
                    return $this->failure('not_found', 'No hay datos para este documento. Puedes completar el registro manualmente.');
                }

                Log::warning('Ruta de consulta de documentos no disponible.', ['status' => 404, 'url' => $baseUrl.$path]);

                return $this->failure('provider_unavailable', 'La consulta automática no está disponible. Intenta de nuevo o completa tus datos manualmente.');
            }
            if (! $response->successful()) {
                Log::warning('Proveedor de documentos no disponible.', ['status' => $response->status()]);

                return $this->failure('provider_unavailable', 'La consulta automática no está disponible. Intenta de nuevo o completa tus datos manualmente.');
            }

            $body = $response->json();
            if (! is_array($body) || ($body['success'] ?? true) === false) {
                return $this->failure(
                    ($body['code'] ?? null) === 'document_not_found' ? 'not_found' : 'provider_unavailable',
                    'No se obtuvieron datos del documento. Puedes completar el registro manualmente.'
                );
            }

            $data = is_array($body['data'] ?? null) ? $body['data'] : $body;
            if ($tipo === 'DNI') {
                $names = trim((string) ($data['nombres'] ?? ''));
                $lastName = trim((string) ($data['apellido_paterno'] ?? $data['apellidoPaterno'] ?? ''));
                $secondLastName = trim((string) ($data['apellido_materno'] ?? $data['apellidoMaterno'] ?? ''));
                if ($names !== '' && ($lastName !== '' || $secondLastName !== '')) {
                    return ['success' => true, 'data' => [
                        'nombres' => $names,
                        'apellido_paterno' => $lastName,
                        'apellido_materno' => $secondLastName,
                    ]];
                }
            } else {
                $businessName = trim((string) ($data['nombre_o_razon_social'] ?? $data['razon_social'] ?? $data['razonSocial'] ?? ''));
                $address = trim((string) ($data['direccion_completa'] ?? $data['direccion'] ?? ''));
                if ($businessName !== '') {
                    return ['success' => true, 'data' => [
                        'nombre_o_razon_social' => $businessName,
                        'direccion' => $address,
                    ]];
                }
            }

            return $this->failure('no_data', 'No se obtuvieron nombres para este documento. Completa tus datos manualmente.');
        } catch (\Throwable $exception) {
            Log::warning('No se pudo consultar el proveedor de documentos.', ['exception' => $exception::class]);

            return $this->failure('provider_unavailable', 'La consulta automática no está disponible. Intenta de nuevo o completa tus datos manualmente.');
        }
    }

    private function failure(string $code, string $message): array
    {
        return ['success' => false, 'code' => $code, 'message' => $message];
    }
}
