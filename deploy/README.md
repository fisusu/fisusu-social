# Deploying Fisusu on one GCP VM

One small virtual machine runs everything. Only ports 80 and 443 are open to the internet.

```
internet ─▶ Caddy (HTTPS) ─▶ web (landing + dashboard) ─▶ api (Laravel) ─▶ db (Postgres)
                                                          bot ◀──▶ waha ◀──▶ WhatsApp
```

`waha` (the WhatsApp gateway) and the database are never exposed. The backend is not published either: only the web app talks to it, over the internal network.

## What you need first

- A GCP project with billing on, and the `gcloud` tool signed in (`gcloud auth login`).
- Control of the `fisusu.social` DNS.
- A **dedicated WhatsApp number** for the bot (a spare SIM). Do not use a personal number: WhatsApp can ban numbers that use unofficial gateways like WAHA.
- Both repositories (`fisusu-social`, `backend`) on GitHub. They are private, so the VM gets a read-only deploy key.

## 1. Create the VM (from your laptop)

```bash
PROJECT=your-gcp-project ./deploy/provision-gcp.sh
```

Add `DRY_RUN=1` to see the commands without running them. It asks before creating anything. Cost is roughly 60 to 70 USD a month (e2-standard-2, 50 GB disk, one IP, snapshots). Change `REGION`, `MACHINE` or `DISK_GB` with environment variables.

## 2. Point DNS

At your DNS provider, create `A` records for `fisusu.social` , `www.fisusu.social` and `app.fisusu.social` (the dashboard) pointing at the IP the script printed. HTTPS certificates are issued automatically once DNS resolves.

## 3. First setup (on the VM)

```bash
gcloud compute scp deploy/bootstrap.sh fisusu-vm:/tmp/ --zone europe-west1-b --tunnel-through-iap
gcloud compute ssh fisusu-vm --zone europe-west1-b --tunnel-through-iap
sudo -iu fisusu bash /tmp/bootstrap.sh
```

The script prints a public key. Add it as a **read-only deploy key** on both GitHub repositories (Settings, Deploy keys), press Enter, and it clones both repos, writes `deploy/.env` with fresh random secrets, and starts everything. Back up `deploy/.env` in a password manager.

Check it: `cd /opt/fisusu/fisusu-social/deploy && docker compose ps`, then open `https://fisusu.social`.

## 4. Create the first admin account

```bash
cd /opt/fisusu/fisusu-social/deploy
./create-account.sh ada@example.com 'a-long-password' Ada Obi +2348012345678
```

Then sign in at `https://app.fisusu.social`. Do this for each pilot admin and send them their details privately.

## 5. Pair the bot's WhatsApp number

The WAHA dashboard is only reachable through an SSH tunnel:

```bash
gcloud compute ssh fisusu-vm --zone europe-west1-b --tunnel-through-iap -- -L 3000:localhost:3000
```

Open `http://localhost:3000/dashboard` (username and password are `WAHA_DASHBOARD_USERNAME` and `WAHA_DASHBOARD_PASSWORD` in `deploy/.env`), start the `default` session, and scan the QR code with WhatsApp on the bot phone (Settings, Linked devices). Then on the VM:

```bash
docker compose exec bot node dist/cli/session.js     # should say the session is WORKING
curl -s localhost:4100/health                         # run inside: docker compose exec bot wget -qO- localhost:4100/health
```

Add the bot number to a WhatsApp group; it introduces itself once.

## Everyday

| Task | Command (on the VM, in `deploy/`) |
| --- | --- |
| Update to the latest code | `./update.sh` (rolls back by itself if the site does not come back) |
| See what is running | `docker compose ps` |
| Logs | `docker compose logs -f --tail 100 web api bot waha` |
| Alerts | `docker compose logs bot api \| grep ALERT` |
| Restart one service | `docker compose restart bot` |
| Update from your laptop | `gcloud compute ssh fisusu-vm --zone europe-west1-b --tunnel-through-iap --command 'sudo -iu fisusu /opt/fisusu/fisusu-social/deploy/update.sh'` |

## Backups

Disk snapshots run daily (kept 14 days). On top of that, install the nightly dump:

```bash
crontab -e     # as the fisusu user, then add:
15 2 * * *  /opt/fisusu/fisusu-social/deploy/backup.sh >> /var/backups/fisusu/backup.log 2>&1
```

It saves the database, the bot's memory, the sign-ups file and the WhatsApp pairing. Set `GCS_BACKUP_BUCKET` to also copy to a bucket. Test a restore once before you rely on it:

```bash
gunzip -c /var/backups/fisusu/db-YYYYMMDD-HHMMSS.sql.gz | docker compose exec -T db psql -U fisusu fisusu
```

## Security notes

- Secrets live only in `deploy/.env` (mode 600, never committed). Rotate one by editing it and running `docker compose up -d`.
- SSH is only possible through Google's IAP tunnel. There is no password login.
- WAHA is an unofficial WhatsApp gateway. It can get the bot number banned. The bot replies to people and does not message first, caps messages per person, and pauses reminders when WhatsApp restricts sending. Keep it that way.
- Pin `WAHA_TAG` in `.env` to a tested version once it works. `latest` can change under you.

## What is not done yet (read before launch)

1. **The bot is not connected to the backend.** It can join a group, hear YES and STOP, and answer HELP, but `/connect`, PAID, RECEIVED and BALANCE reply that they are not available yet. The backend needs a service identity for the bot and endpoints that act for a person identified by phone number.
2. **Not tried with real WhatsApp.** The bot is tested against a fake WAHA that follows its documentation. How group messages name their sender, and whether phone numbers are visible (WhatsApp can hide them behind `@lid` ids), must be confirmed with a real group.
3. **Images were not built here** (no Docker on the build machine). Each Dockerfile step was run separately and the compose file validated, but the first `docker compose up --build` on the VM is the first real build.
4. **Uploads** (profile photos, payment receipts) use a Google Cloud Storage bucket the VM is not set up for. Those uploads will fail until a bucket and credentials are added.
5. **No automatic deploys, monitoring or paging.** Updates are one command; alerts are log lines starting with `ALERT`. Add an uptime check on `https://fisusu.social`.
6. **One VM is one point of failure.** Fine for a pilot. Snapshots and nightly backups are your safety net.
