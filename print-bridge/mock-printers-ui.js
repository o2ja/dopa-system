// DEV ONLY virtual ESC/POS printers + live dashboard. `npm run mock-printers`, then open http://localhost:9199
import net from "node:net";
import http from "node:http";
import assert from "node:assert";
import { createCanvas } from "@napi-rs/canvas";

if (process.env.NODE_ENV === "production") {
  console.error("mock-printers-ui is dev only; refusing to start with NODE_ENV=production.");
  process.exit(1);
}

const BASE = Number(process.env.MOCK_PORT_BASE || 9101);
const STATIONS = ["cashier", "coffee", "kitchen", "pizza"];
const KEEP = 50;

/** ESC/POS bytes -> { width, height, bitmap (1 byte/dot, 1 = black), drawer, cut, text } */
export function parseEscPos(buf) {
  const bands = [];
  let text = "", drawer = false, cut = false, i = 0;
  while (i < buf.length) {
    const b = buf[i], n = buf[i + 1];
    if (b === 0x1d && n === 0x76 && buf[i + 2] === 0x30) {
      const rowBytes = buf[i + 4] | (buf[i + 5] << 8), rows = buf[i + 6] | (buf[i + 7] << 8);
      bands.push({ rowBytes, rows, data: buf.subarray(i + 8, i + 8 + rowBytes * rows) });
      i += 8 + rowBytes * rows;
    } else if (b === 0x1b && n === 0x70) {
      drawer = true;
      i += 5;
    }
    else if (b === 0x1b && n === 0x40) i += 2;
    else if (b === 0x1b && n === 0x64) i += 3;
    else if (b === 0x1d && n === 0x56) {
      cut = true;
      i += n && buf[i + 2] >= 65 ? 4 : 3;
    }
    else if (b === 0x0a || (b >= 0x20 && b < 0x7f)) {
      text += String.fromCharCode(b);
      i++;
    }
    else i++;
  }
  const width = Math.max(0, ...bands.map((x) => x.rowBytes * 8));
  const height = bands.reduce((s, x) => s + x.rows, 0);
  const bitmap = Buffer.alloc(width * height);
  let y0 = 0;
  for (const { rowBytes, rows, data } of bands) {
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < rowBytes * 8; x++) bitmap[(y0 + y) * width + x] = (data[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
    y0 += rows;
  }
  return { width, height, bitmap, drawer, cut, text: text.trim() };
}

function toPng({ width, height, bitmap }) {
  if (!width || !height) return null;
  const c = createCanvas(width, height), ctx = c.getContext("2d"), img = ctx.createImageData(width, height);
  for (let p = 0; p < bitmap.length; p++) img.data.set(bitmap[p] ? [0, 0, 0, 255] : [255, 255, 255, 255], p * 4);
  ctx.putImageData(img, 0, 0);
  return c.toBuffer("image/png");
}

if (process.argv.includes("--selftest")) {
  const { renderJob } = await import("./receipt-renderer.js");
  const { bytes } = renderJob({ jobType: "ticket", openCashDrawer: true, payload: { title: "SELFTEST", orderNumber: 7, createdAt: new Date().toISOString(), items: [{ name: "Latte", quantity: 1 }] } });
  const r = parseEscPos(bytes);
  assert.equal(r.width, 576);
  assert(r.height > 50 && r.bitmap.includes(1));
  assert(r.drawer && r.cut);
  assert(toPng(r).subarray(1, 4).toString() === "PNG");
  assert(!parseEscPos(renderJob({ jobType: "ticket", payload: { title: "x", orderNumber: 1, createdAt: new Date().toISOString(), items: [] } }).bytes).drawer);
  console.log(`selftest ok: ${r.width}x${r.height}, drawer+cut detected`);
  process.exit(0);
}

const jobs = Object.fromEntries(STATIONS.map((s) => [s, []]));
const pngs = new Map();
const clients = new Set();
let seq = 0;
const view = () => Object.fromEntries(STATIONS.map((s) => [s, jobs[s].map((j) => ({ ...j, png: undefined }))]));
const push = () => clients.forEach((res) => res.write(`data: ${JSON.stringify(view())}\n\n`));

STATIONS.forEach((station, k) => {
  net.createServer((sock) => {
    const chunks = [];
    sock.on("data", (d) => chunks.push(d));
    sock.on("error", () => {});
    sock.on("close", () => {
      const bytes = Buffer.concat(chunks);
      if (!bytes.length) return; // bare connectivity probe (test-printers reachable check)
      const r = parseEscPos(bytes), id = ++seq, png = toPng(r);
      if (png) pngs.set(id, png);
      const list = jobs[station];
      list.unshift({ id, time: new Date().toISOString(), size: bytes.length, drawer: r.drawer, cut: r.cut, width: r.width, height: r.height, order: r.text.match(/#?\d+/)?.[0] ?? "—", text: r.text, hasImg: !!png });
      list.splice(KEEP).forEach((j) => pngs.delete(j.id));
      push();
    });
  }).listen(BASE + k, "127.0.0.1", () => console.log(`${station} printer on 127.0.0.1:${BASE + k}`));
});

const PAGE = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Mock printers</title>
<style>body{font:14px system-ui;margin:0;background:#eee;color:#222}header{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;background:#1f2937;color:#fff}
button{padding:6px 12px;border:0;border-radius:4px;cursor:pointer}main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:12px;align-items:start}
@media(max-width:1000px){main{grid-template-columns:1fr}}section{overflow-x:auto}h2{margin:0 0 8px;text-transform:capitalize}
.card{background:#fff;border-radius:6px;padding:8px;margin-bottom:12px;box-shadow:0 1px 3px #0003;box-sizing:border-box}.meta{font-size:12px;color:#555;margin-bottom:6px}
.badge{display:inline-block;background:#16a34a;color:#fff;font-weight:700;font-size:11px;padding:2px 6px;border-radius:3px;margin-left:6px}img{display:block;border:1px solid #ddd;width:100%;max-width:576px;height:auto;image-rendering:pixelated}</style>
<header><b>Mock printers (dev)</b><button onclick="fetch('/clear',{method:'POST'})">Clear All</button></header><main id=m></main>
<script>const S=${JSON.stringify(STATIONS)};const m=document.getElementById('m');
const render=d=>m.innerHTML=S.map(s=>'<section><h2>'+s+' ('+d[s].length+')</h2>'+d[s].map(j=>'<div class=card><div class=meta>'+new Date(j.time).toLocaleTimeString()+' &middot; '+j.size+' B &middot; order '+j.order+(j.drawer?'<span class=badge>CASH DRAWER OPENED</span>':'')+'</div>'+(j.hasImg?'<a href=/img/'+j.id+'.png target=_blank><img src=/img/'+j.id+'.png alt="receipt"></a>':'<pre>'+(j.text||'(no image)').replace(/</g,'&lt;')+'</pre>')+'</div>').join('')+'</section>').join('');
new EventSource('/events').onmessage=e=>render(JSON.parse(e.data));</script>`;

http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/clear") {
    STATIONS.forEach((s) => (jobs[s] = []));
    pngs.clear();
    push();
    return res.writeHead(204).end();
  }
  if (req.url === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    res.write(`data: ${JSON.stringify(view())}\n\n`);
    clients.add(res);
    return req.on("close", () => clients.delete(res));
  }
  if (req.url === "/jobs") return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(view()));
  const m = req.url.match(/^\/img\/(\d+)\.png$/);
  if (m && pngs.has(+m[1])) return res.writeHead(200, { "content-type": "image/png" }).end(pngs.get(+m[1]));
  if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE);
  res.writeHead(404).end();
}).listen(9199, "127.0.0.1", () => console.log("Dashboard http://localhost:9199"));
