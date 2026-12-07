// Chalao: node build.js -> dist/index.html + dist/images (.env/Render env vars + items.json + template.html + images/ se)
const fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.resolve(__dirname, f), "utf8");

// 1) Local .env (optional; Render pe nahi hoga)
const E = {};
if (fs.existsSync(path.resolve(__dirname, ".env"))) {
  read(".env").split(/\r?\n/).forEach(l => {
    l = l.trim(); const i = l.indexOf("=");
    if (!l || l[0] === "#" || i < 0) return;
    E[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
  });
}
// 2) Render ke Environment variables ko priority
for (const k of ["SHOP_NAME","WHATSAPP","CALL_NUMBER","DELIVERY_TIME","AREA","MIN_ORDER","DELIVERY_CHARGE","FREE_ABOVE","CLOSED","CLOSED_MSG","STORE_LINK"])
  if (process.env[k] !== undefined && process.env[k] !== "") E[k] = process.env[k];

const num = (k, d) => E[k] === undefined || E[k] === "" ? d : Number(E[k]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const digits = s => String(s || "").replace(/\D/g, "").slice(-10);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const whatsapp = digits(E.WHATSAPP);
if (whatsapp.length !== 10) throw new Error("WHATSAPP (10 ank ka) .env ya Render Environment variables mein set karo");
const call = digits(E.CALL_NUMBER) || whatsapp;

// Photo: images/ me "naam-unit" ya "naam" wali file dhoondho. Asli photo (jpg/png/webp) ko SVG se pehle priority.
const imgDir = path.resolve(__dirname, "images");
const findPhoto = (name, unit) => {
  for (const base of [slug(name + " " + unit), slug(name)])
    for (const ext of ["webp", "jpg", "jpeg", "png", "svg"])
      if (fs.existsSync(path.join(imgDir, base + "." + ext))) return "images/" + base + "." + ext;
  return "";
};

let n = 0, withPhoto = 0; const categories = [], items = [];
for (const c of JSON.parse(read("items.json"))) {
  categories.push(c.cat);
  for (const [name, unit, price, mrp, emoji, out] of c.items) {
    const photo = findPhoto(name, unit); if (photo) withPhoto++;
    items.push({ id: "i" + (++n), name, unit, price, mrp: mrp || 0, cat: c.cat, emoji, bg: c.bg, photo, out: !!out });
  }
}
const cfg = {
  shopName: E.SHOP_NAME || "Meri Dukaan", whatsapp,
  deliveryTime: E.DELIVERY_TIME || "30 Min", area: E.AREA || "",
  minOrder: num("MIN_ORDER", 0), deliveryCharge: num("DELIVERY_CHARGE", 0), freeAbove: num("FREE_ABOVE", 0),
  closed: /^(1|true|yes)$/i.test(E.CLOSED || ""), closedMsg: E.CLOSED_MSG || "Dukaan abhi band hai.",
  storeLink: E.STORE_LINK || "", categories, items
};

const css = `
.strip{display:flex;gap:8px;overflow-x:auto;padding:10px 12px 2px;scrollbar-width:none;max-width:760px;margin:0 auto}
.strip span{flex:0 0 auto;background:#fff;border:1.5px dashed var(--g);border-radius:20px;padding:6px 12px;font-size:13px;font-weight:700;color:var(--gd)}
.callfab{position:fixed;z-index:29;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));width:54px;height:54px;border-radius:50%;background:var(--y);border:2px solid var(--gd);font-size:24px;display:flex;align-items:center;justify-content:center;text-decoration:none;box-shadow:0 4px 0 var(--gd)}
.foot{text-align:center;padding:22px 14px 8px;color:var(--mut);font-size:13px;line-height:1.7}
.foot b{display:block;font-family:var(--head);font-size:17px;color:var(--gd)}
.foot a{color:var(--g);font-weight:800}`;
const strip = `<div class="strip"><span>🛵 ${esc(cfg.deliveryTime)} mein delivery</span>${cfg.freeAbove ? `<span>🆓 ₹${cfg.freeAbove} se upar free delivery</span>` : ""}<span>💵 Cash / UPI</span><span>✅ Ghar jaisa bharosa</span></div>`;
const foot = `<div class="foot"><b>${esc(cfg.shopName)}</b>📍 ${esc(cfg.area)}<br>📞 <a href="tel:+91${call}">${call}</a></div><a class="callfab" href="tel:+91${call}" aria-label="Dukaan ko call karo">📞</a>`;

let html = read(process.argv[2] || "template.html");
const json = JSON.stringify(cfg, null, 2).replace(/</g, "\\u003c");
const before = html;
html = html
  .replace(/(<script type="application\/json" id="cfg">)[\s\S]*?(<\/script>)/, (a, o, c) => o + "\n" + json + "\n" + c)
  .replace("</style>", () => css + "\n</style>")
  .replace("</nav>", () => "</nav>\n" + strip)
  .replace("</main>", () => "</main>\n" + foot);
if (html === before) throw new Error("template.html mein cfg block nahi mila");

const dist = path.join(__dirname, "dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, "index.html"), html);
if (fs.existsSync(imgDir)) fs.cpSync(imgDir, path.join(dist, "images"), { recursive: true });
console.log(`Ho gaya: dist/index.html (${items.length} items, ${categories.length} categories, ${withPhoto} photos)`);
