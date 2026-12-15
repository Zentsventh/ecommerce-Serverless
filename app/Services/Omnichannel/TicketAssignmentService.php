<?php

namespace App\Services\Omnichannel;

use App\Models\Omnichannel\OmnichannelAuditLog;
use App\Models\Omnichannel\OmnichannelConversation;
use App\Models\Omnichannel\OmnichannelQueue;
use App\Models\Usuario;
use Illuminate\Support\Facades\DB;

class TicketAssignmentService
{
    /** Recover conversations received before automatic assignment was enabled. */
    public function recoverUnassignedWhatsApp(): void
    {
        $botEnabled = (bool) (\App\Models\Omnichannel\ChatbotConfig::first()?->is_bot_active);
        OmnichannelConversation::where('channel', 'whatsapp')->whereNull('assigned_user_id')
            ->whereIn('status', ['open', 'waiting', 'bot_active'])
            ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('omnichannel_queues')
                ->whereColumn('omnichannel_queues.conversation_id', 'omnichannel_conversations.id'))
            ->orderBy('id')->limit(50)->get()->each(function ($conversation) use ($botEnabled) {
                $this->assignIncoming($conversation, $botEnabled && $conversation->status === 'bot_active' && ! $conversation->is_bot_paused);
            });
    }
    private function availableAgent(): ?Usuario
    {
        return Usuario::where('estado', 'activo')->whereHas('roles', function ($query) {
            $query->where('nombre', 'admin')->orWhereHas('permisos', fn ($p) => $p->where('nombre', 'gestionar_omnichannel'));
        })->whereHas('omnichannelConfig', fn ($q) => $q->where('status', 'online'))
            ->with(['omnichannelConfig', 'roles'])
            ->withCount(['omnichannelConversations as active_chats_count' => fn ($q) => $q->whereNotIn('status', ['resolved', 'closed'])])
            ->get()->filter(fn ($agent) => $agent->getAttribute('active_chats_count') < ($agent->omnichannelConfig->max_chats ?? 5))
            ->sortBy(fn ($agent) => [$agent->roles->contains('nombre', 'admin') ? 1 : 0, $agent->getAttribute('active_chats_count'), $agent->id])->first();
    }

    /** Assign incoming WhatsApp conversations while preserving an enabled bot. */
    public function assignIncoming(OmnichannelConversation $conversation, bool $botEnabled): void
    {
        DB::transaction(function () use ($conversation, $botEnabled) {
            $this->lockAssignments();
            $conversation = OmnichannelConversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            if ($conversation->assigned_user_id || in_array($conversation->status, ['closed', 'resolved'], true)) return;

            $agent = $this->availableAgent();
            if ($agent) {
                $conversation->update([
                    'assigned_user_id' => $agent->id, 'auto_assigned' => true,
                    'status' => $botEnabled ? 'bot_active' : 'human_active',
                    'is_bot_paused' => ! $botEnabled, 'bot_paused_at' => $botEnabled ? null : now(), 'waiting_since' => null,
                ]);
                OmnichannelQueue::where('conversation_id', $conversation->id)->delete();
            } else {
                $conversation->update([
                    'status' => $botEnabled ? 'bot_active' : 'waiting', 'is_bot_paused' => ! $botEnabled,
                    'bot_paused_at' => $botEnabled ? null : now(), 'waiting_since' => $conversation->waiting_since ?? now(),
                ]);
                OmnichannelQueue::firstOrCreate(['conversation_id' => $conversation->id], ['priority' => $conversation->priority ?? 'normal']);
            }
        }, 3);
    }
    /** Serialize capacity checks and queue claims across all workers. */
    private function lockAssignments(): void
    {
        if (! DB::table('omnichannel_assignment_lock')->where('id', 1)->lockForUpdate()->first()) {
            throw new \RuntimeException('Falta el bloqueo de asignación omnicanal; verifica las migraciones.');
        }
    }

    public function handoffToHuman(OmnichannelConversation $conversation): void
    {
        DB::transaction(function () use ($conversation) {
            $this->lockAssignments();
            $conversation = OmnichannelConversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            if ($conversation->assigned_user_id) {
                $conversation->update(['status' => 'human_active', 'is_bot_paused' => true, 'bot_paused_at' => now(), 'waiting_since' => null]);
                OmnichannelQueue::where('conversation_id', $conversation->id)->delete();
                return;
            }

            $agent = $this->availableAgent();

            if ($agent) {
                $conversation->update(['assigned_user_id' => $agent->id, 'status' => 'human_active', 'is_bot_paused' => true, 'bot_paused_at' => now(), 'waiting_since' => null]);
                OmnichannelQueue::where('conversation_id', $conversation->id)->delete();
            } else {
                $conversation->update(['status' => 'waiting', 'is_bot_paused' => true, 'bot_paused_at' => now(), 'waiting_since' => $conversation->waiting_since ?? now()]);
                OmnichannelQueue::firstOrCreate(['conversation_id' => $conversation->id], ['priority' => $conversation->priority ?? 'normal']);
            }
        }, 3);
    }

    public function processQueueForAgent(Usuario $agent): void
    {
        DB::transaction(function () use ($agent) {
            $this->lockAssignments();
            $agent->load('omnichannelConfig');
            if ($agent->estado !== 'activo' || ! $agent->tienePermiso('gestionar_omnichannel') || ! $agent->omnichannelConfig || $agent->omnichannelConfig->status !== 'online') return;
            $active = $agent->omnichannelConversations()->whereNotIn('status', ['resolved', 'closed'])->count();
            $free = max(0, ($agent->omnichannelConfig->max_chats ?? 5) - $active);
            if (! $free) return;

            $items = OmnichannelQueue::query()
                ->join('omnichannel_conversations as queued_conversation', 'queued_conversation.id', '=', 'omnichannel_queues.conversation_id')
                ->select('omnichannel_queues.*')
                ->orderByRaw("CASE queued_conversation.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 WHEN 'low' THEN 3 ELSE 4 END")
                ->orderBy('omnichannel_queues.queued_at')->orderBy('omnichannel_queues.id')->lockForUpdate()->get();
            foreach ($items as $item) {
                $conversation = OmnichannelConversation::whereKey($item->conversation_id)->lockForUpdate()->first();
                if (! $conversation || ! in_array($conversation->status, ['waiting', 'bot_active'], true) || $conversation->assigned_user_id) {
                    $item->delete();
                    continue;
                }
                if ($free <= 0) break;
                $botActive = $conversation->status === 'bot_active' && ! $conversation->is_bot_paused;
                $conversation->update(['assigned_user_id' => $agent->id, 'auto_assigned' => true, 'status' => $botActive ? 'bot_active' : 'human_active', 'is_bot_paused' => ! $botActive, 'bot_paused_at' => $botActive ? null : now(), 'waiting_since' => null]);
                $item->delete();
                $free--;
            }
        }, 3);
    }

    public function transferConversation(OmnichannelConversation $conversation, Usuario $toUser, Usuario $fromUser, string $reason = ''): void
    {
        DB::transaction(function () use ($conversation, $toUser, $fromUser, $reason) {
            $this->lockAssignments();
            $conversation = OmnichannelConversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            $conversation->update(['assigned_user_id' => $toUser->id, 'status' => 'human_active', 'is_bot_paused' => true, 'bot_paused_at' => now(), 'waiting_since' => null]);
            OmnichannelQueue::where('conversation_id', $conversation->id)->delete();
            OmnichannelAuditLog::create(['conversation_id' => $conversation->id, 'user_id' => $fromUser->id, 'action' => 'transfer', 'description' => "Transferido a {$toUser->nombre_completo}. Motivo: {$reason}", 'meta_data' => ['from' => $fromUser->id, 'to' => $toUser->id, 'reason' => $reason]]);
            $this->processQueueForAgent($fromUser);
        }, 3);
    }

    public function closeConversation(OmnichannelConversation $conversation, Usuario $closedBy, string $reason = 'Consulta Resuelta'): void
    {
        DB::transaction(function () use ($conversation, $closedBy, $reason) {
            $this->lockAssignments();
            $conversation = OmnichannelConversation::whereKey($conversation->id)->lockForUpdate()->firstOrFail();
            $oldAgentId = $conversation->assigned_user_id;
            $conversation->update(['status' => 'closed', 'closed_at' => now(), 'closed_by' => $closedBy->id, 'close_reason' => $reason]);
            OmnichannelQueue::where('conversation_id', $conversation->id)->delete();
            OmnichannelAuditLog::create(['conversation_id' => $conversation->id, 'user_id' => $closedBy->id, 'action' => 'close', 'description' => "Conversación cerrada. Motivo: {$reason}", 'meta_data' => ['reason' => $reason]]);
            if ($oldAgentId && ($agent = Usuario::find($oldAgentId))) $this->processQueueForAgent($agent);
        }, 3);
    }
}
