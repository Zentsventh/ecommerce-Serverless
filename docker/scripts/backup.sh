#!/bin/sh
# ==============================================================================
# KIMORA - Script Interno de Respaldo Integral (Base de Datos + Storage Público)
# Uso dentro del contenedor: kimora-backup [--portable]
# ==============================================================================
set -eu

cd /var/www/html

MODE="${1:---encrypted}"
TIMESTAMP="$(date '+%Y%m%d-%H%M%S')"
PORTABLE_DIR="/var/www/html/storage/app/private/portable-backups"
mkdir -p "${PORTABLE_DIR}"
chmod 700 "${PORTABLE_DIR}" 2>/dev/null || true

echo "[KIMORA-BACKUP] 1/2 Ejecutando respaldo cifrado nativo de Laravel con verificación de restauración..."
php artisan store:database-backup --verify --no-interaction

if [ "${MODE}" = "--portable" ]; then
    SQL_OUT="${PORTABLE_DIR}/kimora-db-${TIMESTAMP}.sql.gz"
    STORAGE_OUT="${PORTABLE_DIR}/kimora-storage-public-${TIMESTAMP}.tar.gz"

    BACKUP_USER="${DB_BACKUP_USERNAME:-${DB_USERNAME}}"
    BACKUP_PASS="${DB_BACKUP_PASSWORD:-${DB_PASSWORD}}"

    echo "[KIMORA-BACKUP] 2/2 Generando volcado SQL UTF-8 comprimido y archivo de imágenes públicas..."
    MYSQL_PWD="${BACKUP_PASS}" /usr/local/bin/kimora-dump \
        -h "${DB_HOST:-mysql}" \
        -P "${DB_PORT:-3306}" \
        -u "${BACKUP_USER}" \
        --default-character-set=utf8mb4 \
        --single-transaction \
        --quick \
        --routines \
        --triggers \
        --hex-blob \
        "${DB_DATABASE}" \
        | sed -E 's/DEFINER[ ]*=[ ]*`[^`]+`@`[^`]+`//g' \
        | gzip -9 > "${SQL_OUT}"

    chmod 600 "${SQL_OUT}"
    sha256sum "${SQL_OUT}" > "${SQL_OUT}.sha256"

    tar -czf "${STORAGE_OUT}" -C /var/www/html/storage/app public
    chmod 600 "${STORAGE_OUT}"
    sha256sum "${STORAGE_OUT}" > "${STORAGE_OUT}.sha256"

    echo "[KIMORA-BACKUP] Respaldo portable generado:"
    echo "  SQL:     ${SQL_OUT}"
    echo "  Storage: ${STORAGE_OUT}"
fi

echo "[KIMORA-BACKUP] Operación finalizada correctamente."
