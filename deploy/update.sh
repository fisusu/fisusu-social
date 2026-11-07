#!/usr/bin/env bash
# Pulls the latest code for both repositories, rebuilds, and checks the site answers.
# If it does not, goes back to the previous version. Run on the VM as the "fisusu" user:
#   /opt/fisusu/fisusu-social/deploy/update.sh
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
SOCIAL=".."; BACKEND="${BACKEND_DIR:-../../backend}"
compose() { docker compose --env-file .env "$@"; }
domain="$(grep '^DOMAIN_WEB=' .env | cut -d= -f2)"

prev_social="$(git -C "$SOCIAL" rev-parse HEAD)"; prev_backend="$(git -C "$BACKEND" rev-parse HEAD)"
git -C "$SOCIAL" pull --ff-only
git -C "$BACKEND" pull --ff-only

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS -m 5 -o /dev/null "https://$domain/" && compose exec -T api php artisan --version >/dev/null 2>&1; then return 0; fi
    sleep 5
  done
  return 1
}

compose up -d --build --remove-orphans
if healthy; then
  docker image prune -f >/dev/null
  echo "Updated and healthy: social $(git -C "$SOCIAL" rev-parse --short HEAD), backend $(git -C "$BACKEND" rev-parse --short HEAD)"
  exit 0
fi

echo "The site did not come back healthy. Going back to the previous version…" >&2
compose logs --tail 40 web api bot >&2 || true
git -C "$SOCIAL" checkout -q "$prev_social"; git -C "$BACKEND" checkout -q "$prev_backend"
compose up -d --build --remove-orphans
echo "Rolled back to social ${prev_social:0:7}, backend ${prev_backend:0:7}. Fix the problem on main, then run this again." >&2
exit 1
