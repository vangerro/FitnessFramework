#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

docker compose up -d

if docker ps -a --format '{{.Names}}' | grep -qx ff-public; then
  docker start ff-public
else
  docker run -d --name ff-public --restart unless-stopped \
    --add-host=host.docker.internal:host-gateway \
    -p 80:80 -p 443:443 \
    -v ff_caddy_data:/data \
    -v "$ROOT/deploy/Caddyfile.mac:/etc/caddy/Caddyfile:ro" \
    caddy:2-alpine
fi

echo "https://fitness-framework.com"
