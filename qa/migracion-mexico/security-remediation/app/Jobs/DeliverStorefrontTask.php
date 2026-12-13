<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Services\Omnichannel\WhatsAppService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class DeliverStorefrontTask implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;
    public int $timeout = 120;

    public function __construct(public int $taskId) {}

    public function handle(): void
    {
        $row = DB::table('storefront_tasks')->find($this->taskId);
        if (! is_object($row) || ! in_array($row->status, ['pending', 'blocked'], true)) {
            return;
        }
        if (! in_array($row->kind, ['confirmation_email', 'confirmation_whatsapp'], true)) {
            DB::table('storefront_tasks')->where('id', $row->id)->update(['status' => 'skipped', 'error' => null, 'updated_at' => now()]);

            return;
        }
        $missing = match ($row->kind) {
            'confirmation_email' => in_array(config('mail.default'), ['log', 'array'], true) && ! app()->environment('testing'),
            'confirmation_whatsapp' => ! \App\Models\ConfiguracionSitio::obtener('whatsapp_token', config('services.whatsapp.token')) || ! \App\Models\ConfiguracionSitio::obtener('whatsapp_phone_number_id', config('services.whatsapp.phone_number_id')),
            default => true,
        };
        if ($missing) {
            DB::table('storefront_tasks')->where('id', $row->id)->whereIn('status', ['pending', 'blocked'])->update([
                'status' => 'blocked', 'error' => 'Configura el proveedor antes de ejecutar esta tarea.', 'available_at' => now()->addMinutes(5), 'updated_at' => now()]);

            return;
        }
        if (! DB::table('storefront_tasks')->where('id', $row->id)->whereIn('status', ['pending', 'blocked'])->update([
            'status' => 'processing', 'attempts' => DB::raw('attempts + 1'), 'started_at' => now(), 'updated_at' => now()])) {
            return;
        }
        try {
            $payload = json_decode($row->payload, true, flags: JSON_THROW_ON_ERROR);
            if ($row->kind === 'confirmation_email') {
                (new SendOrderConfirmationJob($row->pedido_id, $row->destination))->handle();
            } elseif ($row->kind === 'confirmation_whatsapp') {
                $result = app(WhatsAppService::class)->sendTextMessage(
                    $row->destination,
                    'Hola '.$payload['nombres'].'. Confirmamos tu pedido '.$payload['codigo'].' por S/ '.$payload['total'].'.'
                );
                if (! ($result['success'] ?? false)) {
                    throw new \RuntimeException('El proveedor no confirmó el envío.');
                }
            }
            DB::table('storefront_tasks')->where('id', $row->id)->update(['status' => 'sent', 'error' => null, 'updated_at' => now()]);
        } catch (\Throwable $e) {
            DB::table('storefront_tasks')->where('id', $row->id)->update(['status' => 'needs_review', 'error' => mb_substr($e->getMessage(), 0, 1000), 'updated_at' => now()]);
            report($e);
        }
    }
}
