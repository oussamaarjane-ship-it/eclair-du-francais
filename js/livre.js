/* Le livre ouvert : lecteur du CP d’après la maquette de REDA (décembre 2026).
   Il remplace l’affichage de #reader pour les niveaux de LEVELS ; les pages restent celles du manuel.
   L’état (page, voix, activités) appartient à js/app.js, qui appelle render(). */
(() => {
const E = window.eclair, { $, esc, pad3 } = E;
const LEVELS = ["cp"];                                   // généraliser après la validation de REDA
const I = {
  back: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>',
  home: '<path d="M3 11.5 12 3.5l9 8M5.5 9.5V20.5h4.5v-6h4v6h4.5V9.5"/>',
  oral: '<path d="M4 15v-2.5a8 8 0 0 1 16 0V15"/><path d="M4 14.5h2.200a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5.5A2.5 2.5 0 0 1 3 18v-2.5a1 1 0 0 1 1-1zM20 14.5h-2.200a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h.7A2.5 2.5 0 0 0 21 18v-2.5a1 1 0 0 0-1-1z"/>',
  lire: '<path d="M12 6.5C9.5 4.800 6 4.5 2.5 5v14c3.5-.5 7-.2 9.5 1.5 2.5-1.700 6-2 9.5-1.5V5C18 4.5 14.5 4.800 12 6.5zm0 0v14"/>',
  combine: '<path d="M2 18 7 6l5 12M3.700 14h6.600"/><circle cx="17" cy="14.5" r="3.5"/><path d="M20.5 11v7"/>',
  crayon: '<path d="m4 16-1 5 5-1L20.5 7.5a2.5 2.5 0 0 0-4-4zM14.5 5.5l4 4"/>',
  chant: '<path d="M9 17.5V6l11-2.5v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="15" r="2.5"/>',
  poeme: '<path d="M20.5 3.5C11 4 6 9 5 17l-1.5 3.5M5 17c7 .5 12-3 13-8M8.5 13H13"/>',
  projet: '<path d="M12 3a6.5 6.5 0 0 0-4 11.600V17h8v-2.400A6.5 6.5 0 0 0 12 3zM9 20.5h6"/>',
  bilan: '<path d="M8 4H5.5v17h13V4H16M8 2.5h8v4H8zM8.5 13.5l2.5 2.5 4.5-5"/>',
  page: '<path d="M6 2.5h8l4.5 4.5v14.5H6zM14 2.5V7h4.5"/>',
  tableau: '<path d="M2.5 4.5h19M4 4.5v11.5h16V4.5M12 2.5v2M9 16l-2 5.5M15 16l2 5.5"/>',
  son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.200 4.200 0 0 1 0 6M18.300 6.200a8.200 8.200 0 0 1 0 11.600"/>',
  plein: '<path d="M8.5 3.5h-5v5M15.5 3.5h5v5M8.5 20.5h-5v-5M15.5 20.5h5v-5"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
/* bandeau commun aux écrans du CP */
const topBar = lv => `<header class="lv-top"><a class="lv-brand" href="#" aria-label="L’Éclair du français, accueil">${document.querySelector(".top .brand svg").outerHTML}<span>L’Éclair du <em>français</em></span></a>
    <nav aria-label="Navigation"><a class="lv-home" href="#" aria-label="Accueil" title="Accueil">${svg("home")}</a><i></i><a class="lv-badge" href="#niveaux" aria-label="${esc(lv.name)}, changer de niveau" title="Changer de niveau">${esc(lv.name)}</a></nav></header>`;
const crumb = (href, parts) => `<nav class="lx-crumb" aria-label="Fil d’Ariane"><a class="backArrow-cp" href="${esc(href)}">${svg("back")}${esc(parts[0])}</a>${parts.slice(1).map(x => `<i>/</i><span>${esc(x)}</span>`).join("")}</nav>`;
const see = (lv, page) => `<a class="lx-see" href="#${lv.id}-p${pad3(page)}">${svg("lire")}Voir le manuel</a>`;
const COLORS = ["#7450b8", "#e87a2e", "#5b9440", "#0a9fd3", "#ef5ba0", "#1673e0"];
const KINDS = { oral: "Dialogue", quiz: "Exercice", exercice: "Exercice", chant: "Chant", poesie: "Poésie" };
const reader = $("reader"), S = { lv: null, toc: null, themes: null, page: 0, zoom: 1, two: null, ratio: 2001 / 2830 };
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
const spread = n => S.two ? [n - n % 2, n - n % 2 + 1].map(x => x >= 1 && x <= S.lv.pages ? x : 0) : [n];

/* ---------- menu de l’unité ---------- */
const STEP = { oral: ["oral", "J’écoute"], lecture: ["lire", "Je lis"], langue: ["crayon", "Je m’entraîne"], chant: ["chant", "Je chante"], poeme: ["poeme", "Je récite"], projet: ["projet", "Mon projet"], consolidation: ["bilan", "Je révise"], evaluation: ["bilan", "Je m’évalue"] };
function groups(u){
  const g = [{ name: "Début", steps: [] }]; let w = 0;
  u.entries.filter(e => STEP[e.kind]).forEach(e => {
    if (e.kind === "oral") g.push({ name: String(++w), steps: [] });
    const [icon, label] = STEP[e.kind], s = g.at(-1).steps;
    s.push({ page: e.page, icon, label });
    if (e.kind === "lecture") s.push({ page: e.page + 2, icon: "combine", label: "Je combine" });
  });
  return g.filter(x => x.steps.length);
}
function side(){
  const n = S.page, u = S.toc?.units?.find(u => n >= u.start && n <= u.end), $q = s => box.querySelector(s);
  $q(".lv-badge").textContent = S.lv.name; $q(".lv-badge").setAttribute("aria-label", S.lv.name + ", changer de niveau"); $q(".lv-back").href = "#" + S.lv.id;
  $q(".lv-unit small").textContent = u ? "Unité " + u.n : "Manuel " + S.lv.name;
  $q(".lv-unit h1").textContent = u ? S.themes?.[S.lv.id]?.find(x => x.n === u.n)?.title || "" : n > 100 ? "Annexes" : "Présentation";
  const last = Math.max(...spread(n));
  let g = [], cur = -1, steps = [];
  if (u){ g = groups(u); g.forEach((x, i) => { if (x.steps[0].page <= last) cur = i; }); steps = g[Math.max(0, cur)].steps; }
  else steps = [...(S.toc?.front || []), ...(S.toc?.back || [])].map(e => ({ page: e.page, icon: "page", label: e.title || e.label })).slice(0, 5);
  /* l’étape de la page choisie, sinon la première des deux pages visibles, sinon la dernière commencée */
  const seen = spread(n); let at = steps.findIndex(s => s.page === n); if (at < 0) at = steps.findIndex(s => seen.includes(s.page)); if (at < 0) at = steps.findLastIndex(s => s.page <= last);
  $q(".lv-weeks").hidden = !u;
  $q(".lv-weeks").innerHTML = u ? g.map((x, i) => `<a href="#${S.lv.id}-p${pad3(x.steps[0].page)}"${i === cur ? ' aria-current="true"' : ""} aria-label="${/\d/.test(x.name) ? "Semaine " + x.name : "Début de l’unité"}">${/\d/.test(x.name) ? (i === cur ? "Semaine\u00a0" : "") + x.name : x.name}</a>`).join("") : "";
  $q(".lv-steps").innerHTML = steps.map((s, i) => `<a href="#${S.lv.id}-p${pad3(s.page)}"${i === at ? ' aria-current="step"' : ""}>${svg(s.icon)}<span><b>${esc(s.label)}</b><small>p. ${s.page}</small></span></a>`).join("");
}

/* ---------- livre ---------- */
function paper(n){
  if (!n) return '<div class="lv-page blank" aria-hidden="true"></div>';
  const o = E.page.offer(n), act = o?.act && /^(quiz|exercice)$/.test(o.act.type) ? o.act : null;
  const spots = E.page.acts.filter(a => a.pdfPage === n && a.hotspot && /^(quiz|exercice)$/.test(a.type)).map(a => { const [x, y, w, h] = a.hotspot; return `<a class="hot" href="#${a.id}" data-id="${a.id}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%" aria-label="Faire l’exercice : ${esc(a.title)}"></a>`; }).join("");
  const zones = E.page.readable(n).map((z, i) => { const [x, y, w, h] = z.b; return `<i class="hot k-read" data-id="read-${S.lv.id}-${n}-${i}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"></i>`; }).join("");
  const badge = !o ? "" : act ? `<a class="lv-play" href="#${act.id}" data-id="${act.id}" aria-label="${o.label}" title="${o.label}">${svg("crayon")}</a>` : `<button class="lv-play" type="button" data-play="${n}" aria-label="${o.label}" title="${o.label}">${svg("son")}</button>`;
  const lesson = Object.entries(S.lessons || {}).find(([, l]) => l.page === n);
  const son = lesson ? `<a class="lv-play lv-lesson" href="#${S.lv.id}-lecon-${lesson[0]}" aria-label="Leçon interactive : ${esc(lesson[1].title)}" title="Leçon interactive : ${esc(lesson[1].title)}">[${lesson[0]}]</a>` : "";
  return `<div class="lv-page" id="fp-${n}" data-p="${n}"><div class="fp-paper"${o ? ' data-canread="1"' : ""}><img src="${E.pageSrc(S.lv.id, n)}" alt="Page ${n} du manuel ${esc(S.lv.name)}" width="1001" height="1415" draggable="false" decoding="async">${zones}${spots}</div>${badge}${son}</div>`;
}
function draw(){
  S.two = isTwo(); const p = spread(S.page);
  book.classList.toggle("one", !S.two);
  book.innerHTML = `<div class="lv-cover" aria-hidden="true"></div><div class="lv-edges" aria-hidden="true"></div>${S.two ? '<div class="lv-ribbon" aria-hidden="true"></div>' : ""}${p.map(paper).join("")}`;
  const real = p.filter(Boolean), last = S.lv.pages;
  box.querySelector(".lv-count").textContent = `${real.join(" – ")} / ${last}`;
  box.querySelector(".lv-count").setAttribute("aria-label", `Page ${real.join(" et ")} sur ${last}, ouvrir le sommaire`);
  box.querySelector(".prev").disabled = real[0] <= 1; box.querySelector(".next").disabled = real.at(-1) >= last;
  book.querySelectorAll("img").forEach(im => { im.onerror = () => im.closest(".lv-page").classList.add("missing"); });
  side(); size();
  [real[0] - 1, real[0] - 2, real.at(-1) + 1, real.at(-1) + 2].filter(x => x >= 1 && x <= last && !navigator.connection?.saveData).forEach(x => { new Image().src = E.pageSrc(S.lv.id, x); });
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
  const p = spread(S.page).filter(Boolean), n = d > 0 ? p.at(-1) + 1 : p[0] - 1; if (n < 1 || n > S.lv.pages) return;
  E.page.go(S.two ? Math.max(1, n - n % 2) : n);
}
function tap(e){
  if (Date.now() - (S.moved || 0) < 250){ e.preventDefault(); return; }
  if (e.target.closest("a")) return;
  const b = e.target.closest("[data-play]"); if (b){ E.page.play(+b.dataset.play); return; }
  const p = e.target.closest(".fp-paper"); if (p) E.page.play(+p.parentNode.dataset.p);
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
  /* les six unités, en livres posés sur deux étagères */
  units(lv, toc, themes, pos){
    document.body.classList.add("cp-ui"); const el = $("book");
    el.innerHTML = `<div class="bb lv-ui">${topBar(lv)}<div class="bb-in">
      <div class="bb-head"><a class="bb-back" href="#niveaux">${svg("back")}Mes manuels</a><h1>Mes unités</h1>
        <a class="bb-go" href="#${lv.id}-p${pad3(pos > 1 ? pos : 1)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>${pos > 1 ? `Reprendre p. ${pos}` : "Ouvrir le manuel"}</a></div>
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
  handles: id => LEVELS.includes(id), turn, zoom: d => zoom(S.zoom + .25 * d),
  scroll: (dy) => scroller.scrollBy({ top: dy, behavior: E.reduceMotion ? "instant" : "smooth" }),
  async render(lv, page, toc){
    build(); S.themes ||= await E.getJSON("data/voyage.json").catch(() => ({})); S.lessons ||= await E.getJSON(`data/${lv.id}-lecons.json`).catch(() => ({}));
    if (E.reader.lv !== lv.id || E.reader.page !== page || reader.hidden) return;
    const known = S.lv === lv && book.childElementCount, old = S.page, oldShown = known ? spread(old).join() : "", before = known && S.two ? [0, 1].map(i => { const x = spread(old)[i]; return x ? $("fp-" + x)?.querySelector("img").src : ""; }) : null;
    Object.assign(S, { lv, page, toc }); if (!known) S.zoom = 1;
    if (known && isTwo() === S.two && spread(page).join() === oldShown){ side(); size(); return; }
    draw(); scroller.scrollTop = 0; if (known) flip(Math.sign(page - old), before);
  }
};
})();
