#!/usr/bin/env bash
set -euo pipefail

if [[ "$(id -u)" != 0 ]]; then
  echo 'Run with sudo on the DEV server.' >&2
  exit 2
fi
if [[ "$#" != 0 ]]; then
  echo 'Usage: sudo bash setup-command.sh' >&2
  exit 2
fi
package_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
for file in mtms-deploy-frontend.sh install.sh compose.frontend.yaml Caddyfile.edge; do
  test -s "$package_dir/$file" || { echo "Required deployment file is missing: $file" >&2; exit 1; }
done

install -d -o root -g root -m 755 /usr/local/lib/mtms-frontend
if [[ ! -d /usr/local/sbin ]]; then
  install -d -o root -g root -m 755 /usr/local/sbin
fi
install -o root -g root -m 644 "$package_dir/install.sh" \
  "$package_dir/compose.frontend.yaml" "$package_dir/Caddyfile.edge" /usr/local/lib/mtms-frontend/
install -o root -g root -m 750 "$package_dir/mtms-deploy-frontend.sh" /usr/local/sbin/mtms-deploy-frontend
echo 'Installed. Deploy the latest checked DEV image with: sudo mtms-deploy-frontend'
