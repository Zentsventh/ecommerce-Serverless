<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tablas obsoletas o duplicadas en inglés sin modelos Eloquent ni controladores activos.
     *
     * @var array<int, string>
     */
    private const OBSOLETE_TABLES = [
        'product_variants',
        'product_attributes',
        'price_histories',
        'stocks',
        'cart_items',
        'carts',
        'order_items',
        'orders',
        'products',
        'categories',
        'brands',
        'search_logs',
        'demo_seed_records',
        'usuario_datos_reembolso',
        'movimientos_almacen',
    ];

    public function up(): void
    {
        $occupied = [];
        foreach (self::OBSOLETE_TABLES as $table) {
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                $occupied[] = $table;
            }
        }
        if ($occupied !== []) {
            \Illuminate\Support\Facades\Log::warning('Tablas antiguas conservadas para proteger datos', ['occupied' => $occupied]);
        }
        // 1. Limpiar registro huérfano histórico de la tabla migrations si existiera
        if ($occupied === [] && Schema::hasTable('migrations')) {
            DB::table('migrations')
                ->where('migration', '2026_09_27_012301_create_ventas_pos_table')
                ->delete();
        }

        // 2. Eliminar las tablas vacías/obsoletas que no pertenecen al modelo relacional activo de KIMORA
        if ($occupied === []) {
            Schema::withoutForeignKeyConstraints(function (): void {
                foreach (self::OBSOLETE_TABLES as $table) {
                    Schema::dropIfExists($table);
                }
            });
        }

        // 3. Normalizar default y datos de omnichannel_chatbot_config a 'Asistente KIMORA'
        if (Schema::hasTable('omnichannel_chatbot_config')) {
            $driver = Schema::getConnection()->getDriverName();

            if ($driver === 'mysql') {
                DB::statement("ALTER TABLE `omnichannel_chatbot_config` MODIFY COLUMN `bot_name` VARCHAR(100) NOT NULL DEFAULT 'Asistente KIMORA'");
            }

            DB::table('omnichannel_chatbot_config')
                ->where('bot_name', 'like', '%Novape%')
                ->update(['bot_name' => 'Asistente KIMORA']);

            if (DB::table('omnichannel_chatbot_config')->count() === 0) {
                $now = now();
                DB::table('omnichannel_chatbot_config')->insert([
                    'bot_name' => 'Asistente KIMORA',
                    'welcome_message' => '¡Hola! Soy el Asistente KIMORA. ¿En qué herramienta, máquina de soldar o equipo industrial te puedo asesorar hoy?',
                    'out_of_hours_message' => 'Gracias por escribir a Inversiones Kimora. Nuestro horario comercial es de Lunes a Sábado de 8:30 AM a 7:00 PM; un asesor técnico te responderá a primera hora.',
                    'bot_paused_message' => 'Un especialista técnico de Inversiones Kimora está atendiendo tu consulta en este momento.',
                    'is_bot_active' => 1,
                    'max_context_messages' => 10,
                    'ai_temperature' => 0.7,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        // 4. Garantizar normas de motor relacional MySQL (InnoDB + utf8mb4_unicode_ci) y triggers del Kardex
        if (Schema::getConnection()->getDriverName() === 'mysql') {
            $nonStandardTables = DB::select(
                'SELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = ? AND (ENGINE <> ? OR TABLE_COLLATION <> ?)',
                ['BASE TABLE', 'InnoDB', 'utf8mb4_unicode_ci']
            );

            foreach ($nonStandardTables as $tblInfo) {
                $tableName = str_replace('`', '', (string) $tblInfo->TABLE_NAME);
                if ($tableName !== '') {
                    DB::statement("ALTER TABLE `{$tableName}` ENGINE=InnoDB, CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                }
            }

            // Asegurar triggers de inmutabilidad contable en inventario_movimientos
            if (Schema::hasTable('inventario_movimientos')) {
                DB::unprepared('DROP TRIGGER IF EXISTS inventory_journal_no_update');
                DB::unprepared('DROP TRIGGER IF EXISTS inventory_journal_no_delete');
                DB::unprepared("CREATE TRIGGER inventory_journal_no_update BEFORE UPDATE ON inventario_movimientos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El kardex es inmutable; registra un movimiento correctivo'");
                DB::unprepared("CREATE TRIGGER inventory_journal_no_delete BEFORE DELETE ON inventario_movimientos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El kardex es inmutable; registra un movimiento correctivo'");
            }

            // Las migraciones solo modifican el esquema; los seeders se ejecutan explícitamente fuera de producción.
        }
    }

    public function down(): void
    {
        // Migración de consolidación y limpieza estructural definitiva; no restaura tablas obsoletas.
    }
};
