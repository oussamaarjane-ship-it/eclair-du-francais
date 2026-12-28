/* Guides pédagogiques (rubrique des enseignants, même code que l’Espace enseignants).
   #guides : l’étagère. #guide-cp, #guide-cp-p023 : le guide, avec son sommaire, la recherche dans le texte et les pages du manuel citées.
   Les PDF (guides/<niveau>.pdf) sont dessinés par PDF.js, chargé seulement ici. Contenu : data/guides.json (outils/guides.py). */
"use strict";
{
const E = window.eclair, { $, esc, getJSON, store, level } = E, P = E.profs, el = P.el;
const pad3 = n => String(n).padStart(3, "0"), mo = lv => `guides/${lv}.pdf`, here = h => location.hash.slice(1) === h;
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const BACK = icon('<path d="m14.5 5-7 7 7 7"/>'), DOWN = icon('<path d="M12 4v11m-5-4.5 5 5 5-5M5 20h14"/>'), LIST = icon('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'), LOUPE = icon('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'), BOOK = icon('<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zm0 0v14"/>');
let S = null, lib = null;

/* ---------- l’étagère ---------- */
async function shelf(){
  const all = await getJSON("data/guides.json"); if (!here("guides")) return;
  P.open("Guides pédagogiques");
  const card = l => { const g = all[l.id], pos = +store.get("guide." + l.id) || 0; return `<li><a class="gp-card" href="#guide-${l.id}${pos > 1 ? "-p" + pad3(pos) : ""}"><img src="media/ui/guides/${l.id}.webp" width="420" height="${Math.round(420 / g.ratio)}" alt=""><span><b>${esc(l.name)}</b><small>${esc(l.grade)}</small><em>${pos > 1 ? "Reprendre page " + pos : g.pages + " pages"}</em></span></a><a class="gp-dl" href="${mo(l.id)}" download="guide-eclair-${l.id}.pdf" aria-label="Télécharger le guide ${esc(l.name)}">${DOWN}PDF</a></li>`; };
  const row = (t, f) => { const ls = E.allLevels.filter(l => all[l.id] && f(l)); return ls.length ? `<h2 class="es-h">${t}</h2><ul class="gp-shelf">${ls.map(card).join("")}</ul>` : ""; };
  el.innerHTML = `<div class="es lv-ui">${P.barre}<a class="retour" href="#" aria-label="Revenir au menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>Menu</a><main class="es-in"><header class="es-head"><h1>Guides pédagogiques</h1><p>Pour les enseignants : le déroulement des séances, jour par jour, avec les pages du manuel.</p></header>
    ${row("Maternelle", l => l.stage)}${row("Primaire", l => !l.stage)}<p class="gp-more"><a class="es-btn" href="#enseignants">Espace enseignants</a></p></main></div>`;
}

/* ---------- le guide ---------- */
async function reader(lv, page){
  const h = location.hash;
  if (S?.lv === lv && el.contains(S.box)){ if (page) go(page); return; }
  const [all, themes] = await Promise.all([getJSON("data/guides.json"), getJSON("data/voyage.json").catch(() => ({}))]), g = all[lv.id];
  if (location.hash !== h) return; if (!g) return location.replace("#guides");
  P.open("Guide pédagogique " + lv.name);
  const title = u => g.titles[u - 1] || themes[lv.id]?.find(x => x.n === u)?.title || "", unit = (r, i) => `<li><a class="gp-u" href="#guide-${lv.id}-p${pad3(r[0])}" data-g="${r[0]}"><small>${g.part} ${i + 1}</small>${esc(title(i + 1))}</a><div>${r.map((p, w) => `<a href="#guide-${lv.id}-p${pad3(p)}" data-g="${p}" data-w="${i}-${w}" aria-label="${g.part} ${i + 1}, semaine ${w + 1}, page ${p}">${w + 1}</a>`).join("")}</div></li>`;
  el.innerHTML = `<div class="es lv-ui gp">${P.barre}<div class="gp-body">
    <aside class="gp-side"><div class="gp-top"><a class="gp-back" href="#guides">${BACK}<span>Guides</span></a><h1>Guide ${esc(lv.name)}</h1><button type="button" class="gp-menu" aria-expanded="false" aria-controls="gpPanel">${LIST}Sommaire</button></div>
      <div class="gp-panel" id="gpPanel"><form class="gp-find" role="search"><label class="sr" for="gpQ">Chercher dans le guide</label>${LOUPE}<input id="gpQ" type="search" placeholder="Chercher dans le guide" autocomplete="off" enterkeyhint="search"></form>
        <p class="gp-state" role="status"></p><ol class="gp-hits" hidden></ol>
        <nav class="gp-toc" aria-label="Sommaire du guide">${g.front.length ? `<ul class="gp-front">${g.front.map(([p, t]) => `<li><a href="#guide-${lv.id}-p${pad3(p)}" data-g="${p}">${esc(t)}</a></li>`).join("")}</ul>` : ""}<p class="gp-lab">Semaines de chaque ${g.part.toLowerCase()}</p><ul class="gp-units">${g.weeks.map(unit).join("")}</ul></nav>
        <a class="es-btn gp-get" href="${mo(lv.id)}" download="guide-eclair-${lv.id}.pdf">${DOWN}Télécharger le PDF</a></div></aside>
    <div class="gp-main"><div class="gp-scroll" tabindex="0" aria-label="Pages du guide"><div class="gp-pages">${Array.from({ length: g.pages }, (_, i) => `<section class="gp-page" data-p="${i + 1}" aria-label="Page ${i + 1}">${man(lv, g, i + 1)}<div class="gp-sheet" style="aspect-ratio:${g.ratio}"></div></section>`).join("")}</div></div>
      <div class="lv-pill gp-pill" role="group" aria-label="Pages et zoom"><button type="button" data-z="-1" aria-label="Réduire">−</button><button type="button" class="lv-pct" aria-label="Taille normale">100 %</button><button type="button" data-z="1" aria-label="Agrandir">+</button><i></i><label class="gp-num"><span class="sr">Aller à la page</span><input id="gpN" inputmode="numeric" maxlength="3" value="1"> / ${g.pages}</label></div></div></div></div>`;
  const box = el.firstElementChild, scroll = box.querySelector(".gp-scroll"), me = S = { lv, g, box, scroll, list: [...box.querySelectorAll(".gp-page")], page: 1, zoom: 1, live: new Map(), hits: "", text: null };
  size(); go(page || +store.get("guide." + lv.id) || 1);
  scroll.addEventListener("scroll", () => { if (!me.tick) me.tick = requestAnimationFrame(() => { me.tick = 0; if (S === me) seen(); }); }, { passive: true });
  me.ro = new ResizeObserver(() => { if (S === me && scroll.clientWidth && scroll.clientWidth !== me.w) keep(size); }); me.ro.observe(scroll);
  box.addEventListener("click", click); box.querySelector(".gp-find").addEventListener("submit", e => { e.preventDefault(); find($("gpQ").value); });
  $("gpQ").addEventListener("input", e => { clearTimeout(me.wait); me.wait = setTimeout(() => S === me && find(e.target.value), 350); });
  const num = $("gpN"), jump = () => { const n = parseInt(num.value, 10); if (n >= 1 && n <= g.pages) go(n); else num.value = me.page; };
  num.addEventListener("focus", () => num.select()); num.addEventListener("change", jump); num.addEventListener("keydown", e => { if (e.key === "Enter"){ jump(); num.blur(); } });
  try {
    lib ||= import(new URL("guides/pdfjs/pdf.js", document.baseURI).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL("guides/pdfjs/pdf.worker.js", document.baseURI).href; return m; });
    me.lib = await lib; me.task = me.lib.getDocument({ url: mo(lv.id), isEvalSupported: false }); me.pdf = await me.task.promise;
    if (S !== me) return me.task.destroy(); draw();
  } catch (x) { lib = me.lib ? lib : null; if (S === me) scroll.insertAdjacentHTML("afterbegin", `<p class="gp-fail" role="alert">Le guide ne s’ouvre pas ici. Vérifiez la connexion, ou <a href="${mo(lv.id)}" download>téléchargez le PDF</a>.</p>`); }
}
/* pages du manuel citées sur cette page du guide */
const man = (lv, g, n) => `<div class="gp-cap"><b>${n}</b>${(g.manuel[n] || []).map(([a, b]) => `<a href="#${lv.id}-p${pad3(a)}">${BOOK}Manuel ${label(lv, a)}${b > a ? "-" + label(lv, b) : ""}</a>`).join("")}</div>`;
const label = (lv, n) => lv.id === "cm2" && n >= 84 ? n - 2 : n;            // numéro imprimé (décalage du manuel CM2)

