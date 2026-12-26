/* L’Éclair du français — service worker, limité au dossier du site.
   - L’application (page, styles, scripts, données générales) : réseau d’abord, copie locale si le réseau manque.
   - Les unités téléchargées par l’utilisateur (js/hors-ligne.js) : copie locale d’abord.
   - Le reste (autres livres) n’est jamais mis en cache tout seul.
   VERSION est inscrite par outils/generer-hors-ligne.py. */
const VERSION = "4c07140558";
const BASE = new URL("./", self.location).href, P = "eclair|" + new URL(BASE).pathname + "|", APP = P + "app";
const rel = url => url.startsWith(BASE) ? decodeURI(url.slice(BASE.length).replace(/[?#].*$/, "")) : null;

self.addEventListener("install", e => e.waitUntil((async () => {
  const list = (await (await fetch(BASE + "data/hors-ligne.json", { cache: "no-cache" })).json()).app, c = await caches.open(APP);
  /* un fichier manquant ne doit pas empêcher le reste ; la page d’accueil, elle, est indispensable */
  await c.add(new Request(BASE + "index.html", { cache: "no-cache" }));
  for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(([f]) => c.add(new Request(BASE + f, { cache: "no-cache" })).catch(() => {})));
  await c.add(new Request(BASE + "data/hors-ligne.json")).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const r = e.request, f = rel(r.url);
  /* « ?v= » : demande du téléchargement lui-même, toujours prise sur le réseau */
  if (r.method !== "GET" || f == null || /[?&]v=/.test(r.url) || f === "sw.js" || f === "js/offline.js") return;
  if (/^(pages|media\/(?!ui|covers))/.test(f)) return e.respondWith(book(r, f));
  if (r.mode === "navigate" && !/^(index\.html)?$/.test(f)) return;             // pages de leçon : réseau seulement
  if (!r.mode || r.mode === "navigate" || /^(index\.html$|manifest|favicon|apple|css\/|js\/|fonts\/|data\/|media\/(ui|covers)\/)/.test(f) || f === "") e.respondWith(app(r, f || "index.html"));
});
const stored = async f => {
  for (const k of await caches.keys()) if (k.startsWith(P)){ const x = await (await caches.open(k)).match(BASE + f); if (x) return x; }
};
async function app(r, f){
  const c = await caches.open(APP), url = BASE + f, unit = /^data\/(cp|ce1|ce2|cm1|cm2|ce6)-/.test(f);
  try {
    const net = await limit(fetch(r), 6000);
    if (net.ok && net.status === 200 && !unit) e2(c.put(url, net.clone()));      // garde la copie locale à jour
    if (net.ok) return net;
    return await stored(f) || net;
  } catch (err) { const x = await stored(f); if (x) return x; throw err; }
}
const e2 = p => p.catch(() => {});                                               // plus de place : on continue sans copie
const limit = (p, ms) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error("réseau trop lent")), ms); p.then(v => { clearTimeout(t); ok(v); }, x => { clearTimeout(t); ko(x); }); });
async function book(r, f){
  const x = await stored(f);
  if (!x) return fetch(r);
  const range = /^bytes=(\d*)-(\d*)$/.exec(r.headers.get("range") || "");
  if (!range || !range[1] && !range[2]) return x;
  /* le lecteur audio demande des morceaux : on les découpe dans la copie locale */
  const b = await x.blob(), n = b.size, from = range[1] ? +range[1] : Math.max(0, n - +range[2]), to = range[1] && range[2] ? Math.min(+range[2], n - 1) : n - 1;
  if (from >= n || from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${n}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { "Content-Type": x.headers.get("Content-Type") || "audio/mpeg", "Accept-Ranges": "bytes", "Content-Range": `bytes ${from}-${to}/${n}`, "Content-Length": String(to - from + 1) } });
}
