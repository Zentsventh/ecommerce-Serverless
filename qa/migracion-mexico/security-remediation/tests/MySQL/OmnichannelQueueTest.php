<?php

namespace Tests\MySQL;

use App\Models\Omnichannel\OmnichannelAgentConfig;
use App\Models\Omnichannel\OmnichannelContact;
use App\Models\Omnichannel\OmnichannelConversation;
use App\Models\Rol;
use App\Models\Usuario;
use App\Services\Omnichannel\TicketAssignmentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class OmnichannelQueueTest extends TestCase
{
    use RefreshDatabase;

    public function test_mysql_processes_the_current_conversation_priority_first(): void
    {
        $this->assertSame('mysql', DB::connection()->getDriverName());
        $agent = Usuario::factory()->create();
        $agent->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        OmnichannelAgentConfig::create(['usuario_id' => $agent->id, 'status' => 'online', 'max_chats' => 1]);
        $low = OmnichannelConversation::create(['contact_id' => OmnichannelContact::create(['name' => 'Baja'])->id, 'channel' => 'whatsapp', 'status' => 'waiting', 'priority' => 'low']);
        $urgent = OmnichannelConversation::create(['contact_id' => OmnichannelContact::create(['name' => 'Urgente'])->id, 'channel' => 'whatsapp', 'status' => 'waiting', 'priority' => 'urgent']);
        DB::table('omnichannel_queues')->insert(['conversation_id' => $low->id, 'priority' => 'low']);
        DB::table('omnichannel_queues')->insert(['conversation_id' => $urgent->id, 'priority' => 'low']);
        app(TicketAssignmentService::class)->processQueueForAgent($agent);
        $this->assertSame($agent->id, $urgent->fresh()->assigned_user_id);
        $this->assertNull($low->fresh()->assigned_user_id);
    }
}