function leave(){ if (!S) return; S.ro?.disconnect(); clearTimeout(S.wait); S.live.forEach(x => x.job?.cancel()); S.task?.destroy(); S = null; }
function size(){ const w = S.w = S.scroll.clientWidth, base = Math.min(w - (w < 700 ? 12 : 56), 880); S.pw = Math.round(base * S.zoom); S.box.style.setProperty("--pw", S.pw + "px"); S.live.forEach(clear); S.live.clear(); if (S.pdf) draw(); }
/* garde l’endroit lu quand la taille change */
function keep(f){ const p = S.list[S.page - 1], r = (S.scroll.scrollTop - p.offsetTop) / p.offsetHeight; f(); S.scroll.scrollTop = p.offsetTop + r * p.offsetHeight; seen(); }
function zoom(z){ z = Math.min(3, Math.max(.5, z)); if (z === S.zoom) return; keep(() => { S.zoom = z; size(); }); S.scroll.scrollLeft = (S.scroll.scrollWidth - S.scroll.clientWidth) / 2; S.box.querySelector(".lv-pct").textContent = Math.round(z * 100) + " %"; }
function go(n){ n = Math.min(S.g.pages, Math.max(1, n)); S.scroll.scrollTop = S.list[n - 1].offsetTop - 6; S.page = 0; seen(n); }
function seen(force){
  const mid = S.scroll.scrollTop + S.scroll.clientHeight * .35; let a = 0, b = S.list.length - 1;
  while (a < b){ const m = (a + b + 1) >> 1; S.list[m].offsetTop <= mid ? a = m : b = m - 1; }
  const n = force || a + 1; if (n !== S.page){
    S.page = n; store.set("guide." + S.lv.id, n); if (document.activeElement !== $("gpN")) $("gpN").value = n;
    history.replaceState(history.state, "", `#guide-${S.lv.id}-p${pad3(n)}`);
    let at = null; S.g.weeks.forEach((r, i) => r.forEach((p, w) => { if (p <= n) at = `${i}-${w}`; }));
    S.box.querySelectorAll(".gp-toc [aria-current]").forEach(x => x.removeAttribute("aria-current"));
    const cur = at ? S.box.querySelector(`[data-w="${at}"]`) : [...S.box.querySelectorAll(".gp-front a")].findLast(x => +x.dataset.g <= n); cur?.setAttribute("aria-current", "true"); cur?.closest(".gp-units>li")?.querySelector(".gp-u").setAttribute("aria-current", "true");
    const nav = S.box.querySelector(".gp-panel"); if (cur && nav.clientHeight){ const r = cur.getBoundingClientRect(), k = nav.getBoundingClientRect(); if (r.top < k.top + 60 || r.bottom > k.bottom - 70) nav.scrollTop += r.top - k.top - k.height / 2; }
  }
  draw();
}

