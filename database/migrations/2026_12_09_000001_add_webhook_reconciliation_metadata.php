<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('webhook_logs')) {
            return;
        }

        Schema::table('webhook_logs', function (Blueprint $table): void {
            if (! Schema::hasColumn('webhook_logs', 'attempt_count')) {
                $table->unsignedInteger('attempt_count')->default(0);
            }
            if (! Schema::hasColumn('webhook_logs', 'external_reference')) {
                $table->string('external_reference', 128)->nullable()->index();
            }
            if (! Schema::hasColumn('webhook_logs', 'received_at')) {
                $table->timestamp('received_at')->nullable();
            }
            if (! Schema::hasColumn('webhook_logs', 'processed_at')) {
                $table->timestamp('processed_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('webhook_logs')) {
            return;
        }

        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            $indexes = collect(Schema::getConnection()->select("PRAGMA index_list('webhook_logs')"));
            if ($indexes->contains(fn (object $row): bool => $row->name === 'webhook_logs_external_reference_index')) {
                Schema::table('webhook_logs', fn (Blueprint $table) => $table->dropIndex('webhook_logs_external_reference_index'));
            }
        } else {
            Schema::table('webhook_logs', function (Blueprint $table): void {
                $table->dropIndex('webhook_logs_external_reference_index');
            });
        }

        Schema::table('webhook_logs', function (Blueprint $table): void {
            foreach (['attempt_count', 'external_reference', 'received_at', 'processed_at'] as $column) {
                if (Schema::hasColumn('webhook_logs', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
