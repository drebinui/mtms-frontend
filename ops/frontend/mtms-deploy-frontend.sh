#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ "$(id -u)" != 0 ]]; then
  echo 'Run with sudo on the DEV server.' >&2
  exit 2
fi
if [[ "$#" != 0 ]]; then
  echo 'Usage: sudo mtms-deploy-frontend' >&2
  exit 2
fi

deploy_dir="${MTMS_FRONTEND_DEPLOY_DIR:-/opt/mtms-dev}"
package_dir="${MTMS_FRONTEND_PACKAGE_DIR:-/usr/local/lib/mtms-frontend}"
for file in install.sh compose.frontend.yaml Caddyfile.edge; do
  test -s "$package_dir/$file" || {
    echo 'Frontend deployment tools are missing. Run setup-command.sh first.' >&2
    exit 1
  }
done
cd "$deploy_dir"
backend_image="$(awk '
  index($0, "BACKEND_IMAGE=") == 1 { count++; value=substr($0, 15); }
  END { if (count != 1) exit 1; print value; }
' .env.dev)" || { echo 'Expected exactly one BACKEND_IMAGE entry in .env.dev.' >&2; exit 1; }
if [[ ! "$backend_image" =~ ^ghcr\.io/drebinui/mtml-backend@sha256:[a-f0-9]{64}$ ]]; then
  echo 'BACKEND_IMAGE must contain an unquoted GHCR digest reference.' >&2
  exit 1
fi

echo 'Finding the latest checked frontend DEV image.'
# Resolve the channel once. Node comes from the installed backend image and runs
# without network access or mounted files; the server needs no Node/jq installation.
digest="$(docker buildx imagetools inspect --format '{{json .Manifest}}' ghcr.io/drebinui/mtms-frontend:dev \
  | docker run --rm -i --network none --read-only --pull never --entrypoint node "$backend_image" \
      -pe 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).digest')" || {
  echo 'Could not read the frontend DEV channel. Check GHCR access and successful CI publication.' >&2
  exit 1
}
if [[ ! "$digest" =~ ^sha256:[a-f0-9]{64}$ ]]; then
  echo 'Could not resolve the frontend DEV digest. Wait for successful CI publication.' >&2
  exit 1
fi

# The installer owns the shared deployment lock, compatibility checks and rollback.
# It rereads the current backend under that lock, including after a concurrent update.
exec bash "$package_dir/install.sh" "ghcr.io/drebinui/mtms-frontend@$digest"
