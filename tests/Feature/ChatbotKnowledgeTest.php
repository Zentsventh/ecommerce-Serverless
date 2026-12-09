<?php

namespace Tests\Feature;

use App\Jobs\IndexChatbotKnowledge;
use App\Models\Usuario;
use App\Services\Chatbot\ChatbotService;
use App\Services\Chatbot\ChatbotSettings;
use App\Services\Chatbot\EmbeddingService;
use App\Services\Chatbot\KnowledgeService;
use Dompdf\Dompdf;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;
use ZipArchive;

class ChatbotKnowledgeTest extends TestCase
{
    use RefreshDatabase;

    private function worker(string $role = 'admin'): Usuario
    {
        $user = Usuario::factory()->create();
        $id = DB::table('rol')->where('nombre', $role)->value('id') ?? DB::table('rol')->insertGetId(['nombre' => $role]);
        DB::table('usuario_rol')->insert(['usuario_id' => $user->id, 'rol_id' => $id]);

        return $user;
    }

    public function test_admin_knowledge_endpoint_is_retired(): void
    {
        $this->getJson('/admin/api/chatbot-knowledge')->assertNotFound();
        $this->actingAs($this->worker(), 'admin')->getJson('/admin/api/chatbot-knowledge')->assertNotFound();
    }

    public function test_admin_knowledge_mutations_are_retired(): void
    {
        $this->actingAs($this->worker(), 'admin');
        $this->postJson('/admin/api/chatbot-knowledge', [])->assertNotFound();
        $this->putJson('/admin/api/chatbot-knowledge/1', [])->assertNotFound();
        $this->deleteJson('/admin/api/chatbot-knowledge/1')->assertNotFound();
    }

    public function test_admin_knowledge_text_upload_is_retired(): void
    {
        $this->actingAs($this->worker(), 'admin')->postJson('/admin/api/chatbot-knowledge', ['title' => 'Entregas', 'content' => 'Prueba'])->assertNotFound();
    }

    public function test_admin_knowledge_docx_upload_is_retired(): void
    {
        $this->actingAs($this->worker(), 'admin')->post('/admin/api/chatbot-knowledge', ['file' => UploadedFile::fake()->create('manual.docx')], ['Accept' => 'application/json'])->assertNotFound();
    }

    public function test_admin_knowledge_invalid_input_endpoint_is_retired(): void
    {
        $this->actingAs($this->worker(), 'admin')->postJson('/admin/api/chatbot-knowledge', ['title' => '', 'content' => ''])->assertNotFound();
    }

    public function test_admin_knowledge_pdf_upload_is_retired(): void
    {
        $this->actingAs($this->worker(), 'admin')->post('/admin/api/chatbot-knowledge', ['file' => UploadedFile::fake()->create('manual.pdf')], ['Accept' => 'application/json'])->assertNotFound();
    }

