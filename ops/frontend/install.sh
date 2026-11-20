#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ "$(id -u)" != 0 ]]; then
  echo 'Run with sudo on the DEV server.' >&2
  exit 2
fi
if [[ "$#" != 1 || ! "$1" =~ ^ghcr\.io/drebinui/mtms-frontend@sha256:[a-f0-9]{64}$ ]]; then
  echo 'Usage: sudo bash install.sh ghcr.io/drebinui/mtms-frontend@sha256:DIGEST' >&2
  exit 2
fi
requested_image="$1"
deploy_dir="${MTMS_FRONTEND_DEPLOY_DIR:-/opt/mtms-dev}"
backup_root="${MTMS_FRONTEND_BACKUP_ROOT:-/var/backups/mtms-dev}"
package_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$deploy_dir"
for file in .env.dev compose.dev.yaml compose.https.yaml Caddyfile; do
  test -s "$file" || { echo "Required DEV file is missing: $file" >&2; exit 1; }
done
for file in compose.frontend.yaml Caddyfile.edge; do
  test -s "$package_dir/$file" || { echo "Required release file is missing: $file" >&2; exit 1; }
done
exec 9>.deploy.lock
flock -n 9 || { echo 'Another DEV deployment is running.' >&2; exit 1; }

read_setting() {
  awk -v name="$2" '
    index($0, name "=") == 1 { count++; value=substr($0, length(name)+2); }
    END { if (count != 1) exit 1; print value; }
  ' "$1"
}
backend_image="$(read_setting .env.dev BACKEND_IMAGE)"
api_domain="$(read_setting .env.dev DEV_API_DOMAIN)"
app_domain='dev.mtmls.online'
if [[ ! "$backend_image" =~ ^ghcr\.io/drebinui/mtml-backend@sha256:[a-f0-9]{64}$ || ! "$api_domain" =~ ^[a-z0-9.-]+$ ]]; then
  echo 'Expected a pinned backend digest and an unquoted DEV_API_DOMAIN in .env.dev.' >&2
  exit 1
fi
base_dc() {
  docker compose --env-file .env.dev -f compose.dev.yaml -f compose.https.yaml "$@"
}
frontend_dc() {
  docker compose --env-file .env.dev --env-file frontend/.env.frontend \
    -f compose.dev.yaml -f compose.https.yaml -f frontend/compose.frontend.yaml "$@"
}
base_dc config --quiet
backend_id="$(base_dc ps -q backend)"
caddy_id="$(base_dc ps -q caddy)"
test -n "$backend_id" && test -n "$caddy_id" || { echo 'Backend and Caddy must already be running.' >&2; exit 1; }
if [[ "$(docker inspect --format '{{.Image}}' "$backend_id")" != "$(docker image inspect --format '{{.Id}}' "$backend_image")" ]]; then
  echo 'The running backend does not match BACKEND_IMAGE. Reconcile it before deployment.' >&2
  exit 1
fi
base_dc exec -T backend node -e \
  "fetch('http://127.0.0.1:3000/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

echo 'Downloading the checked frontend image.'
docker pull "$requested_image"
release_json="$(docker run --rm --network none --read-only --cap-drop ALL --entrypoint cat "$requested_image" /srv/site/release.json)"
required_backend="$(printf '%s' "$release_json" | docker run --rm -i --network none --read-only --entrypoint node "$backend_image" \
  -pe 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).backendRevision')"
actual_backend="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$backend_image")"
if [[ ! "$required_backend" =~ ^[a-f0-9]{40}$ || "$required_backend" != "$actual_backend" ]]; then
  echo 'Frontend/backend source revisions are not the tested pair. No deployment files were changed.' >&2
  exit 1
fi

mkdir -p "$backup_root"
chmod 700 "$backup_root"
backup_dir="$(mktemp -d "$backup_root/frontend-$(date -u +%Y%m%dT%H%M%SZ).XXXXXX")"
cp .env.dev compose.dev.yaml compose.https.yaml Caddyfile "$backup_dir/"
previous_frontend=0
if [[ -s frontend/.env.frontend && -s frontend/compose.frontend.yaml ]]; then
  previous_frontend=1
  mkdir "$backup_dir/frontend"
  cp frontend/.env.frontend frontend/compose.frontend.yaml "$backup_dir/frontend/"
fi
printf '%s\n' "$requested_image" > "$backup_dir/requested-image.txt"
printf '%s\n' "$backend_image" > "$backup_dir/compatible-backend-image.txt"
printf '%s\n' "$release_json" > "$backup_dir/release.json"
sed "s/{\$DEV_APP_DOMAIN}/$app_domain/" "$package_dir/Caddyfile.edge" > "$backup_dir/requested.Caddyfile"
caddy_image="$(docker inspect --format '{{.Image}}' "$caddy_id")"
docker run --rm --network none --env "DEV_API_DOMAIN=$api_domain" \
  --mount "type=bind,src=$backup_dir/requested.Caddyfile,dst=/etc/caddy/Caddyfile,readonly" \
  "$caddy_image" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

changed=0
rollback() {
  status=$?
  trap - EXIT
  if [[ "$status" != 0 && "$changed" == 1 ]]; then
    echo 'Frontend deployment failed; restoring the previous frontend and proxy configuration.' >&2
    if [[ "$previous_frontend" == 1 ]]; then
      cp "$backup_dir/frontend/.env.frontend" frontend/.env.frontend
      cp "$backup_dir/frontend/compose.frontend.yaml" frontend/compose.frontend.yaml
      frontend_dc up -d --no-deps --wait --wait-timeout 120 frontend || echo 'Previous frontend needs manual recovery.' >&2
    else
      frontend_dc rm --stop --force frontend || echo 'New frontend container needs manual cleanup.' >&2
      rm -f frontend/.env.frontend frontend/compose.frontend.yaml
    fi
    # Retain the mounted inode so a reload sees the restored file.
    cat "$backup_dir/Caddyfile" > Caddyfile
    base_dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile \
      || echo 'Caddy needs manual recovery using the saved configuration.' >&2
    echo "Private recovery files: $backup_dir" >&2
  fi
  exit "$status"
}
trap rollback EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

changed=1
mkdir -p frontend
install -m 644 "$package_dir/compose.frontend.yaml" frontend/compose.frontend.yaml
cat > frontend/.env.frontend <<EOF
DEV_APP_DOMAIN=$app_domain
FRONTEND_IMAGE=$requested_image
COMPATIBLE_BACKEND_IMAGE=$backend_image
EOF
chmod 600 frontend/.env.frontend
frontend_dc config --quiet
frontend_dc up -d --no-deps --wait --wait-timeout 120 frontend
cat "$backup_dir/requested.Caddyfile" > Caddyfile
base_dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile

ready=0
for _ in {1..30}; do
  if curl --fail --silent --max-time 5 "https://$app_domain/healthz" > /dev/null; then
    ready=1
    break
  fi
  sleep 2
done
test "$ready" == 1 || { echo 'Public HTTPS frontend did not become ready.' >&2; exit 1; }
curl --fail --silent --show-error --max-time 10 "https://$api_domain/ready" > /dev/null
changed=0
touch "$backup_dir/deployment-complete"
printf 'DEV frontend deployed: %s\n' "$requested_image"
printf 'Compatible backend: %s\n' "$backend_image"
printf 'Frontend URL: https://%s\n' "$app_domain"
printf 'Private configuration backup: %s\n' "$backup_dir"
