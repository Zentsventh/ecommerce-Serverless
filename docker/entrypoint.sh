#!/bin/sh
# ==============================================================================
# KIMORA Ecommerce - Unified Container Entrypoint
# Roles soportados: init | web | queue | scheduler | reverb | <comando libre>
# ==============================================================================
set -eu

cd /var/www/html

ROLE="${1:-web}"

if [ -z "${APP_KEY:-}" ]; then
    echo "[KIMORA-ERROR] APP_KEY es obligatorio. Configúralo en .env.docker." >&2
    exit 1
fi

# Preparar estructura del volumen persistente /var/www/html/storage
prepare_storage() {
    mkdir -p \
        storage/app/public/productos \
        storage/app/private/database-backups \
        storage/app/private/portable-backups \
        storage/app/private/image-originals \
        storage/app/private/image-migrations \
        storage/fonts \
        storage/framework/cache/data \
        storage/framework/cache/manuals/screens \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache

    chmod 700 storage/app/private storage/app/private/database-backups storage/app/private/portable-backups 2>/dev/null || true

    # Sembrar variantes públicas iniciales si el volumen recién fue creado
    if [ -d /usr/local/share/kimora-storage-seed/public/productos ]; then
        cp -rn /usr/local/share/kimora-storage-seed/public/productos/. storage/app/public/productos/ 2>/dev/null || true
    fi
}

wait_for_mysql() {
    DB_USER_CHECK="${1}"
    DB_PASS_CHECK="${2}"
    ATTEMPTS=0
    MAX_ATTEMPTS=30
    echo "[KIMORA] Esperando disponibilidad de MySQL en ${DB_HOST:-mysql}:${DB_PORT:-3306}..."
    until MYSQL_PWD="${DB_PASS_CHECK}" /usr/local/bin/kimora-client -h "${DB_HOST:-mysql}" -P "${DB_PORT:-3306}" -u "${DB_USER_CHECK}" -e "SELECT 1" "${DB_DATABASE}" >/dev/null 2>&1; do
        ATTEMPTS=$((ATTEMPTS + 1))
        if [ "${ATTEMPTS}" -ge "${MAX_ATTEMPTS}" ]; then
            echo "[KIMORA-ERROR] Tiempo agotado esperando a MySQL (${MAX_ATTEMPTS} intentos)." >&2
            exit 1
        fi
        sleep 2
    done
    echo "[KIMORA] Conexión con MySQL verificada."
}

prepare_storage

