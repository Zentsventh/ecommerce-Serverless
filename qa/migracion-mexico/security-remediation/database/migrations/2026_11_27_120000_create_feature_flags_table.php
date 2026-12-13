<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('feature_flags')) {
            Schema::create('feature_flags', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('name', 120);
                $table->text('description');
                $table->string('state', 24);
                $table->json('dependencies');
                $table->bigInteger('modified_by')->nullable();
                $table->timestamps();
                $table->foreign('modified_by')->references('id')->on('usuario')->nullOnDelete();
            });
        } else {
            // MariaDB may retain the table when adding its foreign key fails.
            DB::statement('ALTER TABLE feature_flags MODIFY modified_by BIGINT NULL');
            Schema::table('feature_flags', function (Blueprint $table) {
                $table->foreign('modified_by')->references('id')->on('usuario')->nullOnDelete();
            });
        }

        $now = now();
        foreach (config('feature_flags', []) as $id => $feature) {
            DB::table('feature_flags')->insert([
                'id' => $id,
                'name' => $feature['name'],
                'description' => $feature['description'],
                'state' => $feature['state'],
                'dependencies' => json_encode($feature['dependencies']),
                'modified_by' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        // Keep the activation history and records during a rollback.
    }
};
