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

cat <<MSG
This will create, in project "$PROJECT" ($ZONE):
  - a reserved static IP         fisusu-ip
  - firewall: web 80/443 open to the world; SSH only through Google's IAP tunnel
  - a $MACHINE VM with a ${DISK_GB} GB disk running Ubuntu 24.04, named $VM
  - a daily disk snapshot kept for 14 days
It costs roughly 60 to 70 USD a month. Nothing else in the project is touched.
MSG
if [ "${DRY_RUN:-0}" != "1" ]; then
  read -r -p "Continue? [y/N] " ok
  [ "$ok" = "y" ] || { echo "Cancelled."; exit 1; }
fi

run gcloud services enable compute.googleapis.com --project "$PROJECT"

run gcloud compute addresses create fisusu-ip --project "$PROJECT" --region "$REGION"

run gcloud compute firewall-rules create fisusu-web --project "$PROJECT" \
  --allow tcp:80,tcp:443,udp:443 --target-tags fisusu --description "Fisusu web traffic"
run gcloud compute firewall-rules create fisusu-iap-ssh --project "$PROJECT" \
  --allow tcp:22 --source-ranges 35.235.240.0/20 --target-tags fisusu --description "SSH through IAP only"

run gcloud compute resource-policies create snapshot-schedule fisusu-daily --project "$PROJECT" \
  --region "$REGION" --daily-schedule --start-time 02:00 --max-retention-days 14

run gcloud compute instances create "$VM" --project "$PROJECT" --zone "$ZONE" \
  --machine-type "$MACHINE" --image-family ubuntu-2404-lts-amd64 --image-project ubuntu-os-cloud \
  --boot-disk-size "${DISK_GB}GB" --boot-disk-type pd-balanced \
  --address fisusu-ip --tags fisusu \
  --shielded-secure-boot --shielded-vtpm --shielded-integrity-monitoring \
  --scopes cloud-platform \
  --metadata-from-file startup-script="$HERE/vm-startup.sh"

run gcloud compute disks add-resource-policies "$VM" --project "$PROJECT" --zone "$ZONE" --resource-policies fisusu-daily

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
