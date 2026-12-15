#!/bin/sh
# Wrapper oficial MySQL 8.0 client para red interna aislada Docker
set -eu
case "${1:-}" in
    --defaults-extra-file=*)
        CRED_FILE="${1#--defaults-extra-file=}"
        if [ -w "${CRED_FILE}" ]; then
            sed -i '/^ssl-/d' "${CRED_FILE}"
        fi
        shift
        exec /usr/local/bin/mysql "--defaults-file=${CRED_FILE}" --default-character-set=utf8mb4 --ssl-mode=PREFERRED "$@"
        ;;
    --defaults-file=*)
        CRED_FILE="${1#--defaults-file=}"
        if [ -w "${CRED_FILE}" ]; then
            sed -i '/^ssl-/d' "${CRED_FILE}"
        fi
        shift
        exec /usr/local/bin/mysql "--defaults-file=${CRED_FILE}" --default-character-set=utf8mb4 --ssl-mode=PREFERRED "$@"
        ;;
    *)
        exec /usr/local/bin/mysql --no-defaults --default-character-set=utf8mb4 --ssl-mode=PREFERRED "$@"
        ;;
esac
