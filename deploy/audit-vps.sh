#!/usr/bin/env bash
# Pemeriksaan baca-saja untuk instalasi baru. Tidak menampilkan env container.
set -euo pipefail
export LC_ALL=C
site=${1:?Masukkan nama domain tanpa https}
port=${2:-5173}
[[ $site =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*\.[a-zA-Z]{2,}$ ]] || exit 2
[[ $port =~ ^[1-9][0-9]{3,4}$ ]] && ((port >= 1024 && port <= 65535)) || exit 2
root=/home/klyrosai/apps/aceng
[[ $(id -un) = klyrosai && -d /home/klyrosai/apps ]] || { echo 'Periksa tujuan SSH.'; exit 2; }
printf 'Target %s, port lokal %s, folder %s\n' "$site" "$port" "$root"
df -h /home/klyrosai/apps /var/lib
free -h
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
echo 'Port TCP aktif'
ss -H -ltn | awk '{print $4}' | sort -u
conflict=0
if [[ -e $root || -L $root ]]; then echo 'Folder aceng sudah ada.'; conflict=1; fi
if [[ -n $(docker ps -aq --filter label=com.docker.compose.project=aceng) ||
      -n $(docker volume ls -q --filter name='^aceng_') ||
      -n $(docker network ls -q --filter name='^aceng_') ]]; then
  echo 'Container, volume atau jaringan aceng sudah ada.'
  conflict=1
fi
if [[ -n $(ss -H -ltn "sport = :$port") ]]; then
  echo 'Port sudah dipakai proses yang aktif.'
  conflict=1
fi
ids=$(docker ps -aq)
if [[ -n $ids ]]; then
  # Periksa juga port yang dicadangkan oleh container berhenti.
  bindings=$(docker inspect --format '{{range .HostConfig.PortBindings}}{{range .}}{{println .HostPort}}{{end}}{{end}}' $ids)
  if grep -Fxq "$port" <<< "$bindings"; then
    echo 'Port tercatat di binding Docker.'
    conflict=1
  fi
fi
if ! config=$(sudo -n nginx -T 2>/dev/null); then
  echo 'Konfigurasi Nginx belum dapat diperiksa. Perlu akses sudo untuk nginx -T.'
  exit 3
fi
if awk -v site="$site" -v port="$port" '
  { sub(/#.*/, "") }
  $1=="server_name" { for (i=2;i<=NF;i++) {sub(/;$/,"",$i); if(tolower($i)==tolower(site)) found=1} }
  $0 ~ ("(localhost|127[.]0[.]0[.]1|\\[::1\\]):" port "([^0-9]|$)") {found=1}
  END {exit !found}
' <<< "$config"; then
  echo 'Ada rujukan domain atau port di Nginx. Periksa sebelum menambahkan situs.'
  conflict=1
fi
if [[ -e /etc/nginx/sites-available/aceng || -L /etc/nginx/sites-enabled/aceng ]]; then
  echo 'Nama konfigurasi aceng sudah digunakan.'
  conflict=1
fi
if ((conflict)); then exit 1; fi
echo 'Tidak terdeteksi bentrok pada pemeriksaan awal.'
