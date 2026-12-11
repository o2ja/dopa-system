# Deploying Dopa to the VPS (Ubuntu 24.04, OVHcloud VPS-1)

One VPS runs everything with Docker Compose: PostgreSQL + the Next.js app (customer site, `/pos`, `/admin`, APIs),
behind Nginx with a Let's Encrypt certificate. A print bridge runs on one PC **inside each branch** and polls the VPS
for that branch's print jobs only.

| Branch | `branchId` / slug |
| --- | --- |
| University of Jordan — Faculty of Agriculture (Main Branch) | `agriculture` |
| University of Jordan — Faculty of IT & Science | `it-science` |

Replace `dopa.example.com` below with the real domain, and point its DNS **A record** at the VPS IP before step 5.

---

## 1. Swap file (4 GB) — so `next build` never runs out of memory on 4 GB RAM

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swap.conf
sudo sysctl --system
free -h          # Swap: 4.0Gi
```

## 2. Server hardening

```bash
# a deploy user with sudo, logging in with your SSH key
sudo adduser --disabled-password --gecos "" dopa
sudo usermod -aG sudo dopa
sudo mkdir -p /home/dopa/.ssh
sudo cp ~/.ssh/authorized_keys /home/dopa/.ssh/        # the key you log in with now (OVH: user "ubuntu")
sudo chown -R dopa:dopa /home/dopa/.ssh && sudo chmod 700 /home/dopa/.ssh && sudo chmod 600 /home/dopa/.ssh/authorized_keys
echo 'dopa ALL=(ALL) NOPASSWD:ALL' | sudo tee /etc/sudoers.d/dopa

# SSH: keys only, no root password login
sudo tee /etc/ssh/sshd_config.d/99-hardening.conf >/dev/null <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
EOF
sudo systemctl restart ssh
# Before closing this session, open a NEW terminal and check `ssh dopa@<VPS_IP>` works.

# Firewall: only SSH, HTTP, HTTPS
sudo apt update && sudo apt install -y ufw
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
sudo ufw status

# security updates install themselves
sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -f noninteractive unattended-upgrades
```

Docker publishes the app on `127.0.0.1:3000` only behind Nginx (step 5), and Postgres is bound to `127.0.0.1`.

## 3. Docker + the app

```bash
# as dopa
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker dopa && newgrp docker

sudo mkdir -p /opt/dopa_system && sudo chown dopa:dopa /opt/dopa_system
git clone https://github.com/o2ja/dopa-system.git /opt/dopa_system
cd /opt/dopa_system
cp .env.example .env
```

Edit `.env` (`nano .env`). Production values:

```ini
POSTGRES_PASSWORD=<openssl rand -hex 24>
BRIDGE_SECRET=<openssl rand -hex 24>           # also goes into each branch's print-bridge/.env
PUBLIC_BASE_URL=https://dopa.example.com
WEB_PORT=127.0.0.1:3000                         # only Nginx can reach the app
PAYMENT_MODE=live                               # never "mock" in production
# One merchant account per branch (suffix = branch id upper-cased); there is no shared key.
PAYMENT_PROVIDER_IT_SCIENCE=paytabs
PAYMENT_PROFILE_ID_IT_SCIENCE=
PAYMENT_API_KEY_IT_SCIENCE=
PAYMENT_WEBHOOK_SECRET_IT_SCIENCE=
PAYMENT_PROVIDER_AGRICULTURE=paytabs
PAYMENT_PROFILE_ID_AGRICULTURE=
PAYMENT_API_KEY_AGRICULTURE=
PAYMENT_WEBHOOK_SECRET_AGRICULTURE=
```

Online Visa checkout is switched off in the UI for launch (`ONLINE_CARD_ENABLED` in `src/types/index.ts`), so the
`PAYMENT_*` keys can stay empty until the merchant account is ready. Customers pay at the counter or table: Cash,
Card on the card machine, or CliQ.

Build, migrate, seed, import the menu:

```bash
docker compose up -d --build
docker compose exec -T web npx prisma migrate deploy
docker compose exec -T web npx tsx prisma/seed.ts                 # FIRST INSTALL ONLY: wipes everything, creates the 2 branches + accounts
docker compose exec -T web npm run menu:import -- --replace       # the final 187-item menu from dopa-corner-complete-menu-final-v4.xlsx
curl -I http://127.0.0.1:3000                                      # HTTP/1.1 200
```

## 4. Default accounts — change every password on day one

Sign in at `https://dopa.example.com/login`, then **Admin → Users → Reset password** for each account.

