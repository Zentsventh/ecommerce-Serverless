<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('pedido')) {
            return;
        }

        $columns = [
            'comprobante_tipo',
            'comprobante_serie',
            'comprobante_correlativo',
            'enlace_pdf',
            'enlace_xml',
            'facturado_sunat',
        ];

        $existing = array_values(array_filter($columns, fn (string $column): bool => Schema::hasColumn('pedido', $column)));
        if ($existing !== []) {
            Schema::table('pedido', fn (Blueprint $table) => $table->dropColumn($existing));
        }
    }

    public function down(): void
    {
        // The removed fiscal fields and their historical data are not recreated.
    }
};
