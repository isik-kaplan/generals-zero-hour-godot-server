#!/bin/sh
set -e
python manage.py migrate
# The cache's table is no model's, so no migration makes it. Nothing to make while the cache is Redis.
python manage.py createcachetable
python manage.py setup
python manage.py register_game_client
python manage.py collectstatic --noinput
exec uwsgi --ini /coldwake/uwsgi.ini
