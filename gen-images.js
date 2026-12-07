// Chalao: node gen-images.js -> images/ folder me har item ki product-style image (SVG) banti hai.
// Asli photo lagani ho to usi naam ki .jpg/.png/.webp images/ me daal do (build.js usko pehle uthayega).
const fs = require("fs"), path = require("path");
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shade = (hex, p) => { const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v + (p < 0 ? v : 255 - v) * p)));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, "0")).join(""); };

// brand -> [pack color, text color]
const BRANDS = [
  ["aashirvaad","#f08a00","#fff"],["fortune","#d62828","#fff"],["india gate","#7a1f2b","#fff"],["daawat","#1b6b3a","#fff"],
  ["kolam","#2e7d32","#fff"],["tata sampann","#2b4c9b","#fff"],["tata salt","#1d4ea8","#fff"],["tata tea","#8b1a1a","#fff"],
  ["sanchi","#1e88e5","#fff"],["amul","#d62839","#fff"],["britannia","#c8102e","#fff"],["parle","#f9c80e","#8a1c1c"],
  ["hide","#3b2314","#f9c80e"],["maggi","#e4002b","#ffe600"],["lay","#ffd100","#c8102e"],["kurkure","#e8590c","#fff"],
  ["haldiram","#c1121f","#fff"],["cadbury","#4b1d7a","#fff"],["thums","#d90429","#fff"],["coca","#e10600","#fff"],
  ["sprite","#1b9e4b","#fff"],["maaza","#f59e0b","#fff"],["real","#e63946","#fff"],["bisleri","#1d70b8","#fff"],
  ["red label","#b3202a","#fff"],["wagh","#2f7d32","#fff"],["nescafe","#8c1c13","#fff"],["bournvita","#5b2a86","#fff"],
  ["surf","#1e63c6","#fff"],["tide","#f47c20","#fff"],["rin","#1976d2","#fff"],["vim","#2e9b3c","#fff"],
  ["harpic","#1565c0","#fff"],["lizol","#e91e63","#fff"],["lifebuoy","#d32f2f","#fff"],["dettol","#2e7d32","#fff"],
  ["lux","#e91e8c","#fff"],["colgate","#d90429","#fff"],["parachute","#1565c0","#fff"],["clinic","#1e88e5","#fff"],
  ["everest","#c62828","#fff"],["mdh","#b71c1c","#fff"],["saffola","#c62828","#fff"],["madhur","#00897b","#fff"],
];
const BOTTLE = new Set(["🥤","🥭","🧃","💧","🛢️","🧴","🚽","🫙","🫕"]);
const BAR = new Set(["🧼","🧽"]);

function wrap(name, max) { const w = name.split(" "), lines = []; let cur = "";
  for (const x of w) { if ((cur + " " + x).trim().length > max && cur) { lines.push(cur); cur = x; } else cur = (cur + " " + x).trim(); }
  if (cur) lines.push(cur); return lines.slice(0, 3); }

function make(name, unit, emoji, bg) {
  const low = name.toLowerCase();
  const b = BRANDS.find(x => low.startsWith(x[0])) || BRANDS.find(x => low.includes(x[0]));
  const col = b ? b[1] : shade(bg, -0.45), txt = b ? b[2] : "#fff";
  const dark = shade(col, -0.25), light = shade(col, 0.25);
  const lines = wrap(name, 12), fs = Math.max(15, Math.min(26, Math.floor(180 / (Math.max(...lines.map(l => l.length)) * 0.68))));
  const text = lines.map((l, i) => `<text x="200" y="${200 + i * (fs + 5)}" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="${fs}" fill="${txt}">${esc(l)}</text>`).join("");
  let body;
  if (BAR.has(emoji)) {
    body = `<rect x="95" y="110" width="210" height="150" rx="26" fill="${col}"/><rect x="95" y="110" width="210" height="150" rx="26" fill="url(#g)"/>
      <rect x="110" y="122" width="180" height="126" rx="18" fill="none" stroke="${txt}" stroke-opacity=".35" stroke-width="3"/>
      ${lines.map((l, i) => `<text x="200" y="${180 + i * 26 - (lines.length-1)*13}" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="${Math.min(22, Math.floor(170/(Math.max(...lines.map(l=>l.length))*0.68)))}" fill="${txt}">${esc(l)}</text>`).join("")}`;
  } else if (BOTTLE.has(emoji)) {
    body = `<rect x="175" y="42" width="50" height="30" rx="8" fill="${dark}"/>
      <path d="M180 72h40v26c0 14 42 22 42 62v118a22 22 0 0 1-22 22H160a22 22 0 0 1-22-22V160c0-40 42-48 42-62z" fill="${col}"/>
      <path d="M180 72h40v26c0 14 42 22 42 62v118a22 22 0 0 1-22 22H160a22 22 0 0 1-22-22V160c0-40 42-48 42-62z" fill="url(#g)"/>
      <rect x="138" y="160" width="124" height="104" fill="#fff" fill-opacity=".92"/>
      ${lines.map((l, i) => `<text x="200" y="${192 + i * 24}" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="19" fill="${col}">${esc(l)}</text>`).join("")}`;
  } else {
    body = `<rect x="92" y="64" width="216" height="236" rx="12" fill="${col}"/>
      <rect x="92" y="64" width="216" height="236" rx="12" fill="url(#g)"/>
      <rect x="92" y="64" width="216" height="20" rx="8" fill="${dark}"/><rect x="92" y="280" width="216" height="20" rx="8" fill="${dark}"/>
      <circle cx="200" cy="136" r="36" fill="#fff" fill-opacity=".95"/>
      <text x="200" y="150" text-anchor="middle" font-size="40">${emoji}</text>${text}`;
  }
  const badge = `<g><rect x="150" y="318" width="100" height="30" rx="15" fill="#fff" stroke="${col}" stroke-width="2.5"/><text x="200" y="339" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="16" fill="${dark}">${esc(unit)}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 360"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>
<rect width="400" height="360" fill="${bg}"/><ellipse cx="200" cy="306" rx="95" ry="10" fill="#000" fill-opacity=".12"/>${body}${badge}</svg>`;
}

const dir = path.join(__dirname, "images"); fs.mkdirSync(dir, { recursive: true });
let n = 0;
for (const c of JSON.parse(fs.readFileSync(path.join(__dirname, "items.json"), "utf8")))
  for (const [name, unit, , , emoji] of c.items) {
    fs.writeFileSync(path.join(dir, slug(name + " " + unit) + ".svg"), make(name, unit, emoji, c.bg)); n++;
  }
console.log(`${n} images ban gayi: images/`);
