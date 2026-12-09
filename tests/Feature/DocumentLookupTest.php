<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DocumentLookupTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        config(['services.apiperu.token' => 'test-token']);
    }

    public function test_apis_net_v2_uses_the_working_dni_path_and_fills_names(): void
    {
        config(['services.apiperu.document_url' => 'https://api.apis.net.pe/v2']);
        Http::fake(['api.apis.net.pe/*' => Http::response([
            'nombres' => 'Ana', 'apellidoPaterno' => 'Pérez', 'apellidoMaterno' => 'López',
        ])]);

        $this->postJson('/api/documento/consultar', ['tipo' => 'DNI', 'numero' => '12345678'])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.apellido_paterno', 'Pérez');

        Http::assertSent(fn ($request) => $request->method() === 'GET'
            && str_contains($request->url(), '/v2/reniec/dni?numero=12345678'));
    }

    public function test_missing_provider_route_is_not_reported_as_a_missing_dni(): void
    {
        config(['services.apiperu.document_url' => 'https://api.apis.net.pe/v2']);
        Http::fake(['api.apis.net.pe/*' => Http::response(['message' => 'MicroService Not found'], 404)]);

        $this->postJson('/api/documento/consultar', ['tipo' => 'DNI', 'numero' => '12345678'])
            ->assertOk()
            ->assertJsonPath('code', 'provider_unavailable');
    }

    public function test_explicit_document_not_found_is_reported_as_missing_dni(): void
    {
        config(['services.apiperu.document_url' => 'https://api.apiperu.dev']);
        Http::fake(['api.apiperu.dev/*' => Http::response(['code' => 'document_not_found'], 404)]);

        $this->postJson('/api/documento/consultar', ['tipo' => 'DNI', 'numero' => '12345678'])
            ->assertOk()
            ->assertJsonPath('code', 'not_found');
    }

    public function test_provider_auth_failure_does_not_claim_the_dni_is_invalid(): void
    {
        config(['services.apiperu.document_url' => 'https://api.apis.net.pe/v2']);
        Http::fake(['api.apis.net.pe/*' => Http::response([], 401)]);

        $this->postJson('/api/documento/consultar', ['tipo' => 'DNI', 'numero' => '12345678'])
            ->assertOk()
            ->assertJsonPath('success', false)
            ->assertJsonPath('code', 'provider_auth_failed');
    }

    public function test_apiperu_dev_uses_post_json_and_accepts_snake_case_names(): void
    {
        config(['services.apiperu.document_url' => 'https://api.apiperu.dev']);
        Http::fake(['api.apiperu.dev/*' => Http::response([
            'success' => true,
            'data' => ['nombres' => 'Luis', 'apellido_paterno' => 'Rojas', 'apellido_materno' => 'Díaz'],
        ])]);

        $this->postJson('/api/documento/consultar', ['tipo' => 'DNI', 'numero' => '12345678'])
            ->assertJsonPath('data.apellido_materno', 'Díaz');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'https://api.apiperu.dev/dni'
            && $request['dni'] === '12345678');
    }

    public function test_apiperu_dev_uses_bearer_token_and_returns_ruc_business_data(): void
    {
        config(['services.apiperu.document_url' => 'https://api.apiperu.dev']);
        Http::fake(['api.apiperu.dev/*' => Http::response([
            'success' => true,
            'data' => ['nombre_o_razon_social' => 'Ferretería Ejemplo SAC', 'direccion_completa' => 'Av. Lima 123'],
        ])]);

        $this->postJson('/api/documento/consultar', ['tipo' => 'RUC', 'numero' => '20123456789'])
            ->assertOk()
            ->assertJsonPath('data.nombre_o_razon_social', 'Ferretería Ejemplo SAC')
            ->assertJsonPath('data.direccion', 'Av. Lima 123');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'https://api.apiperu.dev/ruc'
            && $request['ruc'] === '20123456789'
            && $request->hasHeader('Authorization', 'Bearer test-token'));
    }

    public function test_registration_rejects_a_malformed_dni(): void
    {
        $this->post('/registro', [
            'nombres' => 'Ana', 'apellidos' => 'Prueba',
            'tipo_documento' => 'DNI', 'dni' => '12345ABC',
            'email' => 'ana@example.test', 'telefono' => '987654321',
            'password' => 'ABab12!!', 'password_confirmation' => 'ABab12!!',
            'acepta_terminos' => true,
        ])->assertSessionHasErrors('dni');
    }
}
