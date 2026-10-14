#!/bin/sh
set -e

echo "=== Running database migrations ==="
python manage.py migrate --noinput
python manage.py createcachetable

echo "=== Collecting static files ==="
python manage.py collectstatic --noinput

echo "=== Starting Gunicorn ==="
exec gunicorn BackendMuni.wsgi:application \
    --bind 0.0.0.0:8000 \
    --workers 3 \
    --timeout 120 \
    --access-logfile - \
    --error-logfile -
