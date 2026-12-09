<?php

namespace Tests\Unit;

use App\Models\InventarioMovimiento;
use PHPUnit\Framework\TestCase;

class InventoryTextEncodingTest extends TestCase
{
    public function test_known_historical_descriptions_are_readably_displayed_without_changing_the_stored_value(): void
    {
        $movement = new InventarioMovimiento(['motivo' => 'Abastecimiento de lote oficial - Almac??n Central Ate']);
        $this->assertSame('Abastecimiento de lote oficial - Almacén Central Ate', $movement->motivo);
        $this->assertSame('Abastecimiento de lote oficial - Almac??n Central Ate', $movement->getAttributes()['motivo']);
        $movement->motivo = '¿Consulta?';
        $this->assertSame('¿Consulta?', $movement->motivo);
    }
}
