// Chalao: npm run build && npm start
// Public site: /     Admin: /admin  (password = ADMIN_PASSWORD)
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto"), zlib = require("zlib");

// local .env (Render par Environment variables use hote hain)
try {
  fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/).forEach(l => {
    const i = l.indexOf("="); if (!l.trim() || l.trim()[0] === "#" || i < 0) return;
    const k = l.slice(0, i).trim(); if (process.env[k] === undefined) process.env[k] = l.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
  });
} catch {}

const PORT = process.env.PORT || 3000;
const PASS = process.env.ADMIN_PASSWORD || "";
const SECRET = process.env.ADMIN_SECRET || crypto.createHash("sha256").update("shop:" + PASS).digest("hex");
const R_URL = (process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/$/, ""), R_TOK = process.env.UPSTASH_REDIS_REST_TOKEN || "";
const FILE = path.join(process.env.DATA_DIR || __dirname, "data.json");
const dist = fs.readFileSync(path.join(__dirname, "dist", "index.html"), "utf8");
const adminHtml = fs.readFileSync(path.join(__dirname, "admin.html"), "utf8");
const CFG_RE = /(<script type="application\/json" id="cfg">)[\s\S]*?(<\/script>)/;
const base = JSON.parse(dist.match(/<script type="application\/json" id="cfg">([\s\S]*?)<\/script>/)[1]);

/* ---------- storage: Upstash Redis (free, permanent) ya local file ---------- */
async function loadState() {
  try {
    if (R_URL) { const j = await (await fetch(`${R_URL}/get/shopstate`, { headers: { Authorization: "Bearer " + R_TOK } })).json(); return j.result ? JSON.parse(j.result) : null; }
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch { return null; }
}
async function saveState(s) {
  const body = JSON.stringify(s);
  if (R_URL) { const r = await fetch(`${R_URL}/set/shopstate`, { method: "POST", headers: { Authorization: "Bearer " + R_TOK }, body }); if (!r.ok) throw new Error("redis"); }
  else fs.writeFileSync(FILE, body);
}

let state = null, cache = null, gz = null;
const current = () => ({
  closed: state ? !!state.closed : !!base.closed,
  closedMsg: state ? state.closedMsg : base.closedMsg,
  categories: state ? state.categories : base.categories,
  items: state ? state.items : base.items,
});
const menu = () => ({ ...base, ...current() });
function page(owner) {
  if (owner) return dist.replace(CFG_RE, (a, o, c) => o + "\n" + JSON.stringify({ ...menu(), ownerOk: true }, null, 2).replace(/</g, "\\u003c") + "\n" + c);
  if (!cache) { gz = null; cache = dist.replace(CFG_RE, (a, o, c) => o + "\n" + JSON.stringify(menu(), null, 2).replace(/</g, "\\u003c") + "\n" + c); }
  return cache;
}

/* ---------- validation ---------- */
const str = (v, n) => String(v ?? "").trim().slice(0, n);
const num = v => { v = Number(v); return isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : 0; };
function clean(b) {
  if (!b || !Array.isArray(b.items) || b.items.length > 3000) throw new Error("bad data");
  const seen = new Set();
  const items = b.items.map((it, i) => {
    let id = str(it.id, 24).replace(/[^\w-]/g, "") || "n" + Date.now().toString(36) + i;
    while (seen.has(id)) id += "x"; seen.add(id);
    const photo = /^https?:\/\/\S+$/i.test(it.photo || "") ? str(it.photo, 500) : "";
    return { id, name: str(it.name, 80), unit: str(it.unit, 30), price: num(it.price), mrp: num(it.mrp), cat: str(it.cat, 60),
      emoji: str(it.emoji, 8) || "🛒", bg: /^#[0-9a-f]{3,8}$/i.test(it.bg || "") ? it.bg : "#eef0f7", photo, out: !!it.out };
  }).filter(it => it.name && it.cat && it.price > 0);
  const cats = [...new Set([...(Array.isArray(b.categories) ? b.categories.map(c => str(c, 60)) : []), ...items.map(i => i.cat)])].filter(c => items.some(i => i.cat === c));
  return { closed: !!b.closed, closedMsg: str(b.closedMsg, 200) || "Dukaan abhi band hai.", categories: cats, items };
}

/* ---------- auth ---------- */
const sign = p => crypto.createHmac("sha256", SECRET).update(p).digest("base64url");
const mkToken = () => { const p = Buffer.from(JSON.stringify({ exp: Date.now() + 7 * 864e5 })).toString("base64url"); return p + "." + sign(p); };
function authed(req) {
  const m = /(?:^|; )admin=([^;]+)/.exec(req.headers.cookie || ""); if (!m) return false;
  const [p, s] = m[1].split("."); if (!p || !s) return false;
  const a = Buffer.from(sign(p)), b = Buffer.from(s);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(p, "base64url").toString()).exp > Date.now(); } catch { return false; }
}
const fails = new Map();
function tooMany(ip) { const f = (fails.get(ip) || []).filter(t => Date.now() - t < 10 * 60e3); fails.set(ip, f); return f.length >= 6; }

