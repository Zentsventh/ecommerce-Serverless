<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Services\Omnichannel\GeminiChatService;
use App\Services\Ai\ProviderChain;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class GeminiChatServiceTest extends TestCase
{
    public function test_returns_error_when_api_key_missing(): void
    {
        // Keep the test isolated from any API keys configured on the developer machine.
        Config::set('services.gemini.key', null);
        Config::set('services.gemini.secondary_key', null);
        Config::set('services.groq.key', null);
        Config::set('services.groq.secondary_key', null);
        putenv('GEMINI_API_KEY=');

        $service = new GeminiChatService(app(ProviderChain::class));
        $result = $service->generateResponse('system', [], 'hola');

        $this->assertSame('error', $result['type'] ?? null);
        $this->assertStringContainsString('GEMINI_API_KEY o GROQ_API_KEY', $result['data'] ?? '');
    }
}
