/* Export des QR codes : un SVG par page et par activité, et un index CSV (niveau, unité, page imprimée, cible, URL).
   node outils/qr/exporter.js <dossier> [adresse d’essai]
   Sans adresse confirmée dans js/config.js, l’adresse d’essai est obligatoire et chaque SVG porte « ESSAI ».
   Chaque image est relue avec jsQR (npm i jsqr, ou JSQR=/chemin/jsQR.js) et comparée à l’adresse attendue. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "../.."), [, , OUT, TRIAL] = process.argv;
const ctx = vm.createContext({}); for (const f of ["js/config.js", "js/vendor/qrcode.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx);
const { ECLAIR_CONFIG: CFG, eclairLien, qrcode } = ctx, final = CFG.confirmed;
const stop = m => { console.error("Arrêt : " + m); process.exit(1); };
if (!OUT) stop("indiquez le dossier de sortie.");
if (final && !/^https:\/\/[^/?#]+\/([^?#]*\/)?$/.test(CFG.publicUrl)) stop("publicUrl doit être en https:// et finir par « / ».");
if (!final && !TRIAL) stop("adresse publique non confirmée dans js/config.js : donnez une adresse d’essai.");
let jsQR; try { jsQR = require(process.env.JSQR || "jsqr"); } catch { stop("jsQR introuvable (npm i jsqr)."); } jsQR = jsQR.default || jsQR;
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), pad = n => String(n).padStart(3, "0"), xml = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const KIND = { oral: "Dialogue", quiz: "Exercice", exercice: "Exercice", chant: "Chant", poesie: "Poésie" }, M = 4;

const rows = [];
for (const lv of read("data/levels.json")){
  const toc = read(`data/${lv.id}-toc.json`), printed = n => n - (toc.printedOffset || 0) + (toc.printedShift && n >= toc.printedShift.from ? toc.printedShift.by : 0);
  const unit = n => toc.units.find(u => n >= u.start && n <= u.end);
  for (let n = 1; n <= lv.pages; n++){ const u = unit(n), e = u?.entries.filter(x => x.page <= n).pop(); rows.push({ lv, u: u?.n || "", n, p: printed(n), kind: "Page", title: e?.title || e?.label || [...toc.front || [], ...toc.back || []].filter(x => x.page <= n).pop()?.title || "", target: `${lv.id}-p${pad(n)}` }); }
  for (const a of read(`data/${lv.id}-activities.json`)){
    if (a.printedPage !== printed(a.pdfPage)) stop(`page imprimée incohérente : ${a.id}`);
    rows.push({ lv, u: a.unit, n: a.pdfPage, p: a.printedPage, kind: KIND[a.type], title: a.title, target: a.id });
  }
}
const seen = new Map(), bad = [];
fs.mkdirSync(OUT, { recursive: true });
for (const r of rows){
  r.url = eclairLien(r.target, TRIAL || "");
  if (seen.has(r.url)) bad.push(`doublon : ${r.target} et ${seen.get(r.url)}`); seen.set(r.url, r.target);
  const qr = qrcode(0, "M"); qr.addData(r.url); qr.make();
  const n = qr.getModuleCount(), W = n + 2 * M; let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + M} ${y + M}h1v1h-1z`;
  const label = `${r.lv.name} · p. ${r.p}${r.kind === "Page" ? "" : " · " + r.kind}`, H = W + (final ? 4 : 8);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><title>${xml(label + " · " + r.title)}</title><path fill="#fff" d="M0 0h${W}v${H}H0z"/><path shape-rendering="crispEdges" d="${d}"/><g font-family="sans-serif" font-size="2.600" text-anchor="middle"><text x="${W / 2}" y="${W + 1}">${xml(label)}</text>${final ? "" : `<text x="${W / 2}" y="${W + 5.500}" fill="#c00" font-weight="bold">ESSAI · NE PAS IMPRIMER</text>`}</g></svg>`;
  r.file = `${r.lv.id}/${final ? "" : "ESSAI-"}${r.target}.svg`; fs.mkdirSync(path.join(OUT, r.lv.id), { recursive: true }); fs.writeFileSync(path.join(OUT, r.file), svg);
  /* relecture : on redessine les carrés écrits dans le fichier SVG, puis on décode */
  const S = 4, px = W * S, img = new Uint8ClampedArray(px * px * 4).fill(255);
  for (const m of fs.readFileSync(path.join(OUT, r.file), "utf8").matchAll(/M(\d+) (\d+)h1v1h-1z/g)) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) img.fill(0, ((+m[2] * S + y) * px + +m[1] * S + x) * 4, ((+m[2] * S + y) * px + +m[1] * S + x) * 4 + 3);
  const got = jsQR(img, px, px, { inversionAttempts: "dontInvert" })?.data;
  if (got !== r.url) bad.push(`relecture : ${r.target} → ${got}`);
}
const cell = v => `"${String(v).replace(/"/g, '""')}"`;
fs.writeFileSync(path.join(OUT, final ? "index-qr.csv" : "index-qr-ESSAI.csv"), "\ufeff" + ["niveau;unité;page imprimée;page du fichier;type;titre;cible;URL;fichier", ...rows.map(r => [r.lv.name, r.u, r.p, r.n, r.kind, r.title, r.target, r.url, r.file].map(cell).join(";"))].join("\r\n") + "\r\n");
console.log(`${rows.length} QR ${final ? "définitifs" : "d’essai"} : ${rows.length - bad.filter(b => b[0] === "r").length} relus et conformes, ${bad.filter(b => b[0] === "d").length} doublon(s)`);
if (bad.length) stop(bad.slice(0, 20).join("\n"));