/* ---------- http ---------- */
const send = (res, code, body, type = "application/json", extra = {}) => {
  res.writeHead(code, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};
const readBody = req => new Promise((ok, no) => {
  let d = ""; req.on("data", c => { d += c; if (d.length > 1.5e6) { no(new Error("big")); req.destroy(); } });
  req.on("end", () => { try { ok(JSON.parse(d || "{}")); } catch { no(new Error("json")); } });
});

http.createServer(async (req, res) => {
  const url = req.url.split("?")[0], ip = req.headers["x-forwarded-for"]?.split(",")[0].trim() || req.socket.remoteAddress;
  try {
    if (req.method === "GET" && url === "/healthz") return send(res, 200, "ok", "text/plain");
    if (req.method === "GET" && url === "/api/menu") return send(res, 200, menu());
    if (req.method === "GET" && (url === "/" || url === "/index.html")) {
      const html = page();
      if (/\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
        gz = gz || zlib.gzipSync(html);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Encoding": "gzip", "Vary": "Accept-Encoding", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        return res.end(gz);
      }
      return send(res, 200, html, "text/html");
    }
    if (req.method === "GET" && (url === "/admin" || url === "/admin/")) return send(res, 200, adminHtml, "text/html", { "X-Robots-Tag": "noindex" });

    if (url.startsWith("/admin/")) {
      if (req.method !== "GET" && (req.headers["x-admin"] !== "1")) return send(res, 403, { error: "forbidden" });
      if (url === "/admin/login" && req.method === "POST") {
        if (!PASS) return send(res, 503, { error: "ADMIN_PASSWORD set nahi hai (Render > Environment)" });
        if (tooMany(ip)) return send(res, 429, { error: "Bahut koshish ho gayi, 10 minute baad try karo" });
        const { password } = await readBody(req);
        const a = crypto.createHash("sha256").update(String(password || "")).digest(), b = crypto.createHash("sha256").update(PASS).digest();
        if (!crypto.timingSafeEqual(a, b)) { fails.get(ip).push(Date.now()); return send(res, 401, { error: "Password galat hai" }); }
        const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
        return send(res, 200, { ok: true }, "application/json", { "Set-Cookie": `admin=${mkToken()}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=${7 * 86400}${secure}` });
      }
      if (url === "/admin/logout" && req.method === "POST") return send(res, 200, { ok: true }, "application/json", { "Set-Cookie": "admin=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0" });
      if (url === "/admin/qr" && req.method === "GET") return authed(req) ? send(res, 200, page(true), "text/html") : (res.writeHead(302, { Location: "/admin" }), res.end());
      if (!authed(req)) return send(res, 401, { error: "login karo" });
      if (url === "/admin/api/state" && req.method === "GET") return send(res, 200, { shopName: base.shopName, ...current() });
      if (url === "/admin/api/state" && req.method === "PUT") {
        const next = clean(await readBody(req));
        await saveState(next); state = next; cache = null;
        return send(res, 200, { ok: true, items: next.items.length });
      }
    }
    send(res, 404, "Not found", "text/plain");
  } catch (e) {
    console.error(e.message);
    send(res, e.message === "bad data" || e.message === "json" || e.message === "big" ? 400 : 500, { error: "Save nahi ho paya, dobara try karo" });
  }
}).listen(PORT, async () => {
  state = await loadState();
  console.log(`Chal gaya: port ${PORT} • storage: ${R_URL ? "Upstash Redis" : FILE} • admin: ${PASS ? "ON" : "OFF (ADMIN_PASSWORD set karo)"}`);
});
