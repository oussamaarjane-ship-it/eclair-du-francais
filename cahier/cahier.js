/* Cahier d'activités interactif : la vraie page à gauche, l'exercice en grand à droite, les deux se remplissent ensemble.
   Contenu : data/cahiers/<niveau>.json (fabriqué par outils/cahier/construire.py), images et voix : media/<niveau>/cahier/.
   Coordonnées en unités de page (page rognée = P). Adresse : cahier/?n=cp#8 */
(async () => {
const $ = i => document.getElementById(i), P = [25.9, 25.9, 737.4, 947.8], NS = "http://www.w3.org/2000/svg";
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), pick = o => JSON.parse(JSON.stringify(o));
const spk = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M4 9.5v5h3.5L12.5 19V5L7.5 9.5z"/><path d="M15.5 9.200a4 4 0 0 1 0 5.600M18.200 6.800a7.5 7.5 0 0 1 0 10.400"/></svg>';
/* un cahier en deux tomes (CE1 à CE6) : data/cahiers/ce1.json donne la liste, les six unités se suivent ;
   chaque page garde son numéro imprimé, son image et sa mémoire ; adresse du 2e tome : cahier/?n=ce1#2-8 */
const [LV, TOME] = (new URLSearchParams(location.search).get("n") || "cp").replace(/[^\w-]/g, "").split("-");
if (TOME) return location.replace(`?n=${LV}#${TOME > 1 ? TOME + "-" : ""}${location.hash.slice(1) || 8}`);   // ancienne adresse d’un tome
const lit = async i => { const r = await fetch(`../data/cahiers/${i}.json`); if (!r.ok) throw 0; return r.json(); };
let D; try { D = await lit(LV); const T = D.tomes || [LV], L = D.tomes ? await Promise.all(T.map(lit)) : [D];
  L.forEach((d, k) => { const [n, t] = T[k].split("-"), o = { k, med: `../media/${n}/cahier${t ? "-" + t : ""}/` }; d.unites.forEach(u => u.k = k); d.pages.forEach(p => Object.assign(p, o, { id: (k ? k + 1 + "-" : "") + p.n, key: `eclair.cahier.${T[k]}.${p.n}` })); });
  if (D.tomes) D = { ...L[0], nom: D.nom, tomes: T, unites: L.flatMap(d => d.unites), pages: L.flatMap(d => d.pages), voix: Object.assign({}, ...L.map(d => d.voix)) };
} catch { $("msg").textContent = "Le cahier ne s’ouvre pas. Vérifie la connexion, puis recharge la page."; return; }
const PAGES = D.pages, img = (n, med = PAGES[0].med) => `${med}p${String(n).padStart(3, "0")}.webp`, inUnit = (p, u) => p.k === u.k && p.n >= u.de && p.n <= u.a, unitOf = p => D.unites.find(u => inUnit(p, u)), stickers = p => D.autocollants[unitOf(p).n - 1] || [], VOIX = D.dv ? "../media/" + D.dv : PAGES[0].med + "voix/";
$("brand").href = "../index.html#" + LV; $("niv").textContent = D.nom; document.title = `Mon cahier d’activités ${D.nom} – L’Éclair du français`;
PAGES.forEach(p => p.ex.forEach(e => { if (e.kind === "find") e.rowsTxt.forEach((r, y) => [...r].forEach((l, x) => e.items.push({ k: "cell", h: [e.R[0] + x * e.R[2] / e.cols, e.R[1] + y * e.R[3] / e.rowsTxt.length, e.R[2] / e.cols, e.R[3] / e.rowsTxt.length], name: l, x, y }))); }));

/* ---------- mémoire : une entrée par page, sur l’appareil seulement ---------- */
const ICI = `eclair.cahier.${LV}.ici`, fresh = p => ({ log: [], ex: p.ex.map(e => ({ a: /draw|find/.test(e.kind) ? [] : {}, done: false, tries: 0 })) });
const small = matchMedia("(max-width:899px)"), mem = {}, S = { pi: 0, ei: 0 };
const state = i => mem[i] ||= (() => { try { const s = JSON.parse(localStorage.getItem(PAGES[i].key)); if (s?.ex?.length === PAGES[i].ex.length) return s; } catch {} return fresh(PAGES[i]); })();
const save = () => { try { const s = st(); if (s.log.length) localStorage.setItem(pg().key, JSON.stringify(s)); localStorage.setItem(ICI, pg().id); } catch {} };
const pg = () => PAGES[S.pi], ex = () => pg().ex[S.ei], st = () => state(S.pi), es = () => st().ex[S.ei];
const log = (i, v) => { st().log.push({ t: Date.now(), e: S.ei, i, v, a: ex().kind === "draw" ? 0 : pick(es().a) }); };

/* ---------- voix et sons ---------- */
const au = new Audio(); let run = 0;
function say(list, el) {
  const id = ++run, q = [].concat(list).filter(Boolean); au.pause(); try { speechSynthesis.cancel(); } catch {}
  const off = () => document.querySelectorAll(".talk").forEach(x => x.classList.remove("talk")); off(); el?.classList.add("talk");
  const next = () => { if (id !== run) return; const t = q.shift(); if (!t) return off(); const c = D.voix[t], go1 = () => id === run && setTimeout(next, 180);
    const device = () => { if (id !== run) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = .85; u.onend = u.onerror = go1; speechSynthesis.speak(u); setTimeout(() => id === run && !speechSynthesis.speaking && off(), 1500 + t.length * 90); } catch { off(); } };
    if (!c) return device();
    au.onended = go1; au.onerror = device; au.src = `${VOIX}${c}.mp3`; au.play().catch(e => { if (id !== run) return; e.name === "NotAllowedError" ? off() : au.error || device(); }); };
  next();
}
let ac; function zap(good) { try { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
  (good ? [523, 659, 784, 1047] : [220, 175]).forEach((f, i) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = good ? "triangle" : "sine"; o.frequency.value = f; v.gain.setValueAtTime(.0001, t + i * .08); v.gain.linearRampToValueAtTime(.16, t + i * .08 + .02); v.gain.exponentialRampToValueAtTime(.0001, t + i * .08 + .28); o.connect(v).connect(g); o.start(t + i * .08); o.stop(t + i * .08 + .3); }); } catch {} }

