#!/usr/bin/env bash
# Starts the real images (Postgres, backend, web, bot) on a private Docker network and checks the whole chain.
# Runs in Cloud Build (deploy/cloudbuild-smoke.yaml) or on any machine with Docker:
#   REG=europe-west1-docker.pkg.dev/PROJECT/REPO SOC_TAG=latest API_TAG=latest ./deploy/smoke.sh
set -uo pipefail
REG="${REG:?set REG}"; SOC_TAG="${SOC_TAG:-latest}"; API_TAG="${API_TAG:-latest}"
NET=smoke-$$; fail=0; W="${WORKDIR:-$(mktemp -d)}"
pass() { printf '  ok    %s\n' "$1"; }
bad()  { printf '  FAIL  %s\n' "$1"; fail=1; }
check() { # check "<what>" "<expected substring>" "<actual>"
  if [[ "$3" == *"$2"* ]]; then pass "$1"; else bad "$1 (wanted '$2', got '${3:0:160}')"; fi
}
c() { docker run --rm --network "$NET" curlimages/curl:8.10.1 -sS -m 20 "$@"; }
cleanup() { docker rm -f db api web bot >/dev/null 2>&1; docker network rm "$NET" >/dev/null 2>&1; }
trap cleanup EXIT

docker network create "$NET" >/dev/null
docker run -d --name db --network "$NET" -e POSTGRES_DB=fisusu -e POSTGRES_USER=fisusu -e POSTGRES_PASSWORD=smokepw postgres:16-alpine >/dev/null
for _ in $(seq 1 30); do docker exec db pg_isready -U fisusu -d fisusu >/dev/null 2>&1 && break; sleep 2; done

docker run -d --name api --network "$NET" -e PORT=8080 -e APP_ENV=production -e APP_DEBUG=false -e APP_URL=http://localhost \
  -e "APP_KEY=base64:$(head -c 32 /dev/urandom | base64)" -e JWT_ACCESS_SECRET=smoke-access-secret-0123456789abcdef -e JWT_REFRESH_SECRET=smoke-refresh-secret-0123456789abcdef \
  -e SCHEDULER_TOKEN=smoketoken -e DB_CONNECTION=pgsql -e DB_HOST=db -e DB_PORT=5432 -e DB_DATABASE=fisusu -e DB_USERNAME=fisusu -e DB_PASSWORD=smokepw \
  -e WALLET_ENABLED=false -e LOG_CHANNEL=stderr -e CACHE_STORE=file -e SESSION_DRIVER=file -e QUEUE_CONNECTION=sync "$REG/fisusu-api:$API_TAG" >/dev/null
docker run -d --name web --network "$NET" -e DATA_SOURCE=api -e BACKEND_GRAPHQL_URL=http://api:8080/graphql -e ONBOARDING_FILE=/data/onboarding.jsonl "$REG/fisusu-web:$SOC_TAG" >/dev/null
docker run -d --name bot --network "$NET" -e WAHA_URL=http://waha:3000 -e WAHA_API_KEY=k -e WEBHOOK_HMAC_KEY=0123456789abcdef -e BOT_PHONE=2348105334020 "$REG/fisusu-bot:$SOC_TAG" >/dev/null

echo "== backend (waits for migrations on Postgres)"
SIGNUP='{"query":"mutation($i: SignupInput!) { Signup(input: $i) { account { id email } } }","variables":{"i":{"email":"smoke@example.com","password":"smoke-password-1","first_name":"Smoke","last_name":"Test","phone_number":"+2348000000001"}}}'
out=""; for _ in $(seq 1 40); do out="$(c -X POST http://api:8080/graphql -H 'content-type: application/json' -d "$SIGNUP" || true)"; [[ "$out" == *'"email"'* ]] && break; sleep 3; done
check "migrated and signed up on Postgres" '"email":"smoke@example.com"' "$out"
tables="$(docker exec db psql -U fisusu -d fisusu -Atc "select count(*) from information_schema.tables where table_schema='public'")"
check "tables created" "3" "$tables"
col="$(docker exec db psql -U fisusu -d fisusu -Atc "select column_name from information_schema.columns where table_name='savings_groups' and column_name='receive_mode'")"
check "receive_mode migration applied" "receive_mode" "$col"

