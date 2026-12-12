# Dopa print bridge

A small Node.js service that runs on a mini PC / Raspberry Pi in each branch, on the same LAN as the Deloo ESC/POS printers. It polls the Dopa server every 2 seconds, prints the pending jobs over raw TCP (port 9100) and reports the result back. One npm dependency (`@napi-rs/canvas`).

Tickets are drawn on a canvas and sent as an ESC/POS raster image (80mm paper, 576 dots), so Arabic and English print without printer code pages. Fonts: Tahoma/Arial, built into Windows (on Linux install an Arabic font).

## Requirements

- Node.js 20.12 or newer (`node --version`)
- The server must have `BRIDGE_SECRET` set in its own `.env`; the bridge sends it as the `x-bridge-secret` header.

## Setup

```bash
cd print-bridge
npm ci
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
# edit .env
node test-render.js      # offline self-test, writes samples to ./debug-receipts/
node index.js
```

## Configuration (`.env`)

| Variable | Meaning |
| --- | --- |
| `API_BASE_URL` | Dopa server URL, e.g. `http://192.168.1.10:3000` |
| `BRANCH_ID` | This branch: `agriculture` or `it-science`. One bridge per branch; the server only returns that branch's jobs. |
| `BRIDGE_SECRET` | Must match the server's `BRIDGE_SECRET` |
| `DRY_RUN` | `true` writes `.png` / `.txt` previews and `.bin` ESC/POS bytes to `./debug-receipts/` and sends nothing to printers. Jobs are still reported as printed. |
| `COFFEE_PRINTER_IP`, `KITCHEN_PRINTER_IP`, `PIZZA_PRINTER_IP`, `CASHIER_PRINTER_IP` | Optional overrides. If empty, the IPs saved in Admin > Branches are used. |

## What gets printed

| Job | Output |
| --- | --- |
| `ticket` (coffee / kitchen / pizza) | Large boxed order number, سفري / صالة, date and time, table of اسم الصنف and الكمية with size, add-ons and notes. No prices. |
| `receipt` (cashier) | `Dopa Cafe`, boxed order number, order type, table of name / quantity / price / total (JOD, 3 decimals), boxed المجموع. |
| `z_report` (cashier) | End-of-shift report, queued automatically when a shift is closed: orders and channels, sales by station and category, payments, drawer reconciliation, boxed variance, sign-off lines. Needs bridge version 2 (`x-bridge-version` header); the server never hands it to older ones. |
| In-store website order | Boxed `*** IN-STORE ***` on the station tickets and the cashier receipt. |
| `open_drawer` | Drawer pulse only (`ESC p 0 25 250`), no paper. |
| Receipt with `openCashDrawer` | Print, cut, then pulse the drawer. |
| Reprint | Reprint banner at the top. |

Item names print in Arabic when the menu item has one, otherwise in English.

## Local print endpoint

`POST http://localhost:9110/print` with `{ "station", "jobType", "openCashDrawer", "payload" }` prints immediately; `GET /health` answers `{ "ok": true }`. It listens on this machine only and accepts browser calls from `ALLOWED_ORIGINS` (default: `API_BASE_URL`). Chrome may ask once to let the site access devices on the local network: click Allow.

## Retries

A failed print is reported to the server, which puts the job back in the queue. After 3 failed attempts it stays `failed` and shows in Admin > Branches, where it can be retried. If the API is down the bridge backs off (4s, 8s ... up to 30s) and keeps trying. If a job printed but the "printed" report failed, the bridge will not print it a second time; it only retries the report.

## Run as a service

pm2:

```bash
npm i -g pm2
cd /path/to/print-bridge
pm2 start index.js --name dopa-bridge
pm2 save && pm2 startup
```

systemd (`/etc/systemd/system/dopa-bridge.service`):

```ini
[Unit]
Description=Dopa print bridge
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=/opt/dopa/print-bridge
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=5
User=pi

[Install]
WantedBy=multi-user.target
```

then `sudo systemctl enable --now dopa-bridge`. On Ctrl+C (SIGINT) the bridge finishes the current job, then exits.

## Troubleshooting

- **`401 from server`**: `BRIDGE_SECRET` differs from the server's, or is not set on the server.
- **`API unreachable`**: wrong `API_BASE_URL`, firewall, or the server is down. The bridge keeps retrying.
- **`timed out after 5s` / `ECONNREFUSED`**: wrong printer IP, printer off, or on another subnet. Check from this machine: `Test-NetConnection <ip> -Port 9100` (PowerShell) or `nc -vz <ip> 9100`. Print the printer's self-test page to read its IP and give it a fixed address in the router.
- **`No IP set for the ... printer`**: fill the IP in Admin > Branches or the `.env` override.
- **Garbled characters / pages of symbols**: the printer is not in ESC/POS mode or does not support raster images (`GS v 0`).
- **Drawer does not open**: it must be plugged into the cashier printer's RJ11 port. Receipts only open it for paid cash orders; use "Open drawer" from the POS otherwise.
- **Preview first**: set `DRY_RUN=true` and read the files in `./debug-receipts/`.

## Virtual printers (dev only)

`npm run mock-printers` starts four fake Deloo printers (Cashier 9101, Coffee 9102, Kitchen 9103, Pizza 9104; `MOCK_PORT_BASE` shifts them) and a dashboard at http://localhost:9199 that renders each received receipt, flags cash-drawer kicks and updates live. It refuses to run with `NODE_ENV=production`.

Point the bridge at it with `.env.mock` (copy its lines into `.env`): `COFFEE_PRINTER_IP=127.0.0.1:9102` etc. (`host:port`, port defaults to 9100). Env values override the IPs saved in Admin > Branches, so setting all four in `.env` is enough; leave `DRY_RUN=false`. `node mock-printers-ui.js --selftest` checks the decoder. Check with `npm run test-printers -- --kick-drawer`.