/* ---------- une vue de la page (entière ou un morceau) ---------- */
let live = [];
const RING = '<path pathLength="1" d="M52 5C24 1 3 20 3 50s22 46 49 45 46-20 45-47S76 2 44 7"/>', CROSS = '<path pathLength="1" d="M8 10 92 90"/><path pathLength="1" d="M91 8 9 93"/>';
const MK = { ring: RING, cross: CROSS, line: '<path pathLength="1" d="M0 97 100 97"/>', bar: '<path pathLength="1" d="M-2 58 102 46"/>', box: '<path pathLength="1" d="M0 0H100V100H0Z"/>', color: '<rect width="100" height="100" rx="12"/>' }, TEINTES = ["#ffb71b", "#4fd6a8", "#5b9df9", "#ff8ac0"];
const haut = f => { if (f.tagName !== "TEXTAREA" || !f.isConnected) return; const d = f.scrollHeight - f.clientHeight; if (d > 3) f.style.height = f.offsetHeight + d + 2 + "px"; };   // la case grandit avec la réponse
const modes = (e, it) => it.x ? ["cross"] : e.m || ["cross"];
const mark = e => e.kind === "cross" ? CROSS : e.kind === "color" ? '<rect x="2" y="2" width="96" height="96" rx="12"/>' : RING;
const inside = (r, R) => { const x = r[0] + r[2] / 2, y = r[1] + r[3] / 2; return x > R[0] && x < R[0] + R[2] && y > R[1] && y < R[1] + R[3]; };
const end2 = (a, b) => b.d2 && Math.abs(b.d2[0] - a.d[0]) < Math.abs(b.d[0] - a.d[0]) ? b.d2 : b.d;   // le point du bon côté de la phrase
function frame(pi, R, { eis, film, letters, tall = 1, zone, free, only } = {}) {
  const p = PAGES[pi], f = document.createElement("div"); f.className = "fr" + (free ? " free" : ""); f.R = R; f.style.setProperty("--g", R[2]);
  f.style.aspectRatio = R[2] + "/" + R[3] * tall;
  if (letters) f.classList.add("gridl"); else { f.style.backgroundImage = `url(${img(p.n, p.med)})`; f.style.backgroundSize = P[2] / R[2] * 100 + "% " + P[3] / R[3] * 100 + "%";
    const pos = (o, s, S0, S1) => S1 - s ? (o - S0) / (S1 - s) * 100 : 0; f.style.backgroundPosition = pos(R[0], R[2], P[0], P[2]) + "% " + pos(R[1], R[3], P[1], P[3]) + "%"; }
  const pc = (r, Q) => `left:${(r[0] - Q[0]) / Q[2] * 100}%;top:${(r[1] - Q[1]) / Q[3] * 100}%;width:${r[2] / Q[2] * 100}%;height:${r[3] / Q[3] * 100}%`;
  f.els = [];
  p.ex.forEach((e, ei) => { if (eis && !eis.includes(ei)) return;
    e.items.forEach((it, i) => { if (it.k === "no" || (only ? it !== only : !inside(it.h, R))) return;
      const b = document.createElement(film ? "span" : "button"); if (!film) { b.type = "button"; b.setAttribute("aria-label", it.s || it.name || ""); }
      b.className = "it k-" + it.k + (/^(A|B|cell)$/.test(it.k) ? " drag" : ""); b.style.cssText = only ? "inset:0;width:100%;height:100%" : pc(it.h, R);
      if (it.k === "tap") b.innerHTML = `<svg class="${e.kind === "color" ? "col" : ""}" viewBox="0 0 100 100" preserveAspectRatio="none" style="${only && e.words ? "left:4%;top:4%;width:92%;height:92%" : pc(it.m, only ? R : it.h)};--c:${it.c || ""}">${mark(e)}</svg>`;
      if (it.k === "tap" && e.kind === "mix") { b.className += " mx"; b.innerHTML = modes(e, it).flatMap((m, c) => (it.r || [it.m]).map(q => `<svg class="v${c + 1}${m === "color" ? " col" : ""}" viewBox="0 0 100 100" preserveAspectRatio="none" style="${pc(q, it.h)};--c:${(e.tc || TEINTES)[c]}">${MK[m]}</svg>`)).join(""); }
      if (letters) b.textContent = it.name;
      Object.assign(b, { ei, i, it }); f.append(b); f.els.push(b); }); });
  const ov = document.createElementNS(NS, "svg"); ov.setAttribute("class", "ov"); ov.setAttribute("viewBox", R.join(" ")); ov.setAttribute("preserveAspectRatio", "none"); f.append(ov); f.ov = ov;
  f.anchor = b => b.it.d;
  f.paint = (s, extra = "") => { states(f.els, s, film);
    f.classList.toggle("lit", !!eis && eis.every(i => s.ex[i].done));
    let h = ""; p.ex.forEach((e, ei) => { if (eis && !eis.includes(ei)) return; const x = s.ex[ei];
      if (zone && (x.done || ei === S.ei && !film)) h += `<rect class="zone${x.done ? " lit" : ""}" x="${e.zone[0]}" y="${e.zone[1]}" width="${e.zone[2]}" height="${e.zone[3]}" rx="8"/>`;
      if (e.kind === "link" && !only) for (const [a, b] of Object.entries(x.a)) h += arrow(e.items[a].d, end2(e.items[a], e.items[b]), x.bad?.includes(+a) ? "bad" : x.done ? "ok" : "", x.done);
      if (e.kind === "find") for (const w of x.a) h += pill(e, w, x.done ? "ok" : "");
      if (/write|mix/.test(e.kind)) e.items.forEach((q, i) => q.l && x.a[i] && (h += written(q, x.a[i], x.bad?.includes(i))));
      if (e.kind === "sort") h += sorted(e, x);
      if (e.kind === "draw") h += `<g class="dw${film ? "" : " live"}">${drawing(p, x.a)}</g>`; });
    if (zone) { if (s.date && p.date) h += `<text class="date" x="${p.date[0]}" y="${p.date[1]}">${esc(s.date)}</text>`;
      if (s.ex.every(x => x.done)) h += `<g class="stamp" transform="translate(${/code/.test(p.t) ? "545 116" : "655 150"}) rotate(-12) scale(.8)"><circle r="46"/><text text-anchor="middle" y="4" textLength="78" lengthAdjust="spacingAndGlyphs">BRAVO</text><path d="M4 10-9 27h8l-4 13L10 22H2z" fill="#ffb71b" stroke="#c8102e" stroke-width="2"/></g>`; }
    ov.innerHTML = h + extra; };
  return f;
}
function states(els, s, film) { els.forEach(b => { const x = s.ex[b.ei]; if (/^(tap|line|word)$/.test(b.it.k)) { const on = b.i in x.a; b.classList.toggle("on", on); b.classList.toggle("good", !!x.done); b.dataset.v = x.a[b.i] || ""; if (!film) b.setAttribute("aria-pressed", on); } b.classList.toggle("bad", !!x.bad?.includes(b.i)); b.classList.toggle("miss", !!x.miss?.includes(b.i)); }); }
/* phrase réécrite en grand quand le morceau d’image serait trop petit ou coupé */
const ecrit = (f, s) => { f.className += " txt"; f.style.backgroundImage = "none"; f.prepend(node("span", "", nb(s))); };
/* « Je relie » avec des phrases : dessins d’un côté, phrases de l’autre, flèches par-dessus */
function columns(pi, ei) {
  const e = PAGES[pi].ex[ei], G = e.items.some(i => i.k === "A" && i.h[3] > 60 && !i.tx), box = document.createElement("div"), ov = document.createElementNS(NS, "svg"), side = k => { const c = document.createElement("div"); c.className = "side " + k; const l = e.items.filter(it => it.k === k), pic = it => k === "A" && it.h[3] > 60 && !it.tx;
    l.forEach(it => { const f = frame(pi, it.h, { eis: [ei], only: it, free: 1 }), max = small.matches ? pic(it) ? 120 : 0 : Math.min(230, 300 / l.length);   // hauteur maximale d’un dessin
      if (it.tx || small.matches && !pic(it) && it.h[2] > 185) ecrit(f, it.s); else if (max) f.style.maxWidth = it.h[2] / it.h[3] * max + "px"; c.append(f); }); return c; };
  box.className = "lk" + (G ? " pics" : ""); box.append(side("A"), side("B"), ov); ov.setAttribute("class", "ov"); if (!box.querySelector(".fr:not(.txt)")) box.classList.add("ec2"); box.ov = ov; box.R = [0, 0, 1, 1]; box.els = [...box.querySelectorAll(".it")];
  box.anchor = b => { const o = box.getBoundingClientRect(), r = b.getBoundingClientRect(); return [(b.it.k === "A" ? r.right + 3 : r.left - 3) - o.left, r.top + r.height / 2 - o.top]; };
  box.paint = (s, extra = "") => { const x = s.ex[ei], o = box.getBoundingClientRect(), at = i => box.anchor(box.els.find(b => b.i === +i)); if (!o.width) return; box.R = [0, 0, o.width, o.height]; ov.setAttribute("viewBox", box.R.join(" ")); states(box.els, s); box.classList.toggle("lit", x.done);
    ov.innerHTML = box.els.map(b => { const [u, v] = box.anchor(b); return `<circle class="pt" cx="${u}" cy="${v}" r="5"/>`; }).join("") + Object.entries(x.a).map(([a, b]) => arrow(at(a), at(b), x.bad?.includes(+a) ? "bad" : x.done ? "ok" : "", x.done)).join("") + extra; };
  return box;
}
function arrow(a, b, cls, lit) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, u = dx / L, v = dy / L, e = [b[0] - u * 5, b[1] - v * 5], q = [e[0] - u * 13, e[1] - v * 13];
  let z = ""; if (lit) { const n = Math.max(4, Math.round(L / 16)); let d = `M${a}`; for (let i = 1; i < n; i++) { const k = (i % 2 ? 1 : -1) * (4 + i % 3 * 2); d += `L${a[0] + dx * i / n - v * k} ${a[1] + dy * i / n + u * k}`; } z = `<path class="arc" d="${d}L${e}"/>`; }
  return `<path class="ln ${cls}" d="M${a}L${q}"/><path class="hd ${cls}" d="M${e}L${q[0] - v * 7} ${q[1] + u * 7}L${q[0] + v * 7} ${q[1] - u * 7}Z"/>${z}`;
}
const pillAt = (e, x, y, n, c) => { const w = e.R[2] / e.cols, h = e.R[3] / e.rowsTxt.length; return `<rect class="wd ${c}" x="${e.R[0] + x * w + 5}" y="${e.R[1] + y * h + 3}" width="${n * w - 10}" height="${h - 6}" rx="11"/>`; };
const pill = (e, [w, x, y], c) => pillAt(e, x, y, w.length, c);
/* la réponse écrite, posée sur les lignes imprimées */
const CW = 8.4;
function written(q, t, bad) {
  const L = q.l; if (!L.length) return ""; if (L.length < 2 && L[0][2] - L[0][0] < Math.min(60, t.length * CW + 8)) return `<text class="hw${bad ? " bad" : ""}" text-anchor="middle" x="${(L[0][0] + L[0][2]) / 2}" y="${L[0][1] - 3}">${esc(t)}</text>`;
  const out = L.map(() => ""); let k = 0;
  for (const w of t.trim().split(/\s+/)) { while (k < L.length - 1 && out[k] && (out[k] + " " + w).length * CW > L[k][2] - L[k][0]) k++; out[k] += (out[k] ? " " : "") + w; }
  return out.map((s, i) => s && `<text class="hw${bad ? " bad" : ""}" x="${L[i][0] + 4}" y="${L[i][1] - 3}"${s.length * CW > L[i][2] - L[i][0] - 8 ? ` textLength="${L[i][2] - L[i][0] - 8}" lengthAdjust="spacingAndGlyphs"` : ""}>${esc(s)}</text>`).join("");
}
const sorted = (e, x) => e.T.map((T, c) => { const l = Object.keys(x.a).filter(i => x.a[i] === c), dy = Math.min(24, (T[3] - 6) / Math.max(1, l.length)); return l.map((i, n) => `<text class="hw${x.bad?.includes(+i) ? " bad" : ""}" text-anchor="middle" x="${T[0] + T[2] / 2}" y="${T[1] + 19 + n * dy}">${esc(e.items[i].s)}</text>`).join(""); }).join("");
const drawing = (p, a) => a.map((o, k) => o.k === "s" ? `<path data-k="${k}" d="${path(o.p)}" fill="none" stroke="${o.c}" stroke-width="${o.w}" stroke-linecap="round" stroke-linejoin="round"/>`
  : o.k === "t" ? `<text data-k="${k}" x="${o.x}" y="${o.y}" fill="${o.c}" text-anchor="middle" style="font:700 30px Nunito">${esc(o.t)}</text>`
  : (([n, r]) => { const [w, h] = size(r); return `<g data-k="${k}" style="mix-blend-mode:multiply"><svg x="${o.x - w / 2}" y="${o.y - h / 2}" width="${w}" height="${h}" viewBox="${r.join(" ")}"><image href="${img(n)}" x="${P[0]}" y="${P[1]}" width="${P[2]}" height="${P[3]}" preserveAspectRatio="none"/></svg></g>`; })(stickers(p)[o.n])).join("");
