<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('feature_flags')->where('id', 'whatsapp_business')
            ->where('state', 'INTEGRATION_PENDING')->update(['state' => 'ACTIVE', 'updated_at' => now()]);

        Schema::table('omnichannel_messages', function (Blueprint $table) {
            $table->string('ai_engine_used', 32)->nullable()->change();
        });
    }

    public function down(): void
    {
        // Preserve the active integration and message history.
    }
};
