<?php

declare(strict_types=1);

namespace App\Services\Payments;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

final class CulqiGateway
{
    public function __construct(private readonly CulqiConfiguration $configuration) {}

    /** @param array<string, mixed> $payload @return array{status: int, body: array<string, mixed>} */
    public function createCharge(array $payload): array
    {
        return $this->post('/charges', $payload);
    }

    /** @return array{status: int, body: array<string, mixed>} */
    public function retrieveCharge(string $chargeId): array
    {
        return $this->get('/charges/'.rawurlencode($chargeId));
    }

    /** @param array<string, mixed> $payload @return array{status: int, body: array<string, mixed>} */
    public function createOrder(array $payload): array
    {
        return $this->post('/orders', $payload);
    }

    /** @return array{status: int, body: array<string, mixed>} */
    public function retrieveOrder(string $orderId): array
    {
        return $this->get('/orders/'.rawurlencode($orderId));
    }

    /** @return array{status: int, body: array<string, mixed>} */
    public function checkConnection(): array
    {
        return $this->get('/charges?limit=1');
    }

    /** @param array<string, mixed> $payload @return array{status: int, body: array<string, mixed>} */
    public function createRefund(array $payload): array
    {
        return $this->post('/refunds', $payload);
    }

    /** @return array{status: int, body: array<string, mixed>} */
    public function retrieveRefund(string $refundId): array
    {
        return $this->get('/refunds/'.rawurlencode($refundId));
    }

    /** @return array{status: int, body: array<string, mixed>} */
    private function get(string $path): array
    {
        return $this->send(fn (): Response => $this->request()->get($this->configuration->apiUrl().$path));
    }

    /** @param array<string, mixed> $payload @return array{status: int, body: array<string, mixed>} */
    private function post(string $path, array $payload): array
    {
        return $this->send(fn (): Response => $this->request()->post($this->configuration->apiUrl().$path, $payload));
    }

    private function request(): \Illuminate\Http\Client\PendingRequest
    {
        return Http::acceptJson()
            ->asJson()
            ->withToken($this->configuration->secretKey())
            ->connectTimeout(max(1, (int) config('services.culqi.connect_timeout', 10)))
            ->timeout(max(1, (int) config('services.culqi.timeout', 30)));
    }

    /** @param callable(): Response $send @return array{status: int, body: array<string, mixed>} */
    private function send(callable $send): array
    {
        try {
            $response = $send();
        } catch (ConnectionException $exception) {
            throw new CulqiConnectionException('El resultado de la operación Culqi no pudo confirmarse.', previous: $exception);
        }

        $body = $response->json();

        return [
            'status' => $response->status(),
            'body' => is_array($body) ? $body : [],
        ];
    }
}