const size = r => { const k = Math.min(150 / r[2], 140 / r[3]); return [r[2] * k, r[3] * k]; };
const path = p => { let d = `M${p[0]} ${p[1]}`; if (p.length < 4) return d + "l.1 0"; for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`; return d + `L${p.at(-2)} ${p.at(-1)}`; };
const paint = extra => live.forEach(f => f.paint(st(), extra));

/* ---------- écran ---------- */
let tool = { c: "#1c3f9c", mode: "pen" }, timer = 0;
const COL = ["#1c3f9c", "#e02d3c", "#0f9d58", "#ffb71b", "#8e44ad", "#111111"];
const note = (t, face = "pense") => { $("msg").textContent = t; $("prof").src = `../media/ui/professeur-${face}.svg`; };
const HINT = { draw: "Dessine directement sur la page, à gauche.", link: "Pose ton doigt sur un dessin et tire la flèche.", find: "Glisse ton doigt de la première à la dernière lettre.", color: "Touche la bonne réponse pour la colorier.", sort: "Touche un mot, puis touche sa colonne.", write: "Écris ta réponse : elle apparaît sur la page.", read: "Touche chaque ligne, écoute, puis répète.", mix: "Fais l’exercice, puis touche « Vérifier »." };
const nb = s => esc(s).replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
const libre = e => e.kind === "mix" && !e.items.some(i => i.ok || i.v > 0);
const node = (tag, cls, html) => { const d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; };
function show() {
  clearTimeout(timer); const p = pg(), e = ex(), pi = S.pi, ei = S.ei; live = []; setSel(null);
  $("num").innerHTML = `Page ${p.n}<small>${D.tomes ? `Unité ${unitOf(p).n} · ` : ""}${esc(p.t)}</small>`; $("prev").disabled = !pi; $("next").disabled = pi === PAGES.length - 1;
  if (location.hash !== "#" + p.id) history.replaceState(null, "", "#" + p.id);
  $("steps").innerHTML = p.ex.map((_, i) => `<button type="button" data-e="${i}" aria-label="Exercice ${i + 1}"></button>`).join(""); $("cons").innerHTML = nb(e.c);
  const F = frame(pi, P, { zone: 1 }); $("page").replaceChildren(F); live.push(F);
  const body = $("body"), put = (cls, kids, n) => { const d = node("div", cls); if (n) d.style.cssText = n; d.append(...kids); kids.forEach(k => k.paint && live.push(k)); return d; }, add = (...a) => { const d = put(...a); body.append(d); return d; }; body.replaceChildren(); body.sync = null; body.className = "b-" + e.kind;
  const one = (R, o) => frame(pi, R, { eis: [ei], ...o }), tiles = (l, n, mob) => add("grid", l, `--n:${n};--p:${mob}`);
  if (e.rows) { const rows = e.rows.map(r => put("row" + (e.plain ? "" : " box"), r.map((R, j) => { const f = one(R); if (small.matches && !e.plain && !j && R[2] > 225 && R[3] < 75 && f.els[0]?.it.k === "talk") ecrit(f, f.els[0].it.s); return f; }))); if (e.pic) add("withpic", [put("pic", [one(e.pic)]), put("rows", rows)]); else body.append(...rows); }
  if (e.cols === 1) add("solo", [columns(pi, ei)]);
  if (e.solo) add("solo", [one(e.solo)]);
  if (e.mtx) tiles(e.mtx.map(m => put("mt", [one(m.pic), ...m.rows.map(([l, r]) => put("row", [node("b", "let", esc(l)), one(r)]))])), 4, 2);
  if (e.tiles) tiles(e.tiles.map((R, i) => e.heads ? put("hd", [node("b", "let", esc(e.heads[i])), one(R)]) : one(R)), e.n, e.heads ? 2 : e.tiles[0][2] > e.tiles[0][3] * 1.35 ? 1 : e.n > 3 ? 2 : e.n);
  if (e.words) { const W = e.words; add("words", e.items.map(it => { const m = it.m, x0 = Math.max(W[0], m[0] - 5), y0 = Math.max(W[1], m[1] - 2); return one([x0, y0, Math.min(W[0] + W[2], m[0] + m[2] + 5) - x0, Math.min(W[1] + W[3], m[1] + m[3] + 2) - y0], { free: 1, only: it }); })); }
  if (e.qs) { if (e.pic) add("pic", [one(e.pic)]); e.qs.forEach(([q, l]) => add("qs", [...(q ? [one(q)] : []), put("opts", l.map(R => { const f = one(R); if (e.kind !== "cross" && f.els[0]?.it.s) ecrit(f, f.els[0].it.s); return f; }))])); }
  if (e.B) texte(e, one, add);
  if (e.kind === "sort") sortBoard(e, one);
  if (e.kind === "read" && e.pic) add("pic", [one(e.pic)]);
  if (e.kind === "read") add("lines", e.items.map((it, i) => { const b = node("button", "line", `<i>${spk}</i><span>${nb(it.s)}</span>`); b.type = "button"; b.dataset.i = i; return b; }));
  if (e.kind === "write") e.items.forEach((q, i) => { const d = node("div", "ask", `<button type="button" class="qq" data-ask="${i}"><i>${spk}</i><span>${nb(q.s)}</span></button><label>${q.st ? `<b>${esc(q.st)}</b>` : ""}<textarea rows="${Math.min(3, Math.max(q.l.length, small.matches ? 2 : 1))}" maxlength="${Math.round(q.l.reduce((a, l) => a + l[2] - l[0], 0) / CW * 1.25)}" aria-label="${esc(q.s)}" spellcheck="false" autocomplete="off"></textarea></label>`), t = d.querySelector("textarea"); t.value = es().a[i] || ""; t.disabled = es().done;
    t.oninput = () => { const x = es(); if (t.value.trim()) x.a[i] = t.value; else delete x.a[i]; delete x.miss; st().date ||= today(); paint(); }; t.onchange = () => { log(i); save(); }; body.append(d); });
  if (e.kind === "find") { const c = node("div", "chips"); c.id = "chips"; body.append(c); add("solo", [one(e.R, { letters: 1, tall: small.matches ? 2.6 : 2 })]); }
  if (e.kind === "draw") { const z = e.zone, f = small.matches ? one([z[0] - 3, z[1] - 20, z[2] + 6, z[3] + 23]) : F; if (f !== F) add("solo", [f]); const t = node("div", "tools"); t.id = "tools"; body.prepend(t);
    const a = node("form", "addt", '<input id="word" maxlength="24" placeholder="Écris un mot…" aria-label="Écris un mot" autocomplete="off"><button class="ghost" type="submit">Coller</button>'); body.append(a);
    a.onsubmit = ev => { ev.preventDefault(); const v = $("word").value.trim(); if (!v) return; es().a.push({ k: "t", t: v, c: tool.c, x: z[0] + z[2] / 2, y: z[1] + 95 + es().a.length % 5 * 120 }); $("word").value = ""; $("word").blur(); changed(-1); note("Glisse ton mot où tu veux."); }; pads(f); tools(); }
  note(es().done ? "C’est déjà réussi. Bravo !" : e.kind === "draw" && small.matches ? "Dessine, colle des images, écris des mots." : HINT[e.kind] || "Touche pour répondre.", es().done ? "bravo" : "salut");
  refresh(); save(); fit(); $("panel").scrollTop = 0; if (PAGES[pi + 1]) new Image().src = img(PAGES[pi + 1].n, PAGES[pi + 1].med);
}
/* cahiers CE1 à CE6 : le texte de l’exercice réécrit en grand, avec ses champs et ses mots à toucher */
function texte(e, one, add) {
  const wrap = add("tx", []), W = i => { const L = e.items[i].l; return L.reduce((a, l) => a + l[2] - l[0], 0); }, vals = l => l.map(x => typeof x === "string" ? x : e.items[x].k === "in" ? es().a[x] || "…" : e.items[x].s).join("").replace(/[\x02-\x05]/g, "").replace(/\s+/g, " ").replace(/^[•►\s-]+/, "");
  const el = i => { const it = e.items[i]; if (it.k === "no") return node("span", "", it.q ? "" : "…");
    if (it.k === "in") { const w = it.l.length ? W(i) : 700, long = Math.max(0, ...(it.ok || []).map(o => o.length)), big = it.l.length > 1 || w > 330 || long > 26, f = node(big ? "textarea" : "input", "fld" + (big ? " big" : "")); if (big) f.rows = Math.min(10, Math.max(it.l.length || 2, small.matches && w > 330 ? 2 : 1)); else { f.type = "text"; f.style.setProperty("--w", Math.min(26, Math.max(3, Math.round(w / 9), long + 1)) + "ch"); }
      f.maxLength = Math.max(8, long + 12, Math.round(w / CW * 1.3)); f.spellcheck = false; f.autocomplete = "off"; f.setAttribute("autocapitalize", "off"); f.setAttribute("aria-label", it.s ? "Réponse : " + it.s : "Réponse"); f.dataset.f = i; f.value = es().a[i] || "";
      f.oninput = () => { haut(f); const x = es(); if (f.value.trim()) x.a[i] = f.value; else delete x.a[i]; if (x.bad) { x.bad = x.bad.filter(b => b !== i); if (!x.bad.length) delete x.bad; } delete x.miss; f.classList.remove("bad", "miss"); st().date ||= today(); paint(); }; f.onchange = () => { log(i); save(); };
      f.onkeydown = ev => { if (ev.key === "Enter" && !big) { ev.preventDefault(); const l = [...wrap.querySelectorAll(".fld")]; (l[l.indexOf(f) + 1] || $("go")).focus(); } }; if (big) requestAnimationFrame(() => haut(f)); return f; }
    const b = node("button", "tk" + (it.x ? " x" : ""), (it.x ? '<i aria-hidden="true"></i>' : "") + (it.s && !it.nu ? `<span>${nb(it.s)}</span>` : "")); b.type = "button"; b.dataset.k = i; b.setAttribute("aria-label", it.s || "Case"); return b; };
  const mef = x => nb(x).replace(/[\x02-\x05]/g, c => ["<b>", "<u>", "<s>", ""][c.charCodeAt() - 2] || "\x05").replace(/<([bus])>([^\x05]*)\x05/g, "<$1>$2</$1>");
  const line = (l, tag = "div", cls = "") => { const d = node(tag, cls); l.forEach(x => d.append(typeof x === "string" ? node("span", "", mef(x)) : el(x))); return d; };
  const lire = (d, l) => { const t = l.filter(x => typeof x === "string").join(" "); if ((t.match(/[a-zà-ÿœ]{2,}/gi) || []).length < 3) return d; const b = node("button", "ec", spk); b.type = "button"; b.setAttribute("aria-label", "Écouter"); b.onclick = () => say(vals(l).split(/(?<=[.!?…]) /).slice(0, 40), b); d.prepend(b); d.classList.add("av"); return d; };
  const pic = R => { const f = one(R); f.style.width = `min(100%,${Math.min(R[2] * 1.15, 200 * R[2] / R[3])}px)`; return f; };
  const cell = c => { const d = line(c, "td"); return d; };
  const bloc = b => { const [k, a, c] = b;
    if (k === "p" || k === "h") return lire(line(a, "div", k === "h" ? "h" : "p"), a);
    if (k === "r") { const d = node("div", "r"); a.forEach(q => d.append(line(q))); return a.length === 2 || a.some(q => q.some(x => typeof x === "string" && x.length > 28)) ? lire(d, a.flat()) : d; }
    if (k === "s") { const d = node("div", "si"); d.append(pic(a), bloc(c)); return d; }
    if (k === "i") { const d = node("div", "im"), f = one(a); f.style.width = `min(100%,${Math.min(a[2] * 1.2, 320 * a[2] / a[3])}px)`; d.append(f); return d; }
    if (k === "g") { const d = node("div", "gr"); d.style.setProperty("--n", Math.min(4, a.length)); a.forEach(([R, l]) => { const t = node("div", "ti"); t.append(pic(R), ...l.map(q => line(q))); d.append(t); }); return d; }
    if (k === "t") { const d = node("div", "tw"), t = node("table"); t.style.setProperty("--n", c[0].length); if (a) { const h = node("tr"); a.forEach(q => h.append(line(q, "th"))); t.append(h); } c.forEach(q => { const h = node("tr"); q.forEach((x, j) => { const z = cell(x); if (x.length === 1 && e.items[x[0]]?.k === "tap") z.className = "c"; h.append(z); }); t.append(h); }); d.append(t); return d; }
    if (k === "o") { const d = node("div", "ov2"), f = one(a); f.classList.add("free"); live.push({ paint: s => states(f.els, s) }); d.append(f); c.forEach(i => { const it = e.items[i]; if (it.k !== "in") return; const q = el(i); q.className = "fld on2"; q.style.cssText = `left:${(it.h[0] - a[0]) / a[2] * 100}%;top:${(it.h[1] - a[1]) / a[3] * 100}%;width:${it.h[2] / a[2] * 100}%;height:${it.h[3] / a[3] * 100}%`; f.append(q); }); d.style.setProperty("--g", a[2]); return d; }
    return node("div"); };
  e.B.forEach(b => wrap.append(bloc(b)));
  wrap.onclick = ev => { const b = ev.target.closest("[data-k]"); if (b) touche(+b.dataset.k, b); };
  $("body").sync = () => { const x = es(); wrap.querySelectorAll("[data-k]").forEach(b => { const i = +b.dataset.k, v = x.a[i] || 0; b.dataset.m = v ? modes(e, e.items[i])[v - 1] : ""; b.dataset.v = v || ""; b.style.background = b.dataset.m === "color" ? (e.tc || TEINTES)[v - 1] + (e.tc ? "" : "99") : ""; b.setAttribute("aria-pressed", !!v); b.classList.toggle("bad", !!x.bad?.includes(i)); b.classList.toggle("miss", !!x.miss?.includes(i)); b.classList.toggle("good", x.done && !!v); });
    wrap.querySelectorAll("[data-f]").forEach(f => { const i = +f.dataset.f, it = e.items[i]; if (f !== document.activeElement || x.done) f.value = x.a[i] || ""; f.disabled = x.done; f.classList.toggle("bad", !!x.bad?.includes(i)); f.classList.toggle("miss", !!x.miss?.includes(i)); f.classList.toggle("good", x.done && !!it.ok);
      if (x.done && it.e && !f.parentNode.querySelector(`[data-e="${i}"]`)) { const m = node("div", "ex", `<b>Exemple :</b> ${nb(it.e)}`); m.dataset.e = i; f.after(m); } }); };
}
function touche(i, b) { const e = ex(), it = e.items[i], x = es(), n = modes(e, it).length; if (it.s) say(it.s, b); if (x.done) return; if (x.bad) { x.bad.forEach(j => e.items[j].l || delete x.a[j]); delete x.bad; } const v = ((x.a[i] || 0) + 1) % (n + 1); if (v) x.a[i] = v; else delete x.a[i]; changed(i); }
/* réponse tapée : majuscules, espaces et ponctuation finale ne comptent pas, les accents oui */
const NET = t => (/[a-zà-ÿœ0-9]/i.test(t) ? t.replace(/[.,;:«»"“”]/g, " ") : t).toLowerCase().replace(/[’‘`´]/g, "'").replace(/œ/g, "oe").replace(/\s*([.,;:!?()«»"“”-])\s*/g, "$1").replace(/[.;:,]+$/, "").replace(/\s+/g, " ").trim();
const juste = (e, x, i) => { const it = e.items[i], net = it.cs ? t => t.replace(/[’‘`´]/g, "'").replace(/\s*([.,;:!?()«»-])\s*/g, "$1").replace(/[.;:,]+$/, "").replace(/\s+/g, " ").trim() : NET, v = net(x.a[i] || ""); return it.ok.some(o => net(o) === v || o === (x.a[i] || "").trim()) && !(it.u && e.items.some((o, j) => j < i && o.u && String(o.ok) === String(it.ok) && net(x.a[j] || "") === v)); };
function montre() { const e = ex(), x = es(); delete x.bad; delete x.miss; clearTimeout(timer); x.a = {}; e.items.forEach((it, i) => { if (it.k === "in") { if (it.ok) { const p = it.u ? e.items.filter((o, j) => j < i && o.u && String(o.ok) === String(it.ok)).length : 0; x.a[i] = it.ok[p] || it.ok[0]; } } else if (it.k === "tap") { if (it.v > 0) x.a[i] = it.v; } else if (it.to?.length) x.a[i] = it.to[0]; });
  x.done = true; x.vu = 1; log(-1, "oui"); refresh(); save(); note("Voici les réponses. Lis-les bien, puis recommence tout seul."); }

/* « Je classe » : on touche un mot, puis sa colonne */
function sortBoard(e, one) {
  const w = node("div", "bank"), t = node("div", "cols"); t.style.setProperty("--n", e.T.length); $("body").append(w, t);
  e.items.forEach((it, i) => { const b = node("button", "wordb", esc(it.s)); b.type = "button"; b.dataset.w = i; w.append(b); });
  e.T.forEach((_, c) => { const b = node("div", "colb"); b.dataset.c = c; b.append(e.H ? one(e.H[c]) : node("b", "hd2", nb(e.cols[c])), node("div", "in")); b.setAttribute("role", "button"); b.tabIndex = 0; b.setAttribute("aria-label", "Colonne " + e.cols[c]); t.append(b); });
  const put1 = i => { const x = es(); e.items.forEach((_, j) => { const b = document.querySelector(`[data-w="${j}"]`); (j in x.a ? t.children[x.a[j]].lastChild : w).append(b); b.classList.toggle("bad", !!x.bad?.includes(j)); b.classList.toggle("miss", !!x.miss?.includes(j)); b.classList.toggle("sel", j === cur); b.classList.toggle("good", x.done); }); };
  let cur = -1; $("body").sync = put1;
  w.onclick = t.onclick = ev => { const b = ev.target.closest("[data-w]"), c = ev.target.closest(".colb"), x = es();
    if (b && !(c && cur >= 0 && +b.dataset.w !== cur)) { const i = +b.dataset.w; say(e.items[i].s); if (x.done || x.bad) return; if (i in x.a) { delete x.a[i]; cur = i; changed(i); } else { cur = cur === i ? -1 : i; put1(); } return; }
    if (c && cur >= 0 && !x.done && !x.bad) { const i = cur; x.a[i] = +c.dataset.c; cur = -1; changed(i); } else if (c && !x.done) note("Touche d’abord un mot."); };
  t.onkeydown = ev => { if (/^( |Enter)$/.test(ev.key) && ev.target.classList.contains("colb")) { ev.preventDefault(); ev.target.click(); } };
}
/* ordinateur : tout l’exercice tient dans le panneau, sans défiler quand c’est possible */
function fit() { const p = $("panel"), k = [...$("body").children].filter(x => !/tools|addt|chips|ask|lines|bank|cols|qs|tx/.test(x.className)), set = w => k.forEach(x => x.style.width = w); set(""); if (!small.matches) for (let w = 97; w >= 40 && p.scrollHeight > p.clientHeight + 1; w -= 3) set(w + "%"); paint(); }
function refresh() {
  paint(); $("body").sync?.(); const s = st(), all = s.ex.every(x => x.done), e = ex(), x = es();
  document.querySelectorAll(".line").forEach(b => b.classList.toggle("on", b.dataset.i in x.a));
  [...$("steps").children].forEach((b, i) => { b.className = s.ex[i].done ? "done" : ""; if (i === S.ei) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
  $("charge").innerHTML = s.ex.map(x => `<svg viewBox="0 0 30 40" class="${x.done ? "on" : ""}"><path d="M18 2 4 23h9L9 38 26 16H16z"/></svg>`).join(""); $("charge").setAttribute("aria-label", `${s.ex.filter(x => x.done).length} éclair sur ${s.ex.length}`);
  $("next").classList.toggle("call", all);
  const g = $("go"); g.className = "main" + (all ? " film" : ""); g.textContent = all ? "Voir le film de mon travail" : x.done ? "Suivant" : e.kind === "draw" || e.kind === "write" || e.kind === "read" || libre(e) ? "J’ai fini" : "Vérifier";
  $("undo").textContent = e.kind === "write" ? "Modifier" : x.done && e.kind !== "draw" ? "Refaire" : e.kind === "draw" ? "Annuler" : "Effacer"; $("undo").hidden = e.kind === "write" && !x.done;
  $("sol").hidden = !D.dv || x.done || x.tries < 3 || libre(e) || e.kind === "draw";
  if (e.kind === "find") $("chips").innerHTML = e.find.map(w => x.a.some(f => f[0] === w) ? `<s>${w}</s>` : `<span>${w}</span>`).join("");
}
const today = () => new Date().toLocaleDateString("fr-FR");
function changed(i) { const x = es(); if (x.done && ex().kind !== "draw") return; delete x.bad; delete x.miss; st().date ||= today(); log(i); refresh(); save(); }
const go = (pi, ei) => { run++; au.pause(); try { speechSynthesis.cancel(); } catch {} S.pi = pi; S.ei = ei; show(); };
const openPage = pi => { if (!PAGES[pi]) return; go(pi, Math.max(0, state(pi).ex.findIndex(x => !x.done))); if (small.matches) scrollTo({ top: 0 }); };

/* ---------- vérifier ---------- */
const ups = (e, x, i) => { const it = e.items[i]; return e.kind === "link" ? it.k === "A" && i in x.a && !it.to.includes(x.a[i]) : e.kind === "sort" ? i in x.a && !it.to.includes(x.a[i]) : e.kind === "mix" ? it.k === "in" ? !!it.ok && !!x.a[i] && !juste(e, x, i) : it.v >= 0 && !!x.a[i] && x.a[i] !== it.v : it.k === "tap" && !!x.a[i] && !it.ok; };
function check() {
  const e = ex(), x = es(); if (x.done) return;
  const wrong = [], miss = [];
  if (e.kind === "draw") { if (!x.a.length) return note("Fais d’abord ton dessin."); }
  else if (e.kind === "find") { if (x.a.length < e.find.length) miss.push(-1); }
  else if (/write|read/.test(e.kind)) e.items.forEach((it, i) => { if (!(i in x.a)) miss.push(i); });
  else if (e.kind === "mix") e.items.forEach((it, i) => { if (ups(e, x, i)) wrong.push(i); else if (!(i in x.a) && (it.ok || it.v > 0)) miss.push(i); });
  else e.items.forEach((it, i) => { if (ups(e, x, i)) wrong.push(i); else if (i in x.a) return;
    if (it.k === "A" ? it.to.length : it.k === "word") miss.push(i);
    if (it.k === "tap" && it.ok && (it.g ? !e.items.some((o, j) => o.g === it.g && j in x.a) : it.ok === 1)) miss.push(i); });
  if (e.kind !== "draw" && !Object.keys(x.a).length) { const t = libre(e) ? "Écris d’abord ta réponse." : e.kind === "read" ? "Touche une ligne pour l’écouter." : "Choisis d’abord ta réponse."; note(e.kind === "write" ? "Écris d’abord ta réponse." : t); if (/write|read/.test(e.kind)) return; return say(t); }
  x.tries++;
  if (wrong.length || miss.length) {
    zap(false); log(-1, "non"); const seen = new Set(), n = miss.filter(i => { const g = e.items[i]?.g; return !g || !seen.has(g) && seen.add(g); }).length;
    if (wrong.length) { x.bad = wrong; note("Presque ! Regarde encore."); say("Presque ! Regarde encore."); }
    else { const r = e.find && e.find.length - x.a.length; note(e.kind === "find" ? `Il te reste ${r} mot${r > 1 ? "s" : ""} à trouver.` : e.kind === "read" ? `Il te reste ${n} ligne${n > 1 ? "s" : ""} à écouter.` : `Il en manque encore ${n}.`); say("Il en manque encore."); }
    if ((x.tries > 1 || /write|read/.test(e.kind)) && !wrong.length) x.miss = miss;
    refresh(); save(); const at = S.pi + "-" + S.ei; clearTimeout(timer); timer = setTimeout(() => { if (at !== S.pi + "-" + S.ei) return; if (x.bad) { x.bad = x.bad.filter(i => e.items[i].l || void delete x.a[i]); if (!x.bad.length) delete x.bad; log(-1); refresh(); save(); } }, 1300); return;
  }
  win();
}
function win() {
  const e = ex(), x = es(), w = e.kind === "write" || libre(e); x.done = true; delete x.miss; delete x.bad; log(-1, "oui"); zap(true); refresh(); save(); document.querySelectorAll(".ask textarea").forEach(t => t.disabled = true);
  const all = st().ex.every(y => y.done), fin = all ? "Bravo ! Ta page est toute allumée !" : "Bravo ! Le courant passe !", end = e.kind === "link" ? [...new Set(Object.values(x.a))].slice(0, 4).map(i => e.items[i].s) : [];
  note(w ? "C’est écrit ! Fais lire ta réponse à ton professeur." : fin, "bravo"); say(w ? "C’est écrit ! Fais lire ta réponse à ton professeur." : [...end, fin]);
}

/* ---------- gestes ---------- */
let sel = null, drag = null;
const pt = (f, ev) => { const b = f.ov.getBoundingClientRect(); return [f.R[0] + (ev.clientX - b.left) / b.width * f.R[2], f.R[1] + (ev.clientY - b.top) / b.height * f.R[3]]; };
function use(b) { if (b.ei !== S.ei) { S.ei = b.ei; show(); return false; } return !es().done; }
document.addEventListener("click", ev => {
  const l = ev.target.closest?.(".line"); if (l) return hear(+l.dataset.i, l);
  const q = ev.target.closest?.("[data-ask]"); if (q) return say(ex().items[q.dataset.ask].s, q);
  const b = ev.target.closest?.(".it"); if (!b?.it || b.closest("#film") || small.matches && b.closest("#page")) return;
  const { it, i, ei } = b; if (/^(A|B|cell)$/.test(it.k)) { if (ev.detail === 0) keyLink(b); return; }
  if (ei !== S.ei) { S.ei = ei; show(); return; }
  if (it.k === "in") return document.querySelector(`#body [data-f="${i}"]`)?.focus();
  if (ex().kind === "mix") return touche(i, b);
  if (it.k === "line") return hear(i, b);
  if (it.k === "word") return document.querySelector(`[data-w="${i}"]`)?.click();
  if (it.s) say(it.s, b); if (it.k !== "tap" || es().done || es().bad) return;
  const a = es().a; if (a[i]) delete a[i]; else { if (it.g) ex().items.forEach((o, j) => o.g === it.g && delete a[j]); a[i] = 1; } changed(i);
});
function hear(i, b) { const x = es(); say(ex().items[i].s, b); if (!x.done && !(i in x.a)) { x.a[i] = 1; changed(i); } }
function setSel(b) { document.querySelectorAll(".it.sel").forEach(x => x.classList.remove("sel")); sel = b; b?.classList.add("sel"); }
function join(a, b) { if (!a || !b || a.it.k === b.it.k || a.ei !== b.ei) return false; if (a.it.k === "B") [a, b] = [b, a]; const x = es(); if (!ex().multi) for (const k in x.a) if (x.a[k] === b.i) delete x.a[k]; x.a[a.i] = b.i; setSel(null); say(b.it.s, b); changed(a.i); return true; }
function keyLink(b) { if (b.it.k === "cell" || !use(b)) return; if (!(sel && join(sel, b))) { setSel(b); say(b.it.s, b); } }
document.addEventListener("pointerdown", ev => {
  const b = ev.target.closest?.(".it.drag"); if (!b?.it || b.closest("#film") || small.matches && b.closest("#page") || drag) return; ev.preventDefault(); const f = b.closest(".lk") || b.parentNode;
  if (b.it.k !== "cell" && es().done && b.ei === S.ei) return say(b.it.s, b); if (!use(b) || es().bad) return;
  drag = { b, f, id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false }; if (b.it.k !== "cell" && !(sel && sel.it.k !== b.it.k)) say(b.it.s, b);
});
document.addEventListener("pointermove", ev => {
  if (!drag || ev.pointerId !== drag.id) return; if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 7) drag.moved = true; if (!drag.moved) return;
  const { b, f } = drag, q = pt(f, ev); if (b.it.k === "cell") { const c = cellAt(q), s = c && line(b.it, c); f.paint(st(), s ? pillAt(ex(), ...s, "try") : ""); } else f.paint(st(), arrow(f.anchor(b), q, ""));
});
const cellAt = q => { const R = ex().R, n = ex().rowsTxt.length, x = Math.floor((q[0] - R[0]) / R[2] * ex().cols), y = Math.floor((q[1] - R[1]) / R[3] * n); return x >= 0 && x < ex().cols && y >= -1 && y <= n ? { x, y } : null; };
const line = (a, c) => [Math.min(a.x, c.x), a.y, Math.abs(a.x - c.x) + 1];
function found(a, c) { const [x, y, n] = line(a, c), e = ex(), w = e.rowsTxt[y].slice(x, x + n).toLowerCase(), hit = e.find.find(f => f.toLowerCase() === w), s = es(); if (hit && !s.a.some(f => f[0] === hit)) { s.a.push([hit, x, y]); changed(a.y * e.cols + a.x); if (s.a.length === e.find.length) { s.tries++; win(); } else { say(hit.toLowerCase()); note("Bien vu !", "bravo"); } return; } paint(); if (n > 1 && !hit) { note("Ce mot n’est pas dans la liste."); zap(false); } }
document.addEventListener("pointerup", ev => {
  if (!drag || ev.pointerId !== drag.id) return; const { b, f, moved } = drag; drag = null; const q = pt(f, ev);
  if (b.it.k === "cell") { if (moved) { const c = cellAt(q); setSel(null); c ? found(b.it, c) : paint(); } else if (sel?.it.k === "cell" && sel !== b && sel.it.y === b.it.y) { const s = sel; setSel(null); found(s.it, b.it); } else setSel(b); return; }
  if (moved) { let best = null, d0 = 45; f.els.forEach(o => { if (o.ei !== b.ei || o.it.k === b.it.k || !/^(A|B)$/.test(o.it.k)) return; const r = o.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom)); if (d < d0) { d0 = d; best = o; } }); setSel(null); if (!join(b, best)) paint(); return; }
  if (!(sel && sel.isConnected && join(sel, b))) setSel(b);
});
document.addEventListener("pointercancel", () => { if (drag) { drag = null; paint(); } });

/* ---------- dessin ---------- */
function tools() {
  const K = stickers(pg());
  $("tools").innerHTML = COL.map((c, i) => `<button type="button" data-c="${c}" style="--c:${c}" aria-label="Couleur ${i + 1}" aria-pressed="${tool.mode === "pen" && tool.c === c}"></button>`).join("") + `<button type="button" class="w" data-g="1" aria-pressed="${tool.mode === "gum"}">Gomme</button>` +
    K.map(([p, r, n], i) => { const k = Math.min(48 / r[2], 42 / r[3]); return `<button type="button" class="stk" data-s="${i}" aria-label="Coller ${esc(n)}"><svg viewBox="${r.join(" ")}" width="${r[2] * k}" height="${r[3] * k}"><image href="${img(p)}" x="${P[0]}" y="${P[1]}" width="${P[2]}" height="${P[3]}" preserveAspectRatio="none"/></svg></button>`; }).join("");
  $("tools").onclick = ev => { const b = ev.target.closest("button"), z = ex().zone; if (!b) return; if (b.dataset.c) tool = { c: b.dataset.c, mode: "pen" }; else if (b.dataset.g) tool.mode = "gum"; else { const n = es().a.length; es().a.push({ k: "i", n: +b.dataset.s, x: z[0] + z[2] * (.2 + n % 3 * .3), y: z[1] + 125 + (Math.floor(n / 3) * 160 + n % 2 * 60) % 480 }); say(K[b.dataset.s][2]); changed(-1); note("Glisse l’image où tu veux."); } tools(); };
}
function pads(f) {
  const d = node("div", "pad"), z = ex().zone, Z = [z[0] + 3, z[1] + 3, z[2] - 6, z[3] - 6], K = stickers(pg()); d.style.cssText = `inset:auto;left:${(Z[0] - f.R[0]) / f.R[2] * 100}%;top:${(Z[1] - f.R[1]) / f.R[3] * 100}%;width:${Z[2] / f.R[2] * 100}%;height:${Z[3] / f.R[3] * 100}%`; f.insertBefore(d, f.ov); let cur = null, id;
  const r1 = v => Math.round(v * 10) / 10, lim = ([x, y]) => [r1(Math.max(Z[0] + 3, Math.min(Z[0] + Z[2] - 3, x))), r1(Math.max(Z[1] + 3, Math.min(Z[1] + Z[3] - 3, y)))];
  const hit = q => { const a = es().a; for (let k = a.length - 1; k >= 0; k--) { const o = a[k]; if (o.k === "s") { for (let i = 0; i < o.p.length; i += 2) if (Math.hypot(o.p[i] - q[0], o.p[i + 1] - q[1]) < 13) return k; } else { const s = o.k === "i" && size(K[o.n][1]), w = s ? s[0] / 2 : o.t.length * 9 + 8, h = s ? s[1] / 2 : 24; if (Math.abs(q[0] - o.x) < w && Math.abs(q[1] - (s ? o.y : o.y - 10)) < h) return k; } } return -1; };
  d.onpointerdown = ev => { if (cur) return; ev.preventDefault(); try { d.setPointerCapture(ev.pointerId); } catch {} id = ev.pointerId; const q = lim(pt(f, ev)), a = es().a, k = hit(q);
    if (tool.mode === "gum") { cur = { gum: 1 }; if (k >= 0) { a.splice(k, 1); changed(-1); } }
    else if (k >= 0 && a[k].k !== "s") cur = { o: a[k], dx: a[k].x - q[0], dy: a[k].y - q[1] };
    else { cur = { o: { k: "s", c: tool.c, w: 6, p: q } }; a.push(cur.o); } paint(); };
  d.onpointermove = ev => { if (!cur || ev.pointerId !== id) return; const q = lim(pt(f, ev)); if (cur.gum) { const k = hit(q); if (k >= 0) { es().a.splice(k, 1); changed(-1); } return; } const o = cur.o; if (o.k === "s") { if (Math.hypot(q[0] - o.p.at(-2), q[1] - o.p.at(-1)) > 2.5) o.p.push(...q); } else { [o.x, o.y] = lim([q[0] + cur.dx, q[1] + cur.dy]); } paint(); };
  d.onpointerup = d.onpointercancel = ev => { if (cur && ev.pointerId === id) { cur = null; changed(-1); } };
}

/* ---------- le film ---------- */
let ftimer = 0;
function film() {
  clearInterval(ftimer); const s = st(), p = pg(), F = frame(S.pi, P, { film: 1, zone: 1 }); $("fpage").replaceChildren(F); $("film").hidden = false; $("fx").focus();
  let steps = []; const blank = fresh(p); blank.date = s.date;
  if (p.ex.length < 2 && p.ex[0].kind === "draw") steps = s.ex[0].a.map((o, i) => { const c = pick(blank); c.ex[0].a = s.ex[0].a.slice(0, i + 1); return { c, at: o.k === "s" ? o.p.slice(-2) : [o.x, o.y] }; });
  else { let c = pick(blank); s.log.forEach(l => { c = pick(c); const x = c.ex[l.e]; x.a = pick(l.a || s.ex[l.e].a); x.done = l.v === "oui"; delete x.bad; const e = p.ex[l.e], it = e.items[l.i], T = e.T?.[x.a[l.i]];
      if (l.v === "non" && e.kind !== "find") x.bad = Object.keys(x.a).map(Number).filter(i => ups(e, x, i));
      const m = it && (it.l?.length ? [it.l[0][0], it.l[0][1] - 10, 60, 10] : T || it.m || it.h); steps.push({ c, at: !it ? null : it.k === "A" && l.i in x.a ? end2(it, e.items[x.a[l.i]]) : it.k === "cell" ? [it.h[0] + 30, it.h[1] + 14] : [m[0] + m[2] / 2, m[1] + m[3] / 2] }); }); }
  const last = pick(s); last.ex.forEach(x => { delete x.bad; delete x.miss; }); steps.push({ c: last });
  const dt = Math.max(160, Math.min(750, 24000 / steps.length)); let n = 0, at = [400, 940];
  const hand = document.createElementNS(NS, "svg"); hand.setAttribute("class", "ov"); hand.setAttribute("viewBox", P.join(" ")); hand.innerHTML = '<g class="hand"><path d="M0 0l8 34 9-9 16 22 9-7-16-21 13-3z" fill="#ffb71b" stroke="#0f2366" stroke-width="3.5" stroke-linejoin="round"/></g>'; F.append(hand); const hg = hand.firstChild;
  F.paint(blank); hg.style.transform = `translate(${at[0]}px,${at[1]}px)`;
  let ms = 0; s.log.forEach((l, i) => { if (i) ms += Math.min(45000, l.t - s.log[i - 1].t); }); const ses = Math.max(1, Math.round(ms / 1000)), tr = s.ex.reduce((a, x) => a + x.tries, 0), dn = s.ex.filter(x => x.done).length;
  $("fsum").textContent = p.ex.length < 2 && p.ex[0].kind === "draw" ? `${s.ex[0].a.length} gestes, ${ses < 60 ? ses + " s" : Math.round(ses / 60) + " min"}` : `${dn} exercice${dn > 1 ? "s" : ""} réussi${dn > 1 ? "s" : ""}, ${tr} essai${tr > 1 ? "s" : ""}, ${ses < 60 ? ses + " s" : Math.round(ses / 60) + " min"}`; $("fbar").style.width = 0;
  ftimer = setInterval(() => { const k = steps[n++]; if (!k) { clearInterval(ftimer); hg.style.opacity = 0; return; } if (k.at) { at = k.at; hg.style.transform = `translate(${at[0]}px,${at[1]}px)`; } F.paint(k.c); $("fbar").style.width = n / steps.length * 100 + "%"; }, dt);
}
const shut = () => { clearInterval(ftimer); $("film").hidden = $("toc").hidden = true; run++; au.pause(); $("go").focus(); };

/* ---------- sommaire ---------- */
function toc() {
  const stat = i => { const s = state(i).ex, n = s.filter(x => x.done).length; return n === s.length ? "all" : n ? "some" : ""; }, all = PAGES.map((_, i) => stat(i));
  $("tsum").textContent = `${all.filter(x => x === "all").length} page${all.filter(x => x === "all").length > 1 ? "s" : ""} allumée${all.filter(x => x === "all").length > 1 ? "s" : ""} sur ${PAGES.length}`;
  $("tlist").innerHTML = D.unites.map(u => `<section><h2>Unité ${u.n}<small>${esc(u.t)}</small></h2><div>${PAGES.map((p, i) => !inUnit(p, u) ? "" : `<button type="button" data-p="${i}" class="${all[i]}" ${i === S.pi ? 'aria-current="page"' : ""} aria-label="Page ${p.n}, ${esc(p.t)}${all[i] === "all" ? ", allumée" : ""}"><b>${p.n}</b><small>${esc(p.s || p.t)}</small></button>`).join("")}</div></section>`).join("");
  $("toc").hidden = false; $("tlist").querySelector("[aria-current]").scrollIntoView({ block: "center" }); $("tx").focus();
}

/* ---------- commandes ---------- */
$("hear").innerHTML = spk; $("hear").onclick = () => say(ex().v || ex().c);
$("prev").onclick = () => openPage(S.pi - 1); $("next").onclick = () => openPage(S.pi + 1); $("num").onclick = $("menu").onclick = toc; $("tx").onclick = shut;
$("tlist").onclick = ev => { const b = ev.target.closest("button"); if (b) { $("toc").hidden = true; openPage(+b.dataset.p); } };
$("sol").onclick = montre;
$("steps").onclick = ev => { const b = ev.target.closest("button"); if (b) go(S.pi, +b.dataset.e); };
$("go").onclick = () => { const all = st().ex.every(x => x.done); if (all) { say("Voici le film de ton travail."); return film(); } if (es().done) { const n = st().ex.findIndex(x => !x.done); return go(S.pi, n); } check(); };
$("undo").onclick = () => { const x = es(), k = ex().kind, d = k === "draw"; clearTimeout(timer); if (d) x.a.pop(); else if (k !== "write") x.a = k === "find" ? [] : {}; if (x.done && !d) x.done = false; if (d && !x.a.length) x.done = false; delete x.bad; delete x.miss; setSel(null); log(-1); show(); };
/* téléphone : la page en dessous sert de sommaire, on touche une partie pour l’ouvrir */
$("page").onclick = ev => { if (!small.matches) return; const q = pt(live[0], ev), i = pg().ex.findIndex(e => q[1] < e.zone[1] + e.zone[3]); go(S.pi, i < 0 ? pg().ex.length - 1 : i); scrollTo({ top: 0, behavior: "smooth" }); };
small.addEventListener("change", show); let rz = 0, ww = innerWidth; addEventListener("resize", () => { if (small.matches && ww === innerWidth) return; ww = innerWidth; clearTimeout(rz); rz = setTimeout(fit, 120); });
$("fx").onclick = shut; $("freplay").onclick = film; addEventListener("keydown", e => { if (e.key === "Escape") shut(); });
const fromHash = () => PAGES.findIndex(p => p.id === location.hash.slice(1)); addEventListener("hashchange", () => { const i = fromHash(); if (i >= 0 && i !== S.pi) openPage(i); });
document.fonts?.ready.then(() => fit());
let i0 = fromHash(); if (i0 < 0) try { i0 = PAGES.findIndex(p => p.id === localStorage.getItem(ICI)); } catch {} openPage(Math.max(0, i0));
})();
