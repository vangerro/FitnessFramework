# Production deployment (MVP)

Single-server deployment with Docker Compose, Caddy (automatic HTTPS), PostgreSQL, FastAPI, and Next.js.

## Prerequisites

- Linux VPS (2 vCPU / 2–4 GB RAM recommended)
- Docker Engine and Docker Compose plugin
- DNS A record pointing your domain to the server

## Setup

1. Clone the repository on the server.

2. Copy environment template and set secrets:

   ```bash
   cp .env.example .env
   ```

   Edit `.env`:

   | Variable | Description |
   |----------|-------------|
   | `POSTGRES_USER` | Database user |
   | `POSTGRES_PASSWORD` | Strong random password |
   | `POSTGRES_DB` | Database name |
   | `SECRET_KEY` | Generate with `openssl rand -hex 32` |
   | `DOMAIN` | Public hostname (e.g. `app.example.com`) |

3. Build and start production stack:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

4. Verify:

   - `https://YOUR_DOMAIN` loads the app
   - `https://YOUR_DOMAIN/api/health` returns `{"status":"ok"}`

5. Register your first user via the UI.

## Updates

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Migrations run automatically on backend container start (`alembic upgrade head`).

## Backups

Create a backup directory on the host:

```bash
sudo mkdir -p /backups
```

Add a daily cron job (`crontab -e`):

```cron
0 3 * * * docker exec fitnessframework_db pg_dump -U YOUR_POSTGRES_USER YOUR_POSTGRES_DB | gzip > /backups/ff-$(date +\%F).sql.gz
```

Replace `YOUR_POSTGRES_USER` and `YOUR_POSTGRES_DB` with values from `.env`.

Retain backups for at least 7 days. To restore:

```bash
gunzip -c /backups/ff-YYYY-MM-DD.sql.gz | docker exec -i fitnessframework_db psql -U YOUR_POSTGRES_USER YOUR_POSTGRES_DB
```

## Local development

```bash
cp .env.example .env   # fill in values
docker compose up --build
```

Dev stack uses hot reload and exposes ports `3000`, `8000`, and `5432`.
