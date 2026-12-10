<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('payment_reconciliations', 'provider_order_reference')) {
            Schema::table('payment_reconciliations', function (Blueprint $table): void {
                $table->string('provider_order_reference', 128)->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('payment_reconciliations', 'provider_order_reference')) {
            Schema::table('payment_reconciliations', function (Blueprint $table): void {
                $table->dropColumn('provider_order_reference');
            });
        }
    }
};
