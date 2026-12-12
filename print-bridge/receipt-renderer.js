// 80mm thermal tickets drawn on a canvas and sent as an ESC/POS raster image,
// so Arabic (shaped, right-to-left) and English print on any printer with no code page.
import { createCanvas } from "@napi-rs/canvas";

const W = 576; // printable dots on 80mm paper
const FONT = "Tahoma, Arial, sans-serif"; // Tahoma ships with Windows and has Arabic
const BAND = 256; // raster rows per command, small enough for cheap printer buffers
const ARABIC = /[؀-ۿ]/;

const fmtDate = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });
const fmtTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });
const date = (iso) => (iso ? fmtDate.format(new Date(iso)).replace(",", "") : "");
export const money = (fils) => (Number(fils || 0) / 1000).toFixed(3);
// Labels are English only; item names print bilingual (English, Arabic underneath).
const PAY = { cash: "Cash", cliq: "CliQ", card: "Card" };

function orderType(p) {
  if (p.isInStore && p.tableNumber == null) return "Website order";
  if (p.tableNumber != null) return `Dine-in · Table ${p.tableNumber}`;
  if (p.source === "pickup" && p.pickupTime) return `Pickup · ${fmtTime.format(new Date(p.pickupTime))}`;
  return "Takeaway";
}

const measure = createCanvas(1, 1).getContext("2d");
const font = (size, bold) => `${bold ? "bold " : ""}${size}px ${FONT}`;

/** Word-wrap to `width` dots; a word wider than the line is hard-split. */
function wrap(text, size, bold, width) {
  measure.font = font(size, bold);
  const fits = (s) => measure.measureText(s).width <= width;
  const lines = [];
  let cur = "";
  for (let word of String(text ?? "").split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (fits(next)) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    while (!fits(word) && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && !fits(word.slice(0, n))) n--;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    cur = word;
  }
  if (cur) lines.push(cur);
  return lines;
}

function draw(ctx, text, x, y, size, bold, align = "center") {
  ctx.font = font(size, bold);
  ctx.direction = ARABIC.test(text) ? "rtl" : "ltr";
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

const wrapWidth = (t, size, bold) => ((measure.font = font(size, bold)), measure.measureText(String(t ?? "")).width);

// Text previews of reports use the usual 48 columns of 80mm paper: label, quantity, amount.
const COLS = 48;
const cols = (label, qty, value) => (qty ? `${label.padEnd(29)}${String(qty).padStart(6)}${String(value).padStart(COLS - 35)}` : label.padEnd(COLS - String(value).length) + value);

/** Blocks stacked top to bottom; each knows its height and how to paint itself. */
function page() {
  const blocks = [];
  const preview = [];
  const add = (h, paint) => blocks.push({ h, paint });

  const text = (value, { size = 28, bold = false } = {}) => {
    for (const line of wrap(value, size, bold, W - 16)) {
      preview.push(line);
      add(Math.ceil(size * 1.4), (ctx, y) => draw(ctx, line, W / 2, y + size * 0.15, size, bold));
    }
  };

  const gap = (h = 12) => add(h, () => {});

  const boxed = (value, { size, width = W - 8, pad = 14 }) => {
    preview.push(`[ ${value} ]`);
    add(size + pad * 2 + 8, (ctx, y) => {
      ctx.lineWidth = 4;
      ctx.strokeRect((W - width) / 2, y + 2, width, size + pad * 2);
      draw(ctx, value, W / 2, y + pad + 2, size, true);
    });
  };

  /** Bordered table, left to right: widths[0] / cells[0] is the leftmost column. */
  const tableRow = (widths, cells, { size = 26, bold = false } = {}) => {
    // each cell: array of [text, size, bold] lines
    const cols = cells.map((cell, i) =>
      [].concat(cell).flatMap((c) => {
        const { t, s = size, b = bold } = typeof c === "object" ? c : { t: c };
        return wrap(t, s, b, widths[i] - 12).map((line) => ({ line, s, b }));
      }),
    );
    preview.push("| " + cells.map((cell) => [].concat(cell).map((c) => c?.t ?? c).join(" / ")).join(" | ") + " |");
    const height = Math.max(...cols.map((col) => col.reduce((sum, l) => sum + Math.ceil(l.s * 1.35), 0))) + 12;
    add(height, (ctx, y) => {
      let left = 1;
      widths.forEach((width, i) => {
        const right = Math.min(W - 1, left + width);
        ctx.lineWidth = 2;
        ctx.strokeRect(left, y, right - left, height);
        let ly = y + 8;
        for (const { line, s, b } of cols[i]) {
          // names hug the left edge, numbers are centred
          if (i === 0) draw(ctx, line, left + 8, ly, s, b, "left");
          else draw(ctx, line, (left + right) / 2, ly, s, b);
          ly += Math.ceil(s * 1.35);
        }
        left = right;
      });
    });
  };

  /** Borderless report line: label hugs the left edge, quantity and amount are right-aligned columns. */
  const reportRow = (label, qty, value, { size = 24, bold = false } = {}) => {
    const AMOUNT = W - 6, QTY = 412;
    const valueW = wrapWidth(value, size, bold), room = (qty ? QTY - 70 : AMOUNT - valueW - 12) - 6;
    const lines = wrap(label, size, bold, room);
    const indent = /^ +/.exec(label) ? 22 : 0;
    const h = Math.ceil(size * 1.4);
    preview.push(cols(label, qty, value));
    add(h * lines.length, (ctx, y) => {
      lines.forEach((line, i) => draw(ctx, line, 6 + indent, y + i * h + 3, size, bold, "left"));
      if (qty) draw(ctx, String(qty), QTY, y + 3, size, bold, "right");
      draw(ctx, String(value), AMOUNT, y + 3, size, bold, "right");
    });
  };

  const rule = (weight = 2) => {
    preview.push((weight > 2 ? "=" : "-").repeat(COLS));
    add(10, (ctx, y) => ctx.fillRect(4, y + 4, W - 8, weight));
  };

  /** "Name: ______" across the paper. */
  const signature = (label) => {
    preview.push("", `${label}: `.padEnd(COLS, "_"));
    add(36, (ctx, y) => {
      const from = 6 + wrapWidth(`${label}: `, 26, true);
      draw(ctx, `${label}:`, 6, y, 26, true, "left");
      ctx.fillRect(from, y + 28, W - 6 - from, 2);
    });
  };

  const render = () => {
    const height = blocks.reduce((sum, b) => sum + b.h, 0) + 8;
    const canvas = createCanvas(W, height);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, height);
    ctx.fillStyle = ctx.strokeStyle = "#000";
    ctx.textBaseline = "top";
    let y = 2;
    for (const b of blocks) {
      b.paint(ctx, y);
      y += b.h;
    }
    return canvas;
  };

  return { text, gap, boxed, tableRow, reportRow, rule, signature, render, preview };
}

