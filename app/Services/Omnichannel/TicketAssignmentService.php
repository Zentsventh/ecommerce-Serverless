<?php

namespace App\Services\Omnichannel;

use App\Models\Omnichannel\OmnichannelAuditLog;
use App\Models\Omnichannel\OmnichannelConversation;
use App\Models\Omnichannel\OmnichannelQueue;
use App\Models\Usuario;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class TicketAssignmentService
{
    /**
     * Intenta asignar una conversación a un asesor humano.
     * Si no hay asesores disponibles o todos superaron su límite, entra a cola.
     */
    public function handoffToHuman(OmnichannelConversation $conversation): void
    {
        if ($conversation->assigned_user_id) {
            if (in_array($conversation->status, ['resolved', 'closed'])) {
                $conversation->update(['status' => 'human_active']);
            }

            return;
        }

        try {
            DB::beginTransaction();

            $availableAgent = Usuario::whereHas('roles', function ($query) {
                $query->where('nombre', 'admin')->orWhereHas('permisos', fn ($p) => $p->where('nombre', 'gestionar_omnichannel'));
            })
                ->whereHas('omnichannelConfig', function ($query) {
                    $query->where('status', 'online');
                })
                ->with('omnichannelConfig')
                ->withCount(['omnichannelConversations as active_chats_count' => function ($query) {
                    $query->whereIn('status', ['open', 'human_active', 'waiting']);
                }])
                ->get()
                ->filter(function ($agent) {
                    $max = $agent->omnichannelConfig ? $agent->omnichannelConfig->max_chats : 5;

                    return $agent->getAttribute('active_chats_count') < $max;
                })
                ->sortBy('active_chats_count')
                ->first();

            if ($availableAgent) {
                $conversation->update([
                    'assigned_user_id' => $availableAgent->id,
                    'status' => 'human_active',
                    'is_bot_paused' => true,
                    'bot_paused_at' => now(),
                    'waiting_since' => null,
                ]);
            } else {
                $conversation->update([
                    'status' => 'waiting',
                    'is_bot_paused' => true,
                    'bot_paused_at' => now(),
                    'waiting_since' => now(),
                ]);

                OmnichannelQueue::firstOrCreate([
                    'conversation_id' => $conversation->id,
                ], [
                    'priority' => $conversation->priority ?? 'normal',
                ]);
            }

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error en TicketAssignmentService: '.$e->getMessage());
        }
    }

    /**
     * Procesar la cola de espera para un agente que acaba de liberarse
     */
    public function processQueueForAgent(Usuario $agent): void
    {
        if (! $agent->omnichannelConfig || $agent->omnichannelConfig->status !== 'online') {
            return;
        }

        $max = $agent->omnichannelConfig->max_chats ?? 5;
        $activeChats = $agent->omnichannelConversations()
            ->whereIn('status', ['open', 'human_active', 'waiting'])
            ->count();

        if ($activeChats >= $max) {
            return;
        }

        $freeSlots = $max - $activeChats;

        $queueItems = OmnichannelQueue::with('conversation')
            ->orderByRaw("FIELD(priority, 'urgent', 'high', 'normal', 'low') DESC")
            ->orderBy('queued_at', 'asc')
            ->limit($freeSlots)
            ->get();

        foreach ($queueItems as $item) {
            $conversation = $item->conversation;

            $conversation->update([
                'assigned_user_id' => $agent->id,
                'status' => 'human_active',
                'is_bot_paused' => true,
                'bot_paused_at' => now(),
            ]);

            $item->delete();
        }
    }

    /**
     * Transfiere una conversación a otro asesor
     */
    public function transferConversation(OmnichannelConversation $conversation, Usuario $toUser, Usuario $fromUser, string $reason = ''): void
    {
        try {
            DB::beginTransaction();

            $conversation->update([
                'assigned_user_id' => $toUser->id,
                'status' => 'human_active',
            ]);

            OmnichannelAuditLog::create([
                'conversation_id' => $conversation->id,
                'user_id' => $fromUser->id,
                'action' => 'transfer',
                'description' => "Transferido a {$toUser->nombre_completo}. Motivo: {$reason}",
                'meta_data' => [
                    'from' => $fromUser->id,
                    'to' => $toUser->id,
                    'reason' => $reason,
                ],
            ]);

            $this->processQueueForAgent($fromUser);

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error en Transferencia: '.$e->getMessage());
        }
    }

    /**
     * Cierra una conversación
     */
    public function closeConversation(OmnichannelConversation $conversation, Usuario $closedBy, string $reason = 'Consulta Resuelta'): void
    {
        try {
            DB::beginTransaction();

            $oldAgentId = $conversation->assigned_user_id;

            $conversation->update([
                'status' => 'closed',
                'closed_at' => now(),
                'closed_by' => $closedBy->id,
                'close_reason' => $reason,
            ]);

            OmnichannelAuditLog::create([
                'conversation_id' => $conversation->id,
                'user_id' => $closedBy->id,
                'action' => 'close',
                'description' => "Conversación cerrada. Motivo: {$reason}",
                'meta_data' => ['reason' => $reason],
            ]);

            if ($oldAgentId) {
                $oldAgent = Usuario::find($oldAgentId);
                if ($oldAgent) {
                    $this->processQueueForAgent($oldAgent);
                }
            }

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error al cerrar conversación: '.$e->getMessage());
        }
    }
}
