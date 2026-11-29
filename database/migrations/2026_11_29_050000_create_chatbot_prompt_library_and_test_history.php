<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chatbot_prompts', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->longText('content');
            $table->boolean('enabled')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('chatbot_test_sessions', function (Blueprint $table) {
            $table->id();
            $table->string('title', 180);
            $table->timestamps();
        });

        Schema::create('chatbot_test_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('chatbot_test_sessions')->cascadeOnDelete();
            $table->string('role', 8);
            $table->longText('text');
            $table->timestamps();
            $table->index(['session_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chatbot_test_messages');
        Schema::dropIfExists('chatbot_test_sessions');
        Schema::dropIfExists('chatbot_prompts');
    }
};
