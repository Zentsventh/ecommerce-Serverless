<?php

namespace Tests\Feature;

use App\Services\Admin\Pos\PosService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PosClientDetailsTest extends TestCase
{
    use RefreshDatabase;

    public function test_pos_keeps_customer_name_and_contact_details(): void
    {
        $service = app(PosService::class);
        $resolve = new \ReflectionMethod($service, 'resolveClient');

        $id = $resolve->invoke($service, [
            'tipo_documento' => 'DNI',
            'numero_documento' => '12345678',
            'nombre_razon_social' => 'Ana Rojas',
            'nombres' => 'Ana',
            'apellidos' => 'Rojas',
            'telefono' => '987654321',
            'correo' => 'ana@example.test',
        ]);

        $this->assertDatabaseHas('clientes', [
            'id' => $id,
            'numero_documento' => '12345678',
            'nombres' => 'Ana',
            'apellidos' => 'Rojas',
            'telefono' => '987654321',
            'correo' => 'ana@example.test',
        ]);

        $resolve->invoke($service, [
            'tipo_documento' => 'DNI',
            'numero_documento' => '12345678',
            'nombre_razon_social' => 'Ana Rojas',
            'telefono' => '999888777',
        ]);

        $this->assertSame('Ana', DB::table('clientes')->where('id', $id)->value('nombres'));
        $this->assertSame('999888777', DB::table('clientes')->where('id', $id)->value('telefono'));
    }
}
