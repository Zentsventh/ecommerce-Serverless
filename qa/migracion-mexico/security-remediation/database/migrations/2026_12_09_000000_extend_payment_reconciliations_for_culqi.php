<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payment_reconciliations', function (Blueprint $table): void {
            if (! Schema::hasColumn('payment_reconciliations', 'provider')) {
                $table->string('provider', 32)->default('niubiz')->index();
            }
            if (! Schema::hasColumn('payment_reconciliations', 'provider_reference')) {
                $table->string('provider_reference', 128)->nullable();
            }
            if (! Schema::hasColumn('payment_reconciliations', 'amount_minor')) {
                $table->unsignedBigInteger('amount_minor')->nullable();
            }
            if (! Schema::hasColumn('payment_reconciliations', 'currency')) {
                $table->char('currency', 3)->default('PEN');
            }
            if (! Schema::hasColumn('payment_reconciliations', 'payment_method')) {
                $table->string('payment_method', 48)->nullable();
            }
            if (! Schema::hasColumn('payment_reconciliations', 'environment')) {
                $table->string('environment', 20)->nullable()->index();
            }
            if (! Schema::hasColumn('payment_reconciliations', 'checkout_session_hash')) {
                $table->string('checkout_session_hash', 64)->nullable()->index();
            }
        });

        if (! $this->hasIndex('payment_reconciliations', 'payment_reconciliations_provider_reference_unique')) {
            Schema::table('payment_reconciliations', function (Blueprint $table): void {
                $table->unique(['provider', 'provider_reference'], 'payment_reconciliations_provider_reference_unique');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('payment_reconciliations')) {
            return;
        }

        if ($this->hasIndex('payment_reconciliations', 'payment_reconciliations_provider_reference_unique')) {
            Schema::table('payment_reconciliations', function (Blueprint $table): void {
                $table->dropUnique('payment_reconciliations_provider_reference_unique');
            });
        }

        foreach (['payment_reconciliations_provider_index', 'payment_reconciliations_checkout_session_hash_index', 'payment_reconciliations_environment_index'] as $index) {
            if ($this->hasIndex('payment_reconciliations', $index)) {
                Schema::table('payment_reconciliations', function (Blueprint $table) use ($index): void {
                    $table->dropIndex($index);
                });
            }
        }

        Schema::table('payment_reconciliations', function (Blueprint $table): void {
            foreach (['provider', 'provider_reference', 'amount_minor', 'currency', 'payment_method', 'environment', 'checkout_session_hash'] as $column) {
                if (Schema::hasColumn('payment_reconciliations', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }

    private function hasIndex(string $table, string $index): bool
    {
        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            return collect(Schema::getConnection()->select("PRAGMA index_list('{$table}')"))
                ->contains(fn (object $row): bool => $row->name === $index);
        }

        return collect(Schema::getConnection()->select("SHOW INDEX FROM `{$table}` WHERE Key_name = ?", [$index]))
            ->isNotEmpty();
    }
};
