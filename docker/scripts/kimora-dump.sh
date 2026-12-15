#!/bin/sh
# Wrapper oficial MySQL 8.0 mysqldump para red interna aislada Docker
set -eu
case "${1:-}" in
    --defaults-extra-file=*)
        CRED_FILE="${1#--defaults-extra-file=}"
        if [ -w "${CRED_FILE}" ]; then
            sed -i '/^ssl-/d' "${CRED_FILE}"
        fi
        shift
        exec /usr/local/bin/mysqldump "--defaults-file=${CRED_FILE}" --default-character-set=utf8mb4 --ssl-mode=PREFERRED --no-tablespaces "$@"
        ;;
    --defaults-file=*)
        CRED_FILE="${1#--defaults-file=}"
        if [ -w "${CRED_FILE}" ]; then
            sed -i '/^ssl-/d' "${CRED_FILE}"
        fi
        shift
        exec /usr/local/bin/mysqldump "--defaults-file=${CRED_FILE}" --default-character-set=utf8mb4 --ssl-mode=PREFERRED --no-tablespaces "$@"
        ;;
    *)
        exec /usr/local/bin/mysqldump --no-defaults --default-character-set=utf8mb4 --ssl-mode=PREFERRED --no-tablespaces "$@"
        ;;
esac
