#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

docker stop ff-public >/dev/null 2>&1 || true
docker compose stop

echo "Stopped the app and fitness-framework.com"
