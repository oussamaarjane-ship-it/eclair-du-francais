/* L’Éclair du français — « Lecture guidée » : écouter une phrase, un groupe de mots, un mot, une syllabe ou le son
   de la leçon, suivre des yeux, puis s’enregistrer et se réécouter.
   L’enregistrement reste en mémoire sur l’appareil : aucun envoi, aucune sauvegarde, aucune note. */
"use strict";
{
const E = window.eclair;
const { $, esc, pad3, getJSON, level, pageSrc } = E;
const YOUNG = ["cp", "ce1"];
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const PLAY = I('<path d="M7 4v16l13-8z" fill="currentColor"/>'), STOP = I('<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>'),
  MIC = I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), BIN = I('<path d="M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13"/>');

/* ---------- découpages ---------- */
/* Syllabes écrites (gom-me, car-ta-ble). Renvoie [mot] quand le mot n’a qu’une syllabe. */
const VOY = "aeiouyàâäéèêëîïôöùûüœæ", ACC = "éèêëïü";
function syllables(word){
  const w = word.toLowerCase(), U = [];                       // U : unités {t, v}
  const vowel = i => { const c = w[i]; return !!c && VOY.includes(c) && !(c === "u" && /[qg]/.test(w[i - 1] || "") && VOY.includes(w[i + 1] || "")) && !(c === "y" && VOY.includes(w[i + 1] || "") && (i === 0 || VOY.includes(w[i - 1]))); };
  for (let i = 0; i < w.length;){
    if (vowel(i)){
      let j = i + 1;
      while (vowel(j) && !ACC.includes(w[j]) && !(ACC.includes(w[j - 1]) && w[j] !== "e") && !(/^(ao|oa|ua|io)$/.test(w[j - 1] + w[j]) && /[bcdfgptv][rl]$/.test(w.slice(0, j - 1)))) j++;
      U.push({ t: word.slice(i, j), v: 1 }); i = j;
    } else {
      const m = /^(ch|ph|th|gn|qu(?=[aeiouyéèêàâîô])|gu(?=[eiyéèê])|[bcdfgptv][rl])/.exec(w.slice(i)), n = m && !(m[0].length === 2 && w.length === 2) ? m[0].length : 1;
      U.push({ t: word.slice(i, i + n), v: 0 }); i += n;
    }
  }
  const out = []; let cur = "";
  for (let i = 0; i < U.length; i++){
    cur += U[i].t;
    if (!U[i].v) continue;
    let k = i + 1; while (k < U.length && !U[k].v) k++;
    const cons = k - i - 1;
    if (k >= U.length){ while (++i < U.length) cur += U[i].t; break; }     // consonnes finales
    for (let c = 0; c < cons - 1; c++) cur += U[++i].t;                    // la dernière consonne ouvre la syllabe suivante
    out.push(cur); cur = "";
  }
  if (cur) out.push(cur);
  return out.length ? out : [word];
}
/* Groupes de sens : la ponctuation d’abord, puis les petits mots de liaison quand le groupe reste long. */
function groups(t){
  const parts = t.match(/[^,;:.!?…]+[,;:.!?…]*[»"”)]*\s*/g) || [t], out = [];
  for (const p of parts){
    const words = p.trim().split(/\s+/); let cur = [];
    words.forEach((w, i) => {
      const left = words.length - i;
      if (cur.length >= 3 && left >= 2 && /^(et|ou|mais|donc|car|qui|que|quand|lorsque|parce|pour|avec|dans|sur|sous|chez|sans|puis|comme|si|où|pendant|après|avant|devant|derrière|depuis|qu['’].+)$/i.test(w)){ out.push(cur.join(" ")); cur = []; }
      cur.push(w);
    });
    if (cur.length) out.push(cur.join(" "));
  }
  return out.filter(x => /[A-Za-zÀ-ÿ]/.test(x));
}
const TONE = t => /\?[\s»"”)]*$/.test(t) ? ["?", "Une question : la voix monte à la fin."] : /![\s»"”)]*$/.test(t) ? ["!", "Une exclamation : mets de l’émotion dans ta voix."]
  : /…[\s»"”)]*$|\.{3}/.test(t) ? ["…", "Points de suspension : laisse la phrase en l’air."] : /\.[\s»"”)]*$/.test(t) ? [".", "Un point : la voix descend, puis tu t’arrêtes."] : null;
const NAMES = { a: "a", b: "bé", c: "cé", d: "dé", e: "e", f: "effe", g: "gé", h: "hache", i: "i", j: "ji", k: "ka", l: "elle", m: "aime", n: "enne", o: "o", p: "pé", q: "ku", r: "erre", s: "esse", t: "té", u: "u", v: "vé", w: "double vé", x: "ixe", y: "i grec", z: "zède",
  é: "e accent aigu", è: "e accent grave", ê: "e accent circonflexe", ë: "e tréma", à: "a accent grave", â: "a accent circonflexe", î: "i accent circonflexe", ï: "i tréma", ô: "o accent circonflexe", ù: "u accent grave", û: "u accent circonflexe", ç: "cé cédille", œ: "e dans l’o" };

/* ---------- état ---------- */
const G = { on: false, items: [], i: 0, word: "", slow: true, group: -1 };
let box = null, from = null;
const q = s => box?.querySelector(s);
const young = () => YOUNG.includes(G.lv);

async function open(lv, page){
  const [toc, read, acts, sons] = await Promise.all([getJSON(`data/${lv}-toc.json`), getJSON(`data/${lv}-read.json`).catch(() => ({})), getJSON(`data/${lv}-activities.json`).catch(() => []), getJSON("data/sons.json").catch(() => ({})), E.prof.load()]);
  const list = Array.isArray(acts) ? acts : acts.activities || [], here = list.filter(a => a.pdfPage === page);
  const oral = here.find(a => a.type === "oral" && a.dialogue?.length), poem = here.find(a => (a.type === "poesie" || a.type === "chant") && (a.lines || a.lyrics)?.length);
  let items;
  let pan = 0;
  if (oral) items = oral.dialogue.map(d => { if (d.panel != null) pan = d.panel; const [kind, k] = E.castOf(oral, d.role); return { text: d.text, rec: d.audio, kind, k, who: d.role < 0 ? "Le conteur" : oral.roles[d.role], b: oral.hotspot, pic: oral.panels?.length > 1 ? oral.panels[pan]?.src : "" }; });
  else if (poem) items = (poem.lines || poem.lyrics).filter(Boolean).map(text => ({ text, kind: "reader", k: 0, b: poem.hotspot }));
  else items = (read[page] || []).slice().sort((x, y) => x.b[1] - y.b[1] || x.b[0] - y.b[0])
    .flatMap(z => (z.s ? [z.t] : E.sentences(z.t)).map(text => ({ text, say: z.s, kind: "reader", k: 0, b: z.b, d: z.d })));
  if (!items.length) return;
  if (G.on) close(false);
  E.quiet();
  Object.assign(G, { on: true, lv, page, items, i: 0, group: -1, word: "", sons: sons[lv]?.[page] || [], quiz: here.find(a => a.type === "quiz" || a.type === "exercice"), printed: E.printedOf(toc, page), tip: E.prof.method(lv, toc, page), title: (oral || poem)?.title || "" });
  const first = items.findIndex(x => !x.d && !/^(Unité \d|Activité |J[e’'])/.test(x.text)); G.i = Math.max(0, first);
  box = document.createElement("aside");
  box.id = "guide"; box.tabIndex = -1; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Lecture guidée");
  document.body.append(box); document.body.classList.add("in-guide");
  box.addEventListener("click", click); box.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  draw(); box.focus({ preventScroll: true });
}
function close(focus = true){
  if (!G.on) return;
  G.on = false; hush(); wipe(); mark(); box.remove(); box = null; document.body.classList.remove("in-guide");
  if (focus) (from?.isConnected ? from : document.querySelector("[data-guide]"))?.focus?.({ preventScroll: true });
}

/* ---------- affichage ---------- */
/* le morceau de la vraie page, pour garder le texte et l’image du manuel sous les yeux */
function crop(b){
  if (!b || b[3] > .22) return "";                         // grande zone : elle est encadrée sur la page
  const m = .02, x = Math.max(0, b[0] - m), y = Math.max(0, b[1] - .012), w = Math.min(1, b[0] + b[2] + m) - x, h = Math.min(1, b[1] + b[3] + .012) - y;
  return `<div class="gd-crop" style="aspect-ratio:${(w * 1001).toFixed(1)}/${(h * 1415).toFixed(1)};--w:${Math.min(1, w * 1.7)}"><img alt="Extrait de la page ${G.printed}" src="${esc(pageSrc(G.lv, G.page))}" style="width:${100 / w}%;left:${-100 * x / w}%;top:${-100 * y / h}%"></div>`;
}
const wordy = t => t.split(/(\s+)/).map(x => { const m = x.match(/^([^A-Za-zÀ-ÿœŒ]*)([A-Za-zÀ-ÿœŒ][A-Za-zÀ-ÿœŒ'’-]*)(.*)$/s); return m ? `${esc(m[1])}<button type="button" class="gd-w" data-word="${esc(m[2])}">${esc(m[2])}</button>${esc(m[3])}` : esc(x); }).join("");
function draw(){
  const it = G.items[G.i], y = young(), tone = TONE(it.text), gs = y ? [] : groups(it.text);
  const text = gs.length > 1 ? gs.map((g, i) => `<span class="gd-g" data-g="${i}">${wordy(g)}</span>`).join(' <i class="gd-bar" aria-hidden="true">/</i> ') : wordy(it.text);
  box.innerHTML = `<header><div><b>Lecture guidée</b><span>${esc(level(G.lv).name)} · page ${G.printed}${G.title ? " · " + esc(G.title) : ""}</span></div><button type="button" class="gd-x" data-do="close" aria-label="Fermer la lecture guidée">✕</button></header>
  <div class="gd-in">
    ${G.sons.length ? `<section class="gd-son"><h3>Le son de la leçon</h3>${G.sons.map((s, i) => `<div class="gd-sound"><strong>${s.g.map(esc).join(" · ")}</strong><div>${s.nom ? `<button type="button" data-do="nom" data-i="${i}">Le nom de la lettre</button>` : ""}<button type="button" class="k" data-do="son" data-i="${i}">${s.muet ? "La lettre ne s’entend pas" : "Le son dans un mot"}</button></div></div>`).join("")}</section>` : ""}
    ${it.pic ? `<img class="gd-pic" alt="Illustration du dialogue" src="${esc(it.pic)}">` : crop(it.b)}
    ${it.who ? `<p class="gd-who">${esc(it.who)}</p>` : ""}
    <p class="gd-text${it.d ? " doubt" : ""}" lang="fr">${it.d ? esc(it.text) : text}</p>
    ${it.d ? `<p class="gd-note">Ce passage n’est pas encore vérifié : lis-le sur l’image de la page. La voix ne le lit pas ici.</p>` : ""}
    <div class="gd-ctl"><button type="button" data-do="prev" aria-label="Phrase précédente" ${G.i ? "" : "disabled"}>‹</button>
      <button type="button" class="gold" data-do="play" ${it.d ? "disabled" : ""}>${PLAY}<span>Écouter la phrase</span></button>
      <button type="button" data-do="next" aria-label="Phrase suivante" ${G.i < G.items.length - 1 ? "" : "disabled"}>›</button></div>
    <p class="gd-pos">${G.i + 1} sur ${G.items.length}<button type="button" data-do="slow" aria-pressed="${G.slow}">Lecture lente</button></p>
    <div id="gdWord">${wordCard()}</div>
    ${!y && !it.d ? `<section class="gd-tips">${gs.length > 1 ? `<div class="gd-row"><h3>Par groupes de mots</h3>${gs.map((g, i) => `<button type="button" data-do="group" data-i="${i}">${esc(g)}</button>`).join("")}</div>` : ""}
      ${tone ? `<p class="gd-tone"><b>${tone[0]}</b>${tone[1]}</p>` : ""}${/,/.test(it.text) ? `<p class="gd-tone"><b>,</b>Une virgule : fais une petite pause.</p>` : ""}
      ${it.text.split(/\s+/).length > 5 ? `<p class="gd-tone"><b>◌</b>${it.who ? `Que veut dire ${esc(/^(le|la|les|l['’])/i.test(it.who) ? it.who.charAt(0).toLowerCase() + it.who.slice(1) : it.who)} ? Redis-le avec tes mots.` : "As-tu compris ? Redis cette phrase avec tes mots."}</p>` : ""}
      ${G.quiz ? `<a class="gd-link" href="#${esc(G.quiz.id)}">Vérifier avec l’exercice de la page</a>` : ""}</section>` : ""}
    ${G.tip ? `<details class="gd-prof"><summary>${E.prof.face("salut")}Conseil du Professeur Éclair</summary><p>${esc(G.tip)}</p></details>` : ""}
    <section class="gd-rec"><h3>À toi de lire</h3><div id="gdRec"></div><p class="gd-note" id="gdMsg" role="status"></p></section>
  </div>`;
  drawRec(); mark(it.b);
}
function wordCard(){
  if (!G.word) return `<p class="gd-note">Touche un mot pour l’écouter${young() ? " et voir ses syllabes" : ""}.</p>`;
  const [, pre, w] = G.word.match(/^((?:[A-Za-zÀ-ÿ]{1,2}['’])?)(.*)$/);
  const syl = syllables(w); if (pre) syl[0] = pre + syl[0];
  return `<section class="gd-word"><button type="button" class="k" data-do="word">${PLAY}<b>${esc(G.word)}</b></button>
    ${young() && w.length > 1 ? `<div class="gd-row"><h3>${syl.length > 1 ? "Syllabes" : "Une seule syllabe"}</h3>${syl.length > 1 ? syl.map(s => `<button type="button" class="syl" data-do="syl" data-s="${esc(s)}">${esc(s)}</button>`).join("") : ""}</div>
    <div class="gd-row"><h3>Nom des lettres</h3>${[...w].filter(c => NAMES[c.toLowerCase()]).map(c => `<button type="button" class="let" data-do="letter" data-s="${esc(c.toLowerCase())}">${esc(c)}</button>`).join("")}</div>` : ""}</section>`;
}
/* repère sur la page affichée derrière le panneau */
function mark(b){
  document.querySelectorAll(".gd-box").forEach(x => x.remove());
  if (!b) return;
  const paper = document.querySelector(`#fp-${G.page} .fp-paper`), host = paper?.offsetWidth ? paper : E.reader.page === G.page ? $("stage") : null;
  if (!host) return;
  const m = document.createElement("span"); m.className = "gd-box"; m.setAttribute("aria-hidden", "true");
  m.style.cssText = `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%`; host.append(m);
}

/* ---------- voix ---------- */
let token = 0;
function hush(){ token++; E.quiet(); lit(false); model?.pause(); }
function lit(on, sel){
  if (!box) return;
  box.querySelectorAll(".now").forEach(x => x.classList.remove("now"));
  const b = q('[data-do="play"]'); if (b){ b.innerHTML = on && sel === ".gd-text" ? STOP + "<span>Arrêter</span>" : PLAY + "<span>Écouter la phrase</span>"; }
  if (on && sel) box.querySelectorAll(sel).forEach(x => x.classList.add("now"));
}
/* sel : ce qui s’allume. words : boutons à suivre un par un quand la voix donne la position du mot ; sinon tout le bloc reste allumé. */
function speak(text, sel, { words, role } = {}){
  if (R.state === "rec") stopRec();
  hush(); const t = token, it = G.items[G.i], u = E.utter(text, role ? it.kind : "reader", role ? it.k : 0, G.lv, role ? it.rec : undefined);
  if (!u) return msg("Aucune voix française sur cet appareil. Demande à un adulte de lire avec toi.");
  if (u.rec) u.rate = G.slow ? .85 : 1; else if (!G.slow) u.rate = Math.min(1, u.rate * 1.3);
  if (words){
    const starts = [...text.matchAll(/[A-Za-zÀ-ÿœŒ][A-Za-zÀ-ÿœŒ'’-]*/g)].map(m => m.index);
    if (starts.length === words.length) u.onboundary = e => {
      if (t !== token || e.name && e.name !== "word") return;
      let k = -1; starts.forEach((s, i) => { if (s <= e.charIndex) k = i; });
      if (k < 0) return; q(".gd-text").classList.remove("now"); words.forEach((w, i) => w.classList.toggle("now", i === k));
    };
  }
  u.onend = () => { if (t === token) lit(false); };
  u.onerror = () => { if (t === token){ lit(false); msg("La voix est indisponible. Vérifie le son de l’appareil."); } };
  msg(""); lit(true, sel); E.speak(u);
}
const msg = t => { const m = q("#gdMsg"); if (m) m.textContent = t; };
const playing = () => q(".gd-text")?.classList.contains("now") || !!q(".gd-text .now");

/* ---------- je m’enregistre ---------- */
const R = { state: "", rec: null, stream: null, url: "", n: 0, timer: 0 };
let model = null;                                  // lecteur de l’enregistrement
const MAX = 60;
function drawRec(){
  const e = q("#gdRec"); if (!e) return;
  e.innerHTML = R.state === "rec" ? `<button type="button" class="stop" data-do="recstop">${STOP}<span>Arrêter</span></button><span class="gd-live"><i></i>J’écoute… <b id="gdTime">0 s</b></span>`
    : `<button type="button" class="k" data-do="rec" ${R.state === "ask" ? "disabled" : ""}>${MIC}<span>${R.state === "ask" ? "Micro…" : "Je m’enregistre"}</span></button>
      <button type="button" data-do="mine" ${R.url ? "" : "disabled"}>${PLAY}<span>Je m’écoute</span></button><button type="button" data-do="wipe" ${R.url ? "" : "disabled"}>${BIN}<span>Effacer</span></button>`;
}
function release(){ R.stream?.getTracks().forEach(t => t.stop()); R.stream = null; clearInterval(R.timer); }
async function record(){
  hush();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return msg("Cet appareil ne permet pas de s’enregistrer ici. Tu peux toujours écouter le modèle.");
  wipe(); const n = ++R.n; R.state = "ask"; drawRec(); msg("");
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e){ if (n !== R.n || !G.on) return; R.state = ""; drawRec(); return msg(e.name === "NotFoundError" ? "Aucun micro trouvé. Tu peux toujours écouter le modèle." : "Le micro n’est pas autorisé. Tu peux toujours écouter le modèle."); }
  if (n !== R.n || !G.on) return stream.getTracks().forEach(t => t.stop());      // parti pendant la demande
  let rec; const parts = [];
  try { rec = new MediaRecorder(stream); } catch { stream.getTracks().forEach(t => t.stop()); R.state = ""; drawRec(); return msg("L’enregistrement ne fonctionne pas sur cet appareil. Tu peux toujours écouter le modèle."); }
  R.stream = stream; R.rec = rec; R.state = "rec";
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  rec.onstop = () => {
    if (n !== R.n) return;
    release(); R.rec = null; R.state = "";
    if (parts.length) { R.url = URL.createObjectURL(new Blob(parts, { type: rec.mimeType })); msg("Écoute-toi, puis réécoute le modèle."); } else msg("Je n’ai rien entendu. Essaie encore.");
    drawRec();
  };
  rec.start(); const t0 = Date.now(); drawRec();
  R.timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), e = q("#gdTime"); if (e) e.textContent = s + " s"; if (s >= MAX) stopRec(); }, 250);
}
function stopRec(){ if (R.rec && R.rec.state !== "inactive") R.rec.stop(); release(); }
function wipe(){
  R.n++; if (R.rec && R.rec.state !== "inactive") try { R.rec.stop(); } catch {}
  release(); model?.pause(); model = null; if (R.url) URL.revokeObjectURL(R.url);
  Object.assign(R, { state: "", rec: null, url: "" }); drawRec();
}
function mine(){
  hush(); if (!R.url) return;
  model = new Audio(R.url); model.play().catch(() => msg("Impossible de relire l’enregistrement. Recommence."));
}

/* ---------- actions ---------- */
function go(i){ hush(); G.i = Math.min(G.items.length - 1, Math.max(0, i)); G.word = ""; draw(); q(".gd-in").scrollTop = 0; }
function click(e){
  const w = e.target.closest("[data-word]"), b = e.target.closest("[data-do]"), it = G.items[G.i];
  if (w){ G.word = w.dataset.word; q("#gdWord").innerHTML = wordCard(); speak(G.word, null); w.classList.add("now"); return; }
  if (!b) return;
  const s = G.sons[+b.dataset.i];
  switch (b.dataset.do){
    case "close": return close();
    case "prev": return go(G.i - 1);
    case "next": return go(G.i + 1);
    case "slow": G.slow = !G.slow; b.setAttribute("aria-pressed", G.slow); return;
    case "play": if (playing()) return hush(); return speak(it.say || it.text, ".gd-text", { role: true, words: it.say ? null : [...box.querySelectorAll(".gd-text .gd-w")] });
    case "group": return speak(b.textContent, `.gd-g[data-g="${b.dataset.i}"]`);
    case "word": return speak(G.word, ".gd-word .k");
    case "syl": case "letter": speak(b.dataset.do === "syl" ? b.dataset.s : NAMES[b.dataset.s], null); b.classList.add("now"); return;
    case "nom": speak(s.nom, null); b.classList.add("now"); return;
    case "son": speak([s.dire, s.ex].filter(Boolean).join(". "), null); b.classList.add("now"); msg(s.muet ? `Dans « ${s.ex} », on ne prononce pas le « ${s.g[0]} ».` : `Écoute le son « ${s.dire} » dans « ${s.ex} ».`); return;
    case "rec": return void record();
    case "recstop": return stopRec();
    case "mine": return mine();
    case "wipe": wipe(); return msg("Enregistrement effacé.");
  }
}
document.addEventListener("click", e => { const b = e.target.closest?.("[data-guide]"); if (b){ from = b; open(E.reader.lv, +b.dataset.guide); } });
addEventListener("hashchange", () => close(false));
addEventListener("pagehide", () => { if (G.on) wipe(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && R.state === "rec") stopRec(); });
window.eclair.guide = { open, close, syllables, groups, recorder: R };
}
