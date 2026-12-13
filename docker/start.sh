#!/bin/sh
set -eu
cd /var/www/html
if [ -z "${APP_KEY:-}" ]; then
  echo 'APP_KEY is required' >&2
  exit 1
fi
php artisan config:cache
php artisan view:cache
case "${1:-web}" in
  web) exec apache2-foreground ;;
  scheduler) exec php artisan schedule:run --verbose --no-interaction ;;
  migrate) exec php artisan migrate --force --no-interaction ;;
  import) exec php artisan cloud:import-sql --blob="${IMPORT_BLOB:-}" --sha256="${IMPORT_SHA256:-}" --no-interaction ;;
  *) exec "$@" ;;
esac
