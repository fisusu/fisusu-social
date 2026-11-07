#!/usr/bin/env bash
# Creates the GCP pieces for the single-VM deployment: a static IP, firewall rules, the VM and daily disk snapshots.
# Run it from your own machine after `gcloud auth login`. It changes nothing until you confirm.
#   PROJECT=my-project ./deploy/provision-gcp.sh            # asks first
#   DRY_RUN=1 PROJECT=my-project ./deploy/provision-gcp.sh  # only prints the commands
set -euo pipefail

PROJECT="${PROJECT:?Set PROJECT to your GCP project id}"
REGION="${REGION:-europe-west1}"
ZONE="${ZONE:-${REGION}-b}"
VM="${VM:-fisusu-vm}"
MACHINE="${MACHINE:-e2-standard-2}"
DISK_GB="${DISK_GB:-50}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

run() { if [ "${DRY_RUN:-0}" = "1" ]; then printf '+ %s\n' "$*"; else "$@"; fi; }
# ensure "<what>" <describe command…> -- <create command…>   (skips creation if it already exists, so the script can be re-run)
ensure() {
  local what="$1"; shift; local describe=() create=() seen=0
  for a in "$@"; do if [ "$a" = "--" ]; then seen=1; elif [ $seen = 0 ]; then describe+=("$a"); else create+=("$a"); fi; done
  if [ "${DRY_RUN:-0}" != "1" ] && "${describe[@]}" >/dev/null 2>&1; then echo "= $what already exists"; else run "${create[@]}"; fi
}
NET="${NET:-fisusu-net}"; SUBNET="${SUBNET:-fisusu-subnet}"

cat <<MSG
This will create, in project "$PROJECT" ($ZONE):
  - a reserved static IP         fisusu-ip
  - its own private network ($NET), so the project's default rules (SSH from anywhere, open internal traffic)
    do not apply and nothing else in the project can reach it
  - firewall: web 80/443 open to the world; SSH only through Google's IAP tunnel
  - a $MACHINE VM with a ${DISK_GB} GB disk running Ubuntu 24.04, named $VM
  - a daily disk snapshot kept for 14 days
It costs roughly 60 to 70 USD a month. Nothing else in the project is touched.
MSG
if [ "${DRY_RUN:-0}" != "1" ]; then
  read -r -p "Continue? [y/N] " ok
  [ "$ok" = "y" ] || { echo "Cancelled."; exit 1; }
fi

# Turn on only the Google APIs that are missing, and carry on if this account is not allowed to turn one on.
if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "+ (enable any of compute.googleapis.com iap.googleapis.com that are off)"
else
  enabled="$(gcloud services list --enabled --project "$PROJECT" --format='value(config.name)' 2>/dev/null || true)"
  for api in compute.googleapis.com iap.googleapis.com; do
    if grep -qx "$api" <<<"$enabled"; then echo "= $api is on"
    elif gcloud services enable "$api" --project "$PROJECT" >/dev/null 2>&1; then echo "+ turned on $api"
    else echo "! could not turn on $api: ask a project owner to enable it (SSH through IAP needs iap.googleapis.com)"; fi
  done
fi

ensure "network $NET" gcloud compute networks describe "$NET" --project "$PROJECT" -- \
  gcloud compute networks create "$NET" --project "$PROJECT" --subnet-mode custom
ensure "subnet $SUBNET" gcloud compute networks subnets describe "$SUBNET" --project "$PROJECT" --region "$REGION" -- \
  gcloud compute networks subnets create "$SUBNET" --project "$PROJECT" --region "$REGION" --network "$NET" --range 10.60.0.0/24

ensure "address fisusu-ip" gcloud compute addresses describe fisusu-ip --project "$PROJECT" --region "$REGION" -- \
  gcloud compute addresses create fisusu-ip --project "$PROJECT" --region "$REGION"

ensure "firewall fisusu-web" gcloud compute firewall-rules describe fisusu-web --project "$PROJECT" -- \
  gcloud compute firewall-rules create fisusu-web --project "$PROJECT" --network "$NET" \
  --allow tcp:80,tcp:443,udp:443 --target-tags fisusu --description "Fisusu web traffic"
ensure "firewall fisusu-iap-ssh" gcloud compute firewall-rules describe fisusu-iap-ssh --project "$PROJECT" -- \
  gcloud compute firewall-rules create fisusu-iap-ssh --project "$PROJECT" --network "$NET" \
  --allow tcp:22 --source-ranges 35.235.240.0/20 --target-tags fisusu --description "SSH through IAP only"

ensure "snapshot schedule" gcloud compute resource-policies describe fisusu-daily --project "$PROJECT" --region "$REGION" -- \
  gcloud compute resource-policies create snapshot-schedule fisusu-daily --project "$PROJECT" \
  --region "$REGION" --daily-schedule --start-time 02:00 --max-retention-days 14

ensure "VM $VM" gcloud compute instances describe "$VM" --project "$PROJECT" --zone "$ZONE" -- \
  gcloud compute instances create "$VM" --project "$PROJECT" --zone "$ZONE" \
  --machine-type "$MACHINE" --image-family ubuntu-2404-lts-amd64 --image-project ubuntu-os-cloud \
  --boot-disk-size "${DISK_GB}GB" --boot-disk-type pd-balanced \
  --network "$NET" --subnet "$SUBNET" --address fisusu-ip --tags fisusu \
  --shielded-secure-boot --shielded-vtpm --shielded-integrity-monitoring \
  --scopes cloud-platform \
  --metadata-from-file startup-script="$HERE/vm-startup.sh"

if [ "${DRY_RUN:-0}" != "1" ]; then
  gcloud compute disks add-resource-policies "$VM" --project "$PROJECT" --zone "$ZONE" --resource-policies fisusu-daily 2>/dev/null || echo "= snapshot schedule already attached"
fi

if [ "${DRY_RUN:-0}" != "1" ]; then
  IP="$(gcloud compute addresses describe fisusu-ip --project "$PROJECT" --region "$REGION" --format='value(address)')"
  cat <<MSG

Done. Next:
  1. Point DNS at this address:   fisusu.social  A  $IP    and   www.fisusu.social  A  $IP
  2. Wait about two minutes for the VM to install Docker, then:
       gcloud compute ssh $VM --project $PROJECT --zone $ZONE --tunnel-through-iap
  3. On the VM, follow deploy/README.md from "First setup".
MSG
fi
