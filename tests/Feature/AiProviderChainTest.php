<?php

namespace Tests\Feature;

use App\Services\Ai\ProviderChain;
use App\Services\Chatbot\EmbeddingService;
use App\Services\Omnichannel\GeminiChatService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiProviderChainTest extends TestCase
{
    public function test_uses_secondary_key_when_primary_key_fails(): void
    {
        config(['services.gemini.key' => 'primary', 'services.gemini.secondary_key' => 'secondary',
            'services.groq.key' => null, 'services.groq.secondary_key' => null]);
        Cache::flush();
        $keys = [];
        Http::fake(function ($request) use (&$keys) {
            $keys[] = $request->header('x-goog-api-key')[0];
            return count($keys) === 1 ? Http::response([], 429) : Http::response([
                'candidates' => [['content' => ['role' => 'model', 'parts' => [['text' => 'Respuesta']]]]],
            ]);
        });
        $result = app(ProviderChain::class)->generate('Ayuda', [['role' => 'user', 'parts' => [['text' => 'Hola']]]]);
        $this->assertSame(['primary', 'secondary'], $keys);
        $this->assertSame('Respuesta', $result['content']['parts'][0]['text']);
    }
    public function test_tries_one_key_per_provider_after_rate_limits(): void
    {
        config(['services.gemini.key' => 'gemini-one', 'services.gemini.secondary_key' => 'gemini-two',
            'services.groq.key' => 'groq-three', 'services.groq.secondary_key' => 'groq-four']);
        Cache::flush();
        $requests = [];
        Http::fake(function ($request) use (&$requests) {
            $slot = $request->hasHeader('x-goog-api-key')
                ? $request->header('x-goog-api-key')[0] : $request->header('Authorization')[0];
            $requests[] = $slot;
            if (count($requests) === 1) {
                return Http::response(['error' => ['message' => 'quota exceeded']], 429);
            }

            return Http::response(['choices' => [['message' => ['content' => 'Respuesta de Groq.']]],
                'usage' => ['total_tokens' => 12]]);
        });

        $result = app(ProviderChain::class)->generate('Responde en español.',
            [['role' => 'user', 'parts' => [['text' => 'Hola']]]]);

        $this->assertSame(['gemini-one', 'Bearer groq-three'], $requests);
        $this->assertSame('groq', $result['provider']);
        $this->assertSame('Respuesta de Groq.', $result['content']['parts'][0]['text']);
        $this->assertSame(12, $result['tokens']);
    }

    public function test_whatsapp_transfer_tool_works_with_groq_fallback(): void
    {
        config(['services.gemini.key' => null, 'services.gemini.secondary_key' => null,
            'services.groq.key' => 'groq-test', 'services.groq.secondary_key' => null]);
        Http::fake(['api.groq.com/*' => Http::response(['choices' => [['message' => ['tool_calls' => [[
            'id' => 'call_1', 'function' => ['name' => 'transferir_a_humano',
                'arguments' => '{"reason":"Solicitó un asesor"}'],
        ]]]]], 'usage' => ['total_tokens' => 18]])]);

        $response = app(GeminiChatService::class)->generateResponse('Ayuda al cliente.', [], 'Quiero hablar con una persona.');

        $this->assertSame('functionCall', $response['type']);
        $this->assertSame('Solicitó un asesor', $response['data']['args']['reason']);
        $this->assertSame('groq', $response['provider']);
        Http::assertSent(fn ($request) => $request['tools'][0]['function']['parameters']['type'] === 'object');
    }

    public function test_embeddings_use_second_gemini_key_after_quota_limit(): void
    {
        config(['services.gemini.key' => 'embedding-one', 'services.gemini.secondary_key' => 'embedding-two']);
        Cache::flush();
        $requests = [];
        Http::fake(function ($request) use (&$requests) {
            $requests[] = $request->header('x-goog-api-key')[0];
            return count($requests) === 1
                ? Http::response([], 429)
                : Http::response(['embedding' => ['values' => array_fill(0, 768, 0.1)]]);
        });

        $vector = app(EmbeddingService::class)->embed('Consulta de prueba.', true);

        $this->assertCount(768, $vector);
        $this->assertSame(['embedding-one', 'embedding-two'], $requests);
    }
}
