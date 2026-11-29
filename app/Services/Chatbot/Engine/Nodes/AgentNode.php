<?php

declare(strict_types=1);

namespace App\Services\Chatbot\Engine\Nodes;

use App\Services\Ai\ProviderChain;
use App\Services\Chatbot\ChatbotSettings;
use App\Services\Chatbot\Engine\EngineState;

class AgentNode
{
    public function __construct(private ProviderChain $providers, private string $systemPrompt, private array $toolsSchema) {}

    public function execute(EngineState $state): void
    {
        $settings = app(ChatbotSettings::class)->get();
        $result = $this->providers->generate($this->systemPrompt, $state->messages, $this->toolsSchema,
            (float) $settings['temperature'], (int) $settings['max_output_tokens'], $settings['model']);
        if ($result === null) {
            $state->errorMessage = $settings['fallback'];
            return;
        }
        $content = $result['content'];
        $parts = $content['parts'];
        $calls = array_values(array_filter(array_column($parts, 'functionCall')));
        if ($calls) {
            $state->addMessage($content);
            $state->pendingToolCalls = $calls;
            $state->pendingToolCall = $calls[0];
            return;
        }
        $text = implode("\n", array_map(fn ($part) => empty($part['thought']) ? ($part['text'] ?? '') : '', $parts));
        $state->finalResponse = trim($text) ?: null;
        if ($state->finalResponse === null) {
            $state->errorMessage = $settings['fallback'];
        }
    }
}
