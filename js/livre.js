/* Le livre ouvert : lecteur des manuels d’après la maquette de REDA (décembre 2026).
   Il remplace l’affichage de #reader ; les pages restent celles du manuel. En maternelle, un niveau réunit plusieurs livres.
   L’état (page, voix, activités) appartient à js/app.js, qui appelle render(). */
(() => {
const E = window.eclair, { $, esc, pad3 } = E;
const I = {
  back: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>',
  home: '<path d="M3 11.5 12 3.5l9 8M5.5 9.5V20.5h4.5v-6h4v6h4.5V9.5"/>',
  oral: '<path d="M4 15v-2.5a8 8 0 0 1 16 0V15"/><path d="M4 14.5h2.2a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5.5A2.5 2.5 0 0 1 3 18v-2.5a1 1 0 0 1 1-1zM20 14.5h-2.2a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h.7A2.5 2.5 0 0 0 21 18v-2.5a1 1 0 0 0-1-1z"/>',
  lire: '<path d="M12 6.5C9.5 4.8 6 4.5 2.5 5v14c3.5-.5 7-.2 9.5 1.5 2.5-1.7 6-2 9.5-1.5V5C18 4.5 14.5 4.8 12 6.5zm0 0v14"/>',
  combine: '<path d="M2 18 7 6l5 12M3.7 14h6.6"/><circle cx="17" cy="14.5" r="3.5"/><path d="M20.5 11v7"/>',
  crayon: '<path d="m4 16-1 5 5-1L20.5 7.5a2.5 2.5 0 0 0-4-4zM14.5 5.5l4 4"/>',
  chant: '<path d="M9 17.5V6l11-2.5v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="15" r="2.5"/>',
  poeme: '<path d="M20.5 3.5C11 4 6 9 5 17l-1.5 3.5M5 17c7 .5 12-3 13-8M8.5 13H13"/>',
  projet: '<path d="M12 3a6.5 6.5 0 0 0-4 11.6V17h8v-2.4A6.5 6.5 0 0 0 12 3zM9 20.5h6"/>',
  bilan: '<path d="M8 4H5.5v17h13V4H16M8 2.5h8v4H8zM8.5 13.5l2.5 2.5 4.5-5"/>',
  page: '<path d="M6 2.5h8l4.5 4.5v14.5H6zM14 2.5V7h4.5"/>',
  tableau: '<path d="M2.5 4.5h19M4 4.5v11.5h16V4.5M12 2.5v2M9 16l-2 5.5M15 16l2 5.5"/>',
  son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"/>',
  mots: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="10" r="1.8"/><path d="m4 18 5.5-4.5 3 2.5 3.5-4 5 5"/>',
  trace: '<path d="M2.5 14c2.5-9 6-9 6 0s3.5 6.5 5.5-1.5 5.5-7 7.5 0"/>',
  cree: '<path d="M12 3a9 9 0 1 0 0 18c2 0 2.2-1.5 1.5-2.7-.8-1.5.2-2.8 1.7-2.8H18a3 3 0 0 0 3-3C21 7 17 3 12 3z"/><circle cx="7.5" cy="12" r=".9"/><circle cx="10" cy="7.7" r=".9"/><circle cx="15" cy="7.7" r=".9"/>',
  ensemble: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M2.5 19.5c0-4 2.5-6 5.5-6s5.5 2 5.5 6M15 14.2c3.5-.8 6.5 1.3 6.5 5.3"/>',
  bouge: '<circle cx="14.5" cy="4.5" r="2"/><path d="m5 10 4.5-2.5 4 2-3 5 4 2.5-1.5 5M13.5 9.5 16 12.5h3.5M10.5 14.5 8.5 18H4.5"/>',
  decouvre: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5.5 5.5"/>',
  maths: '<path d="M3 7.5 5.5 5.5v8M10 7.5c0-3 4.5-2.7 4.5.2 0 2-4.5 3.8-4.5 5.8h4.7M18 5.5h3.5l-2 3c3.5 0 3 5-.3 5-1 0-1.7-.5-1.7-.5M3 18.5h18"/>',
  imagier: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  parle: '<path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-8L7 20.5v-4H4A1.5 1.5 0 0 1 2.5 15V6A1.5 1.5 0 0 1 4 4.5zM8 9h8M8 12.5h5"/>',
  joue: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>',
  regle: '<path d="M5 3.5h11.5A2.5 2.5 0 0 1 19 6v14.5H7.5A2.5 2.5 0 0 1 5 18zM9 8h6M9 12h6"/>',
  plein: '<path d="M8.5 3.5h-5v5M15.5 3.5h5v5M8.5 20.5h-5v-5M15.5 20.5h5v-5"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const unitName = (lv, u, themes) => u.title || (themes?.[lv.id] || themes || []).find?.(x => x.n === u.n)?.title || "Unité " + u.n;
/* bandeau commun à tous les écrans */
const topBar = lv => `<header class="lv-top"><a class="lv-brand" href="#" aria-label="L’Éclair du français, accueil">${document.querySelector(".top .brand svg").outerHTML}<span>L’Éclair du <em>français</em></span></a>
    <nav aria-label="Navigation"><a class="lv-home" href="#" aria-label="Accueil" title="Accueil">${svg("home")}</a><i></i><a class="lv-badge" href="#niveaux" data-n="${lv.name.length}" aria-label="${esc(lv.name)}, changer de niveau" title="Changer de niveau">${esc(lv.name)}</a></nav></header>`;
const crumb = (href, parts) => `<nav class="lx-crumb" aria-label="Fil d’Ariane"><a class="backArrow-cp" href="${esc(href)}">${svg("back")}${esc(parts[0])}</a>${parts.slice(1).map(x => `<i>/</i><span>${esc(x)}</span>`).join("")}</nav>`;
const see = (lv, page) => `<a class="lx-see" href="#${lv.id}-p${pad3(page)}">${svg("lire")}Voir le manuel</a>`;
const COLORS = ["#7450b8", "#e87a2e", "#5b9440", "#0a9fd3", "#ef5ba0", "#1673e0"];
const KINDS = { oral: "Dialogue", quiz: "Exercice", exercice: "Exercice", chant: "Chant", poesie: "Poésie" };
const reader = $("reader"), S = { lv: null, toc: null, themes: null, book: null, page: 0, zoom: 1, two: null, ratio: 2001 / 2830 };
let box, scroller, book, turning = 0;

function build(){
  if (box) return;
  box = document.createElement("div"); box.className = "lv"; box.id = "livre";
  box.innerHTML = `
  ${topBar({ name: "" })}
  <aside class="lv-side"><a class="lv-back">${svg("back")}Mes unités</a>
    <div class="lv-unit"><small></small><h1></h1></div>
    <div class="lv-weeks" role="group" aria-label="Semaine"></div>
    <nav class="lv-steps" aria-label="Étapes de la semaine"></nav>
    <button class="lv-class" type="button" data-classe="">${svg("tableau")}<span>Classe interactive</span></button></aside>
  <div class="lv-stage">
    <button class="lv-turn prev" type="button" aria-label="Pages précédentes">${svg("back")}</button>
    <div class="lv-scroll" id="lvScroll" tabindex="0" role="region" aria-label="Livre ouvert. Flèches gauche et droite pour tourner les pages."><div class="lv-book" id="lvBook"></div></div>
    <button class="lv-turn next" type="button" aria-label="Pages suivantes">${svg("next")}</button>
    <div class="lv-pill"><button type="button" data-z="-1" aria-label="Réduire">−</button><button type="button" class="lv-pct" data-z="0" title="Taille normale" aria-live="polite">100 %</button><button type="button" data-z="1" aria-label="Agrandir">+</button><i></i>
      <button type="button" class="lv-count" title="Ouvrir le sommaire"></button><i></i>
      <button type="button" class="lv-full" aria-label="Plein écran" title="Plein écran">${svg("plein")}</button></div>
  </div>`;
  reader.querySelector(".rbody").before(box);
  scroller = $("lvScroll"); book = $("lvBook");
  /* lecteurs du chant et de la voix : posés au-dessus de la barre du bas */
  box.querySelector(".lv-stage").append($("mini"), $("say"));
  box.querySelector(".prev").onclick = () => turn(-1);
  box.querySelector(".next").onclick = () => turn(1);
  box.querySelector(".lv-pill").onclick = e => { const b = e.target.closest("[data-z]"); if (b) zoom(+b.dataset.z ? S.zoom + .25 * b.dataset.z : 1); };
  box.querySelector(".lv-count").onclick = () => $("tocBtn").click();
  const full = box.querySelector(".lv-full"); full.hidden = $("fsBtn").hidden; full.onclick = () => $("fsBtn").click();
  document.addEventListener("fullscreenchange", () => { const t = document.fullscreenElement ? "Quitter le plein écran" : "Plein écran"; full.title = t; full.setAttribute("aria-label", t); });
  book.addEventListener("click", tap);
  new ResizeObserver(() => { if (on() && S.lv && box.offsetWidth){ if (isTwo() !== S.two) draw(); else size(); } }).observe(box.querySelector(".lv-stage"));
  gestures();
}
const on = () => reader.classList.contains("livre");
const isTwo = () => { const s = box.querySelector(".lv-stage"); return s.clientWidth >= 700 && s.clientWidth > s.clientHeight * .95; };
/* une page paire est toujours à gauche */
const spread = n => S.two ? [n - n % 2, n - n % 2 + 1].map(x => x >= S.lo && x <= S.hi ? x : 0) : [n];
const num = n => E.printedOf(S.toc, n);   // numéro imprimé sur la page

/* ---------- menu de l’unité ---------- */
const STEP = { oral: ["oral", "J’écoute"], lecture: ["lire", "Je lis"], langue: ["crayon", "Je m’entraîne"], chant: ["chant", "Je chante"], poeme: ["poeme", "Je récite"], projet: ["projet", "Mon projet"], consolidation: ["bilan", "Je révise"], evaluation: ["bilan", "Je m’évalue"],
  grammaire: ["regle", "Grammaire"], conjugaison: ["regle", "Conjugaison"], orthographe: ["crayon", "Orthographe"], vocabulaire: ["mots", "Vocabulaire"], ecrit: ["crayon", "J’écris"] };
/* maternelle : un dessin par sorte d’activité, le nom vient du sommaire */
const PETITS = { mots: "mots", ecoute: "oral", trace: "trace", cree: "cree", ensemble: "ensemble", bouge: "bouge", decouvre: "decouvre", maths: "maths", revise: "bilan", bilan: "bilan", imagier: "imagier", comptine: "poeme", chant: "chant", raconte: "parle", parle: "parle", sons: "oral", ecris: "crayon", joue: "joue", lecture: "lire" };
function groups(u){
  if (S.toc.books){
    const g = [];
    u.entries.forEach(e => { let x = g.find(x => x.week === e.week); if (!x) g.push(x = { week: e.week, name: e.week ? String(e.week) : g.length ? "Fin" : "Début", steps: [] }); x.steps.push({ page: e.page, icon: PETITS[e.kind] || "page", label: e.label, sub: e.title }); });
    return g;
  }
  const g = [{ name: "Début", steps: [] }]; let w = 0;
  u.entries.filter(e => STEP[e.kind] && !(e.kind === "langue" && !e.title)).forEach(e => {
    if (e.kind === "oral") g.push({ name: String(++w), steps: [] });
    const [icon, label] = STEP[e.kind], s = g.at(-1).steps;
    s.push({ page: e.page, icon, label });
    if (e.kind === "lecture" && S.lv.id === "cp") s.push({ page: e.page + 2, icon: "combine", label: "Je combine" });
  });
  /* la dernière partie de l’unité finit par le bilan (js/espaces.js) */
  g.at(-1).steps.push({ page: Infinity, icon: "bilan", label: "Mon bilan", href: `#${S.lv.id}-bilan-${u.n}`, sub: "Ma note" });
  return g.filter(x => x.steps.length);
}
function side(){
  const n = S.page, u = S.toc?.units?.find(u => n >= u.start && n <= u.end), $q = s => box.querySelector(s);
  $q(".lv-badge").textContent = S.lv.name; $q(".lv-badge").dataset.n = S.lv.name.length; $q(".lv-badge").setAttribute("aria-label", S.lv.name + ", changer de niveau"); $q(".lv-back").href = "#" + S.lv.id;
  $q(".lv-back").lastChild.textContent = S.book ? "Mes livres" : "Mes unités"; $q(".lv-side").classList.toggle("petits", !!S.book);
  $q(".lv-unit small").textContent = S.book ? S.book.title : u ? "Unité " + u.n : "Manuel " + S.lv.name;
  $q(".lv-unit h1").textContent = u ? unitName(S.lv, u, S.themes) : n > 100 ? "Annexes" : "Présentation";
  const last = Math.max(...spread(n));
  let g = [], cur = -1, steps = [];
  const part = S.book || S.lv.id === "cp" ? "Semaine" : "Partie";
  if (u){ g = groups(u); g.forEach((x, i) => { if (x.steps[0].page <= last) cur = i; }); steps = g[Math.max(0, cur)].steps; }
  else steps = [...(S.toc?.front || []), ...(S.toc?.back || [])].map(e => ({ page: e.page, icon: "page", label: e.title || e.label })).slice(0, 5);
  /* l’étape de la page choisie, sinon la première des deux pages visibles, sinon la dernière commencée */
  const seen = spread(n); let at = steps.findIndex(s => s.page === n); if (at < 0) at = steps.findIndex(s => seen.includes(s.page)); if (at < 0) at = steps.findLastIndex(s => s.page <= last);
  $q(".lv-weeks").hidden = !u;
  $q(".lv-weeks").innerHTML = u ? g.map((x, i) => `<a href="#${S.lv.id}-p${pad3(x.steps[0].page)}"${i === cur ? ' aria-current="true"' : ""} aria-label="${/\d/.test(x.name) ? part + " " + x.name : x.name + " de l’unité"}">${/\d/.test(x.name) ? (i === cur ? part + "\u00a0" : "") + x.name : x.name}</a>`).join("") : "";
  $q(".lv-steps").classList.toggle("dense", steps.length > 5);
  $q(".lv-steps").innerHTML = steps.map((s, i) => `<a href="${s.href || `#${S.lv.id}-p${pad3(s.page)}`}"${s.href ? ' class="lv-bilan"' : ""}${i === at ? ' aria-current="step"' : ""}>${svg(s.icon)}<span><b>${esc(s.label)}</b><small>${s.href ? esc(s.sub) : `p. ${num(s.page)}${s.sub ? " · " + esc(s.sub) : ""}`}</small></span></a>`).join("");
  /* étape et semaine en cours visibles quand la liste défile (téléphone, écran bas) */
  for (const q of [".lv-steps", ".lv-weeks"]){ const l = $q(q), c = l.querySelector("[aria-current]"); if (c && l.scrollWidth > l.clientWidth) l.scrollTo({ left: c.offsetLeft - l.offsetLeft - (l.clientWidth - c.offsetWidth) / 2, behavior: "instant" }); }
}

/* ---------- livre ---------- */
function paper(n){
  if (!n) return '<div class="lv-page blank" aria-hidden="true"></div>';
  const o = E.page.offer(n), act = o?.act && /^(quiz|exercice)$/.test(o.act.type) ? o.act : null;
  const parts = partsOf(n), spots = parts ? "" : E.page.acts.filter(a => a.pdfPage === n && a.hotspot && /^(quiz|exercice)$/.test(a.type)).map(a => { const [x, y, w, h] = a.hotspot; return `<a class="hot" href="#${a.id}" data-id="${a.id}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%" aria-label="Faire l’exercice : ${esc(a.title)}"></a>`; }).join("");
  const zones = parts ? spoken(n, parts) : E.page.readable(n).map((z, i) => { const [x, y, w, h] = z.b; return `<i class="hot k-read" data-id="read-${S.lv.id}-${n}-${i}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"></i>`; }).join("");
  const badge = parts && !act ? parts.length < 2 ? "" : `<button class="lv-play" type="button" data-play="${n}" aria-label="Écouter la page" title="Écouter la page">${svg("son")}</button>` : !o || S.toc?.books && o.act?.type === "chant" ? "" : act ? `<a class="lv-play" href="#${act.id}" data-id="${act.id}" aria-label="${o.label}" title="${o.label}">${svg("crayon")}</a>` : `<button class="lv-play" type="button" data-play="${n}" aria-label="${o.label}" title="${o.label}">${svg("son")}</button>`;
  const mots = !parts && S.toc?.books ? Object.values(S.imagier || {}).flatMap(p => p.words).filter(w => w.p === n).map(w => { const [x, y, a, b] = w.b; return `<button class="lv-mot" type="button" data-mot="${esc(w.w)}" style="left:${x * 100}%;top:${y * 100}%;width:${a * 100}%;height:${b * 100}%" aria-label="Écouter : ${esc(w.w)}"></button>`; }).join("") : "";
  const lesson = Object.entries(S.lessons || {}).find(([, l]) => l.page === n);
  const son = lesson ? `<a class="lv-play lv-lesson" href="#${S.lv.id}-lecon-${lesson[0]}" aria-label="Leçon interactive : ${esc(lesson[1].title)}" title="Leçon interactive : ${esc(lesson[1].title)}">[${esc(lesson[1].sound)}]</a>` : "";
  const songs = E.page.acts.filter(a => a.pdfPage === n && a.type === "chant" && S.toc?.books).map(a => `<button class="lv-song${/-comptine/.test(a.id) ? " lv-comptine" : ""}" type="button" data-song="${a.id}"${a.at ? ` style="left:${a.at[0]}%;top:${a.at[1]}%"` : ""} aria-label="Écouter la chanson : ${esc(a.title)}">${svg("chant")}Je chante</button>`).join("");
  return `<div class="lv-page" id="fp-${n}" data-p="${n}"><div class="fp-paper"${o && !parts ? ' data-canread="1"' : ""}><img src="${E.pageSrc(S.lv.id, n)}" alt="Page ${num(n)} du ${S.book ? "livre" : "manuel"} ${esc(S.lv.name)}" width="1001" height="1415" draggable="false" decoding="async">${zones}${spots}${mots}</div>${badge}${son}${songs}</div>`;
}
function draw(){
  S.two = isTwo(); const p = spread(S.page);
  book.classList.toggle("one", !S.two);
  book.innerHTML = `<div class="lv-cover" aria-hidden="true"></div><div class="lv-edges" aria-hidden="true"></div>${S.two ? '<div class="lv-ribbon" aria-hidden="true"></div>' : ""}${p.map(paper).join("")}`;
  const real = p.filter(Boolean), last = S.hi, total = num(last);
  box.querySelector(".lv-count").textContent = `${real.map(num).join(" – ")} / ${total}`;
  box.querySelector(".lv-count").setAttribute("aria-label", `Page ${real.map(num).join(" et ")} sur ${total}, ouvrir le sommaire`);
  box.querySelector(".prev").disabled = real[0] <= S.lo; box.querySelector(".next").disabled = real.at(-1) >= last;
  book.querySelectorAll("img").forEach(im => { im.onerror = () => im.closest(".lv-page").classList.add("missing"); });
  side(); size();
  [real[0] - 1, real[0] - 2, real.at(-1) + 1, real.at(-1) + 2].filter(x => x >= S.lo && x <= last && !navigator.connection?.saveData).forEach(x => { new Image().src = E.pageSrc(S.lv.id, x); });
}
function size(){
  const cs = getComputedStyle(scroller), W = scroller.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = scroller.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const k = S.two ? 2 : 1, edge = Math.min(34, W * .028);
  const w = Math.floor(Math.min((W - 2 * edge) / k, (H - 14) * S.ratio) * S.zoom);
  const fx = (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth, fy = (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight;
  book.style.setProperty("--w", w + "px"); book.style.setProperty("--e", edge + "px");
  const hd = w * devicePixelRatio > 1250;
  if (hd) book.querySelectorAll(".fp-paper img").forEach(im => {
    const n = +im.closest(".lv-page").dataset.p, src = E.pageSrc(S.lv.id, n, true); if (im.dataset.hd) return; im.dataset.hd = 1;
    const x = new Image(); x.onload = () => { if (im.isConnected) im.src = src; }; x.src = src; });
  scroller.scrollTo({ left: fx * scroller.scrollWidth - scroller.clientWidth / 2, top: fy * scroller.scrollHeight - scroller.clientHeight / 2, behavior: "instant" });
  scroller.classList.toggle("zoomed", S.zoom > 1);
  box.querySelector(".lv-pct").textContent = Math.round(S.zoom * 100) + " %";
  box.querySelector('[data-z="-1"]').disabled = S.zoom <= .5; box.querySelector('[data-z="1"]').disabled = S.zoom >= 3;
}
function zoom(z){ S.zoom = Math.min(3, Math.max(.5, Math.round(z * 100) / 100)); size(); }

/* la feuille tourne : l’ancienne page se soulève, la nouvelle est déjà dessous */
function flip(dir, before){
  if (E.reduceMotion || !S.two || S.zoom !== 1 || !before) return;
  book.querySelector(".lv-leaf")?.remove();
  const now = book.querySelectorAll(".lv-page img"), leaf = document.createElement("div"); leaf.className = "lv-leaf " + (dir > 0 ? "go" : "back"); leaf.setAttribute("aria-hidden", "true");
  const front = dir > 0 ? before[1] : before[0], rear = dir > 0 ? now[0]?.src : [...now].at(-1)?.src;
  leaf.innerHTML = [front, rear].map(s => `<div>${s ? `<img src="${s}" alt="">` : ""}</div>`).join("");
  const under = document.createElement("div"); under.className = "lv-under " + (dir > 0 ? "go" : "back"); const u = dir > 0 ? before[0] : before[1]; if (u) under.innerHTML = `<img src="${u}" alt="">`;
  book.append(under, leaf);
  const t = ++turning, a = leaf.animate([{ transform: "rotateY(0)" }, { transform: `rotateY(${dir > 0 ? -180 : 180}deg)` }], { duration: 620, easing: "cubic-bezier(.45,.05,.3,1)" });
  const done = () => { leaf.remove(); under.remove(); if (t === turning) turning = 0; }; a.onfinish = done; a.oncancel = done;
}
function turn(d){
  const p = spread(S.page).filter(Boolean), n = d > 0 ? p.at(-1) + 1 : p[0] - 1; if (n < S.lo || n > S.hi) return;
  E.page.go(S.two ? Math.max(S.lo, n - n % 2) : n);
}
function tap(e){
  if (Date.now() - (S.moved || 0) < 250){ e.preventDefault(); return; }
  if (e.target.closest("a")) return;
  const w = e.target.closest("[data-mot]"); if (w){ word(w); return; }
  const m = e.target.closest(".lv-dit"); if (m){ one(m); return; }
  const q = e.target.closest("[data-part]"); if (q){ const [n, i] = q.dataset.part.split("-"); part(+n, [+i], q); return; }
  const c = e.target.closest("[data-song]"); if (c){ E.page.song(c.dataset.song); return; }
  const b = e.target.closest("[data-play]"); if (b){ const n = +b.dataset.play; whole(n); return; }
  const p = e.target.closest(".fp-paper"); if (p){ const n = +p.parentNode.dataset.p, P = partsOf(n); if (!P || P.all) whole(n); }
}
/* toute la page, du début à la fin */
function whole(n){ const P = partsOf(n); if (P) part(n, P.map((x, i) => i)); else E.page.play(n); }
/* chaque partie de la page a son bouton, chaque mot et chaque dessin parle (data/<niveau>-parties.json, écrits par outils/parties.py, outils/parties_manuels.py et outils/parties_maternelle.py) */
const PARLENT = /^(ps|ms|gs|cp|ce1|ce2|cm1|cm2|ce6)$/;
const at = b => `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%`;
/* Activité orale (data/<niveau>-oral.json) : un bouton par image et par cadre de questions, avec les voix du dialogue.
   i : images ; l : images montrées par chaque réplique (vide = la scène s) ; q : cadres de questions. */
const oralParts = {};
function partsOf(n){
  if (S.parts?.[n]) return S.parts[n];
  const o = S.oral?.[n], a = o && E.page.acts.find(a => a.id === o.id); if (!a) return null;
  if (oralParts[o.id]) return oralParts[o.id];
  const lines = E.page.lines(a), imgs = o.i || [], P = [], zone = k => `img-${n}-${k}`;
  const say = i => { const on = o.l[i].length ? o.l[i] : [0]; return { ...lines[i], zone: zone(on[0]), mark: () => on.forEach(k => { const z = book.querySelector(`[data-id="${zone(k)}"]`); if (z){ z.classList.add("reading"); frame(z); } }) }; };
  const all = lines.map((x, i) => say(i)), W = .05, spot = ([x, y]) => [x + .008, y + .026];
  imgs.forEach((b, k) => P.push({ n: imgs.length > 1 ? "Image " + (k + 1) : "L’image", p: spot(b), e: [], img: [{ k: k + 1, b }], say: all.filter((x, i) => o.l[i].includes(k + 1)) }));
  const Q = (o.q || []).map(({ n, z: [x, y, w, h], e }) => ({ n, e, p: w > .3 && h > .03 ? [Math.min(.945, x + w - .022), y + .02] : [Math.min(.945, x + w + (w > .3 ? .055 : .035)), y + h / 2] }));
  if (o.s){
    /* le bouton de la scène va dans le coin le plus loin des autres */
    const [x, y, w, h] = o.s, c = [[x, y], [x + w - W - .012, y], [x, y + h - .05], [x + w - W - .012, y + h - .05]], far = q => Math.min(1, ...imgs.map(spot).concat(Q.map(x => x.p)).map(b => Math.hypot(q[0] + .008 - b[0], (q[1] + .026 - b[1]) * 1.41)));
    P.unshift({ n: "Le dialogue", p: spot(c.reduce((a, b) => far(b) > far(a) + .02 ? b : a)), e: [], img: [{ k: 0, b: o.s }], say: all });
  }
  P.push(...Q);
  P.all = all; P.act = a; return oralParts[o.id] = P;
}
function frame(b){
  const w = b.offsetWidth, h = b.offsetHeight;
  b.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="left:0;top:0;width:100%;height:100%" aria-hidden="true"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${Math.min(16, w * .06).toFixed(1)}" pathLength="100"/></svg>`;
}
function spoken(n, parts){
  /* les petits passent devant les grands : Mila dans son école reste touchable */
  const all = parts.flatMap((p, i) => p.e.map((e, j) => ({ e, id: `dit-${n}-${i}-${j}` }))).sort((a, b) => b.e.b[2] * b.e.b[3] - a.e.b[2] * a.e.b[3]);
  const imgs = parts.flatMap((p, i) => (p.img || []).map(x => ({ ...x, i, n: p.n }))).sort((a, b) => b.b[2] * b.b[3] - a.b[2] * a.b[3]);
  return imgs.map(x => `<button class="hot lv-img" type="button" tabindex="-1" data-id="img-${n}-${x.k}" data-part="${n}-${x.i}" style="${at(x.b)}" aria-label="Écouter : ${esc(x.n)}"></button>`).join("")
    + parts.map((p, i) => p.z ? `<i class="lv-titre" data-part="${n}-${i}" style="${at(p.z)}"></i>` : "").join("")
    + all.map(({ e, id }) => `<button class="hot lv-dit${S.lv.id === "cp" ? "" : " fin"}" type="button" tabindex="-1" data-id="${id}" data-t="${esc(e.t)}" data-s="${esc(e.s || e.t)}"${e.c ? ' data-c="1"' : ""} ${e.r ? ' data-r="1"' : ""} style="${at(e.b)}" aria-label="Écouter : ${esc(e.t)}">${(e.r || []).map(q => `<i style="${at([(q[0] - e.b[0]) / e.b[2], (q[1] - e.b[1]) / e.b[3], q[2] / e.b[2], q[3] / e.b[3]])}"></i>`).join("")}</button>`).join("")
    + parts.map((p, i) => `<button class="lv-part" type="button" data-part="${n}-${i}" style="left:${p.p[0] * 100}%;top:${p.p[1] * 100}%" aria-label="Écouter : ${esc(p.n)}" title="Écouter : ${esc(p.n)}">${svg("son")}</button>`).join("");
}
/* le trait de crayon qui entoure ce qui est dit, dessiné à la taille exacte du mot ou du dessin */
function circle(b){
  const w = b.offsetWidth, h = b.offsetHeight, text = h < book.clientWidth / (S.two ? 2 : 1) * .06 || /[.!?»]$/.test(b.dataset.t) || b.dataset.t.length > 34 || !!b.dataset.c, big = w * h > (b.offsetParent?.offsetWidth || 1) ** 2 * .25;
  const px = big ? -4 : text ? 7 : w * .13 + 4, py = big ? -4 : text ? b.classList.contains("fin") ? 2 : 5 : h * .13 + 4, W = w + 2 * px, H = h + 2 * py, f = v => v.toFixed(1);
  const line = big || text ? `<rect x="2" y="2" width="${f(W - 4)}" height="${f(H - 4)}" rx="${big ? 16 : f(Math.min(W, H) / 2 - 2)}" pathLength="100"/>`
    : `<path pathLength="100" d="M${f(W * .62)} ${f(H * .03)}C${f(W * .2)} ${f(-H * .02)} ${f(W * .01)} ${f(H * .25)} ${f(W * .02)} ${f(H * .52)}S${f(W * .22)} ${f(H * .99)} ${f(W * .52)} ${f(H * .98)}S${f(W * .99)} ${f(H * .78)} ${f(W * .98)} ${f(H * .48)}S${f(W * .78)} ${f(H * .01)} ${f(W * .44)} ${f(H * .05)}"/>`;
  b.classList.toggle("nomme", !text && !big);
  if (b.dataset.r){   /* une phrase sur plusieurs lignes : un trait par morceau de ligne */
    b.querySelectorAll("i").forEach(i => { const a = i.offsetWidth + 10, c = i.offsetHeight + 2; i.innerHTML = `<svg viewBox="0 0 ${a} ${c}" style="left:-5px;top:-1px;width:${a}px;height:${c}px" aria-hidden="true"><rect x="1.5" y="1.5" width="${a - 3}" height="${c - 3}" rx="${f(c / 2 - 2)}" pathLength="100"/></svg>`; });
    return;
  }
  b.innerHTML = `<svg viewBox="0 0 ${f(W)} ${f(H)}" style="left:${f(-px / w * 100)}%;top:${f(-py / h * 100)}%;width:${f(W / w * 100)}%;height:${f(H / h * 100)}%" aria-hidden="true">${line}</svg>`;
}
function part(n, which, b){
  const P = partsOf(n), whole = which.length > 1, items = (whole && P.all || []).concat(which.flatMap(i => { const p = P[i]; if (p.say) return whole ? [] : p.say; return p.e.map((e, j) => ({ text: e.s || e.t, kind: "reader", k: 0, who: p.n, zone: `dit-${n}-${i}-${j}`, mark: circle, pause: j === p.e.length - 1 ? 1300 : e.c ? e.c > 1 ? 240 : 60 : /[.!?»]$/.test(e.t) ? 900 : 550 })); }));
  book.querySelectorAll(".lv-dit.on").forEach(x => x.classList.remove("on"));
  E.page.say(items, { title: whole ? "Lecture de la page" : P[which[0]].n, href: P.act ? "#" + P.act.id : "", hot: `part-${n}-${which.length > 1 ? "tout" : which[0]}`, lv: S.lv.id });
}
let ditOff = 0;
function one(b){
  E.quiet(); clearTimeout(ditOff); book.querySelectorAll(".lv-dit.on").forEach(x => x.classList.remove("on")); circle(b); b.classList.add("on");
  const off = () => { ditOff = setTimeout(() => b.classList.remove("on"), 1400); }, u = E.utter(b.dataset.s, "reader", 0, S.lv.id);
  if (!u){ off(); return; }
  u.onend = off; u.onerror = off; E.speak(u);
}
/* maternelle : toucher une image du livre dit son nom */
function word(b){
  E.quiet(); book.querySelectorAll(".lv-mot.on").forEach(x => x.classList.remove("on")); b.classList.add("on"); b.dataset.say = b.dataset.mot;
  const off = () => b.classList.remove("on"), u = E.utter(b.dataset.mot, "reader", 0, S.lv.id);
  if (!u){ setTimeout(off, 2200); return; }
  u.onend = () => setTimeout(off, 700); u.onerror = off; E.speak(u);
}
/* glisser pour tourner la page, déplacer la page agrandie, pincer pour zoomer */
function gestures(){
  let s = null, pinch = null;
  scroller.addEventListener("pointerdown", e => { s = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop, mouse: e.pointerType === "mouse" } : null; });
  addEventListener("pointermove", e => { if (!s || !s.mouse || S.zoom <= 1 || !on()) return; const x = e.clientX - s.x, y = e.clientY - s.y; if (Math.hypot(x, y) > 6){ S.moved = Date.now(); scroller.scrollTo({ left: s.l - x, top: s.t - y, behavior: "instant" }); } });
  addEventListener("pointerup", e => { if (!s) return; const x = e.clientX - s.x, y = e.clientY - s.y; if (S.zoom <= 1 && on() && !pinch && Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.4){ S.moved = Date.now(); turn(x < 0 ? 1 : -1); } s = null; });
  addEventListener("pointercancel", () => { s = null; });
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  scroller.addEventListener("touchstart", e => { if (e.touches.length === 2){ s = null; pinch = { d: gap(e.touches), z: S.zoom }; } }, { passive: true });
  scroller.addEventListener("touchmove", e => { if (pinch && e.touches.length === 2){ if (e.cancelable) e.preventDefault(); S.moved = Date.now(); zoom(pinch.z * gap(e.touches) / pinch.d); } }, { passive: false });
  for (const t of ["touchend", "touchcancel"]) scroller.addEventListener(t, () => { pinch = null; }, { passive: true });
  scroller.addEventListener("wheel", e => { if (e.ctrlKey && e.deltaY){ e.preventDefault(); zoom(S.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); } }, { passive: false });
}

E.livre = {
  svg, topBar, crumb, see, lessons: () => S.lessons,
  /* maternelle : les livres du niveau, puis « Mon imagier » */
  books(lv, toc, pos, imagier){
    document.body.classList.add("cp-ui"); const at = toc.books.find(b => pos >= b.start && pos <= b.end), projects = Object.entries(imagier), free = (3 - toc.books.length % 3) % 3;
    const cover = p => { const w = p.words; return [0, 1, 2, 3].map(i => `<img src="${esc(w[Math.floor(i * w.length / 4)].src)}" alt="">`).join(""); };
    const cell = (href, c, art, n, t, label, extra = "") => `<div class="bb-cell"><a class="bb-book ${extra}" style="--c:${c}" href="${href}" aria-label="${esc(label)}"><span class="bb-art">${art}</span><span class="bb-n" aria-hidden="true">${n}</span><b class="bb-t" aria-hidden="true">${esc(t)}</b></a></div>`;
    const shelf = toc.books.map((b, i) => cell(`#${lv.id}-p${pad3(at === b ? pos : b.start)}`, COLORS[i % 6], `<img src="media/${lv.id}/unites/u${b.n}.webp" alt="" width="512" height="512">`, b.n, b.title, b.long));
    /* trois livres : une étagère d’imagiers, un par projet ; sinon l’imagier prend la place libre ou le bouton du haut */
    if (toc.books.length === 3) projects.forEach(([k, p]) => shelf.push(cell(`#${lv.id}-imagier-${k}`, "#f2a100", cover(p), svg("son"), "Imagier " + k, `Mon imagier ${k} : ${p.title}`, "bb-imagier")));
    else if (free) shelf.push(cell(`#${lv.id}-imagier`, "#f2a100", cover(projects[0][1]), svg("son"), "Mon imagier", "Mon imagier", "bb-imagier"));
    $("book").innerHTML = `<div class="bb lv-ui">${topBar(lv)}<div class="bb-in">
      <div class="bb-head"><a class="bb-back" href="#niveaux">${svg("back")}Mes manuels</a><h1>Mes livres</h1>
        <div class="bb-acts">${free || toc.books.length === 3 ? "" : `<a class="bb-go bb-im" href="#${lv.id}-imagier">${svg("imagier")}Mon imagier</a>`}<a class="bb-go" href="#${lv.id}-p${pad3(at ? pos : 1)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>${at && pos > at.start ? "Reprendre p. " + (pos - at.start + 1) : "Commencer"}</a></div></div>
      <div class="bb-shelves">${shelf.join("")}</div></div></div>`;
    scrollTo({ top: 0, behavior: "instant" });
  },
  /* les six unités, en livres posés sur deux étagères */
  units(lv, toc, themes, pos){
    if (toc?.books) return E.getJSON(`data/${lv.id}-imagier.json`).then(im => { if (location.hash.slice(1) === lv.id) E.livre.books(lv, toc, pos, im); });
    document.body.classList.add("cp-ui"); const el = $("book");
    el.innerHTML = `<div class="bb lv-ui">${topBar(lv)}<div class="bb-in">
      <div class="bb-head"><a class="bb-back" href="#niveaux">${svg("back")}Mes manuels</a><h1>Mes unités</h1>
        <div class="bb-acts">${lv.cahiers ? `<a class="bb-go bb-im bb-cahier" href="${lv.cahiers.length > 1 ? "#cahiers-" + lv.id : "cahier/?n=" + lv.cahiers[0].id}">${svg("crayon")}${lv.cahiers.length > 1 ? "Mes cahiers" : "Mon cahier"} d’activités</a>` : ""}<a class="bb-go" href="#${lv.id}-p${pad3(pos > 1 ? pos : 1)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>${pos > 1 ? `Reprendre p. ${pos}` : "Ouvrir le manuel"}</a></div></div>
      <div class="bb-shelves">${(toc?.units || []).map((u, i) => { const t = themes.find(x => x.n === u.n)?.title || "Unité " + u.n; return `<div class="bb-cell"><a class="bb-book" style="--c:${COLORS[i % 6]}" href="#${lv.id}-p${pad3(u.start)}" aria-label="Unité ${u.n} : ${esc(t)}"><span class="bb-art"><img src="media/${lv.id}/unites/u${u.n}.webp" alt="" width="512" height="512"></span><span class="bb-n" aria-hidden="true">${u.n}</span><b class="bb-t" aria-hidden="true">${esc(t)}</b></a></div>`; }).join("")}</div>
    </div></div>`;
    scrollTo({ top: 0, behavior: "instant" });
  },
  /* en-tête des dialogues, exercices, chants et poésies */
  head(a, lv, link){
    document.body.classList.add("cp-ui");
    const id = "lxUnit"; E.getJSON("data/voyage.json").then(t => { const e = $(id); if (e) e.lastChild.textContent = t[lv.id]?.find(x => x.n === a.unit)?.title || "Unité " + a.unit; }).catch(() => {});
    return `<div class="lx-act lv-ui">${topBar(lv)}<div class="lx-row"><nav class="lx-crumb" aria-label="Fil d’Ariane"><a class="backArrow lx-back" id="${id}" href="${esc(link)}" aria-label="Retour">${svg("back")}Unité ${a.unit}</a><i>/</i><span>${KINDS[a.type]}</span><i>/</i><span>p. ${a.printedPage}</span></nav><span></span>
      <div class="lx-tools"><button class="lx-see" type="button" data-classe="${esc(a.id)}" aria-label="Classe interactive" title="Classe interactive">${svg("tableau")}</button>${see(lv, a.pdfPage)}</div></div>
      <h1>${esc(a.title)}</h1></div>`;
  },
  handles: () => true, turn, zoom: d => zoom(S.zoom + .25 * d),
  scroll: (dy) => scroller.scrollBy({ top: dy, behavior: E.reduceMotion ? "instant" : "smooth" }),
  async render(lv, page, toc){
    build(); S.themes ||= await E.getJSON("data/voyage.json").catch(() => ({})); if (S.lessonsOf !== lv.id){
      const [lessons, imagier, parts, oral] = await Promise.all([/^(gs|cp)$/.test(lv.id) ? E.getJSON(`data/${lv.id}-lecons.json`).catch(() => ({})) : {}, lv.stage ? E.getJSON(`data/${lv.id}-imagier.json`).catch(() => ({})) : {}, PARLENT.test(lv.id) ? E.getJSON(`data/${lv.id}-parties.json`).catch(() => null) : null,
        lv.stage ? null : E.getJSON(`data/${lv.id}-oral.json`).catch(() => null)]);
      Object.assign(S, { lessons, imagier, parts, oral, lessonsOf: lv.id });
    }
    if (E.reader.lv !== lv.id || E.reader.page !== page || reader.hidden) return;
    const shelf = toc?.books?.find(b => page >= b.start && page <= b.end) || toc?.books?.findLast(b => b.start <= page) || null;
    if (shelf && page > shelf.end){ E.page.go(shelf.end); return; }
    const known = S.lv === lv && S.book === shelf && book.childElementCount, old = S.page, oldShown = known ? spread(old).join() : "", before = known && S.two ? [0, 1].map(i => { const x = spread(old)[i]; return x ? $("fp-" + x)?.querySelector("img").src : ""; }) : null;
    Object.assign(S, { lv, page, toc, book: shelf, lo: shelf?.start || 1, hi: shelf?.end || lv.pages }); if (!known) S.zoom = 1;
    if (known && isTwo() === S.two && spread(page).join() === oldShown){ side(); size(); return; }
    draw(); scroller.scrollTop = 0; if (known) flip(Math.sign(page - old), before);
  }
};
})();
