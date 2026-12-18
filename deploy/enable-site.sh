#!/usr/bin/env bash
# Jalankan sebagai pemilik proyek. Hanya konfigurasi situs ini yang menggunakan sudo.
set -euo pipefail
cd /home/klyrosai/apps/aceng
site=$(sed -n 's|^WEB_ORIGIN=https://||p' .env)
port=$(sed -n 's/^WEB_PORT=//p' .env)
[[ $site =~ ^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$ ]] || exit 2
[[ $port =~ ^[1-9][0-9]{3,4}$ ]] && ((port >= 1024 && port <= 65535)) || exit 2
curl -fsS --max-time 5 "http://127.0.0.1:$port/api/health" | grep -q '"ok":true'
available=/etc/nginx/sites-available/aceng
enabled=/etc/nginx/sites-enabled/aceng
acme=/var/lib/letsencrypt/aceng
cert=/etc/letsencrypt/live/$site
marker="# aceng managed site $site"
printf 'Aktifkan %s melalui 127.0.0.1:%s. Masukkan sandi sudo VPS di terminal ini.\n' "$site" "$port"
sudo -v
sudo nginx -t
if [[ -e $available || -L $available || -L $enabled || -e $enabled ]]; then
  [[ -f $available && ! -L $available && $(head -1 "$available") = "$marker" && $(readlink "$enabled") = "$available" ]] || { echo 'Konfigurasi aceng sudah ada dan berbeda. Dihentikan.'; exit 1; }
else
  config=$(sudo nginx -T 2>/dev/null)
  if grep -E '^[[:space:]]*server_name ' <<< "$config" | grep -Fi "$site" >/dev/null ||
     grep -E "(localhost|127[.]0[.]0[.]1):$port([^0-9]|$)" <<< "$config" >/dev/null; then
    echo 'Domain atau upstream sudah digunakan. Dihentikan.'
    exit 1
  fi
  unset config
fi
umask 077
mkdir -p backups
stage=$(mktemp -d "$PWD/backups/nginx-XXXXXXXX")
sudo install -d -m 755 "$acme/.well-known/acme-challenge"
cat > "$stage/http" <<EOF
$marker
server {
    listen 80;
    listen [::]:80;
    server_name $site;
    location ^~ /.well-known/acme-challenge/ { root $acme; }
    location / { return 301 https://$site\$request_uri; }
}
EOF
activate() {
  local next=$1 previous="$stage/$1.previous"
  if [[ -f $available ]]; then cp "$available" "$previous"; fi
  sudo install -m 0644 "$stage/$next" "$available"
  if [[ ! -L $enabled ]]; then sudo ln -s "$available" "$enabled"; fi
  if ! sudo nginx -t || ! sudo systemctl reload nginx; then
    if [[ -f $previous ]]; then
      sudo install -m 0644 "$previous" "$available"
    elif [[ $(readlink "$enabled") = "$available" ]]; then
      sudo unlink "$enabled"
      sudo mv "$available" "$stage/rejected"
    fi
    echo 'Konfigurasi baru ditolak dan konfigurasi awal dipulihkan.'
    exit 1
  fi
}
if ! sudo test -f "$cert/fullchain.pem"; then
  activate http
  token=$(openssl rand -hex 16)
  probe="$acme/.well-known/acme-challenge/$token"
  printf '%s' "$token" | sudo tee "$probe" >/dev/null
  sudo chmod 0644 "$probe"
  response=$(curl -fsS --retry 3 --retry-all-errors --retry-delay 2 --max-time 12 "http://$site/.well-known/acme-challenge/$token" || :)
  sudo unlink "$probe"
  [[ $response = "$token" ]] || { echo 'Validasi HTTP melalui DNS gagal. Periksa Cloudflare.'; exit 1; }
  sudo certbot certonly --non-interactive --webroot -w "$acme" --cert-name "$site" -d "$site" \
    --deploy-hook 'nginx -t && systemctl reload nginx'
fi
sudo openssl x509 -in "$cert/fullchain.pem" -noout -checkhost "$site"
cp "$stage/http" "$stage/https"
cat >> "$stage/https" <<EOF
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name $site;
    ssl_certificate $cert/fullchain.pem;
    ssl_certificate_key $cert/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    client_max_body_size 3m;
    location ^~ /.well-known/acme-challenge/ { root $acme; }
    location / {
        proxy_pass http://127.0.0.1:$port;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
activate https
curl -fsS --retry 3 --retry-all-errors --retry-delay 2 --max-time 12 --resolve "$site:443:127.0.0.1" "https://$site/api/health"
echo
echo "Nginx dan HTTPS aktif di https://$site"
