#!/usr/bin/env bash
# Pembaruan hanya untuk proyek aceng yang sudah berjalan.
set -euo pipefail
cd /home/klyrosai/apps/aceng
umask 077
mkdir -p backups
exec 9>backups/update.lock
flock -n 9 || { echo 'Deploy lain masih berjalan.'; exit 1; }
[[ $(git branch --show-current) = main ]]
git diff --quiet && git diff --cached --quiet || exit 1
git fetch origin main
if [[ -n ${1:-} && $1 != "$(git rev-parse origin/main)" ]]; then
  echo 'Commit bukan versi terbaru main. Deploy dilewati.'
  exit 0
fi
old=$(git rev-parse HEAD)
dc() { docker compose -p aceng "$@"; }
dc exec -T db pg_isready -U sttc -d sttc
name="backups/$(date -u +%Y%m%dT%H%M%SZ)-$old.dump"
dc exec -T db pg_dump -U sttc -d sttc -Fc > "$name"
dc exec -T db pg_restore -l < "$name" > /dev/null
echo "Cadangan tersimpan di $name"
# Berkas hasil checkout disalin sebagai root di image dan dibaca oleh user node.
umask 022
git merge --ff-only origin/main
dc config --quiet
dc up -d --build --no-deps --wait --wait-timeout 150 web
port=$(sed -n 's/^WEB_PORT=//p' .env)
[[ $port =~ ^[0-9]{4,5}$ ]]
curl -fsS --max-time 10 "http://127.0.0.1:$port/api/health"
dc ps