/* ---------- dessin des pages proches ---------- */
function clear(x){ x.job?.cancel(); x.sheet.replaceChildren(); }
function draw(){
  if (!S?.pdf) return; const lo = Math.max(1, S.page - 1), hi = Math.min(S.g.pages, S.page + 2);
  S.live.forEach((x, n) => { if (n < lo - 2 || n > hi + 2){ clear(x); S.live.delete(n); } });
  for (const n of [S.page, ...Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)]) if (!S.live.has(n)) one(S, n);
}
async function one(me, n){
  const x = { sheet: me.list[n - 1].querySelector(".gp-sheet") }, ok = () => S === me && me.live.get(n) === x; me.live.set(n, x);
  try {
    const p = await me.pdf.getPage(n); if (!ok()) return;
    const k = me.pw / p.getViewport({ scale: 1 }).width, view = p.getViewport({ scale: k }), dpr = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(12e6 / (view.width * view.height)));
    const c = document.createElement("canvas"); c.width = Math.round(view.width * dpr); c.height = Math.round(view.height * dpr);
    x.job = p.render({ canvasContext: c.getContext("2d"), viewport: view, transform: [dpr, 0, 0, dpr, 0, 0] }); await x.job.promise; if (!ok()) return;
    const t = document.createElement("div"); t.className = "gp-text"; t.style.setProperty("--scale-factor", k); x.sheet.replaceChildren(c, t);
    const layer = new me.lib.TextLayer({ textContentSource: p.streamTextContent(), container: t, viewport: view }); await layer.render(); if (ok()) mark(x);
  } catch (e) { if (e?.name !== "RenderingCancelledException" && ok()) me.live.delete(n); }
}

/* ---------- recherche ----------
   Dans ces PDF, « ti », « tt » et « fi » sont souvent une seule lettre soudée, lue « t » ou « f » : on compare sans en tenir compte. */
