<?php

declare(strict_types=1);

namespace App\Services\Omnichannel;

use App\Services\Ai\ProviderChain;
use App\Services\Chatbot\Tools\BestSellingProductsTool;
use App\Services\Chatbot\Tools\TransferToHumanTool;
use App\Services\Chatbot\Tools\ProductSearchTool;

class GeminiChatService
{
    public function __construct(private readonly ProviderChain $providers) {}

    public function generateResponse(string $systemPrompt, array $history, string $newMessage, float $temperature = 0.7): array
    {
        // Ensure at least one provider key is configured
        $geminiPrimary = config('services.gemini.key');
        $geminiSecondary = config('services.gemini.secondary_key');
        $groqPrimary = config('services.groq.key');
        $groqSecondary = config('services.groq.secondary_key');

        $hasAnyKey = !empty($geminiPrimary) || !empty($geminiSecondary) || !empty($groqPrimary) || !empty($groqSecondary);
        if (! $hasAnyKey) {
            return [
                'type' => 'error',
                'data' => 'Gemini API key no está configurada. Configure la variable de entorno GEMINI_API_KEY.',
                'tokens' => 0,
                'duration_ms' => 0,
                'provider' => 'gemini',
            ];
        }

        // If Gemini keys are present, ensure a usable Gemini API key exists
        if (!empty($geminiPrimary) || !empty($geminiSecondary)) {
            $apiKey = $geminiPrimary ?: $geminiSecondary ?: env('GEMINI_API_KEY');
            if (empty($apiKey)) {
                return [
                    'type' => 'error',
                    'data' => 'Gemini API key no está configurada. Configure la variable de entorno GEMINI_API_KEY.',
                    'tokens' => 0,
                    'duration_ms' => 0,
                    'provider' => 'gemini',
                ];
            }
        }
        $contents = [];
        foreach ($history as $message) {
            $contents[] = ['role' => $message['is_ai'] ? 'model' : 'user',
                'parts' => [['text' => $message['content']]]];
        }
        $contents[] = ['role' => 'user', 'parts' => [['text' => $newMessage]]];

        $transferTool = new TransferToHumanTool;
        $productSearchTool = new ProductSearchTool;
        $bestSellingProductsTool = new BestSellingProductsTool;
        $tools = [
            [
                'name' => $transferTool->getName(),
                'description' => $transferTool->getDescription(),
                'parameters' => $transferTool->getParametersSchema(),
            ],
            [
                'name' => $productSearchTool->getName(),
                'description' => $productSearchTool->getDescription(),
                'parameters' => $productSearchTool->getParametersSchema(),
            ],
            [
                'name' => $bestSellingProductsTool->getName(),
                'description' => $bestSellingProductsTool->getDescription(),
                'parameters' => $bestSellingProductsTool->getParametersSchema(),
            ],
        ];
        $toolHandlers = [
            $transferTool->getName() => $transferTool,
            $productSearchTool->getName() => $productSearchTool,
            $bestSellingProductsTool->getName() => $bestSellingProductsTool,
        ];

        $started = microtime(true);
        $tokens = 0;
        $provider = 'gemini';

        // Una consulta normal con herramienta requiere dos rondas; limita ciclos extra.
        for ($round = 0; $round < 3; $round++) {
            $result = $this->providers->generate($systemPrompt, $contents, $tools, $temperature, 1600,
                config('omnichannel.gemini.model'));
            if ($result === null) {
                break;
            }

            $tokens += (int) ($result['tokens'] ?? 0);
            $provider = $result['provider'] ?? $provider;
            $parts = $result['content']['parts'] ?? [];
            $calls = array_values(array_filter(array_column($parts, 'functionCall')));

            if ($calls === []) {
                $text = implode("\n", array_filter(array_map(fn ($part) => $part['text'] ?? '', $parts), 'is_string'));
                if (trim($text) !== '') {
                    return ['type' => 'text', 'data' => trim($text), 'tokens' => $tokens,
                        'duration_ms' => (int) round((microtime(true) - $started) * 1000), 'provider' => $provider];
                }

                break;
            }

            $contents[] = $result['content'];
            $responses = [];
            foreach ($calls as $call) {
                $name = $call['name'] ?? '';
                if ($name === 'transferir_a_humano') {
                    return ['type' => 'functionCall', 'data' => $call, 'tokens' => $tokens,
                        'duration_ms' => (int) round((microtime(true) - $started) * 1000), 'provider' => $provider];
                }

                $tool = $toolHandlers[$name] ?? null;
                if (! $tool) {
                    return ['type' => 'error', 'data' => 'No pude completar esa consulta. Solicita ayuda de un asesor.',
                        'tokens' => $tokens, 'duration_ms' => (int) round((microtime(true) - $started) * 1000), 'provider' => $provider];
                }

                try {
                    $toolResult = $tool->execute($call['args'] ?? []);
                } catch (\Throwable) {
                    $toolResult = ['status' => 'unavailable'];
                }

                $functionResponse = ['name' => $name, 'response' => ['result' => $toolResult]];
                if (! empty($call['id'])) {
                    $functionResponse['id'] = $call['id'];
                }
                $responses[] = ['functionResponse' => $functionResponse];
            }

            $contents[] = ['role' => 'user', 'parts' => $responses];
        }

        return ['type' => 'error',
            'data' => 'Lo siento, no pude completar la consulta en este momento. Intenta nuevamente o solicita ayuda de un asesor.',
            'tokens' => $tokens, 'duration_ms' => (int) round((microtime(true) - $started) * 1000), 'provider' => $provider];
    }
}
