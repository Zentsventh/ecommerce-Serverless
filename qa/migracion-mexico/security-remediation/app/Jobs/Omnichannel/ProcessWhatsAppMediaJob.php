<?php

declare(strict_types=1);

namespace App\Jobs\Omnichannel;

use App\Events\Omnichannel\NewMessageReceived;
use App\Models\ConfiguracionSitio;
use App\Models\Omnichannel\OmnichannelMessage;
use App\Services\Omnichannel\WhatsAppMediaService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ProcessWhatsAppMediaJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public int $messageId, public string $mediaId, public string $mimeType) {}

    public function handle(WhatsAppMediaService $media): void
    {
        $message = OmnichannelMessage::find($this->messageId);
        if (! $message || $message->media_url) {
            return;
        }

        $token = ConfiguracionSitio::obtener('whatsapp_token', config('omnichannel.whatsapp.token')) ?: config('omnichannel.whatsapp.token');
        if (! $token) {
            Log::warning('WhatsApp media token missing');
            return;
        }

        $url = $media->downloadAndStoreMedia($this->mediaId, $token, $this->mimeType);
        if ($url) {
            $message->update(['media_url' => $url]);
            try {
                broadcast(new NewMessageReceived($message->refresh()))->toOthers();
            } catch (\Throwable $exception) {
                Log::warning('WhatsApp media realtime unavailable', ['type' => get_class($exception)]);
            }
        }
    }
}