const fold = s => s.normalize("NFKD").replace(/[\u0300-\u036f\u0000-\u001f\ufffd]/g, "").toLowerCase().replace(/[’`´]/g, "'").replace(/œ/g, "oe").replace(/t[ti]+/g, "t").replace(/f[fil]+/g, "f").replace(/\s+/g, " ");
function mark(x){ const q = S.hits, ws = q.split(" ").filter(w => w.length > 2); x.sheet.querySelectorAll(".gp-text span").forEach(s => { const t = q && fold(s.textContent); s.classList.toggle("hit", !!q && (t.includes(q) || ws.length > 1 && t.trim().length > 2 && ws.some(w => t.includes(w)))); }); }
async function texts(me){
  const out = [], state = me.box.querySelector(".gp-state");
  for (let n = 1; n <= me.g.pages; n++){
    const c = await (await me.pdf.getPage(n)).getTextContent(); if (S !== me) return null;
    const raw = c.items.map(i => i.str + (i.hasEOL ? " " : "")).join("").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ");
    out.push([raw, fold(raw)]); if (n % 20 === 0 && me.hits) state.textContent = `Lecture du guide : ${Math.round(n / me.g.pages * 100)} %`;
  }
  return out;
}
async function find(q){
  const me = S, state = me.box.querySelector(".gp-state"), ol = me.box.querySelector(".gp-hits"), nav = me.box.querySelector(".gp-toc"); q = fold(q).trim(); me.hits = q.length > 1 ? q : "";
  me.live.forEach(mark); if (!me.hits){ state.textContent = ""; ol.hidden = true; nav.hidden = false; return; }
  if (!me.pdf){ state.textContent = "Le guide se charge…"; await me.task?.promise.catch(() => {}); }
  const all = await (me.text ||= texts(me)); if (S !== me || !all || me.hits !== q) return;
  const ws = q.split(" "), res = [];
  all.forEach(([raw, f], i) => { let at = f.indexOf(q); const whole = at >= 0; if (!whole && ws.length > 1 && ws.every(w => f.includes(w))) at = f.indexOf(ws.reduce((a, b) => b.length > a.length ? b : a)); if (at >= 0) res.push([i + 1, whole, raw, at / f.length]); });
  res.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const near = (raw, r) => { /* l’extrait vient du texte d’origine, retrouvé autour de la même proportion */ const words = raw.split(" "), key = ws.reduce((a, b) => b.length > a.length ? b : a), goal = r * words.length; let best = -1; words.forEach((w, i) => { if (fold(w).includes(key) && (best < 0 || Math.abs(i - goal) < Math.abs(best - goal))) best = i; }); return best < 0 ? raw.slice(0, 90) : words.slice(Math.max(0, best - 6), best).map(esc).concat(`<mark>${esc(words[best])}</mark>`, words.slice(best + 1, best + 8).map(esc)).join(" "); };
  state.textContent = res.length ? `${res.length} ${res.length > 1 ? "pages trouvées" : "page trouvée"}` : "Aucune page trouvée. Essayez un seul mot.";
  ol.innerHTML = res.slice(0, 80).map(([n, , raw, r]) => `<li><a href="#guide-${me.lv.id}-p${pad3(n)}" data-g="${n}"><b>p. ${n}</b>${near(raw, r)}</a></li>`).join(""); ol.hidden = !res.length; nav.hidden = !!res.length;
}

function menu(on){ const b = S.box.querySelector(".gp-menu"); on ??= b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", on); S.box.classList.toggle("open", on); }
function click(e){
  const a = e.target.closest("[data-g]"), z = e.target.closest("[data-z]");
  if (a){ if (e.ctrlKey || e.metaKey) return; e.preventDefault(); menu(false); go(+a.dataset.g); }
  else if (z) zoom(S.zoom + z.dataset.z * .25); else if (e.target.closest(".lv-pct")) zoom(1); else if (e.target.closest(".gp-menu")) menu();
}
addEventListener("keydown", e => {
  if (!S || !el.contains(S.box) || !S.box.offsetWidth || e.target.closest?.("input") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") menu(false); else if (e.key === "ArrowRight" || e.key === "PageDown"){ e.preventDefault(); go(S.page + 1); } else if (e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); go(S.page - 1); }
});

/* appelé par le routeur ; renvoie false si l’adresse n’est pas à nous */
E.guides = h => {
  const m = h.match(/^guide-(ps|ms|gs|cp|ce1|ce2|cm1|cm2|ce6)(?:-p(\d{1,3}))?$/), lv = m && level(m[1]);
  if (S && S.lv !== lv) leave();
  if (h !== "guides" && !lv) return false;
  if (!P.entree()) return P.verrou(() => E.guides(h), "Guides pédagogiques"), true;
  return lv ? reader(lv, +m[2] || 0) : shelf();
};
}