| Username | Password | Role | Access |
| --- | --- | --- | --- |
| `owner1` | `Dopa-Owner1-2026!` | Owner | Everything: `/admin` (all branches or per branch, revenue, Z-reports, audit log, menu & pricing, users, branch/printer/payment settings) + `/pos` |
| `owner2` | `Dopa-Owner2-2026!` | Owner | Same as owner1 |
| `manager` | `Dopa-Manager-2026!` | Manager | `/admin` live sales, shifts & Z-reports, QR codes, job applications; `/pos` for either branch (sold-out toggles). No users, audit log, menu/pricing or settings |
| `cashier.agriculture` | `Dopa-Agri-2026!` | Cashier | `/pos` for Faculty of Agriculture only |
| `cashier.itscience` | `Dopa-ITSci-2026!` | Cashier | `/pos` for Faculty of IT & Science only |

- **Remember this device** (on the login screen, ticked by default): the shop POS PC and the owners' devices stay
  signed in for 90 days, renewed on every day of use. Untick it on shared devices (12-hour session that ends with the browser).
- **Sign out**: button in the POS header and the admin sidebar. **Admin → Users → Sign out devices** revokes every
  session of a user (lost tablet, staff leaving); deactivating a user or resetting the password does it too.

## 5. Nginx + HTTPS (Certbot)

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo tee /etc/nginx/sites-available/dopa >/dev/null <<'EOF'
server {
    listen 80;
    server_name dopa.example.com;
    client_max_body_size 10m;              # CliQ receipt and menu photo uploads

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
    }
}
EOF
sudo ln -sf /etc/nginx/sites-available/dopa /etc/nginx/sites-enabled/dopa
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d dopa.example.com --redirect -m you@example.com --agree-tos -n
sudo certbot renew --dry-run          # auto-renewal check
```

## 6. Automatic deploys (GitHub Actions)

`.github/workflows/deploy.yml` runs typecheck, lint, tests and build on every push and PR. On a push to `main` it SSHes
into the VPS, pulls `main`, runs `docker compose up -d --build` and `docker compose exec -T web npx prisma migrate deploy`,
then waits for the site to answer.

Repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `VPS_HOST` | VPS IP or hostname |
| `VPS_USER` | `dopa` |
| `VPS_SSH_KEY` | a private key whose public half is in `/home/dopa/.ssh/authorized_keys` (make a dedicated one: `ssh-keygen -t ed25519 -f dopa-deploy`) |
| `VPS_PORT` | `22` |
| `VPS_APP_DIR` | optional, default `/opt/dopa_system` |

## 7. Print bridge (one Windows PC per branch)

Copy `print-bridge.zip` (repo root, built with `git archive main print-bridge -o print-bridge.zip`) onto a USB stick,
unzip it on the branch PC, run `install-windows.bat`, then edit `.env`:

```ini
BRANCH_ID=agriculture          # or it-science on the other branch's PC
API_BASE_URL=https://dopa.example.com
BRIDGE_SECRET=<same as the VPS .env>
DRY_RUN=false
CASHIER_PRINTER_IP=...         # + COFFEE / KITCHEN / PIZZA
```

The server only returns and accepts jobs for the `BRANCH_ID` the bridge sends, so the Agriculture PC never prints an
IT & Science ticket and vice versa. Check the printers and the cash drawer with `npm run test-printers -- --kick-drawer`,
then start it 24/7 as described in `print-bridge/WINDOWS_SETUP.md`. If the Wi-Fi or internet drops, the bridge keeps
retrying with exponential backoff (up to 30 s) and resumes on its own.

## 8. Day-to-day

```bash
cd /opt/dopa_system
docker compose logs -f web                                                        # live logs
docker compose exec -T db pg_dump -U dopa dopa | gzip > ~/dopa-$(date +%F).sql.gz  # backup (cron this nightly)
docker compose restart web
```

Uploads (CliQ receipts, menu photos) live in the `dopa-uploads` volume and the database in `dopa-pgdata`. Back up both.
