<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Retira los módulos descartados: SUNAT, compras/proveedores, RMA/INDECOPI,
 * turnos y arqueo de caja, CRM, equipo/llamadas, asistente IA del panel,
 * campañas de marketing, automatizaciones y gastos.
 *
 * Se CONSERVA el inventario único de la tienda (almacenes, stock_almacen,
 * movimientos_almacen, reservas_stock, inventario_movimientos) y refund_requests.
 */
return new class extends Migration
{
    /** Hijas primero; el orden no es crítico porque se quitan las FK antes. */
    private const DROP = [
        // SUNAT
        'comprobantes', 'comprobantes_series',
        // Compras / proveedores
        'compra_items', 'compras', 'proveedor',
        // Posventa legal, RMA y devoluciones avanzadas
        'rma_items', 'rma_requests', 'rma', 'reclamos', 'devolucion_imagenes', 'devoluciones',
        // Turnos y arqueo de caja
        'caja_movimientos', 'cajas_sesiones', 'cajas', 'sucursales',
        // CRM
        'crm_deal_products', 'crm_activities', 'crm_notes', 'crm_timeline_events', 'crm_cases',
        'crm_automations', 'crm_evidence_ledgers', 'crm_custom_fields_schema', 'crm_deals',
        'crm_stages', 'crm_pipelines', 'crm_companies',
        // Comunicación interna y llamadas
        'staff_call_signals', 'staff_call_participants', 'staff_calls', 'staff_message_reactions',
        'staff_message_attachments', 'staff_messages', 'staff_thread_members', 'staff_threads',
        'staff_worker_profiles', 'staff_activity_log',
        // Asistente IA del panel
        'panel_assistant_messages', 'panel_assistant_sessions',
        // Marketing
        'marketing_deliveries', 'marketing_campaigns',
        // Automatizaciones
        'automation_executions', 'automation_conversation_states', 'business_automation_steps',
        'business_automation_runs', 'business_workflow_versions', 'business_workflows',
        'business_automation_settings',
        // Finanzas
        'gastos',
        // Tablas inglesas sin uso en el código
        'warehouses', 'almacen_stocks',
    ];

    /** Columnas de tablas que se conservan y que apuntaban a módulos retirados. */
    private const COLUMNS = [
        'producto' => ['proveedor_id'],
        'usuario' => ['empresa_id'],
        'pedido' => ['crm_deal_id'],
        'ventas_pos' => ['caja_sesion_id', 'caja_id'],
        'sales_appointments' => ['crm_activity_id'],
        'refund_requests' => ['rma_id'],
    ];

    /** SQLite (solo pruebas) no puede quitar FK/columnas: conserva estos padres. */
    private const SQLITE_KEEP = ['proveedor', 'crm_companies', 'crm_deals', 'crm_activities', 'rma_requests', 'cajas_sesiones', 'cajas'];

    public function up(): void
    {
        $sqlite = Schema::getConnection()->getDriverName() === 'sqlite';
        // Preflight must finish before dropping any FK, column or table: MySQL
        // DDL commits implicitly, so a later failure cannot roll it back.
        $occupied = [];
        foreach (self::DROP as $table) {
            if ($sqlite && in_array($table, self::SQLITE_KEEP, true)) {
                continue;
            }
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                $occupied[] = $table;
            }
        }
        if (! $sqlite) {
            foreach (self::COLUMNS as $table => $columns) {
                if (! Schema::hasTable($table)) continue;
                foreach ($columns as $column) {
                    if (Schema::hasColumn($table, $column) && DB::table($table)->whereNotNull($column)->exists()) {
                        $occupied[] = $table.'.'.$column;
                    }
                }
            }
        }
        if ($occupied !== []) {
            // Preserve the complete legacy graph, including FKs and linking
            // columns, until an operator has exported and reviewed the data.
            \Illuminate\Support\Facades\Log::warning('Limpieza omitida para preservar datos', ['occupied' => $occupied]);
            $this->syncFeatureFlags();
            return;
        }
        Schema::withoutForeignKeyConstraints(function () use ($sqlite) {
            $this->dropForeignKeysToRemovedTables();
            $this->dropLinkingColumns();
            foreach (self::DROP as $table) {
                if ($sqlite && in_array($table, self::SQLITE_KEEP, true)) {
                    continue;
                }
                Schema::dropIfExists($table);
            }
            $this->syncFeatureFlags();
        });
    }

    public function down(): void
    {
        // Irreversible a propósito: los módulos fueron retirados del producto.
    }

    private function dropForeignKeysToRemovedTables(): void
    {
        // SQLite no puede quitar FK por nombre; allí dropColumn reconstruye la tabla sin ellas.
        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            return;
        }

        foreach (Schema::getTables(Schema::getConnection()->getDatabaseName()) as $info) {
            $table = $info['name'];
            if (in_array($table, self::DROP, true)) {
                continue;
            }
            foreach (Schema::getForeignKeys($table) as $fk) {
                if (in_array($fk['foreign_table'], self::DROP, true)) {
                    Schema::table($table, fn (Blueprint $t) => $t->dropForeign($fk['name']));
                }
            }
        }
    }

    private function syncFeatureFlags(): void
    {
        if (! Schema::hasTable('feature_flags')) {
            return;
        }

        $configured = config('feature_flags', []);
        DB::table('feature_flags')->whereNotIn('id', array_keys($configured))->delete();

        $now = now();
        foreach ($configured as $id => $feature) {
            if (! DB::table('feature_flags')->where('id', $id)->exists()) {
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
    }

    private function dropLinkingColumns(): void
    {
        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            return;
        }

        foreach (self::COLUMNS as $table => $columns) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            $existing = array_values(array_filter($columns, fn ($c) => Schema::hasColumn($table, $c)));
            foreach ($existing as $column) {
                try {
                    Schema::table($table, fn (Blueprint $t) => $t->dropColumn($column));
                } catch (\Throwable $e) {
                    fwrite(STDERR, "[drop_excluded_modules] $table.$column: ".$e->getMessage().PHP_EOL);
                    throw $e;
                }
            }
        }
    }
};
