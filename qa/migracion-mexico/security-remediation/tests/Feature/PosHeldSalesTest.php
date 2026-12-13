<?php

namespace Tests\Feature;

use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PosHeldSalesTest extends TestCase
{
    use RefreshDatabase;

    public function test_held_sales_are_idempotent_and_private_to_the_cashier(): void
    {
        $role = Rol::firstOrCreate(['nombre' => 'admin']);
        $first = Usuario::factory()->create(); $first->roles()->attach($role);
        $second = Usuario::factory()->create(); $second->roles()->attach($role);
        $data = ['operation_key' => 'test-123', 'snapshot' => [
            'carrito' => [['variante_id' => 7, 'producto_nombre' => 'Herramienta', 'precio_unitario' => 100, 'cantidad' => 1, 'stock' => 2]],
            'clienteDoc' => '', 'clienteNombre' => '', 'clienteDireccion' => '',
            'descuentoTipo' => 'porcentaje', 'descuentoValor' => 10, 'metodoPagoId' => null, 'total' => 90, 'saleOperationKey' => (string) \Illuminate\Support\Str::uuid(),
        ]];
        $this->actingAs($first, 'admin');
        $id = $this->postJson('/admin/pos/ventas-pausadas', $data)->assertOk()->json('id');
        $this->postJson('/admin/pos/ventas-pausadas', $data)->assertOk()->assertJsonPath('id', $id);
        $this->getJson('/admin/pos/ventas-pausadas')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.snapshot.descuentoValor', 10);
        $this->actingAs($second, 'admin')->getJson('/admin/pos/ventas-pausadas')->assertJsonCount(0, 'data');
        $this->deleteJson('/admin/pos/ventas-pausadas/'.$id)->assertNotFound();
        $this->actingAs($first, 'admin')->deleteJson('/admin/pos/ventas-pausadas/'.$id)->assertNoContent();
        $this->getJson('/admin/pos/ventas-pausadas')->assertJsonCount(0, 'data');
    }
}
