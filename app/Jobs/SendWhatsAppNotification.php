<?php

declare(strict_types=1);

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use App\Services\Features\FeatureFlags;
use App\Services\Omnichannel\WhatsAppService as MetaWhatsAppService;
use App\Services\WhatsAppService as OpenWaService;
use Illuminate\Support\Facades\Log;

class SendWhatsAppNotification implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $phone;
    protected $message;

    /**
     * Create a new job instance.
     */
    public function __construct($phone, $message)
    {
        $this->phone = $phone;
        $this->message = $message;
    }

    /**
     * Execute the job.
     */
    public function handle(MetaWhatsAppService $metaWhatsApp, OpenWaService $openWaService): void
    {
        if (empty($this->phone)) {
            Log::warning('No se pudo enviar WhatsApp porque el teléfono está vacío.');

            return;
        }

        if (app(FeatureFlags::class)->active('whatsapp_business')
            && ! empty(config('omnichannel.whatsapp.token'))
            && ! empty(config('omnichannel.whatsapp.phone_number_id'))) {
            $metaWhatsApp->sendTextMessage((string) $this->phone, (string) $this->message);

            return;
        }

        $openWaService->sendText((string) $this->phone, (string) $this->message);
    }
}
