#!/bin/sh
# ==============================================================================
# KIMORA - Script Interno de Restauración Segura de Volcado SQL (.sql / .sql.gz)
# Conserva UTF-8 estricto, genera respaldo previo y aplica migraciones seguras.
# Uso: kimora-restore /ruta/al/respaldo.sql[.gz]
# ==============================================================================
set -eu

cd /var/www/html

DUMP_FILE="${1:-}"
if [ -z "${DUMP_FILE}" ] || [ ! -f "${DUMP_FILE}" ]; then
    echo "[KIMORA-RESTORE] Error: Debes indicar una ruta válida a un archivo .sql o .sql.gz." >&2
    exit 1
fi

ADMIN_USER="${DB_ADMIN_USERNAME:-}"
ADMIN_PASS="${DB_ADMIN_PASSWORD:-}"
if [ -z "${ADMIN_USER}" ] || [ -z "${ADMIN_PASS}" ]; then
    echo "[KIMORA-RESTORE] Error: Se requieren DB_ADMIN_USERNAME y DB_ADMIN_PASSWORD para importar DDL/triggers." >&2
    exit 1
fi

echo "[KIMORA-RESTORE] 1/4 Creando respaldo cifrado preventivo antes de importar..."
php artisan store:database-backup --no-interaction || true

echo "[KIMORA-RESTORE] 2/4 Importando '${DUMP_FILE}' en '${DB_DATABASE}' con codificación utf8mb4..."
case "${DUMP_FILE}" in
    *.sql.gz)
        gzip -dc "${DUMP_FILE}" \
            | sed -E 's/DEFINER[ ]*=[ ]*`[^`]+`@`[^`]+`//g' \
            | MYSQL_PWD="${ADMIN_PASS}" /usr/local/bin/kimora-client \
                --default-character-set=utf8mb4 \
                -h "${DB_HOST:-mysql}" \
                -P "${DB_PORT:-3306}" \
                -u "${ADMIN_USER}" \
                "${DB_DATABASE}"
        ;;
    *.sql)
        sed -E 's/DEFINER[ ]*=[ ]*`[^`]+`@`[^`]+`//g' "${DUMP_FILE}" \
            | MYSQL_PWD="${ADMIN_PASS}" /usr/local/bin/kimora-client \
                --default-character-set=utf8mb4 \
                -h "${DB_HOST:-mysql}" \
                -P "${DB_PORT:-3306}" \
                -u "${ADMIN_USER}" \
                "${DB_DATABASE}"
        ;;
    *)
        echo "[KIMORA-RESTORE] Formato no soportado. Usa .sql o .sql.gz." >&2
        exit 1
        ;;
esac

echo "[KIMORA-RESTORE] 3/4 Aplicando migraciones incrementales pendientes..."
DB_USERNAME="${ADMIN_USER}" DB_PASSWORD="${ADMIN_PASS}" \
    php artisan migrate --force --no-interaction

echo "[KIMORA-RESTORE] 4/4 Limpiando y regenerando cachés..."
php artisan cache:clear --no-interaction || true
php artisan config:cache --no-interaction
php artisan route:cache --no-interaction
php artisan view:cache --no-interaction

echo "[KIMORA-RESTORE] Restauración completada satisfactoriamente."
