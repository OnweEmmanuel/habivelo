#!/bin/sh
set -eu

cd /var/www/html

if [ -z "${APP_KEY:-}" ]; then
  echo "APP_KEY is required in production. Generate one with: php artisan key:generate --show" >&2
  exit 1
fi

# Opt-in only. Prefer running migrations as a one-off deploy step to avoid
# concurrent migrate races across multiple instances.
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "RUN_MIGRATIONS=true — running php artisan migrate --force"
  php artisan migrate --force --no-interaction
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache

PORT="${PORT:-8000}"
exec php artisan serve --host=0.0.0.0 --port="${PORT}"