case "${ROLE}" in
    init)
        echo "[KIMORA-INIT] Iniciando preparación transaccional del entorno..."
        ADMIN_USER="${DB_ADMIN_USERNAME:-${DB_USERNAME}}"
        ADMIN_PASS="${DB_ADMIN_PASSWORD:-${DB_PASSWORD}}"

        wait_for_mysql "${ADMIN_USER}" "${ADMIN_PASS}"

        php artisan config:clear --no-interaction
        php artisan route:clear --no-interaction
        php artisan view:clear --no-interaction

        echo "[KIMORA-INIT] Ejecutando migraciones incrementales seguras (sin operaciones destructivas)..."
        DB_USERNAME="${ADMIN_USER}" DB_PASSWORD="${ADMIN_PASS}" \
            php artisan migrate --force --no-interaction

        if [ "${KIMORA_AUTO_SEED:-true}" = "true" ]; then
            PRODUCT_COUNT="$(DB_USERNAME="${ADMIN_USER}" DB_PASSWORD="${ADMIN_PASS}" php -r '
                require "vendor/autoload.php";
                $app = require "bootstrap/app.php";
                $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
                echo Illuminate\Support\Facades\DB::table("producto")->count();
            ')"
            if [ "${PRODUCT_COUNT:-0}" = "0" ]; then
                echo "[KIMORA-INIT] Base de datos nueva detectada (0 productos). Ejecutando DatabaseSeeder..."
                DB_USERNAME="${ADMIN_USER}" DB_PASSWORD="${ADMIN_PASS}" \
                    php artisan db:seed --force --no-interaction
                echo "[KIMORA-INIT] Catálogo, roles, permisos, almacenes y Kardex inicializados."
            else
                echo "[KIMORA-INIT] Datos existentes detectados (${PRODUCT_COUNT} productos). Se conserva íntegra la base de datos."
            fi
        fi

        # Generar y verificar respaldo cifrado inicial si aún no existe uno verificado en el volumen local
        if ! grep -q '"last_restore_verified_at"' storage/app/private/database-backups/backup-*.json 2>/dev/null; then
            rm -f storage/app/private/database-backups/backup-* 2>/dev/null || true
            echo "[KIMORA-INIT] Creando y verificando respaldo cifrado inicial con MySQL 8.0..."
            php artisan store:database-backup --verify --no-interaction
        fi

        echo "[KIMORA-INIT] Inicialización completada con éxito."
        ;;

    web)
        unset DB_ROOT_PASSWORD DB_ADMIN_USERNAME DB_ADMIN_PASSWORD
        wait_for_mysql "${DB_USERNAME}" "${DB_PASSWORD}"
        php artisan config:cache --no-interaction
        php artisan route:cache --no-interaction
        php artisan view:cache --no-interaction
        echo "[KIMORA-WEB] Iniciando Apache 2.4 + PHP 8.3 en puerto 8080..."
        exec apache2-foreground
        ;;

    queue)
        unset DB_ROOT_PASSWORD DB_ADMIN_USERNAME DB_ADMIN_PASSWORD
        wait_for_mysql "${DB_USERNAME}" "${DB_PASSWORD}"
        php artisan config:cache --no-interaction
        php artisan view:cache --no-interaction

        echo "[KIMORA-QUEUE] Iniciando workers para colas database (default,omnichannel-realtime), storefront y chatbot..."

        php artisan queue:work database --queue=default,omnichannel-realtime --sleep=3 --tries=2 --timeout=90 --max-jobs=500 --max-time=3600 --memory=128 --no-interaction &
        PID_DEFAULT=$!

        php artisan queue:work storefront --queue=storefront --sleep=3 --tries=2 --timeout=120 --max-jobs=500 --max-time=3600 --memory=128 --no-interaction &
        PID_STOREFRONT=$!

        php artisan queue:work chatbot --queue=chatbot --sleep=3 --tries=1 --timeout=300 --max-jobs=250 --max-time=3600 --memory=128 --no-interaction &
        PID_CHATBOT=$!

        term_handler() {
            echo "[KIMORA-QUEUE] Deteniendo workers de forma ordenada..."
            php artisan queue:restart >/dev/null 2>&1 || true
            kill -TERM "${PID_DEFAULT}" "${PID_STOREFRONT}" "${PID_CHATBOT}" 2>/dev/null || true
            wait "${PID_DEFAULT}" "${PID_STOREFRONT}" "${PID_CHATBOT}" 2>/dev/null || true
            exit 0
        }
        trap term_handler INT TERM

        while true; do
            for pid in "${PID_DEFAULT}" "${PID_STOREFRONT}" "${PID_CHATBOT}"; do
                if ! kill -0 "${pid}" 2>/dev/null; then
                    echo "[KIMORA-QUEUE] Worker PID ${pid} finalizó su ciclo; reciclando contenedor..."
                    kill -TERM "${PID_DEFAULT}" "${PID_STOREFRONT}" "${PID_CHATBOT}" 2>/dev/null || true
                    wait 2>/dev/null || true
                    exit 0
                fi
            done
            sleep 5
        done
        ;;

    scheduler)
        unset DB_ROOT_PASSWORD DB_ADMIN_USERNAME DB_ADMIN_PASSWORD
        wait_for_mysql "${DB_USERNAME}" "${DB_PASSWORD}"
        php artisan config:cache --no-interaction
        php artisan view:cache --no-interaction

        echo "[KIMORA-SCHEDULER] Iniciando planificador de tareas cada 60 segundos..."
        trap 'echo "[KIMORA-SCHEDULER] Deteniendo scheduler..."; exit 0' INT TERM

        while true; do
            date +%s > /tmp/scheduler.alive
            php artisan schedule:run --verbose --no-interaction || true
            date +%s > /tmp/scheduler.alive
            # Dormir hasta el inicio del siguiente minuto con respuesta inmediata a señales
            SLEEP_SECS=$(( 60 - $(date +%S | sed 's/^0//') ))
            [ "${SLEEP_SECS}" -le 0 ] && SLEEP_SECS=60
            sleep "${SLEEP_SECS}" &
            wait $! || true
        done
        ;;

    scheduler-once)
        unset DB_ROOT_PASSWORD DB_ADMIN_USERNAME DB_ADMIN_PASSWORD
        wait_for_mysql "${DB_USERNAME}" "${DB_PASSWORD}"
        php artisan config:cache --no-interaction
        exec php artisan schedule:run --verbose --no-interaction
        ;;

    migrate)
        wait_for_mysql "${DB_USERNAME}" "${DB_PASSWORD}"
        exec php artisan migrate --force --no-interaction
        ;;

    reverb)
        unset DB_ROOT_PASSWORD DB_ADMIN_USERNAME DB_ADMIN_PASSWORD
        wait_for_mysql "${DB_USERNAME}" "${DB_PASSWORD}"
        php artisan config:cache --no-interaction
        echo "[KIMORA-REVERB] Iniciando servidor WebSocket Laravel Reverb en 0.0.0.0:8080..."
        exec php artisan reverb:start --host=0.0.0.0 --port=8080 --no-interaction
        ;;

    *)
        exec "$@"
        ;;
esac