echo "== web app"
check "landing page" "Run your Ajo on WhatsApp" "$(c http://web:3002/)"
check "admin sign-in page" "Sign in to your group" "$(c http://web:3002/admin/sign-in)"
check "onboarding saves" '"ok":true' "$(c -X POST http://web:3002/api/onboarding -H 'content-type: application/json' -d '{"role":"member","name":"Test User","whatsapp":"+2348012345678","language":"English","consent":true}')"
check "no session, no data" "Unauthenticated" "$(c -X POST http://web:3002/api/gql -H 'content-type: application/json' -d '{"op":"MyGroups"}')"
check "arbitrary queries refused" "Unknown request" "$(c -X POST http://web:3002/api/gql -H 'content-type: application/json' -d '{"query":"{ Me { id } }"}')"

echo "== web to backend to Postgres, signed in"
check "wrong password refused" "did not match" "$(c -X POST http://web:3002/api/auth/login -H 'content-type: application/json' -d '{"identifier":"smoke@example.com","password":"wrong-password"}')"
login="$(c -i -X POST http://web:3002/api/auth/login -H 'content-type: application/json' -d '{"identifier":"smoke@example.com","password":"smoke-password-1"}')"
check "login" '"ok":true' "$login"
# Cookies are carried by hand (the Secure flag rightly stops a client sending them over plain HTTP on this private network).
cookies="$(grep -i '^set-cookie:' <<<"$login")"
check "sign-in cookies are HttpOnly" "httponly" "${cookies,,}"
check "sign-in cookies are Secure" "; secure" "${cookies,,}"
check "sign-in cookies are SameSite=Lax" "samesite=lax" "${cookies,,}"
COOKIE="$(sed -E 's/^[Ss]et-[Cc]ookie: ([^;]+);.*/\1/' <<<"$cookies" | tr -d '\r' | paste -sd';' - | sed 's/;/; /g')"
check "session knows who" "smoke@example.com" "$(c -H "Cookie: $COOKIE" http://web:3002/api/auth/session)"
check "no circle yet" '"MyGroups":[]' "$(c -H "Cookie: $COOKIE" -X POST http://web:3002/api/gql -H 'content-type: application/json' -d '{"op":"MyGroups"}')"
CG='{"op":"CreateGroup","variables":{"input":{"name":"Smoke Circle","category":"friends_family","currency":"NGN","contribution_amount":20000,"contribution_frequency":"weekly","start_date":"2026-12-01","receive_mode":"direct","payment_method":"manual","min_members":3,"max_members":30}}}'
created="$(c -H "Cookie: $COOKIE" -X POST http://web:3002/api/gql -H 'content-type: application/json' -d "$CG")"
check "circle created through the web app" '"receive_mode":"direct"' "$created"
GID="$(sed -n 's/.*"CreateGroup":{"id":"\([^"]*\)".*/\1/p' <<<"$created")"
check "dashboard query" '"name":"Smoke Circle"' "$(c -H "Cookie: $COOKIE" -X POST http://web:3002/api/gql -H 'content-type: application/json' -d "{\"op\":\"Dashboard\",\"variables\":{\"id\":\"$GID\",\"cycle\":1}}")"
check "wallets are off" "Wallets are not available" "$(c -X POST http://api:8080/graphql -H 'content-type: application/json' -d '{"query":"{ __typename }"}' >/dev/null; TOKEN="$(c -X POST http://api:8080/graphql -H 'content-type: application/json' -d '{"query":"mutation { Login(input:{identifier:\"smoke@example.com\",password:\"smoke-password-1\"}) { tokens { access_token } } }"}' | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p')"; c -X POST http://api:8080/graphql -H 'content-type: application/json' -H "authorization: Bearer $TOKEN" -d '{"query":"{ MyWallet { id } }"}')"
check "logout" '"ok":true' "$(c -H "Cookie: $COOKIE" -X POST http://web:3002/api/auth/logout)"

echo "== bot"
check "bot is up (WhatsApp gateway absent, so unhealthy is expected)" '"whatsapp":"UNREACHABLE"' "$(c http://bot:4100/health)"
check "bot refuses unsigned webhooks" "bad signature" "$(c -X POST http://bot:4100/webhook -d '{}')"

if [ "$fail" != 0 ]; then
  echo; echo "== logs"; for n in api web bot; do echo "--- $n"; docker logs --tail 25 "$n" 2>&1; done
fi
exit "$fail"
