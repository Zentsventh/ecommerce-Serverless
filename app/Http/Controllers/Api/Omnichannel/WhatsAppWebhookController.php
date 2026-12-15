<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\Omnichannel;

use App\Http\Controllers\Controller;
use App\Jobs\Omnichannel\ProcessIncomingWebhookJob;
use App\Models\ConfiguracionSitio;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class WhatsAppWebhookController extends Controller
{
    /**
     * Verificación del Webhook (GET) — Meta envía esto al configurar el webhook.
     */
    public function verify(Request $request)
    {
        $mode = $request->query('hub_mode', $request->query('hub.mode'));
        $token = $request->query('hub_verify_token', $request->query('hub.verify_token'));
        $challenge = $request->query('hub_challenge', $request->query('hub.challenge'));
        $expectedToken = (string) (ConfiguracionSitio::obtener('whatsapp_verify_token', config('omnichannel.whatsapp.verify_token')) ?: config('omnichannel.whatsapp.verify_token'));

        if ($mode && $token) {
            if ($mode === 'subscribe' && $expectedToken !== '' && hash_equals($expectedToken, (string) $token)) {
                Log::info('OMNICHANNEL_WHATSAPP_WEBHOOK_VERIFIED');

                return response($challenge, 200)->header('Content-Type', 'text/plain');
            }

            return response('Forbidden', 403);
        }

        return response('Bad Request', 400);
    }

    /**
     * Recepción de mensajes y eventos (POST).
     * Verifica la firma X-Hub-Signature-256 de Meta cuando app_secret está configurado.
     */
    public function handle(Request $request)
    {
        // Verificar firma de Meta (seguridad)
        $appSecret = ConfiguracionSitio::obtener('whatsapp_app_secret', config('omnichannel.whatsapp.app_secret')) ?: config('omnichannel.whatsapp.app_secret');
        if (! $appSecret) {
            Log::error('OMNICHANNEL_WHATSAPP_APP_SECRET_MISSING');

            return response('Webhook no configurado', 503);
        }

        $signature = $request->header('X-Hub-Signature-256', '');
        $expectedSignature = 'sha256='.hash_hmac('sha256', $request->getContent(), $appSecret);
        if (! hash_equals($expectedSignature, $signature)) {
            Log::warning('OMNICHANNEL_WHATSAPP_INVALID_SIGNATURE');

            return response('Unauthorized', 401);
        }

        $body = $request->all();
        Log::debug('OMNICHANNEL_WHATSAPP_WEBHOOK', ['entries' => count($body['entry'] ?? [])]);

        if (! isset($body['object']) || $body['object'] !== 'whatsapp_business_account') {
            return response('Not Found', 404);
        }

        foreach ($body['entry'] ?? [] as $entry) {
            foreach ($entry['changes'] ?? [] as $change) {
                $value = $change['value'] ?? [];

                // Enviar TODO el payload al Job para que se procese asíncronamente
                ProcessIncomingWebhookJob::dispatch($change)
                    ->onConnection('database')
                    ->onQueue('default');
            }
        }

        return response('EVENT_RECEIVED', 200);
    }
}