/** Canvas -> GS v 0 raster commands (1 bit per dot, black where dark). */
function raster(canvas) {
  const { width, height } = canvas;
  const rgba = canvas.getContext("2d").getImageData(0, 0, width, height).data;
  const rowBytes = width / 8;
  const out = [];
  for (let top = 0; top < height; top += BAND) {
    const rows = Math.min(BAND, height - top);
    const bits = Buffer.alloc(rowBytes * rows);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < width; x++) {
        const i = ((top + y) * width + x) * 4;
        if (rgba[i] * 0.3 + rgba[i + 1] * 0.59 + rgba[i + 2] * 0.11 < 160) bits[y * rowBytes + (x >> 3)] |= 0x80 >> (x & 7);
      }
    out.push(Buffer.from([0x1d, 0x76, 0x30, 0, rowBytes & 255, rowBytes >> 8, rows & 255, rows >> 8]), bits);
  }
  return Buffer.concat(out);
}

/** Item name cell: English name, Arabic name, then size, add-ons and note underneath. */
function nameCell(it, size) {
  const sub = (t) => ({ t, s: size - 6, b: false });
  return [
    { t: it.name },
    ...(it.nameAr ? [{ t: it.nameAr, s: size - 4 }] : []),
    ...(it.variant ? [sub(it.variant)] : []),
    ...(it.modifiers ?? []).map((m) => sub(`+ ${m}`)),
    ...(it.notes ? [sub(`Note: ${it.notes}`)] : []),
  ];
}

const IN_STORE = "*** IN-STORE ***"; // the customer is waiting inside the shop

/** Station prep ticket: order number first, name + quantity only, no prices. */
function ticket(doc, p) {
  if (p.reprint) doc.text("** REPRINT **", { size: 32, bold: true });
  if (p.orderNumber != null) doc.boxed(String(p.orderNumber), { size: 120, width: 360 });
  if (p.isInStore) doc.boxed(IN_STORE, { size: 46, width: 480 });
  doc.text(orderType(p), { size: 38, bold: true });
  doc.text(date(p.createdAt), { size: 28 });
  if (p.title) doc.text(p.title, { size: 24, bold: true });
  if (p.customerName) doc.text(p.customerName, { size: 28 });
  doc.gap();
  const widths = [456, 120];
  doc.tableRow(widths, ["Item", "Qty"], { size: 28, bold: true });
  for (const it of p.items ?? []) doc.tableRow(widths, [nameCell(it, 34), String(it.quantity)], { size: 34, bold: true });
  if (p.notes) {
    doc.gap();
    doc.text(`Order notes: ${p.notes}`, { size: 28, bold: true });
  }
}

