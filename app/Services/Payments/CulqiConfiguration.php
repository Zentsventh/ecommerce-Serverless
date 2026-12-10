<?php

declare(strict_types=1);

namespace App\Services\Payments;

final class CulqiConfiguration
{
    public function enabled(): bool
    {
        return (bool) config('services.culqi.enabled')
            && ((bool) config('services.culqi.card_enabled') || $this->yapeEnabled())
            && $this->mode() === 'test'
            && $this->publicKeyIsValid()
            && $this->secretKeyIsValid()
            && $this->apiUrlIsValid();
    }

    public function yapeEnabled(): bool
    {
        return (bool) config('services.culqi.yape_enabled')
            && $this->mode() === 'test';
    }

    public function mode(): string
    {
        return (string) config('services.culqi.mode', 'test');
    }

    public function publicKey(): ?string
    {
        return $this->enabled() ? (string) config('services.culqi.public_key') : null;
    }

    public function secretKey(): string
    {
        if (! $this->enabled()) {
            throw new \RuntimeException('Culqi no está habilitado o su configuración Sandbox no es válida.');
        }

        return (string) config('services.culqi.secret_key');
    }

    public function apiUrl(): string
    {
        if (! $this->apiUrlIsValid()) {
            throw new \RuntimeException('La URL de Culqi debe usar HTTPS y el host api.culqi.com.');
        }

        return rtrim((string) config('services.culqi.api_url', 'https://api.culqi.com/v2'), '/');
    }

    /** @return array{enabled: bool, mode: string, credentials_present: bool, methods: array<string, bool>} */
    public function status(): array
    {
        return [
            'enabled' => $this->enabled(),
            'mode' => $this->mode(),
            'credentials_present' => $this->publicKeyIsValid() && $this->secretKeyIsValid(),
            'methods' => [
                'card' => $this->enabled() && (bool) config('services.culqi.card_enabled'),
                'yape' => $this->enabled() && $this->yapeEnabled(),
                'pagoefectivo' => false,
                'mobile_wallets' => false,
                'cuotealo' => false,
            ],
        ];
    }

    private function publicKeyIsValid(): bool
    {
        return preg_match('/^pk_test_[A-Za-z0-9]+$/', (string) config('services.culqi.public_key')) === 1;
    }

    private function secretKeyIsValid(): bool
    {
        return preg_match('/^sk_test_[A-Za-z0-9]+$/', (string) config('services.culqi.secret_key')) === 1;
    }

    private function apiUrlIsValid(): bool
    {
        $url = (string) config('services.culqi.api_url', 'https://api.culqi.com/v2');
        $parts = parse_url($url);

        return is_array($parts)
            && ($parts['scheme'] ?? null) === 'https'
            && strtolower((string) ($parts['host'] ?? '')) === 'api.culqi.com'
            && ($parts['path'] ?? '') === '/v2'
            && ! isset($parts['user'])
            && ! isset($parts['pass'])
            && ! isset($parts['query'])
            && ! isset($parts['fragment']);
    }
}
