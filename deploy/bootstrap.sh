#!/usr/bin/env bash
# First setup, run on the VM as the "fisusu" user:
#   sudo -iu fisusu
#   bash <(curl -fsSL ...)   or copy this file over, then:  ./bootstrap.sh
# It fetches both repositories, writes deploy/.env with fresh secrets, and starts everything.
#   ./bootstrap.sh --env-only     only create deploy/.env (nothing is cloned or started)
set -euo pipefail

ROOT="${ROOT:-/opt/fisusu}"
SOCIAL_REPO="${SOCIAL_REPO:-git@github.com:fisusu/fisusu-social.git}"
BACKEND_REPO="${BACKEND_REPO:-git@github.com:fisusu/backend.git}"
ENV_ONLY=0; [ "${1:-}" = "--env-only" ] && ENV_ONLY=1

secret() { openssl rand -hex "${1:-24}"; }

if [ "$ENV_ONLY" = "0" ]; then
  mkdir -p "$ROOT"; cd "$ROOT"
  if [ ! -f ~/.ssh/id_ed25519 ]; then
    ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519 -C "fisusu-vm" >/dev/null
    echo
    echo "Add this key as a READ-ONLY deploy key on both GitHub repositories (Settings > Deploy keys):"
    echo "  fisusu/fisusu-social  and  fisusu/backend"
    echo; cat ~/.ssh/id_ed25519.pub; echo
    read -r -p "Press Enter once both deploy keys are added… " _
  fi
  ssh-keyscan -t ed25519 github.com >> ~/.ssh/known_hosts 2>/dev/null
  [ -d fisusu-social/.git ] || git clone "$SOCIAL_REPO" fisusu-social
  [ -d backend/.git ] || git clone "$BACKEND_REPO" backend
  cd fisusu-social/deploy
else
  cd "$(dirname "${BASH_SOURCE[0]}")"
fi

if [ -f .env ]; then
  echo ".env already exists, keeping it."
else
  read -r -p "Domain for the site [fisusu.social]: " DOMAIN; DOMAIN="${DOMAIN:-fisusu.social}"
  read -r -p "Email for HTTPS certificates: " EMAIL
  read -r -p "The bot's WhatsApp number, digits with country code [leave empty until the bot has its own number]: " BOTNUM; BOTNUM="${BOTNUM:-0000000000}"
  cp .env.example .env
  chmod 600 .env
  setv() { sed -i "s|^$1=.*|$1=$2|" .env; }
  setv DOMAIN_WEB "$DOMAIN"; setv ACME_EMAIL "$EMAIL"; setv BOT_PHONE "$BOTNUM"
  setv APP_KEY "base64:$(openssl rand -base64 32)"
  setv JWT_ACCESS_SECRET "$(secret 32)"; setv JWT_REFRESH_SECRET "$(secret 32)"; setv SCHEDULER_TOKEN "$(secret 24)"; setv BOT_SERVICE_TOKEN "$(secret 32)"
  setv DB_PASSWORD "$(secret 24)"
  setv WAHA_API_KEY "$(secret 24)"; setv WAHA_DASHBOARD_PASSWORD "$(secret 16)"; setv WEBHOOK_HMAC_KEY "$(secret 32)"
  setv PLATFORM_ADMIN_EMAILS "${EMAIL}"
  echo "Wrote .env with new secrets. Back it up somewhere safe (a password manager): losing it means re-pairing WhatsApp and resetting logins."
fi

[ "$ENV_ONLY" = "1" ] && exit 0
docker compose --env-file .env up -d --build
echo
echo "Started. Check:  docker compose ps"
echo "Next: pair the WhatsApp number, see deploy/README.md 'Pair the bot number'."
