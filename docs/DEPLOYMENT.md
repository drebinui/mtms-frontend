# Frontend DEV deployment

The frontend runs beside the existing backend on the Hetzner DEV server. Caddy serves
`https://dev.mtmls.online`, forwards `/api/*` and `/socket.io/*` to the unchanged backend
and sends other requests to the frontend container. `api.dev.mtmls.online` retains its
existing direct API routing. Browser API and socket URLs stay relative to the application
origin, preserving the backend's Host/Origin and cookie rules.

This procedure is for DEV only. It installs no database migrations and does not restart
the backend, PostgreSQL or Redis. Use the backend's existing deployment procedure for
backend releases. The frontend image targets the existing server's `linux/amd64` platform.

## Release prerequisites

1. `dev.mtmls.online` and `api.dev.mtmls.online` resolve to the server; TCP 80/443 reach
   its existing Caddy. Caddy obtains and renews the public certificate automatically.
2. Required frontend CI checks pass and the publication summary provides an immutable
   image digest. Full browser E2E is optional and runs through manual dispatch; see [CI](CI.md).
3. Root Docker can pull the private frontend package from GHCR. Its registry read
   credential belongs on the server, not in the deployment bundle or frontend image.
4. `/opt/mtms-dev` contains `.env.dev`, `compose.dev.yaml`, `compose.https.yaml` and
   `Caddyfile`. The backend and Caddy are already running and backend readiness passes.
5. The backend digest in `.env.dev` identifies the running image and its OCI source
   revision matches the frontend's tested backend revision in `/release.json`.

The current backend installation uses a dedicated `proxy` network and trusts only the
existing Caddy address. The overlay attaches frontend to that same network without
changing its subnet, trusted proxy IP or backend configuration.

## Install the server command once

The server command resolves the successfully published `:dev` channel once to an
immutable digest and passes that reference to the existing installer. Root Docker
must have private GHCR read access and the Buildx plugin. The command uses Node from
the already installed backend image for JSON parsing; no host Node.js or jq is needed.

From the frontend checkout on the Mac:

```bash
ssh -i ~/.ssh/basic_ed25519 andrei@2.29.195.177 \
  'mkdir -p /opt/mtms-dev/releases/frontend-command'
scp -i ~/.ssh/basic_ed25519 ops/frontend/setup-command.sh \
  ops/frontend/mtms-deploy-frontend.sh ops/frontend/install.sh \
  ops/frontend/compose.frontend.yaml ops/frontend/Caddyfile.edge \
  andrei@2.29.195.177:/opt/mtms-dev/releases/frontend-command/
ssh -t -i ~/.ssh/basic_ed25519 andrei@2.29.195.177 \
  'sudo bash /opt/mtms-dev/releases/frontend-command/setup-command.sh'
```

Setup installs root-owned deployment tools in `/usr/local/lib/mtms-frontend` and the
command in `/usr/local/sbin/mtms-deploy-frontend`. It does not deploy an application.
After CI publishes a checked image, run on the server:

```bash
sudo mtms-deploy-frontend
```

The command takes no arguments. A registry failure or invalid digest stops before
deployment changes. The installer rereads the current backend under the shared lock,
checks compatibility, saves configuration and applies the pinned frontend with the
existing rollback behavior. A later tag update cannot change the selected image.
Backend/database services are not restarted or migrated. Updating the deployment
scripts or proxy templates themselves requires repeating setup with the reviewed
files; pulling an application image does not replace those root-owned tools.

## Install a specific digest or roll back

From the frontend checkout, copy the reviewed scripts/configuration into a release
directory owned by the SSH operator. Replace `RELEASE` with the source commit and
`DIGEST` with the successful CI summary's digest:

```bash
ssh -i ~/.ssh/basic_ed25519 andrei@2.29.195.177 \
  'mkdir -p /opt/mtms-dev/releases/frontend-RELEASE'
scp -i ~/.ssh/basic_ed25519 ops/frontend/install.sh \
  ops/frontend/compose.frontend.yaml ops/frontend/Caddyfile.edge \
  andrei@2.29.195.177:/opt/mtms-dev/releases/frontend-RELEASE/
ssh -t -i ~/.ssh/basic_ed25519 andrei@2.29.195.177 \
  'sudo bash /opt/mtms-dev/releases/frontend-RELEASE/install.sh ghcr.io/drebinui/mtms-frontend@sha256:DIGEST'
```

The last command requests sudo authentication in the operator's terminal. The script
requires a digest, takes the same `.deploy.lock` as the backend updater and checks the
running backend before making changes. It pulls the frontend, verifies the source
revision pair and validates the new proxy configuration with the installed Caddy image.

Before changing files it creates a mode-700 backup directory under
`/var/backups/mtms-dev/frontend-*`. This includes the existing Caddyfile, backend Compose
files and `.env.dev`, previous frontend settings/overlay when present, requested release
metadata and the compatible backend digest. These backups contain secrets and stay private
on the server. Database data is unchanged by this installer; retain the existing database
backup procedure independently.

The installer writes `frontend/.env.frontend` and `frontend/compose.frontend.yaml`, starts
only frontend, then reloads Caddy through its existing admin endpoint. It writes the
existing Caddyfile inode so its bind mount sees the update. The frontend hostname is
rendered literally; existing two-file backend commands therefore need no new Caddy
environment variable. Public HTTPS frontend health and the retained API readiness must
pass before the installer marks the release complete.

