#!/bin/sh
set -eu
# Keep immutable chunks available to tabs opened before a frontend release.
mkdir -p /srv/retained/assets
cp -an /srv/site/assets/. /srv/retained/assets/
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
