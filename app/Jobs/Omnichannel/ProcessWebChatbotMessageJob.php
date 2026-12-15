<?php

namespace App\Jobs\Omnichannel;

use App\Events\Omnichannel\ConversationUpdated;
use App\Events\Omnichannel\NewMessageReceived;
use App\Models\Omnichannel\OmnichannelConversation;
use App\Models\Omnichannel\OmnichannelMessage;
use App\Services\Chatbot\ChatbotService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProcessWebChatbotMessageJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $timeout = 120; // Allow 2 minutes for Gemini

    public function __construct(
        public int $conversationId,
        public int $contactId,
        public array $messagesHistory
    ) {}

    public function handle(ChatbotService $chatbotService): void
    {
        $conversation = OmnichannelConversation::find($this->conversationId);

        if (! $conversation || $conversation->is_bot_paused) {
            return; // If bot was paused in the meantime, abort.
        }

        $history = OmnichannelMessage::where('conversation_id', $this->conversationId)
            ->where('is_internal_note', false)
            ->orderByDesc('id')
            ->limit(20)
            ->get()
            ->reverse()
            ->map(fn ($message) => [
                'role' => $message->direction === 'inbound' ? 'user' : 'bot',
                'text' => $message->content,
            ])
            ->values()
            ->all();

        try {
            $reply = trim($chatbotService->getReply($history, $this->conversationId, $this->contactId));
            $isAiGenerated = true;
        } catch (Throwable $exception) {
            // Keep provider credentials and raw errors out of logs and customer messages.
            Log::error('No se pudo generar la respuesta del chatbot.', [
                'conversation_id' => $this->conversationId,
                'exception' => $exception::class,
            ]);

            $reply = 'Disculpa, ahora mismo no puedo consultar esa información. Inténtalo nuevamente en unos minutos o solicita ayuda a un asesor.';
            $isAiGenerated = false;
        }

        if ($reply === '') {
            $reply = 'Disculpa, no pude preparar una respuesta. Inténtalo nuevamente o solicita ayuda a un asesor.';
            $isAiGenerated = false;
        }

        $current = $conversation->fresh();
        if (! $current || $current->is_bot_paused || in_array($current->status, ['closed', 'resolved'], true)) {
            return;
        }

        $outboundMessage = DB::transaction(function () use ($conversation, $reply, $isAiGenerated) {
            $message = OmnichannelMessage::create([
                'conversation_id' => $this->conversationId,
                'contact_id' => $this->contactId,
                'channel' => 'web',
                'direction' => 'outbound',
                'message_type' => 'text',
                'content' => $reply,
                'status' => 'sent',
                'is_ai_generated' => $isAiGenerated,
            ]);

            $conversation->update([
                'last_message_preview' => mb_substr($reply, 0, 50),
                'last_message_at' => now(),
                'message_count' => DB::raw('message_count + 1'),
            ]);

            return $message;
        });

        // Polling is the fallback, so a realtime transport failure must not lose the reply.
        try {
            broadcast(new NewMessageReceived($outboundMessage))->toOthers();
            broadcast(new ConversationUpdated($conversation->refresh()))->toOthers();
        } catch (Throwable $exception) {
            Log::warning('Respuesta del chatbot guardada; no se pudo emitir el evento en tiempo real.', [
                'conversation_id' => $this->conversationId,
                'exception' => $exception::class,
            ]);
        }
    }
}
