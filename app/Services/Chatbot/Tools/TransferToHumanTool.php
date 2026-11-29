<?php
declare(strict_types=1);

namespace App\Services\Chatbot\Tools;

/**
 * Tool used by the Gemini/​Groq AI to request a human operator.
 * It simply returns the received arguments; the GeminiChatService
 * will wrap the result as a functionCall response.
 */
class TransferToHumanTool implements ToolInterface
{
    public function getName(): string
    {
        return 'transferir_a_humano';
    }

    public function getDescription(): string
    {
        return 'Transfiere la conversación a un agente humano solo si el cliente lo solicita o está muy frustrado.';
    }

    public function getParametersSchema(): array
    {
        return [
            'type' => 'OBJECT',
            'properties' => [
                'reason' => [
                    'type' => 'STRING',
                    'description' => 'El motivo de la transferencia.',
                ],
            ],
            'required' => ['reason'],
        ];
    }

    /**
     * No heavy processing is required – just echo the args back.
     * The surrounding GeminiChatService will embed this as the function
     * call result for the AI.
     */
    public function execute(array $args): mixed
    {
        // Return the arguments so the caller sees the reason.
        return $args;
    }
}