    public function test_gemini_receives_only_relevant_active_sources_and_no_fixed_policies(): void
    {
        $knowledge = app(KnowledgeService::class);
        $knowledge->save('Garantía oficial', 'La garantía de refrigeradoras cubre doce meses de fallas de fabricación.', 'text', true);
        $knowledge->save('Borrador secreto', 'La garantía borrador secreto cubre cinco años para refrigeradoras.', 'text', false);
        config(['services.gemini.key' => 'test-key', 'services.gemini.secondary_key' => null]);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => 'Según Garantía oficial, cubre doce meses.']]]]]])]);
        $reply = app(ChatbotService::class)->getReply([['role' => 'user', 'text' => '¿Cuál es la garantía de refrigeradoras?']]);
        $this->assertStringContainsString('doce meses', $reply);
        Http::assertSent(function ($request) {
            $prompt = $request['systemInstruction']['parts'][0]['text'];

            return str_contains($prompt, 'Garantía oficial') && ! str_contains($prompt, 'Borrador secreto') && ! str_contains($prompt, '24-48h');
        });
    }

    public function test_large_document_retrieval_has_bounded_context(): void
    {
        app(KnowledgeService::class)->save('Garantía', str_repeat('Garantía para refrigeradoras y electrodomésticos. ', 1500), 'text', true);
        $sources = app(KnowledgeService::class)->search('garantia refrigeradoras');
        $this->assertCount(6, $sources);
        foreach ($sources as $source) {
            $this->assertLessThanOrEqual(1200, mb_strlen($source['content']));
        }
        $this->assertSame([], app(KnowledgeService::class)->search('zzzzzz'));
    }

    public function test_admin_knowledge_settings_are_retired(): void
    {
        $this->actingAs($this->worker(), 'admin')->getJson('/admin/api/chatbot-knowledge/settings')->assertNotFound();
        $this->putJson('/admin/api/chatbot-knowledge/settings', [])->assertNotFound();
    }

    public function test_indexing_is_queued_and_stale_jobs_cannot_index_new_content(): void
    {
        Queue::fake();
        app(ChatbotSettings::class)->save(['semantic_search' => true]);
        $service = app(KnowledgeService::class);
        $id = $service->save('Garantía', 'La garantía cubre defectos de fabricación en los equipos.', 'text', true);
        Queue::assertPushed(IndexChatbotKnowledge::class, fn ($job) => $job->sourceId === $id && $job->version === 1);
        $service->save('Garantía', 'La nueva política permite solicitar atención en nuestra tienda.', 'text', true, $id);
        Http::fake();
        (new IndexChatbotKnowledge($id, 1))->handle(app(EmbeddingService::class));
        Http::assertNothingSent();
        $this->assertDatabaseHas('chatbot_knowledge_sources', ['id' => $id, 'version' => 2, 'index_status' => 'pending']);
    }

    public function test_semantic_search_finds_related_content_without_matching_words_and_excludes_drafts(): void
    {
        $knowledge = app(KnowledgeService::class);
        $id = $knowledge->save('Protección de equipos', 'Cubrimos desperfectos técnicos de origen durante doce meses.', 'text', true);
        $draft = $knowledge->save('Secreto', 'Información interna para empleados exclusivamente.', 'text', false);
        $vector = array_fill(0, 768, 0);
        $vector[0] = 1;
        DB::table('chatbot_knowledge_chunks')->update(['embedding' => json_encode($vector), 'embedding_model' => 'gemini-embedding-001']);
        DB::table('chatbot_knowledge_sources')->whereIn('id', [$id, $draft])->update(['index_status' => 'ready']);
        app(ChatbotSettings::class)->save(['semantic_search' => true]);
        config(['services.gemini.key' => 'fake']);
        Http::fake(['*' => Http::response(['embedding' => ['values' => $vector]])]);
        $results = $knowledge->search('garantía refrigeradora');
        $this->assertCount(1, $results);
        $this->assertSame($id, $results[0]['source_id']);
        $this->assertSame('semantic', $results[0]['method']);
        Http::fake(['*' => Http::response([], 429)]);
        $this->assertNotEmpty($knowledge->search('desperfectos'));
    }

    public function test_parallel_tool_calls_preserve_signatures_and_all_results(): void
    {
        config(['services.gemini.key' => 'fake', 'services.gemini.secondary_key' => null]);
        $parts = [['functionCall' => ['name' => 'buscar_productos', 'args' => ['query' => 'zzzzzz']], 'thoughtSignature' => 'signature'],
            ['functionCall' => ['name' => 'actualizar_datos_cliente', 'args' => ['nombre' => 'Prueba']]]];
        Http::fake(['*' => Http::sequence()->push(['candidates' => [['content' => ['role' => 'model', 'parts' => $parts]]]])
            ->push(['candidates' => [['content' => ['parts' => [['text' => 'Respuesta verificada.']]]]]])]);
        $reply = app(ChatbotService::class)->getReply([['role' => 'user', 'text' => 'Busco un equipo.']], sandbox: true);
        $this->assertSame('Respuesta verificada.', $reply);
        Http::assertSent(fn ($request) => isset($request['contents'][1]['parts'][0]['thoughtSignature']) && count($request['contents'][2]['parts']) === 2
            && str_contains(json_encode($request['contents'][2]), 'no encontrada'));
        $this->assertDatabaseCount('omnichannel_contacts', 0);
    }

    public function test_groq_fallback_can_call_a_store_tool_and_continue_the_conversation(): void
    {
        config(['services.gemini.key' => null, 'services.gemini.secondary_key' => null,
            'services.groq.key' => 'groq-test', 'services.groq.secondary_key' => null]);
        $toolCall = ['id' => 'call_search', 'function' => [
            'name' => 'buscar_productos', 'arguments' => '{"query":"equipo inexistente"}',
        ]];
        $firstResponse = ['choices' => [['message' => ['tool_calls' => [$toolCall]]]]];
        $secondResponse = ['choices' => [['message' => ['content' => 'No encontré ese equipo.']]]];
        Http::fake(['api.groq.com/*' => Http::sequence()->push($firstResponse)->push($secondResponse)]);

        $reply = app(ChatbotService::class)->getReply([['role' => 'user', 'text' => 'Busca un equipo inexistente.']], sandbox: true);

        $this->assertSame('No encontré ese equipo.', $reply);
        Http::assertSent(fn ($request) => collect($request['messages'])->contains(fn ($message) =>
            ($message['role'] ?? '') === 'tool' && ($message['tool_call_id'] ?? '') === 'call_search'));
    }

    public function test_admin_knowledge_simulator_is_retired(): void
    {
        $this->actingAs($this->worker(), 'admin')->postJson('/admin/api/chatbot-knowledge/test', ['question' => 'Hola'])->assertNotFound();
        $this->assertDatabaseCount('omnichannel_conversations', 0);
    }

}
