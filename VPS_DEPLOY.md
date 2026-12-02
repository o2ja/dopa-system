# Deploying Dopa to a VPS (Ubuntu)

One Ubuntu VPS runs everything with Docker Compose: PostgreSQL + the Next.js app (customer site, `/pos`, `/admin`, APIs).
Print bridges run on a PC **inside each branch** (they reach the Deloo printers on the shop LAN) and poll the VPS.

## 1. First install
```bash
# as root, once
apt update && apt install -y git curl ca-certificates
curl -fsSL https://get.docker.com | sh
adduser --disabled-password dopa && usermod -aG docker dopa

# as dopa
sudo -iu dopa
git clone https://github.com/o2ja/dopa-system.git /opt/dopa_system   # or any dir; set VPS_APP_DIR to match
cd /opt/dopa_system
cp .env.example .env
nano .env   # set POSTGRES_PASSWORD, STAFF_PASSWORD, BRIDGE_SECRET, PUBLIC_BASE_URL, PAYMENT_* (see comments in the file)
docker compose up -d --build                         # migrations run automatically on start
docker compose exec web npx tsx prisma/seed.ts       # branches + demo data. FIRST INSTALL ONLY (wipes orders)
docker compose exec web npm run menu:import -- --replace   # the real menu from dopa_menu_pos.xlsx
```
Generate secrets with `openssl rand -hex 24`.

## 2. HTTPS (Caddy, simplest)
```bash
apt install -y caddy
cat >/etc/caddy/Caddyfile <<'EOF'
dopa.example.com {
  reverse_proxy 127.0.0.1:3000
}
EOF
systemctl reload caddy
```
Then set `PUBLIC_BASE_URL=https://dopa.example.com` in `.env` and `docker compose up -d`. Close port 3000 to the outside
(`ufw allow 22,80,443/tcp && ufw enable`); Postgres is already bound to 127.0.0.1 only.

## 3. Automatic deploys (GitHub Actions)
`.github/workflows/deploy.yml` runs typecheck, lint, tests and build on every push and PR. On `main` it SSHes in and runs
`git reset --hard origin/main && docker compose up -d --build`, then waits for the site to answer.

Add these repository secrets (Settings > Secrets and variables > Actions):

| Secret | Value |
| --- | --- |
| `VPS_HOST` | server IP or hostname |
| `VPS_USER` | `dopa` |
| `VPS_SSH_KEY` | private key whose public half is in `/home/dopa/.ssh/authorized_keys` |
| `VPS_PORT` | optional, default 22 |
| `VPS_APP_DIR` | optional, default `/opt/dopa_system` |

No `VPS_HOST` = the deploy step is skipped and CI still runs.

## 4. Print bridge (one per branch)
Download `print-bridge.zip` from the repo root (rebuilt with `git archive main print-bridge -o print-bridge.zip`),
unzip it on the branch PC and follow `print-bridge/README.md`: set `API_BASE_URL=https://dopa.example.com`,
the same `BRIDGE_SECRET` as the VPS, `BRANCH_ID` (the branch slug) and the printer IPs. Test with `DRY_RUN=true` first.

## 5. Day-to-day
```bash
docker compose logs -f web                          # live logs
docker compose exec db pg_dump -U dopa dopa | gzip > ~/dopa-$(date +%F).sql.gz   # backup (cron this nightly)
docker compose restart web                          # restart the app
```
Uploads (CliQ receipts, menu photos) live in the `dopa-uploads` volume and the database in `dopa-pgdata`. Back up both.
