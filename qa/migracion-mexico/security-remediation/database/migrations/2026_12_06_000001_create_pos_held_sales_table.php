<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('pos_held_sales', function (Blueprint $table) {
            $table->id();
            $table->bigInteger('usuario_id');
            $table->foreign('usuario_id')->references('id')->on('usuario');
            $table->string('operation_key', 80);
            $table->json('snapshot');
            $table->timestamps();
            $table->unique(['usuario_id', 'operation_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pos_held_sales');
    }
};
