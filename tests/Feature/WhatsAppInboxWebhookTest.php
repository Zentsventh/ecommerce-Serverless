<?php

namespace Tests\Feature;

use App\Jobs\Omnichannel\ProcessIncomingWebhookJob;
use App\Jobs\Omnichannel\ProcessWhatsAppMediaJob;
use App\Models\Permiso;
use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use App\Services\Omnichannel\WhatsAppMediaService;
use App\Services\Omnichannel\TicketAssignmentService;
use App\Models\Omnichannel\OmnichannelAgentConfig;
use Tests\TestCase;

class WhatsAppInboxWebhookTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['omnichannel.whatsapp.verify_token' => 'verify-test',
            'omnichannel.whatsapp.app_secret' => 'secret-test',
            'omnichannel.whatsapp.token' => 'access-test',
            'omnichannel.whatsapp.phone_number_id' => '1234567890',
            'broadcasting.default' => 'null']);
    }

    public function test_incoming_conversations_are_assigned_to_available_staff_and_visible_to_admin(): void
    {
        DB::table('omnichannel_chatbot_config')->update(['is_bot_active' => false]);
        $admin = Usuario::factory()->create(['estado' => 'activo']);
        $admin->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        OmnichannelAgentConfig::create(['usuario_id' => $admin->id, 'status' => 'online', 'max_chats' => 5]);
        $role = Rol::firstOrCreate(['nombre' => 'atencion_digital']);
        $permission = Permiso::firstOrCreate(['nombre' => 'gestionar_omnichannel']);
        $role->permisos()->syncWithoutDetaching([$permission->id]);
        $agent = Usuario::factory()->create(['estado' => 'activo']);
        $agent->roles()->attach($role->id);
        OmnichannelAgentConfig::create(['usuario_id' => $agent->id, 'status' => 'online', 'max_chats' => 1]);
        $change = ['field' => 'messages', 'value' => ['messages' => [[
            'from' => '51999111222', 'id' => 'wamid.assigned', 'type' => 'text', 'text' => ['body' => 'Hola'],
        ]]]];
        (new ProcessIncomingWebhookJob($change))->handle();
        $conversation = DB::table('omnichannel_conversations')->first();
        $this->assertSame($agent->id, $conversation->assigned_user_id);
        $this->assertSame('human_active', $conversation->status);
        $this->actingAs($agent, 'admin')->getJson('/admin/api/omnichannel/conversations?channel=whatsapp')
            ->assertOk()->assertJsonPath('data.0.id', $conversation->id);
        $this->actingAs($admin, 'admin')->getJson('/admin/api/omnichannel/conversations?channel=whatsapp')
            ->assertOk()->assertJsonPath('data.0.id', $conversation->id);

        DB::table('omnichannel_conversations')->where('id', $conversation->id)->update(['status' => 'closed']);
        $change['value']['messages'][0]['id'] = 'wamid.new';
        (new ProcessIncomingWebhookJob($change))->handle();
        $this->assertDatabaseCount('omnichannel_conversations', 2);
        $this->assertDatabaseHas('omnichannel_conversations', ['assigned_user_id' => $agent->id, 'status' => 'human_active']);
    }

    public function test_waiting_message_is_assigned_when_agent_becomes_available(): void
    {
        DB::table('omnichannel_chatbot_config')->update(['is_bot_active' => false]);
        $change = ['field' => 'messages', 'value' => ['messages' => [[
            'from' => '51999111222', 'id' => 'wamid.waiting', 'type' => 'text', 'text' => ['body' => 'Hola'],
        ]]]];
        (new ProcessIncomingWebhookJob($change))->handle();
        $this->assertDatabaseHas('omnichannel_conversations', ['status' => 'waiting', 'assigned_user_id' => null]);
        $agent = Usuario::factory()->create(['estado' => 'activo']);
        $agent->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        OmnichannelAgentConfig::create(['usuario_id' => $agent->id, 'status' => 'online', 'max_chats' => 1]);
        app(TicketAssignmentService::class)->processQueueForAgent($agent);
        $this->assertDatabaseHas('omnichannel_conversations', ['status' => 'human_active', 'assigned_user_id' => $agent->id]);
        $this->assertDatabaseCount('omnichannel_queues', 0);
    }

    public function test_enabled_bot_is_assigned_without_stopping_it_and_occupies_capacity(): void
    {
        DB::table('omnichannel_chatbot_config')->update(['is_bot_active' => true]);
        $agent = Usuario::factory()->create(['estado' => 'activo']);
        $agent->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        OmnichannelAgentConfig::create(['usuario_id' => $agent->id, 'status' => 'online', 'max_chats' => 1]);
        $change = ['field' => 'messages', 'value' => ['messages' => [[
            'from' => '51999111222', 'id' => 'wamid.bot1', 'type' => 'text', 'text' => ['body' => 'Hola'],
        ]]]];
        (new ProcessIncomingWebhookJob($change))->handle();
        $this->assertDatabaseHas('omnichannel_conversations', ['status' => 'bot_active', 'assigned_user_id' => $agent->id, 'is_bot_paused' => false]);
        $change['value']['messages'][0]['from'] = '51999111223';
        $change['value']['messages'][0]['id'] = 'wamid.bot2';
        (new ProcessIncomingWebhookJob($change))->handle();
        $this->assertDatabaseHas('omnichannel_conversations', ['status' => 'bot_active', 'assigned_user_id' => null]);
        $this->assertDatabaseCount('omnichannel_queues', 1);
    }

    public function test_meta_error_is_saved_as_text_for_the_failed_message(): void
    {
        $admin = Usuario::factory()->create(['estado' => 'activo']);
        $admin->roles()->attach(Rol::firstOrCreate(['nombre' => 'admin']));
        $contact = \App\Models\Omnichannel\OmnichannelContact::create(['name' => 'Cliente', 'phone_number' => '51999111222']);
        $conversation = \App\Models\Omnichannel\OmnichannelConversation::create([
            'contact_id' => $contact->id, 'channel' => 'whatsapp', 'status' => 'human_active', 'priority' => 'normal',
        ]);
        Http::fake(['graph.facebook.com/*' => Http::response(['error' => ['message' => 'Token inválido', 'code' => 190]], 400)]);
        $this->actingAs($admin, 'admin')->postJson('/admin/api/omnichannel/conversations/'.$conversation->id.'/messages', ['content' => 'Hola'])
            ->assertOk()->assertJsonPath('message.status', 'failed')->assertJsonPath('message.errorMessage', 'Token inválido');
        $this->assertDatabaseHas('omnichannel_messages', ['status' => 'failed', 'error_message' => 'Token inválido']);
    }

    public function test_meta_can_verify_the_public_callback(): void
    {
        $this->get('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-test&hub.challenge=challenge-123')
            ->assertOk()->assertSeeText('challenge-123');
        $this->get('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=challenge-123')
            ->assertForbidden();
    }

    public function test_signed_whatsapp_webhook_is_acknowledged_and_processed_idempotently_from_the_durable_queue(): void
    {
        DB::table('omnichannel_chatbot_config')->update(['is_bot_active' => false]);
        $payload = ['object' => 'whatsapp_business_account', 'entry' => [[
            'changes' => [['field' => 'messages', 'value' => [
                'metadata' => ['phone_number_id' => '1234567890'],
                'contacts' => [['profile' => ['name' => 'Cliente Prueba']]],
                'messages' => [['from' => '51999111222', 'id' => 'wamid.test-1',
                    'type' => 'text', 'text' => ['body' => 'Hola desde WhatsApp']]],
            ]]],
        ]]];
        $body = json_encode($payload);
        $signature = 'sha256='.hash_hmac('sha256', $body, 'secret-test');

        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => $signature,
        ], $body)->assertOk();
        $this->assertDatabaseCount('omnichannel_messages', 0);
        $this->assertDatabaseCount('jobs', 1);
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => $signature,
        ], $body)->assertOk();
        $this->assertDatabaseCount('jobs', 2);

        $change = $payload['entry'][0]['changes'][0];
        (new ProcessIncomingWebhookJob($change))->handle();
        (new ProcessIncomingWebhookJob($change))->handle();

        $this->assertSame(1, DB::table('omnichannel_messages')->where('direction', 'inbound')->count());
        $conversation = DB::table('omnichannel_conversations')->first();
        $this->assertSame(1, (int) $conversation->unread_count);
        $this->assertSame('whatsapp', $conversation->channel);

        $role = Rol::firstOrCreate(['nombre' => 'admin'], ['descripcion' => 'Administrador']);
        $permission = Permiso::firstOrCreate(['nombre' => 'gestionar_omnichannel'], ['descripcion' => 'Atender conversaciones']);
        $role->permisos()->syncWithoutDetaching([$permission->id]);
        $user = Usuario::factory()->create();
        $user->roles()->attach($role->id);
        $this->actingAs($user, 'admin');

        $this->getJson('/admin/api/omnichannel/conversations?channel=whatsapp')
            ->assertOk()->assertJsonPath('data.0.contactName', 'Cliente Prueba')
            ->assertJsonPath('data.0.unreadCount', 1);
        $this->getJson('/admin/api/omnichannel/conversations/'.$conversation->id.'/messages')
            ->assertOk()->assertJsonPath('data.0.content', 'Hola desde WhatsApp');

        Http::fake(['graph.facebook.com/*' => Http::response(['messages' => [['id' => 'wamid.reply-1']]])]);
        $this->postJson('/admin/api/omnichannel/conversations/'.$conversation->id.'/messages',
            ['content' => 'Hola, ¿en qué podemos ayudarte?'])->assertOk()->assertJsonPath('message.status', 'sent');
        $this->assertDatabaseHas('omnichannel_messages', ['external_message_id' => 'wamid.reply-1', 'direction' => 'outbound']);
    }

    public function test_invalid_signature_cannot_create_a_message(): void
    {
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => 'sha256=invalid',
        ], '{"object":"whatsapp_business_account"}')->assertUnauthorized();
        $this->assertDatabaseCount('omnichannel_messages', 0);
    }

    public function test_bot_reply_is_queued_after_the_durable_webhook_job_runs(): void
    {
        config(['queue.default' => 'sync']);
        DB::table('omnichannel_chatbot_config')->update(['is_bot_active' => true]);
        $body = json_encode(['object' => 'whatsapp_business_account', 'entry' => [['changes' => [['field' => 'messages', 'value' => [
            'messages' => [['from' => '51999111222', 'id' => 'wamid.async-1', 'type' => 'text', 'text' => ['body' => 'Hola']]],
        ]]]]]]);
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => 'sha256='.hash_hmac('sha256', $body, 'secret-test'),
        ], $body)->assertOk();
        $this->assertDatabaseCount('omnichannel_messages', 0);
        $payload = json_decode($body, true);
        (new ProcessIncomingWebhookJob($payload['entry'][0]['changes'][0]))->handle();
        $this->assertDatabaseHas('omnichannel_messages', ['external_message_id' => 'wamid.async-1', 'direction' => 'inbound']);
        $this->assertDatabaseHas('jobs', ['queue' => 'default']);
        $this->assertDatabaseMissing('omnichannel_messages', ['direction' => 'outbound']);
    }

    public function test_media_message_is_processed_from_the_webhook_queue_and_attachment_is_queued(): void
    {
        config(['queue.default' => 'database']);
        Storage::fake('local');
        $payload = ['object' => 'whatsapp_business_account', 'entry' => [[
            'changes' => [['field' => 'messages', 'value' => [
                'messages' => [['from' => '51999111222', 'id' => 'wamid.image-1',
                    'type' => 'image', 'image' => ['id' => 'media-1', 'mime_type' => 'image/jpeg']]],
            ]]],
        ]]];
        $body = json_encode($payload);

        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => 'sha256='.hash_hmac('sha256', $body, 'secret-test'),
        ], $body)->assertOk();

        $this->assertDatabaseCount('omnichannel_messages', 0);
        (new ProcessIncomingWebhookJob($payload['entry'][0]['changes'][0]))->handle();

        $this->assertDatabaseHas('omnichannel_messages', ['external_message_id' => 'wamid.image-1',
            'message_type' => 'image', 'content' => '[Imagen]']);
        $this->assertDatabaseCount('jobs', 2);

        Http::fake([
            'graph.facebook.com/*' => Http::response(['url' => 'https://media.example/image']),
            'media.example/*' => Http::response('image-binary', 200),
        ]);
        $messageId = DB::table('omnichannel_messages')->where('external_message_id', 'wamid.image-1')->value('id');
        (new ProcessWhatsAppMediaJob($messageId, 'media-1', 'image/jpeg'))
            ->handle(app(WhatsAppMediaService::class));
        $path = DB::table('omnichannel_messages')->where('id', $messageId)->value('media_url');
        $this->assertStringStartsWith('omnichannel/media/', $path);
        Storage::disk('local')->assertExists($path);
    }
}