If application startup, proxy reload or public health fails, the installer restores the
previous frontend settings and Caddyfile. On a failed first installation it removes only
the new frontend service. It never removes the asset volume or performs a database restore.
Recovery errors name the private backup directory for operator inspection.

## Complete Compose view

On the server, use all three files when managing the frontend or inspecting the whole
stack. Avoid printing expanded Compose configuration because it contains backend secrets:

```bash
cd /opt/mtms-dev
dc_frontend() {
  sudo docker compose --env-file .env.dev --env-file frontend/.env.frontend \
    -f compose.dev.yaml -f compose.https.yaml -f frontend/compose.frontend.yaml "$@"
}
dc_frontend config --quiet
dc_frontend ps
dc_frontend logs --tail 50 frontend
```

The backend's existing `sudo mtms-deploy` remains a backend-only update. Its backup
exporter covers the original backend configuration; preserve the additional frontend
settings and overlay with the companion backup below. Recheck version pairing before
changing either application image.

## Backup and rollback

The installer keeps a before-state for every attempted release. Between releases, add
the frontend configuration to operational backups using the following server-side
command, alongside the existing database export:

```bash
sudo bash -c '
  set -euo pipefail
  umask 077
  cd /opt/mtms-dev
  exec 9>.deploy.lock
  flock -n 9
  backup_dir=$(mktemp -d /var/backups/mtms-dev/frontend-config-XXXXXX)
  tar -cf "$backup_dir/configuration.tar" .env.dev compose.dev.yaml \
    compose.https.yaml Caddyfile frontend/.env.frontend frontend/compose.frontend.yaml
  tar -tf "$backup_dir/configuration.tar" > /dev/null
  printf "Private frontend backup: %s\n" "$backup_dir"
'
```

For a frontend-only rollback, run the reviewed installer with the previous immutable
frontend digest while its compatible backend remains installed. The script makes
another backup and verifies compatibility again. If backend compatibility changed,
coordinate both application versions using the recorded pair; do not restore a database
or assume an older backend image is safe against a newer schema.

For failed first-installation recovery, use the saved original Caddyfile and reload
Caddy; remove only the frontend service if needed. Preserve backend settings and all
database/cache volumes. The installer reports any rollback step that needs manual work.

## Static assets and open tabs

The image runs Caddy on internal port 8080 as UID/GID 10001 with a read-only root,
dropped capabilities and no host-published frontend port. Only the existing edge
publishes 80/443. HTML and release metadata require revalidation; hashed assets use
one-year immutable caching only on successful responses. Missing assets return 404
instead of `index.html`, and API/socket requests never enter the SPA fallback.

The `frontend_assets` volume retains content-addressed chunks from each started image.
New HTML comes from the current image while old tabs can still fetch previous chunks.
Releases and rollbacks preserve this volume. DEV retention is manual: no deployment
prunes it. Monitor its size; any later cleanup policy must account for active old tabs
and retained rollback releases.

## Acceptance and diagnostics

After installation, verify without disabling certificate validation:

```bash
curl --fail https://dev.mtmls.online/healthz
curl --fail https://dev.mtmls.online/release.json
curl --fail https://api.dev.mtmls.online/ready
curl -I https://dev.mtmls.online/shipments
curl -I https://dev.mtmls.online/assets/does-not-exist.js
curl -i https://dev.mtmls.online/api/v1/does-not-exist
```

Expect health 200, version pairing, an HTML deep link, missing JS 404 and a JSON API 404.
Then perform the dedicated DEV browser pilot: sign in/create a test company, reload,
check roles and shipment operations, confirm a live shipment subscription, return to
a hidden tab and sign out. Refresh cookies must be Secure, HttpOnly and SameSite=Strict
with the backend path. Inspect auth without recording tokens or passwords.

The full destructive-fixture Playwright suite belongs only to its isolated LOCAL/CI
backend. DEV acceptance uses normal API/UI actions in dedicated pilot organizations;
it never applies fixture migrations or deletes shared DEV data.

From the frontend checkout, run the public HTTPS/browser delivery check with
`PLAYWRIGHT_BROWSERS_PATH=0 node scripts/dev-smoke.mjs`. Add `--create-pilot` for the
explicit company pilot. That mode creates two dedicated companies, two additional
staff/customer accounts, private references and a shipment with a ROAD leg through
normal API/UI operations. It verifies multi-tab restoration, Secure cookies, role and
tenant boundaries, live updates, lifecycle completion and logout. The test records
remain identifiable by their `DEV acceptance`/`DEV boundary` names and generated IDs.
Passwords/tokens are generated in memory and are not logged or persisted. The script
uses the normal public certificate chain and is fixed to the DEV hostname.

For 502s, check backend readiness, frontend container health and shared `proxy` network.
For failed sockets, check the `/socket.io` route before the SPA, Host/Origin preservation
and polling/WebSocket upgrades. For failed TLS, check DNS and port 80/443 reachability.
For stale UI, compare `/release.json` with the installed digest and verify HTML cache
headers. Keep diagnostics limited to status, request IDs, versions and synthetic data.
