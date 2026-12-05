// Local HTTP endpoint so the HTTPS web app, open in Chrome on the POS PC, can print via http://localhost.
// Listens on 127.0.0.1 only and accepts browser requests from ALLOWED origins only: without that check
// any website open on the till could print or kick the cash drawer.
import http from "node:http";

const STATIONS = ["coffee", "kitchen", "pizza", "cashier"];
const JOB_TYPES = ["ticket", "receipt", "open_drawer", "z_report"];
const MAX_BODY = 100_000;

/** `print(job)` sends one validated job to its printer. */
export function createServer({ allowedOrigins, print }) {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    const reply = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(body ? JSON.stringify(body) : undefined);
    };
    // Host check blocks DNS-rebinding pages from posing as same-origin.
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? "")) return reply(403, { error: "Bad host" });
    if (origin) {
      if (!allowedOrigins.includes(origin)) return reply(403, { error: "Origin not allowed" });
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
      res.setHeader("access-control-allow-headers", "content-type");
      res.setHeader("access-control-allow-private-network", "true");
      res.setHeader("access-control-max-age", "600");
      return reply(204);
    }
    if (req.method === "GET" && req.url === "/health") return reply(200, { ok: true });
    if (req.method !== "POST" || req.url !== "/print") return reply(404, { error: "Not found" });
    // requiring JSON forces a CORS preflight for every cross-origin caller
    if (!req.headers["content-type"]?.startsWith("application/json")) return reply(415, { error: "Send application/json" });

    let job;
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > MAX_BODY) return reply(413, { error: "Too large" });
      }
      job = JSON.parse(body);
    } catch {
      return reply(400, { error: "Invalid JSON" });
    }
    if (!STATIONS.includes(job?.station) || !JOB_TYPES.includes(job?.jobType)) return reply(400, { error: "Invalid station or jobType" });
    try {
      await print(job);
      reply(200, { ok: true });
    } catch (err) {
      reply(502, { error: err.message });
    }
  });
}
