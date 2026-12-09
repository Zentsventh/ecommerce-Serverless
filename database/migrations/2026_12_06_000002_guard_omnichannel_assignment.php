<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (DB::table('omnichannel_queues')->select('conversation_id')->groupBy('conversation_id')->havingRaw('COUNT(*) > 1')->exists()) {
            throw new RuntimeException('Hay conversaciones duplicadas en la cola omnicanal. Revisa y resuelve los duplicados antes de aplicar esta migración.');
        }
        if (! Schema::hasTable('omnichannel_assignment_lock')) {
            Schema::create('omnichannel_assignment_lock', function (Blueprint $table) { $table->unsignedTinyInteger('id')->primary(); });
        }
        DB::table('omnichannel_assignment_lock')->insertOrIgnore(['id' => 1]);
        if (! Schema::hasIndex('omnichannel_queues', 'omni_queue_conversation_unique')) {
            Schema::table('omnichannel_queues', function (Blueprint $table) { $table->unique('conversation_id', 'omni_queue_conversation_unique'); });
        }
    }

    public function down(): void
    {
        Schema::table('omnichannel_queues', function (Blueprint $table) { $table->dropUnique('omni_queue_conversation_unique'); });
        Schema::dropIfExists('omnichannel_assignment_lock');
    }
};
