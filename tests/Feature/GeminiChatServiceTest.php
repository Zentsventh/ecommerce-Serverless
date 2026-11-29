<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Services\Omnichannel\GeminiChatService;
use App\Services\Ai\ProviderChain;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeminiChatServiceTest extends TestCase
{
    public function test_returns_error_when_api_key_missing(): void
    {
        // Temporarily clear the API key config
        Config::set('services.gemini.key', null);
        Config::set('services.gemini.secondary_key', null);
        putenv('GEMINI_API_KEY'); // unset env variable

        $service = new GeminiChatService(app(ProviderChain::class));
        $result = $service->generateResponse('system', [], 'hola');

        $this->assertSame('error', $result['type'] ?? null);
        $this->assertStringContainsString('Gemini API key', $result['data'] ?? '');
    }
}
