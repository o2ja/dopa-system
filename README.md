# Dopa — Cafe House & Restaurant System

Customer site + QR/pickup ordering, POS, admin panel and a local ESC/POS print bridge. Next.js 16 + Prisma + PostgreSQL.

## Run locally
```bash
npm install
cp .env.example .env  # then set BRIDGE_SECRET
docker compose up -d db
npx prisma migrate deploy
npm run db:seed       # branches + demo menu. WIPES orders and shifts: first install only
npm run menu:import -- --replace   # the final menu from dopa-corner-complete-menu-final-v4.xlsx, hides items not in it
npm run dev            # http://localhost:3000
```
- `/` customer site · `/b/agriculture?table=5` QR dine-in · `/b/it-science` pickup (pay at the counter: cash, card or CliQ; online Visa is coming soon)
- `/pos` POS · `/admin` admin panel
- `.env`: `DATABASE_URL`, `BRIDGE_SECRET` (shared with print bridges). Staff sign in with their own accounts (OWNER / MANAGER / CASHIER); the seed creates the defaults listed in VPS_DEPLOY.md

## Smoke test
With the server running: `npm run smoke -- http://localhost:3000` (creates test orders; re-seed afterwards).

## Print bridge
See [`print-bridge/README.md`](print-bridge/README.md). One per branch, `DRY_RUN=true` writes tickets to `print-bridge/debug-receipts/`.

## VPS
Full guide: [`VPS_DEPLOY.md`](VPS_DEPLOY.md) (Docker, HTTPS, GitHub Actions auto-deploy, print bridges).
`docker compose up -d --build` (needs `BRIDGE_SECRET`, `POSTGRES_PASSWORD` in `.env`; migrations run on start). First install: `docker compose exec web npx tsx prisma/seed.ts`, then `docker compose exec web npm run menu:import -- --replace`.
