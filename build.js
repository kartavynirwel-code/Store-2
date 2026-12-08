// Chalao: node build.js   ->  dist/index.html banegi (.env/env vars + items.json + template.html se)
const fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.resolve(__dirname, f), "utf8");

// 1) Local .env (optional, Render pe nahi hoga)
const E = {};
const envFile = path.resolve(__dirname, ".env");
if (fs.existsSync(envFile)) {
  read(".env").split(/\r?\n/).forEach(l => {
    l = l.trim(); const i = l.indexOf("=");
    if (!l || l[0] === "#" || i < 0) return;
    E[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
  });
}

// 2) Render / system environment variables ko priority
for (const k of [
  "SHOP_NAME", "WHATSAPP", "CALL_NUMBER", "DELIVERY_TIME", "AREA",
  "MIN_ORDER", "DELIVERY_CHARGE", "FREE_ABOVE", "CLOSED", "CLOSED_MSG", "STORE_LINK"
]) {
  if (process.env[k] !== undefined && process.env[k] !== "") E[k] = process.env[k];
}

const num = (k, d) => E[k] === undefined || E[k] === "" ? d : Number(E[k]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const digits = s => String(s || "").replace(/\D/g, "").slice(-10);

const whatsapp = digits(E.WHATSAPP);
if (whatsapp.length !== 10) throw new Error("WHATSAPP (10 ank ka) .env ya Render Environment variables mein set karo");
const call = digits(E.CALL_NUMBER) || whatsapp;

let n = 0; const categories = [], items = [];
for (const c of JSON.parse(read("items.json"))) {
  categories.push(c.cat);
  for (const [name, unit, price, mrp, emoji, out] of c.items)
    items.push({ id: "i" + (++n), name, unit, price, mrp: mrp || 0, cat: c.cat, emoji, bg: c.bg, photo: "", out: !!out });
}
const cfg = {
  shopName: E.SHOP_NAME || "Meri Dukaan", whatsapp,
  deliveryTime: E.DELIVERY_TIME || "30 Min", area: E.AREA || "",
  minOrder: num("MIN_ORDER", 0), deliveryCharge: num("DELIVERY_CHARGE", 0), freeAbove: num("FREE_ABOVE", 0),
  closed: /^(1|true|yes)$/i.test(E.CLOSED || ""), closedMsg: E.CLOSED_MSG || "Dukaan abhi band hai.",
  storeLink: E.STORE_LINK || "", categories, items
};

const tick = [`${cfg.deliveryTime} mein delivery`, cfg.freeAbove ? `₹${cfg.freeAbove} se upar free delivery` : "", "Cash / UPI", "Ghar jaisa bharosa", "Roz taaza saamaan"].filter(Boolean).map(s => `<span>${esc(s)}</span>`).join("");
const strip = `<div class="strip"><div class="track">${tick.repeat(8)}</div></div>`;
const callShown = call.replace(/(\d{5})(\d{5})/, "$1 $2");
const foot = `<footer class="foot"><b>${esc(cfg.shopName)}</b>${esc(cfg.area)}<br>Call: <a href="tel:+91${call}">${callShown}</a><small>Order seedha WhatsApp par dukaan tak pahunchta hai.</small></footer><a class="callfab" href="tel:+91${call}" aria-label="Dukaan ko call karo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg></a>`;

let html = read(process.argv[2] || "template.html");
const json = JSON.stringify(cfg, null, 2).replace(/</g, "\\u003c");
const before = html;
html = html
  .replace(/(<script type="application\/json" id="cfg">)[\s\S]*?(<\/script>)/, (a, o, c) => o + "\n" + json + "\n" + c)
  .replace('<header id="header">', () => strip + '\n<header id="header">')
  .replace("</main>", () => "</main>\n" + foot);
if (html === before) throw new Error("template.html mein cfg block nahi mila");
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist", "index.html"), html);
console.log(`Ho gaya: dist/index.html (${items.length} items, ${categories.length} categories)`);
