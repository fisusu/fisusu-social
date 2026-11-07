#!/usr/bin/env bash
# Creates a Fisusu account (for pilot admins) from inside the running stack. Run on the VM:
#   ./create-account.sh ada@example.com 'a-long-password' Ada Obi +2348012345678
# Share the email and password with the person; they can sign in at /admin straight away.
set -euo pipefail
[ "$#" -ge 4 ] || { echo "Usage: $0 email password first_name last_name [phone]" >&2; exit 2; }
cd "$(dirname "${BASH_SOURCE[0]}")"
docker compose --env-file .env exec -T web node -e '
const [email, password, first, last, phone] = process.argv.slice(1);
fetch(process.env.BACKEND_GRAPHQL_URL, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    query: "mutation($i: SignupInput!) { Signup(input: $i) { account { id email } } }",
    variables: { i: { email, password, first_name: first, last_name: last, ...(phone ? { phone_number: phone } : {}) } },
  }),
}).then((r) => r.json()).then((j) => {
  if (j.errors) { const v = j.errors[0].extensions && j.errors[0].extensions.validation; console.error("Not created: " + (v ? Object.values(v).flat().join(" ") : j.errors[0].message)); process.exit(1); }
  console.log("Created " + j.data.Signup.account.email);
}).catch((e) => { console.error("Could not reach the backend: " + e.message); process.exit(1); });
' "$@"
