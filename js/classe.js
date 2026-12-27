/* L’Éclair du français — « Classe interactive » : projeter une page ou une activité, écrire dessus,
   cacher, agrandir, écouter et corriger ensemble. Tout reste sur l’appareil du professeur.
   Les annotations sont enregistrées en coordonnées relatives à l’image (0 → 1).
   Rien ici n’écrit dans la progression de l’élève (étoiles, exercices terminés, Défis, Voyage). */
"use strict";
{
const E = window.eclair;
const { $, esc, pad3, getJSON, level, reduceMotion, pageSrc, audio } = E;
const KEY = "eclair.classe";
const KINDS = { oral: "Dialogue", quiz: "Exercice", exercice: "Exercice", chant: "Chant", poesie: "Poésie" };
const COLORS = [["#e02424", "Rouge"], ["#1d4fe0", "Bleu"], ["#15803d", "Vert"], ["#111827", "Noir"], ["#f59e0b", "Orange"], ["#ffffff", "Blanc"]];
const MARKS = [["#ffe100", "Jaune"], ["#5ff08a", "Vert"], ["#ff8ad1", "Rose"], ["#6fd3ff", "Bleu"]];
const WIDTHS = [["Fin", 4], ["Moyen", 7], ["Épais", 13]];   // en pixels à l’écran, au moment du tracé
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ICON = {
  main: I('<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4a1.5 1.5 0 0 1 3 0v7m0-5.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.500L3.600 14a1.600 1.600 0 0 1 2.700-1.700L8 14.500"/>'),
  laser: I('<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>'),
  pen: I('<path d="m4 20 1-5L16 4l4 4L9 19zM13.500 6.500l4 4"/>'),
  mark: I('<path d="m9 14 8-10 4 3.500-8 9.500H9zM9 14l-3 4h5M3 21h18"/>'),
  erase: I('<path d="m8 20-5-5L14 4l7 7-9 9zM8 10l7 7M8 20h13"/>'),
  cache: I('<rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor"/><path d="m8 9 8 6m0-6-8 6" stroke="#fff"/>'),
  loupe: I('<circle cx="10.500" cy="10.500" r="6.500"/><path d="m16 16 5 5M10.500 8v5M8 10.500h5"/>'),
  board: I('<rect x="3" y="4" width="18" height="12" rx="1.500"/><path d="M7 21l3-5m7 5-3-5M7 11q2-4 4 0t5-1"/>'),
  audio: I('<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>'),
  fix: I('<path d="m4 12 5 5L20 6"/>'),
  undo: I('<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/>'),
  redo: I('<path d="m15 7 5 5-5 5M20 12H10a6 6 0 0 0 0 12" transform="translate(0 -3)"/>'),
  more: I('<circle cx="5" cy="12" r="1.500" fill="currentColor"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/><circle cx="19" cy="12" r="1.500" fill="currentColor"/>'),
  full: I('<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>'),
  share: I('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM16 17h2v3h-2zM19 18.500h1.500V20H19z"/>'),
  prev: I('<path d="m15 5-7 7 7 7"/>'), next: I('<path d="m9 5 7 7-7 7"/>'),
  play: I('<path d="M7 4v16l13-8z" fill="currentColor"/>'), pause: I('<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/>'),
  stop: I('<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>'), again: I('<path d="M5 12a7 7 0 1 0 2-5L4 10M4 4v6h6"/>')
};
const TOOLS = [["main", "Main"], ["laser", "Pointeur"], ["pen", "Stylo"], ["mark", "Surligneur"], ["erase", "Gomme"], ["cache", "Cache"], ["loupe", "Loupe"]];
const HINTS = { laser: "Montre du doigt : le point ne laisse pas de trace.", pen: "", mark: "", erase: "Passe sur un trait pour l’effacer.",
  cache: "Trace un rectangle pour cacher. Glisse un cache pour le déplacer, touche-le pour le révéler.", loupe: "Trace un cadre autour de la partie à agrandir." };

const C = { on: false };          // état de la séance
let root = null, ends = null;     // racine de l’écran, écouteurs à retirer en quittant
const q = s => root.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r4 = v => Math.round(v * 1e4) / 1e4;

/* ---------- séance : annotations et caches par support ---------- */
const doc = id => C.docs[id] ||= { s: [], c: [] };
const copy = d => JSON.stringify(d);
const hasWork = () => Object.values(C.docs).some(d => d.s.length || d.c.length);
function pack(){
  const docs = Object.fromEntries(Object.entries(C.docs).filter(([, d]) => d.s.length || d.c.length || d.bg));
  return JSON.stringify({ v: 1, docs, fix: C.fix, at: new Date().toISOString() });
}
function touched(){
  C.dirty = true;
  clearTimeout(C.draft);
  C.draft = setTimeout(saveDraft, 400);        // brouillon : survit à un rechargement, pas à la fermeture de l’onglet
}
function saveDraft(){ clearTimeout(C.draft); try { sessionStorage.setItem(KEY, pack()); } catch {} }
function keep(){ try { localStorage.setItem(KEY, pack()); saveDraft(); C.dirty = false; return true; } catch { return false; } }
function forget(){
  C.docs = {}; C.fix = {}; C.done = []; C.undone = []; C.dirty = false; clearTimeout(C.draft);
  try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch {}
}
function recall(){
  const read = s => { try { const d = JSON.parse(s.getItem(KEY)); return d?.v === 1 && d.docs && typeof d.docs === "object" ? d : null; } catch { return null; } };
  const draft = read(sessionStorage), kept = read(localStorage), d = draft || kept;
  const ok = x => x && Array.isArray(x.s) && Array.isArray(x.c);
  C.docs = Object.fromEntries(Object.entries(d?.docs || {}).filter(([, x]) => ok(x)));
  C.fix = d?.fix || {};
  C.dirty = !!draft && draft.at !== kept?.at && hasWork();
}
function change(id, fn){                        // un geste = une étape à annuler
  const before = copy(doc(id)); fn(doc(id)); const after = copy(doc(id));
  if (before === after) return;
  C.done.push({ id, before, after }); if (C.done.length > 120) C.done.shift();
  C.undone = C.undone.filter(x => x.id !== id);
  touched(); drawInk(id); bar();
}
const shownIds = () => C.sheets.map(s => s.id);
function step(from, to, key){
  const ids = shownIds(); let k = from.length - 1;
  while (k >= 0 && !ids.includes(from[k].id)) k--;
  if (k < 0) return;
  const [x] = from.splice(k, 1); to.push(x);
  C.docs[x.id] = JSON.parse(x[key]); touched(); drawInk(x.id); bar();
}
const undo = () => step(C.done, C.undone, "before"), redo = () => step(C.undone, C.done, "after");

/* ---------- supports : page(s) du manuel, activité, tableau ---------- */
const lvNow = () => level(C.lv);
const pageId = n => `${C.lv}/p${pad3(n)}`;
const isDouble = () => C.double && !C.act && innerWidth >= 900;
function spread(n){
  if (!isDouble() || n === 1) return [n];
  return n % 2 ? [n - 1, n] : [n, n + 1].filter(x => x <= lvNow().pages);
}
const RATIO = 1001 / 1415;
function buildSheets(){
  const a = C.act;
  const page = (n, id, crop) => ({ id, page: n, ratio: crop ? crop[2] * RATIO / crop[3] : RATIO, crop, src: pageSrc(C.lv, n), hd: pageSrc(C.lv, n, true), alt: `Page ${printed(n)} du manuel` });
  let base;
  if (!a) base = spread(C.page).map(n => page(n, pageId(n)));
  else if (a.type === "oral" && a.panels.length > 1) base = a.panels.map((p, i) => ({ id: `${a.id}/${i}`, src: p.src, alt: p.alt, ratio: C.ratios[p.src] || 1 })).slice(C.item, C.item + 1);
  else if (a.type === "exercice") base = [{ id: `${a.id}/${C.item}`, src: a.items[C.item].img, alt: a.items[C.item].alt, ratio: 4 / 3, pad: true }];
  else if (a.hotspot && a.type !== "chant" && a.type !== "poesie") base = [page(a.pdfPage, a.id, frame(a.hotspot))];
  else base = [page(a.pdfPage, pageId(a.pdfPage))];
  C.source = base;
  if (!C.board) return base;
  return [{ id: "tableau:" + base[0].id, board: true, ratio: 16 / 9 }];
}
const frame = ([x, y, w, h]) => { const m = .015, X = Math.max(0, x - m), Y = Math.max(0, y - m); return [X, Y, Math.min(1, x + w + m) - X, Math.min(1, y + h + m) - Y]; };
const printed = n => E.printedOf(C.toc, n);
const sceneKey = () => shownIds().join("+");

function show(){
  C.sheets = buildSheets();
  const view = q("#clView");
  view.querySelectorAll(".cl-sheet").forEach(x => x.remove());
  C.sheets.forEach((s, i) => {
    const el = document.createElement("div");
    el.className = "cl-sheet" + (s.board ? " board " + (doc(s.id).bg || "ligne") : "") + (s.pad ? " pad" : "");
    el.dataset.i = i;
    if (s.src){
      const im = new Image(); im.alt = s.alt; im.draggable = false; im.decoding = "async";
      if (s.crop){ const [x, y, w, h] = s.crop; im.className = "crop"; im.style.cssText = `width:${100 / w}%;height:${100 / h}%;left:${-100 * x / w}%;top:${-100 * y / h}%`; }
      im.onload = () => {
        el.classList.remove("wait");
        if (!s.crop && !s.pad && !s.page && im.naturalWidth){ const k = im.naturalWidth / im.naturalHeight; if (Math.abs(k - s.ratio) > .001){ C.ratios[s.src] = s.ratio = k; drawInk(s.id); layout(); } }
      };
      im.onerror = () => { if (im.src.endsWith(s.hd) && s.hd){ s.noHd = true; im.src = s.src; return; } el.classList.remove("wait"); el.classList.add("missing"); };
      el.classList.add("wait"); im.src = s.src; s.img = im;
      el.append(im);
    }
    const hots = document.createElement("div"); hots.className = "cl-hots"; el.append(hots);
    if (s.page && !s.crop) hotspots(hots, s.page);
    const ink = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    ink.setAttribute("class", "cl-ink"); ink.setAttribute("aria-hidden", "true"); ink.setAttribute("preserveAspectRatio", "none");
    const caches = document.createElement("div"); caches.className = "cl-caches";
    el.append(ink, caches); s.el = el; s.ink = ink; s.box = caches;
    view.prepend(el);
    drawInk(s.id);
  });
  C.cam = C.cams[sceneKey()] ||= { fit: "page", z: 1, cx: null, cy: null, back: [] };
  dock(); layout(); head(); bar();
}

/* zones à toucher en mode Main : activités de la page et phrases à écouter */
function hotspots(box, n){
  const here = C.acts.filter(a => a.pdfPage === n);
  const add = (b, label, fn, cls) => {
    const el = document.createElement("button"); el.type = "button"; el.className = "cl-hot " + cls;
    el.style.cssText = `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%`;
    el.setAttribute("aria-label", label); el.title = label;
    el.onclick = () => { if (!C.moved) fn(el); }; box.append(el); return el;
  };
  here.filter(a => a.hotspot).forEach(a => add(a.hotspot, `${KINDS[a.type]} : ${a.title}`, () => openAct(a), "act"));
  if (!here.some(a => a.type === "oral")) (C.read[n] || []).forEach((z, j) => {
    if (here.some(a => a.hotspot && inside(z.b, a.hotspot))) return;
    add(z.b, "Écouter : " + z.t, () => playZone(n, j), "read").dataset.zone = `${n}-${j}`;
  });
}
const inside = (b, h) => b[0] + b[2] / 2 >= h[0] && b[0] + b[2] / 2 <= h[0] + h[2] && b[1] + b[3] / 2 >= h[1] && b[1] + b[3] / 2 <= h[1] + h[3];

/* ---------- cadrage ---------- */
const GAP = .012;
function metrics(){
  const v = q("#clView"), W = v.clientWidth, H = v.clientHeight, wide = C.sheets.reduce((t, s) => t + s.ratio, 0) + GAP * (C.sheets.length - 1);
  const page = Math.min((W - 16) / wide, H - 16), fit = C.cam.fit === "width" ? Math.min((W - 16) / wide, (H - 16) * 4) : page;
  return { W, H, wide, page, unit: Math.max(20, fit * C.cam.z) };
}
function layout(){
  if (!C.on || !C.sheets?.length) return;
  const cam = C.cam, { W, H, wide, unit, page } = metrics();
  cam.cx ??= wide / 2; cam.cy ??= cam.fit === "width" ? 0 : .5;
  const hw = (W - 16) / 2 / unit, hh = (H - 16) / 2 / unit;
  cam.cx = hw >= wide / 2 ? wide / 2 : clamp(cam.cx, hw, wide - hw);
  cam.cy = hh >= .5 ? .5 : clamp(cam.cy, hh, 1 - hh);
  let x = W / 2 - cam.cx * unit; const y = H / 2 - cam.cy * unit;
  C.sheets.forEach(s => {
    const w = s.ratio * unit;
    s.box0 = { x, y, w, h: unit };
    s.el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${unit}px`;
    x += w + GAP * unit;
    const real = w * devicePixelRatio / (s.crop ? s.crop[2] : 1);
    if (s.hd && !s.noHd && !s.isHd && real > 1060){ s.isHd = true; const im = new Image(); im.onload = () => { if (s.img.isConnected) s.img.src = s.hd; }; im.src = s.hd; }
  });
  q("#clZoom").textContent = Math.round(unit / page * 100) + " %";
  q("#clBack").hidden = !cam.back.length;
  root.classList.toggle("can-pan", hw < wide / 2 - .001 || hh < .499);
}
const worldAt = (px, py) => { const { W, H, unit } = metrics(); return [C.cam.cx + (px - W / 2) / unit, C.cam.cy + (py - H / 2) / unit]; };
function zoomTo(z, px, py){
  const v = q("#clView"); px ??= v.clientWidth / 2; py ??= v.clientHeight / 2;
  const [wx, wy] = worldAt(px, py), cam = C.cam;
  cam.z = clamp(z, .5, 8);
  const { W, H, unit } = metrics();
  cam.cx = wx - (px - W / 2) / unit; cam.cy = wy - (py - H / 2) / unit; layout();
}
const remember = () => { const { fit, z, cx, cy } = C.cam; C.cam.back.push({ fit, z, cx, cy }); if (C.cam.back.length > 12) C.cam.back.shift(); };
function loupe(x0, y0, x1, y1){
  const v = q("#clView"); remember();
  const [a, b] = worldAt(Math.min(x0, x1), Math.min(y0, y1)), [c, d] = worldAt(Math.max(x0, x1), Math.max(y0, y1));
  const m = metrics(), base = m.unit / C.cam.z;
  C.cam.z = clamp(Math.min((v.clientWidth - 16) / (c - a), (v.clientHeight - 16) / (d - b)) / base, .5, 8);
  C.cam.cx = (a + c) / 2; C.cam.cy = (b + d) / 2; layout();
}
function frameBack(){ const p = C.cam.back.pop(); if (p) Object.assign(C.cam, p); layout(); }
function setFit(fit){ Object.assign(C.cam, { fit, z: 1, cx: null, cy: null, back: [] }); layout(); }

/* ---------- dessin ---------- */
function pathOf(p, H){
  const X = i => r4(p[i] * 1000), Y = i => r4(p[i + 1] * H);
  if (p.length < 4) return `M${X(0)} ${Y(0)}l.01 0`;
  let d = `M${X(0)} ${Y(0)}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${X(i)} ${Y(i)} ${r4((p[i] + p[i + 2]) * 500)} ${r4((p[i + 1] + p[i + 3]) / 2 * H)}`;
  return d + `L${X(p.length - 2)} ${Y(p.length - 2)}`;
}
function strokeEl(st, H){
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", pathOf(st.p, H)); el.setAttribute("stroke", st.c); el.setAttribute("stroke-width", st.w * 1000);
  if (st.t === "mark") el.setAttribute("class", "mark");
  return el;
}
function drawInk(id){
  const s = C.sheets.find(s => s.id === id); if (!s?.ink) return;
  const H = 1000 / s.ratio, d = doc(id);
  s.ink.setAttribute("viewBox", `0 0 1000 ${H}`);
  s.ink.replaceChildren(...d.s.map(st => strokeEl(st, H)));
  s.box.innerHTML = d.c.map((c, k) => `<div class="cl-cache${c.o ? " open" : ""}" data-k="${k}" style="left:${c.b[0] * 100}%;top:${c.b[1] * 100}%;width:${c.b[2] * 100}%;height:${c.b[3] * 100}%">
    <button type="button" class="tog" aria-label="${c.o ? "Remettre le cache" : "Révéler"} ${k + 1}"><span>${c.o ? "Remettre" : "?"}</span></button><button type="button" class="del" aria-label="Supprimer le cache ${k + 1}">✕</button></div>`).join("");
}
function toggleCache(id, k){ const c = doc(id).c[k]; if (!c) return; c.o = c.o ? 0 : 1; touched(); drawInk(id); C.sheets.find(s => s.id === id)?.box.children[k]?.querySelector(".tog").focus({ preventScroll: true }); }

/* ---------- gestes (souris, stylet, tactile) ---------- */
const at = (s, x, y) => [clamp((x - s.box0.x) / s.box0.w, 0, 1), clamp((y - s.box0.y) / s.box0.h, 0, 1)];
const sheetAt = (x, y) => C.sheets.find(s => x >= s.box0.x && x <= s.box0.x + s.box0.w && y >= s.box0.y && y <= s.box0.y + s.box0.h);
let G = null, pinch = null; const fingers = new Map();
function local(e){ const r = q("#clView").getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function cancelGesture(){ if (!G) return; G.temp?.remove(); if (G.kind === "erase" || G.kind === "move") { C.docs[G.s.id] = JSON.parse(G.before); drawInk(G.s.id); } q("#clRect").hidden = true; G = null; }
function down(e){
  if (e.target.closest("#clBack,.del")) return;
  const [x, y] = local(e);
  if (e.pointerType === "touch"){
    fingers.set(e.pointerId, [x, y]);
    if (fingers.size === 2){                    // deux doigts : zoom et déplacement, quel que soit l’outil
      cancelGesture(); C.moved = true;
      const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: C.cam.z, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return;
    }
    if (fingers.size > 2 || G) return;          // paume posée pendant un tracé au stylet
  }
  if (e.pointerType === "mouse" && e.button !== 0 || G) return;
  C.moved = false; closePop();
  const tool = e.pointerType === "pen" && e.buttons & 32 ? "erase" : C.tool, s = sheetAt(x, y);
  G = { kind: tool, id: e.pointerId, x, y, s, lx: x, ly: y };
  if (tool === "main"){ G.cx = C.cam.cx; G.cy = C.cam.cy; return; }
  const view = q("#clView");
  if (tool === "laser"){ view.setPointerCapture(e.pointerId); laser(x, y, true); return; }
  if (tool === "cache"){
    const c = e.target.closest(".cl-cache");
    if (c){ G.kind = "move"; G.s = C.sheets[+c.closest(".cl-sheet").dataset.i]; G.k = +c.dataset.k; G.before = copy(doc(G.s.id)); G.b = [...doc(G.s.id).c[G.k].b]; return; }
  }
  if (!s && tool !== "loupe"){ G = null; return; }
  e.preventDefault(); view.setPointerCapture(e.pointerId);
  if (tool === "pen" || tool === "mark"){
    const [w, c] = tool === "pen" ? [C.width, C.color] : [10 + C.width * 2.5, C.markColor];
    G.st = { t: tool, c, w: r4(w / s.box0.w), p: at(s, x, y).map(r4) };
    G.temp = strokeEl(G.st, 1000 / s.ratio); s.ink.append(G.temp);
  } else if (tool === "erase"){ G.before = copy(doc(s.id)); rub(s, x, y, x, y); }
}
function move(e){
  const [x, y] = local(e);
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
  if (pinch && fingers.size >= 2){
    const [a, b] = [...fingers.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], { unit } = metrics();
    C.cam.cx -= (m[0] - pinch.m[0]) / unit; C.cam.cy -= (m[1] - pinch.m[1]) / unit; pinch.m = m;
    zoomTo(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, m[0], m[1]); return;
  }
  if (C.tool === "laser" && (!G || G.id === e.pointerId) && (e.pointerType === "mouse" || G)) laser(x, y);
  if (!G || G.id !== e.pointerId) return;
  const far = Math.hypot(x - G.x, y - G.y) > 7, view = q("#clView");
  if (G.kind === "main"){
    if (!G.pan && !far) return;
    if (!G.pan){ G.pan = true; C.moved = true; view.setPointerCapture(e.pointerId); root.classList.add("panning"); }
    const { unit } = metrics(); C.cam.cx = G.cx - (x - G.x) / unit; C.cam.cy = G.cy - (y - G.y) / unit; layout(); return;
  }
  if (G.st){
    const evs = e.getCoalescedEvents?.() || []; (evs.length ? evs : [e]).forEach(v => { const p = at(G.s, ...local(v)), l = G.st.p.length; if (Math.hypot((p[0] - G.st.p[l - 2]) * G.s.box0.w, (p[1] - G.st.p[l - 1]) * G.s.box0.h) > 1.5) G.st.p.push(...p.map(r4)); });
    G.temp.setAttribute("d", pathOf(G.st.p, 1000 / G.s.ratio));
  } else if (G.kind === "erase") rub(G.s, G.lx, G.ly, x, y);
  else if (G.kind === "move"){
    if (!G.go && !far) return;
    if (!G.go){ G.go = true; C.moved = true; view.setPointerCapture(e.pointerId); }
    const b = G.b, nb = [clamp(b[0] + (x - G.x) / G.s.box0.w, 0, 1 - b[2]), clamp(b[1] + (y - G.y) / G.s.box0.h, 0, 1 - b[3]), b[2], b[3]].map(r4);
    doc(G.s.id).c[G.k].b = nb; const el = G.s.box.children[G.k]; el.style.left = nb[0] * 100 + "%"; el.style.top = nb[1] * 100 + "%";
  } else if (G.kind === "cache" || G.kind === "loupe"){
    const R = q("#clRect"); R.hidden = false; R.className = "cl-rect " + G.kind;
    R.style.cssText = `left:${Math.min(x, G.x)}px;top:${Math.min(y, G.y)}px;width:${Math.abs(x - G.x)}px;height:${Math.abs(y - G.y)}px`;
  }
  G.lx = x; G.ly = y;
}
function up(e){
  fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null;
  if (!G || G.id !== e.pointerId) return;
  if (e.type === "pointercancel"){ cancelGesture(); root.classList.remove("panning"); return; }
  const g = G, [x, y] = local(e); G = null; root.classList.remove("panning"); q("#clRect").hidden = true;
  if (g.st){ g.temp.remove(); change(g.s.id, d => d.s.push(g.st)); }
  else if (g.kind === "erase" || g.kind === "move" && g.go){
    const after = doc(g.s.id); C.docs[g.s.id] = JSON.parse(g.before); change(g.s.id, d => { d.s = after.s; d.c = after.c; });
  } else if (g.kind === "cache" && Math.abs(x - g.x) > 10 && Math.abs(y - g.y) > 10){
    const a = at(g.s, g.x, g.y), b = at(g.s, x, y);
    change(g.s.id, d => d.c.push({ b: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])].map(r4), o: 0 }));
  } else if (g.kind === "loupe"){
    if (Math.abs(x - g.x) > 24 && Math.abs(y - g.y) > 24) loupe(g.x, g.y, x, y); else { remember(); zoomTo(C.cam.z * 2, x, y); }
    setTool("main");
  }
}
/* gomme : retire les traits touchés */
function rub(s, x0, y0, x1, y1){
  const d = doc(s.id), n = d.s.length, { w, h } = s.box0, R = 12;
  const dist = (px, py, ax, ay, bx, by) => { const l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l, 0, 1) : 0; return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)); };
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
  for (let k = 0; k <= steps; k++){
    const [u, v] = at(s, x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps);
    d.s = d.s.filter(st => { const p = st.p, r = R + st.w * w / 2; if (p.length === 2) return Math.hypot((p[0] - u) * w, (p[1] - v) * h) > r;
      for (let i = 0; i < p.length - 2; i += 2) if (dist(u * w, v * h, p[i] * w, p[i + 1] * h, p[i + 2] * w, p[i + 3] * h) <= r) return false; return true; });
  }
  if (d.s.length !== n) drawInk(s.id);
}
function laser(x, y, ping){
  const l = q("#clLaser"); l.style.left = x + "px"; l.style.top = y + "px"; l.classList.add("on");
  if (ping){ l.classList.remove("ping"); void l.offsetWidth; l.classList.add("ping"); }
  clearTimeout(C.laser); C.laser = setTimeout(() => l.classList.remove("on", "ping"), 1200);
}

/* ---------- navigation dans la séance ---------- */
function goPage(n){
  stopSound(); C.act = null; C.board = false; C.item = 0; C.page = clamp(Math.round(n) || C.page, 1, lvNow().pages); C.tab = C.dockOpen && C.tab !== "fix" ? C.tab : "audio"; show();
}
function turn(d){
  const two = spread(C.page);
  goPage(C.act ? C.act.pdfPage + d : d > 0 ? two[two.length - 1] + 1 : two[0] - 1);
}
function openAct(a, item = 0){
  stopSound(); C.act = a; C.page = a.pdfPage; C.item = item; C.board = false; C.dockOpen = true; C.masked = true;
  C.tab = a.type === "quiz" || a.type === "exercice" ? "fix" : "audio"; C.qi = 0; show();
}
function toggleBoard(){ stopSound(); C.board = !C.board; if (C.board && ["main", "cache", "loupe", "laser"].includes(C.tool)) C.tool = "pen"; show(); }
function setItem(i){ C.item = i; show(); }

/* ---------- son : une seule voix ou piste à la fois ---------- */
const P = { items: [], i: 0, on: false, key: "", rec: null };
function stopSound(){ E.quiet(); if (P.rec) audio.pause(); Object.assign(P, { items: [], i: 0, on: false, key: "", rec: null }); lit(); }
function pauseSound(){ E.quiet(); P.on = false; lit(); }
function run(i, chain, token){
  if (token !== E.voiceSession || !C.on) return;
  if (i >= P.items.length || i < 0){ P.on = false; P.i = 0; lit(); return; }
  P.i = i; P.on = true;
  const it = P.items[i];
  if (it.panel != null && C.act?.panels?.length > 1 && it.panel !== C.item && !G && !C.board) { C.item = it.panel; show(); }
  const u = E.utter(it.text, it.kind, it.k, C.lv, it.rec);
  if (!u){ P.on = false; say("La voix n’est pas disponible sur cet appareil. Lisez le texte à voix haute."); lit(); return; }
  u.onend = () => { if (token !== E.voiceSession) return; if (chain) setTimeout(() => run(i + 1, true, token), it.pause || 320); else { P.on = false; lit(); } };
  u.onerror = () => { if (token === E.voiceSession){ P.on = false; say("La voix est indisponible. Vérifiez le son de l’appareil."); lit(); } };
  E.speak(u); lit();
}
function play(items, key, i = 0, chain = true){ E.quiet(); P.rec = null; P.items = items; P.key = key; say(""); run(i, chain, E.voiceSession); }
/* les phrases à écouter du support courant */
function soundItems(){
  const a = C.act;
  if (a?.type === "oral") { let pan = 0; return a.dialogue.map(d => { const [kind, k] = E.castOf(a, d.role); if (d.panel != null) pan = d.panel; return { text: d.text, rec: d.audio, kind, k, who: d.role < 0 ? "Le conteur" : a.roles[d.role], panel: pan }; }); }
  if (a?.type === "poesie" || a?.type === "chant") return (a.lines || a.lyrics || []).filter(Boolean).map(text => ({ text, kind: "reader", k: 0, pause: 520 }));
  if (a?.type === "exercice") return a.items.map(it => ({ text: it.noun, kind: "reader", k: 0 }));
  if (a?.questions) return a.questions.map(x => ({ text: x.text.replace(/…|\.{3}/g, " "), kind: "reader", k: 0 }));
  return spread(C.page).flatMap(n => (C.read[n] || []).map((z, j) => ({ z, j, n })).sort((x, y) => x.z.b[1] - y.z.b[1] || x.z.b[0] - y.z.b[0])
    .flatMap(({ z, j, n }) => { const say = E.sentences(z.s || z.t), txt = z.s ? [z.t] : say; return say.map((text, m) => ({ text, show: txt[m] || text, kind: "reader", k: 0, zone: `${n}-${j}`, pause: 850 })); }));
}
function playZone(n, j){
  const all = soundItems(), mine = all.filter(x => x.zone === `${n}-${j}`), key = "zone" + n + "-" + j;
  if (P.key === key && P.on) return pauseSound();
  play(mine, key);
}
function playLine(i){ play(soundItems(), sceneSound(), i, false); }
const sceneSound = () => C.act ? C.act.id : "page" + C.page;
function playAll(){
  if (P.rec){ audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  if (P.on) return pauseSound();
  const same = P.key === sceneSound() && P.i > 0; play(soundItems(), sceneSound(), same ? P.i : 0);
}
function playRec(){
  const a = C.act; if (!a?.audio) return;
  if (P.rec === a.id){ audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  E.quiet(); Object.assign(P, { items: [], i: 0, on: false, key: "rec", rec: a.id });
  E.loadTrack(a.id, a.audio); audio.playbackRate = 1; audio.currentTime = 0;
  audio.play().catch(() => say("Impossible de lire l’enregistrement.")); lit();
}
function lit(){
  if (!root) return;
  const on = P.rec ? !audio.paused : P.on, it = P.on ? P.items[P.i] : null;
  root.querySelectorAll(".cl-hot.reading").forEach(x => x.classList.remove("reading"));
  if (it?.zone) root.querySelector(`.cl-hot[data-zone="${it.zone}"]`)?.classList.add("reading");
  const b = q("#clPlay"); if (b){ b.innerHTML = on ? ICON.pause + "<span>Pause</span>" : ICON.play + "<span>Écouter</span>"; b.setAttribute("aria-pressed", on); }
  root.querySelectorAll(".cl-line").forEach((l, i) => { const now = !!it && (P.key === sceneSound() ? i === P.i : l.dataset.zone && l.dataset.zone === it.zone); l.classList.toggle("on", now); if (now && !G) l.scrollIntoView({ block: "nearest" }); });
  const rec = q("#clRec"); if (rec) rec.innerHTML = (P.rec && !audio.paused ? ICON.pause : ICON.play) + "<span>L’enregistrement</span>";
}
function say(t){ const m = root?.querySelector("#clMsg"); if (m) m.textContent = t; }

/* ---------- correction collective ---------- */
function fixes(){
  const a = C.act; if (!a) return [];
  if (a.type === "exercice") return a.items.map((it, i) => ({ key: `${a.id}#${i}`, ask: a.question, text: `C’est … ${it.noun}.`, choices: a.choices, answer: it.answer, full: `C’est ${it.answer} ${it.noun}.`, why: a.skill === "un-une" ? E.prof.because(it.noun, it.answer) : "" }));
  return (a.questions || []).map((x, i) => {
    const flip = [...x.text].reduce((t, c) => t + c.charCodeAt(0), i) % 2, l = a.dialogue?.[x.line], hole = /…|\.{3}/.test(x.text);
    return { key: `${a.id}#${i}`, i, ask: a.dialogue ? "A-t-on bien compris ?" : "Que faut-il choisir ?", text: x.text, choices: flip ? [x.answer, x.other] : [x.other, x.answer], answer: x.answer,
      full: hole ? x.text.replace(/\s*(…|\.{3})/, " " + x.answer) : x.answer, why: l ? `${l.role < 0 ? "Le conteur" : a.roles[l.role]} dit : « ${l.text} »` : E.prof.rule(a, i) };
  });
}
function fixView(){
  const list = fixes();
  if (!list.length){
    const acts = C.act ? [] : C.acts.filter(a => spread(C.page).includes(a.pdfPage) && (a.items || a.questions?.length));
    return `<div class="cl-none"><p>${acts.length ? "Correction vérifiée disponible pour :" : "Pas de corrigé vérifié pour cette page."}</p>
      ${acts.map(a => `<button type="button" class="cl-btn gold" data-act="${esc(a.id)}" data-tab="fix">${KINDS[a.type]} : ${esc(a.title)}</button>`).join("")}
      <p>${acts.length ? "Pour le reste de la page" : "Vous pouvez corriger vous-même"} : cachez la réponse, puis révélez-la, ou écrivez-la au stylo.</p>
      ${E.prof.method(C.lv, C.toc, C.page) ? `<div class="cl-prof">${E.prof.face("salut")}<p><b>Professeur Éclair</b>${esc(E.prof.method(C.lv, C.toc, C.page))}</p></div>` : ""}<div class="cl-two"><button type="button" class="cl-btn" data-tool="cache">${ICON.cache}Cache</button><button type="button" class="cl-btn" data-tool="pen">${ICON.pen}Stylo</button></div></div>`;
  }
  const i = C.qi = clamp(C.act.type === "exercice" ? C.item : C.qi, 0, list.length - 1), x = list[i], st = C.fix[x.key] || {};
  return `<p class="cl-step">${i + 1} sur ${list.length} · ${esc(x.ask)}</p>
    <p class="cl-q">${esc(st.open ? x.full : x.text)}</p>
    <div class="cl-choices">${x.choices.map(c => `<button type="button" data-pick="${esc(c)}" aria-pressed="${st.pick === c}" ${st.open ? "disabled" : ""} class="${st.open ? c === x.answer ? "good" : st.pick === c ? "bad" : "" : ""}">${st.open && c === x.answer ? "✓ " : st.open && st.pick === c ? "✕ " : ""}${esc(c)}</button>`).join("")}</div>
    <p class="cl-why" role="status">${st.open ? `${st.pick ? st.pick === x.answer ? "<b>Bravo la classe !</b> " : `<b>La classe a proposé « ${esc(st.pick)} ».</b> ` : ""}${esc(x.why)}` : st.pick ? `Proposition de la classe : <b>${esc(st.pick)}</b>` : "Quelle est la proposition de la classe ?"}</p>
    ${st.open ? "" : st.hint ? `<div class="cl-prof" role="status">${E.prof.face("pense")}<p><b>Professeur Éclair</b>${esc(E.prof.hint(C.act, i))}</p></div>` : `<button type="button" class="cl-btn" id="clHint">Indice du Professeur Éclair</button>`}
    <div class="cl-two"><button type="button" class="cl-btn gold" id="clReveal">${st.open ? "Masquer" : "Révéler"}</button><button type="button" class="cl-btn" id="clNextQ" ${i === list.length - 1 ? "disabled" : ""}>Suivant ${ICON.next}</button></div>
    ${i ? '<button type="button" class="cl-link" id="clPrevQ">← Précédent</button>' : ""}`;
}
function moveQ(d){ stopSound(); if (C.act.type === "exercice") setItem(C.item + d); else { C.qi += d; dock(); } }
function setFix(o){ const x = fixes()[C.qi]; C.fix[x.key] = { ...C.fix[x.key], ...o }; touched(); dock(); }

/* ---------- panneau : écouter / corriger ---------- */
function audioView(){
  const a = C.act, items = soundItems(), oral = a?.type === "oral", fixOnly = a && (a.type === "quiz" || a.type === "exercice");
  if (!items.length) return `<p class="cl-none">Pas de texte à écouter sur cette page.</p>`;
  const ctl = `<div class="cl-player" role="group" aria-label="Écoute"><button type="button" class="cl-btn gold" id="clPlay">${ICON.play}<span>Écouter</span></button>
    <button type="button" class="cl-btn sq" id="clAgain" aria-label="Répéter" title="Répéter">${ICON.again}</button><button type="button" class="cl-btn sq" id="clStop" aria-label="Arrêter" title="Arrêter">${ICON.stop}</button></div>
    ${a?.audio ? `<button type="button" class="cl-btn" id="clRec">${ICON.play}<span>L’enregistrement</span></button>` : ""}`;
  const mask = oral ? `<button type="button" class="cl-btn" id="clMask" aria-pressed="${C.masked}">${C.masked ? "Montrer les répliques" : "Masquer les répliques"}</button>` : "";
  const nav = oral && a.panels.length > 1 ? `<div class="cl-pics" role="group" aria-label="Illustrations">${a.panels.map((p, i) => `<button type="button" data-panel="${i}" aria-pressed="${i === C.item}" aria-label="Image ${i + 1}">${i + 1}</button>`).join("")}<span>Image</span></div>` : "";
  return nav + ctl + mask + `<p class="cl-hint">${oral ? "Touchez une réplique pour la réécouter." : fixOnly ? "Touchez pour écouter." : "Touchez une phrase pour l’écouter."}</p>
    <div class="cl-lines">${items.map((it, i) => `<button type="button" class="cl-line" data-line="${i}"${it.zone ? ` data-zone="${it.zone}"` : ""}>${it.who ? `<b>${esc(it.who)}</b>` : ""}<span>${oral && C.masked ? "• • • • •" : esc(it.show || it.text)}</span></button>`).join("")}</div>`;
}
function dock(){
  const d = q("#clDock"), was = d.hidden; d.hidden = !C.dockOpen || C.board;
  root.classList.toggle("docked", !d.hidden);
  if (!d.hidden){
    const fixes = C.tab === "fix", top = q(".cl-lines")?.scrollTop;
    d.innerHTML = `<div class="cl-tabs" role="tablist"><button type="button" role="tab" data-dock="audio" aria-selected="${!fixes}">${ICON.audio}${C.act?.type === "oral" ? "Dialogue" : "Écouter"}</button><button type="button" role="tab" data-dock="fix" aria-selected="${fixes}">${ICON.fix}Correction</button><button type="button" class="x" data-dock="" aria-label="Fermer le panneau">✕</button></div>
      <div class="cl-pane">${fixes ? fixView() : audioView()}</div><p id="clMsg" role="status"></p>`;
    if (top) { const l = q(".cl-lines"); if (l) l.scrollTop = top; }
    lit();
  }
  root.querySelectorAll("[data-open]").forEach(b => b.setAttribute("aria-pressed", !d.hidden && C.tab === b.dataset.open));
  if (was !== d.hidden) layout();
}

/* ---------- barres ---------- */
function head(){
  const lv = lvNow(), a = C.act, u = C.toc?.units?.find(u => C.page >= u.start && C.page <= u.end), n = spread(C.page);
  q("#clWhere").innerHTML = `<b>${esc(lv.name)}</b>${u ? ` · Unité ${u.n}` : ""} · Page ${n.map(printed).join("-")}`;
  q("#clTitle").textContent = C.board ? "Tableau blanc" : a ? a.title : u?.entries.filter(e => e.page <= C.page).pop()?.title || u?.entries.filter(e => e.page <= C.page).pop()?.label || "";
  q("#clPage").value = C.page; q("#clPage").max = lv.pages;
  q("#clPrev").disabled = C.page <= 1; q("#clNext").disabled = n[n.length - 1] >= lv.pages;
  const here = C.acts.filter(x => n.includes(x.pdfPage));
  q("#clActs").innerHTML = C.board ? "" : (a ? `<button type="button" data-page="${C.page}">← Page ${printed(C.page)}</button>` : "") +
    here.filter(x => x !== a).map(x => `<button type="button" data-act="${esc(x.id)}">${KINDS[x.type]}</button>`).join("");
}
function setTool(t){ if (C.tool !== t) cancelGesture(); C.tool = t; bar(); }
function bar(){
  if (!root) return;
  root.dataset.tool = C.tool;
  root.querySelectorAll("#clBar [data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === C.tool));
  root.querySelectorAll(".cl-hot").forEach(b => b.tabIndex = C.tool === "main" ? 0 : -1);
  const ids = shownIds();
  q("#clUndo").disabled = !C.done.some(x => ids.includes(x.id)); q("#clRedo").disabled = !C.undone.some(x => ids.includes(x.id));
  const bd = q("#clBoard"); bd.setAttribute("aria-pressed", C.board); bd.querySelector("span").textContent = C.board ? "Retour" : "Tableau";
  const o = q("#clOpts"), pen = C.tool === "pen", mk = C.tool === "mark", caches = ids.flatMap(id => C.docs[id]?.c || []);
  const dots = (list, cur, k) => list.map(([c, n]) => `<button type="button" class="dot" data-${k}="${c}" style="--c:${c}" aria-label="${n}" title="${n}" aria-pressed="${c === cur}"></button>`).join("");
  o.innerHTML = (pen || mk ? dots(pen ? COLORS : MARKS, pen ? C.color : C.markColor, pen ? "color" : "mark") + "<i></i>" + WIDTHS.map(([n, w]) => `<button type="button" class="wid" data-width="${w}" aria-pressed="${w === C.width}" aria-label="Trait ${n.toLowerCase()}" title="${n}"><b style="height:${w}px"></b></button>`).join("") : "")
    + (C.tool === "cache" && caches.length ? `<button type="button" data-caches="open">Tout révéler</button><button type="button" data-caches="shut">Tout remettre</button><button type="button" data-caches="del">Supprimer les caches</button>` : "")
    + (HINTS[C.tool] ? `<span>${HINTS[C.tool]}</span>` : "");
  o.hidden = !o.innerHTML;
  q("#clDouble").setAttribute("aria-pressed", C.double); q("#clDouble").disabled = innerWidth < 900;
  q("#clBg").hidden = !C.board;
}
const closePop = () => { if (root) { q("#clMore").hidden = true; q("#clMoreBtn").setAttribute("aria-expanded", "false"); } };
function ask(title, text, buttons){             // petite fenêtre de confirmation
  const box = q("#clAsk"), from = document.activeElement;
  return new Promise(done => {
    box.hidden = false;
    box.innerHTML = `<div role="alertdialog" aria-modal="true" aria-labelledby="clAskT" aria-describedby="clAskP"><h2 id="clAskT">${title}</h2><p id="clAskP">${text}</p><div>${buttons.map(([v, t, c]) => `<button type="button" class="cl-btn ${c || ""}" data-v="${v}">${t}</button>`).join("")}</div></div>`;
    C.answer = v => { box.hidden = true; C.answer = null; from?.focus?.({ preventScroll: true }); done(v); };
    box.onclick = e => { const b = e.target.closest("[data-v]"); if (b) C.answer(b.dataset.v); };
    box.querySelector("button").focus();
  });
}
function toast(t){ const el = q("#clToast"); el.textContent = t; el.classList.add("on"); clearTimeout(C.toast); C.toast = setTimeout(() => el.classList.remove("on"), 2600); }

const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
async function fullscreen(){
  if (fsOn() === root) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  try { const f = root.requestFullscreen || root.webkitRequestFullscreen; if (!f) throw 0; await f.call(root); }
  catch { toast("Plein écran indisponible : la projection continue dans la fenêtre."); }
}

function build(){
  root = document.createElement("section");
  root.id = "classe"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Classe interactive"); root.tabIndex = -1;
  root.innerHTML = `
  <header class="cl-top"><div class="cl-where"><p id="clWhere" aria-live="polite"></p><p id="clTitle"></p></div>
    <nav class="cl-nav" aria-label="Pages"><button type="button" id="clPrev" aria-label="Page précédente">${ICON.prev}</button><form id="clGo"><label class="sr" for="clPage">Page</label><input id="clPage" type="number" min="1" inputmode="numeric"></form><button type="button" id="clNext" aria-label="Page suivante">${ICON.next}</button></nav>
    <div class="cl-acts" id="clActs"></div>
    <button type="button" class="cl-share" id="clShare" aria-label="Partager avec la classe" title="Partager avec la classe">${ICON.share}</button><button type="button" class="cl-full" id="clFull" aria-label="Plein écran" title="Plein écran">${ICON.full}</button><button type="button" class="cl-quit" id="clQuit">Quitter <span>la classe</span></button></header>
  <div class="cl-view" id="clView"><div class="cl-rect" id="clRect" hidden></div><div id="clLaser"></div><button type="button" id="clBack" class="cl-btn gold" hidden>↩ Cadrage précédent</button></div>
  <aside id="clDock" hidden aria-label="Écoute et correction"></aside>
  <footer class="cl-foot"><div class="cl-opts" id="clOpts" hidden></div>
    <div class="cl-bar" id="clBar" role="toolbar" aria-label="Outils du professeur">${TOOLS.map(([t, n]) => `<button type="button" data-tool="${t}">${ICON[t]}<span>${n}</span></button>`).join("")}
      <button type="button" id="clBoard">${ICON.board}<span>Tableau</span></button><button type="button" data-open="audio">${ICON.audio}<span>Audio</span></button><button type="button" data-open="fix">${ICON.fix}<span>Corriger</span></button>
      <button type="button" id="clUndo">${ICON.undo}<span>Annuler</span></button><button type="button" id="clRedo">${ICON.redo}<span>Rétablir</span></button><button type="button" id="clMoreBtn" aria-expanded="false" aria-controls="clMore">${ICON.more}<span>Plus</span></button></div>
    <div class="cl-more" id="clMore" hidden>
      <div class="cl-zoom" role="group" aria-label="Zoom"><button type="button" data-do="out" aria-label="Dézoomer">−</button><output id="clZoom">100 %</output><button type="button" data-do="in" aria-label="Zoomer">+</button></div>
      <button type="button" data-do="fit">Page entière</button><button type="button" data-do="width">Largeur de l’écran</button><button type="button" id="clDouble" data-do="double">Deux pages</button>
      <button type="button" id="clBg" data-do="bg" hidden>Fond uni ou ligné</button><hr>
      <button type="button" data-do="clear">Tout effacer ici</button><button type="button" data-do="keep">Conserver la séance</button><button type="button" data-do="forget">Effacer toute la séance</button></div></footer>
  <div id="clAsk" hidden></div><div id="clToast" role="status"></div>`;
  document.body.append(root);
}

async function action(what){
  closePop();
  if (what === "in") zoomTo(C.cam.z * 1.25); else if (what === "out") zoomTo(C.cam.z / 1.25);
  else if (what === "fit") setFit("page"); else if (what === "width") setFit("width");
  else if (what === "double"){ C.double = !C.double; C.act = null; C.board = false; show(); }
  else if (what === "bg"){ const d = doc(C.sheets[0].id); d.bg = (d.bg || "ligne") === "ligne" ? "uni" : "ligne"; touched(); show(); }
  else if (what === "clear"){
    if (!shownIds().some(id => C.docs[id]?.s.length || C.docs[id]?.c.length)) return toast("Rien à effacer ici.");
    if (await ask("Tout effacer ici ?", C.board ? "Les dessins de ce tableau seront effacés." : "Les dessins et les caches de cette page seront effacés. Le manuel ne change pas.", [["no", "Non"], ["yes", "Tout effacer", "red"]]) === "yes")
      shownIds().forEach(id => change(id, d => { d.s = []; d.c = []; }));
  } else if (what === "keep") toast(keep() ? "Séance conservée sur cet appareil." : "Impossible de conserver : la mémoire du navigateur est pleine ou fermée.");
  else if (what === "forget"){
    if (await ask("Effacer toute la séance ?", "Toutes les annotations et les propositions de la classe seront supprimées de cet appareil.", [["no", "Non"], ["yes", "Effacer", "red"]]) === "yes"){ forget(); show(); toast("Séance effacée."); }
  }
}

function clicks(e){
  const b = e.target.closest("button"); if (!b || b.closest("#clAsk, #partage")) return;
  const d = b.dataset;
  if (!b.closest("#clMore") && b.id !== "clMoreBtn") closePop();
  if (b.closest(".cl-cache")){
    if (C.moved) return;
    const c = b.closest(".cl-cache"), id = C.sheets[+c.closest(".cl-sheet").dataset.i].id, k = +c.dataset.k;
    b.classList.contains("del") ? change(id, x => x.c.splice(k, 1)) : toggleCache(id, k); return;
  }
  if (d.tool){ setTool(d.tool); if (b.closest("#clDock") && innerWidth < 760){ C.dockOpen = false; dock(); } }
  else if (d.color){ C.color = d.color; bar(); } else if (d.mark){ C.markColor = d.mark; bar(); } else if (d.width){ C.width = +d.width; bar(); }
  else if (d.caches) shownIds().forEach(id => d.caches === "del" ? change(id, x => x.c = []) : (doc(id).c.forEach(c => c.o = d.caches === "open" ? 1 : 0), touched(), drawInk(id)));
  else if (d.do) action(d.do);
  else if (d.act){ const a = C.acts.find(x => x.id === d.act); openAct(a); if (d.tab){ C.tab = d.tab; dock(); } }
  else if (d.page) goPage(+d.page);
  else if (d.open != null){ if (C.board) toggleBoard(); const same = C.dockOpen && C.tab === d.open; C.dockOpen = !same; C.tab = d.open; dock(); }
  else if (d.dock != null){ if (d.dock) C.tab = d.dock; else C.dockOpen = false; dock(); }
  else if (d.panel != null) setItem(+d.panel);
  else if (d.line != null){ const i = +d.line; if (P.on && P.i === i && P.key === sceneSound()) pauseSound(); else playLine(i); }
  else if (d.pick != null) setFix({ pick: d.pick });
  else ({
    clPrev: () => turn(-1), clNext: () => turn(1), clQuit: quit, clFull: fullscreen, clShare: () => E.partage.open(C.act ? C.act.id : `${C.lv}-p${pad3(C.page)}`), clBack: frameBack, clBoard: toggleBoard, clUndo: undo, clRedo: redo,
    clMoreBtn: () => { const m = q("#clMore"); m.hidden = !m.hidden; b.setAttribute("aria-expanded", !m.hidden); },
    clPlay: playAll, clStop: stopSound, clRec: playRec, clMask: () => { C.masked = !C.masked; dock(); },
    clAgain: () => { if (P.rec){ audio.currentTime = 0; audio.play().catch(() => {}); } else play(P.items.length ? P.items : soundItems(), P.key || sceneSound(), P.items.length ? P.i : 0, false); },
    clReveal: () => { const x = fixes()[C.qi]; setFix({ open: !C.fix[x.key]?.open }); q("#clReveal")?.focus(); },
    clHint: () => setFix({ hint: true }), clNextQ: () => { moveQ(1); q("#clReveal")?.focus(); }, clPrevQ: () => moveQ(-1)
  })[b.id]?.();
}
function keys(e){
  if (E.partage.box) return;                    // la fenêtre de partage gère ses touches
  e.stopPropagation();                          // le lecteur, derrière, ne doit pas réagir
  const typing = e.target.closest?.("input"), mod = e.ctrlKey || e.metaKey;
  if (e.key === "Tab"){
    const zone = q("#clAsk").hidden ? root : q("#clAsk");
    const list = [...zone.querySelectorAll("button,input")].filter(x => !x.disabled && x.tabIndex >= 0 && x.offsetParent !== null), i = list.indexOf(document.activeElement);
    if (list.length && (i < 0 || e.shiftKey && i === 0 || !e.shiftKey && i === list.length - 1)){ e.preventDefault(); list[e.shiftKey ? list.length - 1 : 0].focus(); }
    return;
  }
  if (e.key === "Escape"){ e.preventDefault(); if (C.answer) C.answer("no"); else if (!q("#clMore").hidden) closePop(); else if (G) cancelGesture(); else if (C.tool !== "main") setTool("main"); return; }
  if (!q("#clAsk").hidden || typing) return;
  if (mod && e.key.toLowerCase() === "z"){ e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && e.key.toLowerCase() === "y"){ e.preventDefault(); redo(); }
  else if (mod || e.altKey) return;
  else if (e.key === "Delete" && document.activeElement?.closest(".cl-cache")) document.activeElement.closest(".cl-cache").querySelector(".del").click();
  else if (e.key === "ArrowRight" || e.key === "PageDown"){ e.preventDefault(); if (!q("#clNext").disabled && !C.board) turn(1); }
  else if (e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); if (!q("#clPrev").disabled && !C.board) turn(-1); }
  else if (e.key === "+" || e.key === "=") zoomTo(C.cam.z * 1.25); else if (e.key === "-") zoomTo(C.cam.z / 1.25);
}
function wheel(e){
  e.preventDefault(); const [x, y] = local(e);
  if (e.ctrlKey) return zoomTo(C.cam.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), x, y);
  const { unit } = metrics(), k = e.deltaMode === 1 ? 30 : 1; C.cam.cx += e.deltaX * k / unit; C.cam.cy += e.deltaY * k / unit; layout();
}

/* ---------- entrer / quitter ---------- */
async function enter(actId){
  if (C.on || C.opening) return;
  C.opening = true;
  const m = location.hash.slice(1).match(/^(ps|ms|gs|cp|ce1|ce2|cm1|cm2|ce6)(?:-p(\d+))?/), over = document.body.classList.contains("over");
  const lvId = actId ? actId.split("-")[0] : E.reader.lv || m?.[1], lv = level(lvId);
  if (!lv){ C.opening = false; return; }
  const snap = E.reader.snapshot(), from = document.activeElement;
  E.quiet();
  const [acts, toc, read] = await Promise.all([getJSON(lv.activities).catch(() => []), getJSON(lv.toc).catch(() => null), lv.read ? getJSON(lv.read).catch(() => ({})) : {}, E.prof.load()]);
  C.opening = false;
  const act = actId ? acts.find(a => a.id === actId) : null;
  Object.assign(C, { on: true, lv: lvId, acts, toc, read, act: null, page: act ? act.pdfPage : E.reader.page, item: 0, board: false, double: !act && E.store.get("layout") === "double",
    tool: "main", color: COLORS[0][0], markColor: MARKS[0][0], width: WIDTHS[1][1], cams: {}, ratios: {}, done: [], undone: [], sheets: [], dockOpen: false, tab: "audio", masked: true, qi: 0, moved: false, snap, from, over });
  recall(); build();
  document.body.classList.add("in-classe");
  C.inert = [...document.body.children].filter(x => x !== root && !x.inert && !/^(SCRIPT|STYLE)$/.test(x.tagName)); C.inert.forEach(x => x.inert = true);
  ends = new AbortController(); const o = { signal: ends.signal }, view = q("#clView");
  view.addEventListener("pointerdown", down, o); view.addEventListener("pointermove", move, o);
  view.addEventListener("pointerup", up, o); view.addEventListener("pointercancel", up, o);
  view.addEventListener("wheel", wheel, { ...o, passive: false }); view.addEventListener("contextmenu", e => e.preventDefault(), o);
  root.addEventListener("click", clicks, o);
  q("#clGo").addEventListener("submit", e => { e.preventDefault(); goPage(+q("#clPage").value); q("#clPage").blur(); }, o);
  q("#clPage").addEventListener("focus", e => e.target.select(), o);
  addEventListener("keydown", keys, { ...o, capture: true });
  addEventListener("popstate", () => leave(true), o); addEventListener("hashchange", () => leave(true), o);
  addEventListener("pagehide", saveDraft, o);
  ["play", "pause", "ended"].forEach(ev => audio.addEventListener(ev, lit, o));
  const fs = () => { q("#clFull").setAttribute("aria-label", fsOn() === root ? "Quitter le plein écran" : "Plein écran"); q("#clFull").title = q("#clFull").getAttribute("aria-label"); };
  document.addEventListener("fullscreenchange", fs, o);
  C.watch = new ResizeObserver(() => { if (!C.on) return; if (C.double && shownIds().length !== spread(C.page).length && !C.act && !C.board) show(); else { layout(); bar(); } }); C.watch.observe(view);
  try { history.pushState({ classe: 1 }, ""); C.pushed = true; } catch { C.pushed = false; }
  if (fsOn()) fullscreen();                     // le lecteur était déjà en plein écran : on y reste
  if (act) openAct(act); else show();
  root.focus({ preventScroll: true });
  if (hasWork()) toast("Séance retrouvée : vos annotations sont là.");
}
async function quit(){
  if (C.dirty && hasWork()){
    const v = await ask("Quitter la classe", "Voulez-vous garder les annotations de cette séance sur cet appareil ?", [["keep", "Conserver la séance", "gold"], ["drop", "Effacer et quitter", "red"], ["no", "Continuer la classe"]]);
    if (v === "no") return;
    if (v === "keep" && !keep()) return toast("Impossible de conserver : la mémoire du navigateur est pleine ou fermée.");
    if (v === "drop") forget();
  }
  leave(false);
}
function leave(byBrowser){
  if (!C.on) return;
  cancelGesture(); stopSound(); if (hasWork()) saveDraft();
  C.on = false; ends.abort(); C.watch.disconnect(); clearTimeout(C.laser); clearTimeout(C.toast); clearTimeout(C.draft);
  if (fsOn() === root) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {});
  C.answer = null; fingers.clear(); pinch = null;
  C.inert.forEach(x => x.inert = false); root.remove(); root = null;
  document.body.classList.remove("in-classe");
  if (!byBrowser && C.pushed) history.back();
  const { snap, from } = C, back = () => E.reader.restore(snap);
  back(); setTimeout(back, 120); setTimeout(back, 450);
  from?.focus?.({ preventScroll: true });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-classe]"); if (b) enter(b.dataset.classe); });
window.eclair.classe = { enter, get state(){ return C; } };
}
