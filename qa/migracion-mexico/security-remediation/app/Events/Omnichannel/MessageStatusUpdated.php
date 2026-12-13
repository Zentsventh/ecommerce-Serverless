<?php

namespace App\Events\Omnichannel;

use App\Models\Omnichannel\OmnichannelMessage;
use App\Services\Omnichannel\ConversationAccess;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageStatusUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public array $statusData;

    public function __construct(OmnichannelMessage $message)
    {
        $this->statusData = [
            'id' => $message->id,
            'conversation_id' => $message->conversation_id,
            'status' => $message->status,
        ];
    }

    public function broadcastQueue(): string
    {
        return 'omnichannel-realtime';
    }

    public function broadcastOn(): array
    {
        return ConversationAccess::channels((int) $this->statusData['conversation_id']);
    }

    public function broadcastAs(): string
    {
        return 'message.status.updated';
    }
}