/** Customer receipt. */
function receipt(doc, p) {
  if (p.reprint) doc.text("** REPRINT **", { size: 30, bold: true });
  doc.text("Dopa Cafe", { size: 52, bold: true });
  if (p.branchName) doc.text(p.branchName, { size: 24 });
  doc.gap();
  if (p.orderNumber != null) doc.boxed(String(p.orderNumber), { size: 64, width: 240 });
  if (p.isInStore) doc.boxed(IN_STORE, { size: 40, width: 430 });
  doc.text(orderType(p), { size: 30, bold: true });
  doc.text(date(p.createdAt), { size: 24 });
  if (p.customerName) doc.text(p.customerName, { size: 26 });
  doc.gap();
  const widths = [256, 90, 110, 120];
  doc.tableRow(widths, ["Item", "Qty", "Price", "Total"], { size: 24, bold: true });
  for (const it of p.items ?? [])
    doc.tableRow(widths, [nameCell(it, 26), String(it.quantity), money(it.lineTotal / (it.quantity || 1)), money(it.lineTotal)], { size: 24 });
  doc.gap();
  if (p.discount) {
    doc.text(`Subtotal: JOD ${money(p.subtotal)}`, { size: 26 });
    doc.text(`Discount: JOD ${money(p.discount)}`, { size: 26 });
  }
  doc.boxed(`Total: JOD ${money(p.total ?? p.subtotal)}`, { size: 42 });
  if (p.unpaid) doc.text("NOT PAID YET - collect at counter", { size: 30, bold: true });
  else if (p.paymentMethod) doc.text(`Payment: ${PAY[p.paymentMethod] ?? p.paymentMethod}`, { size: 26 });
  doc.text("Thank you for visiting Dopa", { size: 28, bold: true });
}

/** End-of-shift Z-report. Sections arrive fully formatted from the server; this only lays them out on 80mm paper. */
function zReport(doc, p) {
  if (p.reprint) doc.text("** REPRINT **", { size: 30, bold: true });
  (p.title || "Z-REPORT").split(" — ").forEach((t, i) => doc.text(t, { size: i ? 32 : 48, bold: true }));
  if (p.branchName) doc.text(p.branchName, { size: 34, bold: true });
  for (const s of p.sections ?? []) {
    doc.gap(8);
    doc.rule(4);
    doc.reportRow(s.title, s.head?.[0], s.head?.[1] ?? "", { size: 26, bold: true });
    doc.rule();
    for (const r of s.rows) doc.reportRow(r.k, r.q, r.v, { size: r.strong ? 27 : 24, bold: !!r.strong });
  }
  doc.gap(10);
  if (p.variance) {
    doc.boxed(`VARIANCE: ${p.variance}`, { size: 38 });
    doc.gap();
  }
  if (p.notes) doc.text(`Notes: ${p.notes}`, { size: 24 });
  doc.text(`Printed ${date(p.createdAt)}`, { size: 24 });
  for (const s of p.sign ?? []) {
    doc.gap(44); // room to sign
    doc.signature(s);
  }
  doc.gap(16);
}

const INIT = Buffer.from([0x1b, 0x40]);
const FEED_CUT = Buffer.from([0x1b, 0x64, 4, 0x1d, 0x56, 66, 0]);
export const DRAWER_KICK = Buffer.from([0x1b, 0x70, 0, 25, 250]); // ESC p: RJ11 pin 2, 50ms on, 500ms off

/**
 * Turns one API job into printer bytes, plus a text outline and PNG for DRY_RUN.
 * open_drawer -> pulse only. Any other job with openCashDrawer -> print, cut, then pulse.
 */
export function renderJob(job) {
  if (job.jobType === "open_drawer") return { bytes: Buffer.concat([INIT, DRAWER_KICK]), text: "[cash drawer opens]\n" };
  const doc = page();
  ({ receipt, z_report: zReport }[job.jobType] ?? ticket)(doc, job.payload ?? {});
  const canvas = doc.render();
  return {
    bytes: Buffer.concat([INIT, raster(canvas), FEED_CUT, ...(job.openCashDrawer ? [DRAWER_KICK] : [])]),
    text: doc.preview.join("\n") + "\n",
    png: canvas.toBuffer("image/png"),
  };
}
