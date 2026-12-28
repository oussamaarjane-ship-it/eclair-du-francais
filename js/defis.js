/* L’Éclair du français — « Les défis de l’éclair » : 4 jeux faits avec le contenu des manuels (CP → CE6).
   En maternelle, les jeux se font avec les images des livres, sans rien à lire : js/petits.js.
   Les questions, les dialogues, les poésies et les chants viennent de data/<niveau>-activities.json. */
"use strict";
{
const { $, esc, pad3, store, getJSON, show, level } = window.eclair;
const DF = { lv: null, u: 1, acts: null, timer: 0, audio: null, token: 0 };
const DF_GAMES = [
  { id: "course", name: "La course du cartable", icon: "🎒", cls: "c1", src: "Exercices et questions du manuel",
    text: "Réponds vite : à chaque bonne réponse, le cartable vole vers l’école." },
  { id: "qui", name: "Qui a dit ça ?", icon: "💬", cls: "c2", src: "Dialogues des activités orales",
    text: "Une phrase du dialogue apparaît : retrouve le personnage qui l’a dite." },
  { id: "poesie", name: "La poésie en désordre", icon: "📜", cls: "c3", src: "Poésies et chants",
    text: "Les vers sont mélangés : touche-les dans le bon ordre." },
  { id: "mot", name: "Le mot mystère", icon: "🔤", cls: "c4", src: "Mots des dialogues",
    text: "Un mot manque dans la phrase : remets ses lettres dans l’ordre." }
];
/* maternelle : trois projets et d’autres jeux ; au primaire : six unités */
const small = () => !!level(DF.lv)?.stage, last = () => small() ? 3 : 6, part = () => small() ? "Projet" : "Unité", games = () => small() ? window.eclair.petits.games : DF_GAMES;
const dfStars = () => store.get("defis") || {};
function dfSaveStars(game, n){
  const all = dfStars(), k = `${DF.lv}-${DF.u}-${game}`;
  if ((all[k] || 0) < n){ all[k] = n; store.set("defis", all); }
  window.eclair.trace?.("defis", k);
}
const dfStarOf = (game, lv = DF.lv, u = DF.u) => game === "touche" ? (store.get(`imagier.${lv}-${u}`) ? 3 : 0) : dfStars()[`${lv}-${u}-${game}`] || 0;
const dfTotal = () => Object.values(dfStars()).reduce((a, b) => a + b, 0);
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--){ const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const starsTxt = n => `<b>${"★".repeat(n)}</b><i>${"★".repeat(3 - n)}</i>`;

/* ---------- sons et voix ---------- */
let dfCtx = null;
function dfTone(ok){
  try {
    dfCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = ok ? [660, 880, 1175] : [300, 220];
    notes.forEach((f, i) => {
      const o = dfCtx.createOscillator(), g = dfCtx.createGain(), t = dfCtx.currentTime + i * .09;
      o.type = ok ? "triangle" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
      o.connect(g).connect(dfCtx.destination); o.start(t); o.stop(t + .25);
    });
  } catch {}
}
function dfSay(text){
  if (!("speechSynthesis" in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "fr-FR"; u.rate = .85;
  const v = window.eclair.frVoice(); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function defisStop(){
  clearInterval(DF.timer); DF.token++;
  if (DF.audio){ DF.audio.pause(); DF.audio = null; }
  try { speechSynthesis.cancel(); } catch {}
}

/* ---------- contenu tiré des manuels ---------- */
const STOP = new Set("avec dans pour sont mais très aussi comme cette votre notre leur leurs quoi quand alors bien tout tous toute toutes plus moins encore voici voilà elle elles nous vous ils sommes êtes était étaient avait avaient avons avez faire fait font être avoir peux peut veux veut vais allez allons aller merci bonjour oui non quel quelle quels quelles parce pourquoi comment combien chez sans sous vers entre depuis après avant aujourd ceux celle celui cela ceci donc puis enfin même autre autres beaucoup trop petit petite jamais toujours rien personne chose choses madame monsieur maman papa dit dis dire demande répond regarde viens vient venir faut était sera serai".split(" "));
function unitActs(){ return (DF.acts || []).filter(a => a.unit === DF.u); }
function imageOf(a, panel){
  return a.panels?.[panel]?.src || a.panels?.[0]?.src || `pages/${a.level}/std/p${pad3(a.pdfPage)}.webp`;
}
function dialogueLines(){
  const out = [];
  unitActs().filter(a => a.type === "oral" && a.dialogue?.length && a.roles?.length > 1).forEach(a => {
    let panel = 0;
    a.dialogue.forEach(d => {
      if (Number.isInteger(d.panel)) panel = d.panel;
      out.push({ a, role: d.role, text: d.text, img: imageOf(a, panel) });
    });
  });
  return out;
}
function courseQuestions(){
  const qs = [];
  unitActs().filter(a => (a.type === "quiz" || a.type === "oral") && a.questions?.length).forEach(a =>
    a.questions.forEach(q => q.answer && q.other && qs.push({ ...q, page: a.printedPage, title: a.title })));
  return shuffle(qs).slice(0, 10);
}
function whoRounds(){
  const lines = dialogueLines().filter(l => l.role >= 0 && l.text.length >= 18 && l.text.length <= 150);
  return shuffle(lines).slice(0, 8);
}
function poemSets(){
  return unitActs().filter(a => a.type === "poesie" || a.type === "chant").map(a => {
    const raw = a.lines?.length ? a.lines : a.lyrics || [];
    const stanzas = []; let cur = [];
    const seen = new Set();
    raw.forEach(l => {
      const t = (l || "").trim();
      if (!t || /^\(.*\)$/.test(t)){ if (cur.length) stanzas.push(cur); cur = []; return; }
      cur.push(t);
    });
    if (cur.length) stanzas.push(cur);
    const out = [];
    stanzas.forEach(s => {
      const key = s.join("|"); if (seen.has(key)) return; seen.add(key);   // le refrain une seule fois
      for (let i = 0; i < s.length; i += 7){ const part = s.slice(i, i + 7); if (part.length >= 3) out.push(part); else if (out.length) out[out.length - 1].push(...part); }
    });
    return { a, stanzas: out.slice(0, 3) };
  }).filter(p => p.stanzas.length);
}
function mysteryRounds(){
  const [lo, hi] = { cp: [4, 6], ce1: [4, 7], ce2: [4, 8] }[DF.lv] || [5, 9];
  const used = new Set(), out = [];
  shuffle(dialogueLines().filter(l => l.text.length <= 140)).forEach(l => {
    if (out.length >= 6) return;
    const words = (l.text.match(/(?<![\p{L}’'-])[a-zàâäçéèêëîïôöùûüœ]+(?![\p{L}’'-])/gu) || [])
      .filter(w => w.length >= lo && w.length <= hi && !STOP.has(w) && !used.has(w));
    if (!words.length) return;
    const w = words.sort((x, y) => y.length - x.length)[0];
    used.add(w); out.push({ ...l, word: w });
  });
  return out;
}

/* ---------- page des défis ---------- */
async function renderDefis(h){
  defisStop();
  show("defis");
  document.body.classList.add("in-defis");
  document.querySelector('.tabs a[href="#defis"]')?.setAttribute("aria-current", "page");
  const [, lvId, u, game] = h.split("/");
  const recent = store.get("last");
  DF.lv = level(lvId)?.id || level(store.get("defisLv"))?.id || level(recent?.level)?.id || window.eclair.levels.find(l => !l.url)?.id;
  DF.u = Math.min(last(), Math.max(1, +u || store.get("defisU") || 1));
  store.set("defisLv", DF.lv); store.set("defisU", DF.u);
  const lv = level(DF.lv);
  const token = ++DF.token;
  DF.acts = small() ? [] : await getJSON(lv.activities).catch(() => []);
  DF.words = small() ? (await getJSON(`data/${DF.lv}-imagier.json`).catch(() => null))?.[DF.u]?.words || [] : null;
  if (token !== DF.token) return;
  scrollTo({ top: 0, behavior: "instant" });
  const g = games().find(x => x.id === game && !x.link);
  if (g){ document.title = g.name + " · " + lv.name + " · L’Éclair du français"; return playGame(g, lv); }
  document.title = "Les défis de l’éclair · L’Éclair du français";
  const el = $("defis");
  const lvs = window.eclair.allLevels.filter(l => !l.url);
  el.innerHTML = `<div class="df-wrap df-iles"><a class="retour" href="#" aria-label="Revenir au menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>Menu</a>
    <div class="df-hero">
      <div>
        <p class="df-kicker">⚡ Les défis de l’éclair</p>
        <h1>Tu as fini ${small() ? "le projet" : "l’unité"} ${DF.u} ?<br><em>Relève les défis !</em></h1>
        <p class="df-lead">${small() ? "Des jeux à écouter, faits avec les images de tes livres. Rien à lire !" : "Des jeux faits avec les textes, les dialogues et les poésies de ton manuel."}</p>
        <div class="df-row" role="group" aria-label="Choisir le niveau">${lvs.map(l => `<a class="df-chip${l.id === DF.lv ? " on" : ""}" href="#defis/${l.id}/${DF.u}" ${l.id === DF.lv ? 'aria-current="true"' : ""}>${esc(l.name)}</a>`).join("")}</div>
        <div class="df-row df-units" role="group" aria-label="${small() ? "Choisir le projet" : "Choisir l’unité"}">${Array.from({ length: last() }, (_, i) => i + 1).map(n => {
          const s = games().reduce((t, g) => t + dfStarOf(g.id, DF.lv, n), 0);
          return `<a class="df-unit${n === DF.u ? " on" : ""}" href="#defis/${DF.lv}/${n}" ${n === DF.u ? 'aria-current="true"' : ""}><span>${part()} ${n}${s ? `<small>★ ${s}</small>` : ""}</span></a>`;
        }).join("")}</div>
      </div>
      <div class="df-art"><img src="media/ui/cartable-aile-640.webp" alt="" width="640" height="454"><span class="df-total">⭐ ${dfTotal()} étoile${dfTotal() > 1 ? "s" : ""}</span></div>
    </div>
    <div class="df-grid">${games().map(g => {
      const s = dfStarOf(g.id);
      return `<a class="df-card ${g.cls}" href="#${g.link ? g.link(DF.lv, DF.u) : `defis/${DF.lv}/${DF.u}/${g.id}`}">
        ${s ? "" : '<span class="df-new">À jouer</span>'}
        <span class="df-ico" aria-hidden="true">${g.icon}</span><h2>${esc(g.name)}</h2><p>${esc(g.text)}</p>
        <span class="df-src">${esc(g.src)}</span>
        <span class="df-meta"><span class="df-st" aria-label="${s} étoile${s > 1 ? "s" : ""} sur 3">${starsTxt(s)}</span><span>Jouer ▸</span></span></a>`;
    }).join("")}</div>
  </div>`;
}

function gameShell(g, lv, hud){
  const el = $("defis");
  el.innerHTML = `<div class="df-wrap df-game g-${g.id}">
    <div class="df-top"><a class="df-back" href="#defis/${lv.id}/${DF.u}" aria-label="Revenir aux défis">←</a>
      <div class="df-title"><h1>${g.icon} ${esc(g.name)}</h1><small>${esc(lv.name)} · ${part()} ${DF.u}</small></div>
      <div class="df-hud" id="dfHud">${hud || ""}</div></div>
    <div id="dfStage"></div></div>`;
  return $("dfStage");
}
function empty(stage, msg){
  stage.innerHTML = `<div class="df-panel df-empty"><p>${esc(msg)}</p><a class="btn btn-gold" href="#defis/${DF.lv}/${DF.u}">Choisir un autre défi</a></div>`;
}
function finish(g, stage, score, total){
  const r = total ? score / total : 0, stars = r >= .9 ? 3 : r >= .6 ? 2 : 1;
  dfSaveStars(g.id, stars); dfTone(true);
  const msg = stars === 3 ? "Bravo, champion !" : stars === 2 ? "Très bien !" : "Continue, tu progresses !";
  stage.innerHTML = `<div class="df-panel df-end" role="status">
    <div class="df-burst" aria-hidden="true">${"⭐".repeat(stars)}</div>
    <h2>${msg}</h2><p>${score} sur ${total}</p>
    <div class="df-endbtns"><button class="btn btn-gold" type="button" id="dfAgain">↻ Rejouer</button>
    <a class="btn df-ghost" href="#defis/${DF.lv}/${DF.u}">Autres défis</a>
    ${DF.u < last() ? `<a class="btn df-ghost" href="#defis/${DF.lv}/${DF.u + 1}/${g.id}">${part()} ${DF.u + 1} ▸</a>` : ""}</div></div>`;
  $("dfAgain").onclick = () => playGame(g, level(DF.lv));
  $("dfAgain").focus();
}
function playGame(g, lv){
  defisStop();
  if (g.play) return g.play(gameShell(g, lv), DF.words, { lv, say: dfSay, tone: dfTone, finish: (score, total) => finish(g, $("dfStage"), score, total) });
  ({ course: gameCourse, qui: gameWho, poesie: gamePoem, mot: gameWord })[g.id](g, lv);
}

/* ---------- Jeu 1 : la course du cartable ---------- */
function gameCourse(g, lv){
  const qs = courseQuestions();
  const stage = gameShell(g, lv);
  if (!qs.length) return empty(stage, "Pas encore de questions pour cette unité.");
  const limit = ["cp", "ce1"].includes(lv.id) ? 25 : 20;
  let i = 0, score = 0, streak = 0;
  stage.innerHTML = `<div class="df-road" aria-hidden="true"><span class="df-house">🏠</span><div class="df-path"></div>
      ${qs.map((_, k) => `<span class="df-dot" style="--x:${(k + 1) / (qs.length + 1)}">${k + 1}</span>`).join("")}
      <img class="df-bag" src="media/ui/cartable-aile-640.webp" alt=""><span class="df-pop" id="dfPop"></span>
      <img class="df-school" src="media/ui/ecole.webp" alt=""></div>
    <div class="df-panel df-q" id="dfQ"></div>`;
  const hud = () => $("dfHud").innerHTML = `<span>⚡ Série ×${streak}</span><span>⭐ ${score}</span><span id="dfClock">⏱ ${limit}</span>`;
  const bag = stage.querySelector(".df-bag");
  function move(){ bag.style.setProperty("--x", i / (qs.length + 1)); }
  function ask(){
    const q = qs[i]; hud(); move();
    const opts = shuffle([q.answer, q.other]);
    const parts = q.text.split(/…|\.\.\./);
    const html = parts.length > 1 ? esc(parts[0]) + '<u aria-label="mot à trouver">…</u>' + esc(parts.slice(1).join("…")) : esc(q.text);
    $("dfQ").innerHTML = `<p class="df-src2">Question ${i + 1} sur ${qs.length} · ${esc(lv.name)}, page ${q.page}</p>
      <h2>${html}</h2><div class="df-ans">${opts.map(o => `<button type="button" class="df-opt">${esc(o)}</button>`).join("")}</div>
      <div class="df-timer"><i id="dfBar"></i></div>`;
    const t0 = Date.now(); let done = false;
    clearInterval(DF.timer);
    DF.timer = setInterval(() => {
      const left = limit - (Date.now() - t0) / 1000;
      $("dfBar") && ($("dfBar").style.width = Math.max(0, left / limit * 100) + "%");
      $("dfClock") && ($("dfClock").textContent = "⏱ " + Math.max(0, Math.ceil(left)));
      if (left <= 0) pick(null);
    }, 200);
    function pick(btn){
      if (done) return; done = true; clearInterval(DF.timer);
      const ok = btn && btn.textContent === q.answer;
      $("dfQ").querySelectorAll(".df-opt").forEach(b => { b.disabled = true; if (b.textContent === q.answer) b.classList.add("good"); else if (b === btn) b.classList.add("bad"); });
      dfTone(ok);
      stage.querySelectorAll(".df-dot")[i].classList.add(ok ? "ok" : "ko");
      if (ok){ score++; streak++; const p = $("dfPop"); p.textContent = streak >= 3 ? `Série ×${streak} ! ⚡` : "Bravo ! ⭐"; p.classList.remove("show"); void p.offsetWidth; p.classList.add("show"); }
      else streak = 0;
      i++; move(); hud();
      setTimeout(() => { if (!stage.isConnected) return; if (i < qs.length) return ask(); const end = document.createElement("div"); $("dfQ").replaceWith(end); finish(g, end, score, qs.length); }, ok ? 900 : 1700);
    }
    $("dfQ").querySelectorAll(".df-opt").forEach(b => b.onclick = () => pick(b));
    $("dfQ").querySelector(".df-opt").focus({ preventScroll: true });
  }
  ask();
}

/* ---------- Jeu 2 : qui a dit ça ? ---------- */
const AV_COLORS = [["#ffd9e6", "#d6336c"], ["#dbe7ff", "#2457f0"], ["#e9dcff", "#7a3fe0"], ["#d8f5e8", "#11936d"], ["#fff0cc", "#b26b00"], ["#ffe0d2", "#d9480f"]];
function gameWho(g, lv){
  const rounds = whoRounds();
  const stage = gameShell(g, lv);
  if (!rounds.length) return empty(stage, "Pas encore de dialogue pour cette unité.");
  let i = 0, score = 0;
  function ask(){
    const r = rounds[i], roles = r.a.roles;
    $("dfHud").innerHTML = `<span>${i + 1} / ${rounds.length}</span><span>⭐ ${score}</span>`;
    stage.innerHTML = `<div class="df-who">
      <figure class="df-panel df-pic"><img src="${esc(r.img)}" alt="Image du manuel, page ${r.a.printedPage}"><figcaption>« ${esc(r.a.title)} » · ${esc(lv.name)}, page ${r.a.printedPage}</figcaption></figure>
      <div><div class="df-bubble"><button type="button" class="df-play" aria-label="Écouter la phrase">🔊</button>« ${esc(r.text)} »</div>
        <h3>Qui parle ? Touche le bon personnage.</h3>
        <div class="df-people">${roles.map((n, k) => `<button type="button" class="df-person" data-k="${k}"><span class="df-av" style="background:${AV_COLORS[k % 6][0]};color:${AV_COLORS[k % 6][1]}">${esc(n.replace(/^(M\.|Mme|Le|La|L’)\s*/i, "").charAt(0).toUpperCase())}</span><b>${esc(n)}</b><em></em></button>`).join("")}</div></div></div>`;
    stage.querySelector(".df-play").onclick = () => dfSay(r.text);
    let done = false;
    stage.querySelectorAll(".df-person").forEach(b => b.onclick = () => {
      if (done) return; done = true;
      const ok = +b.dataset.k === r.role; dfTone(ok);
      stage.querySelectorAll(".df-person").forEach(p => { p.disabled = true; if (+p.dataset.k === r.role){ p.classList.add("good"); p.querySelector("em").textContent = "✓ C’est " + roles[r.role] + " !"; } else if (p === b) p.classList.add("bad"); });
      if (ok) score++;
      i++;
      setTimeout(() => { if (!stage.isConnected) return; i < rounds.length ? ask() : finish(g, stage, score, rounds.length); }, ok ? 1100 : 1900);
    });
  }
  ask();
}

/* ---------- Jeu 3 : la poésie en désordre ---------- */
function gamePoem(g, lv){
  const sets = poemSets();
  const stage = gameShell(g, lv);
  if (!sets.length) return empty(stage, "Pas encore de poésie pour cette unité.");
  let which = 0;
  function start(){
    const { a, stanzas } = sets[which];
    let s = 0, mistakes = 0, total = stanzas.reduce((t, x) => t + x.length, 0);
    function round(){
      const lines = stanzas[s]; let next = 0;
      let pool = shuffle(lines.map((t, k) => ({ t, k })));
      if (pool.every((p, k) => p.k === k)) pool = [...pool.slice(1), pool[0]];
      $("dfHud").innerHTML = `<button type="button" class="df-hudbtn" id="dfListen">🔊 Écouter</button><span>Strophe ${s + 1} / ${stanzas.length}</span>`;
      stage.innerHTML = `${sets.length > 1 ? `<div class="df-tabs" role="group" aria-label="Choisir le texte">${sets.map((p, k) => `<button type="button" data-k="${k}" ${k === which ? 'aria-pressed="true"' : 'aria-pressed="false"'}>${p.a.type === "chant" ? "🎵 Chant" : "📜 Poésie"} : ${esc(p.a.title)}</button>`).join("")}</div>` : ""}
        <div class="df-poem"><div class="df-panel df-box"><h3>${a.type === "chant" ? "🎵" : "📜"} ${esc(a.title)}</h3><small>${esc(a.author || lv.name + ", page " + a.printedPage)}</small>
          <ol class="df-slots">${lines.map((_, k) => `<li class="df-slot${k === 0 ? " drop" : ""}"><i>${k + 1}</i><span>${k === 0 ? "Touche le premier vers…" : "…"}</span></li>`).join("")}</ol></div>
        <div class="df-pool"><h3>Les vers mélangés</h3><p class="df-help">Touche le vers qui vient ensuite.</p>
          ${pool.map(p => `<button type="button" class="df-tile" data-k="${p.k}">${esc(p.t)}</button>`).join("")}
          <div class="df-poolbtns"><button type="button" class="btn df-ghost" id="dfHint">💡 Un indice</button></div></div></div>`;
      stage.querySelectorAll(".df-tabs button").forEach(b => b.onclick = () => { which = +b.dataset.k; defisStop(); start(); });
      $("dfListen").onclick = () => {
        if (a.audio){
          if (DF.audio && !DF.audio.paused){ DF.audio.pause(); return; }
          DF.audio ||= new Audio(a.audio); DF.audio.play().catch(() => dfSay(lines.join(". ")));
        } else dfSay(lines.join(". "));
      };
      const slots = stage.querySelectorAll(".df-slot");
      $("dfHint").onclick = () => { mistakes++; const t = stage.querySelector(`.df-tile[data-k="${next}"]`); t?.classList.add("hint"); setTimeout(() => t?.classList.remove("hint"), 1400); };
      stage.querySelectorAll(".df-tile").forEach(b => b.onclick = () => {
        if (+b.dataset.k !== next){ mistakes++; dfTone(false); b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); return; }
        dfTone(true);
        const sl = slots[next]; sl.className = "df-slot done"; sl.querySelector("span").textContent = lines[next];
        b.remove(); next++;
        if (slots[next]){ slots[next].classList.add("drop"); slots[next].querySelector("span").textContent = "Le vers suivant…"; }
        if (next === lines.length){
          s++;
          setTimeout(() => { if (!stage.isConnected) return; s < stanzas.length ? round() : finish(g, stage, Math.max(0, total - mistakes), total); }, 1000);
        }
      });
    }
    round();
  }
  start();
}

/* ---------- Jeu 4 : le mot mystère ---------- */
function gameWord(g, lv){
  const rounds = mysteryRounds();
  const stage = gameShell(g, lv);
  if (!rounds.length) return empty(stage, "Pas encore de mots pour cette unité.");
  let i = 0, score = 0;
  function ask(){
    const r = rounds[i], word = [...r.word];
    let letters = shuffle(word.map((c, k) => ({ c, k })));
    if (letters.map(x => x.c).join("") === r.word) letters = [...letters.slice(1), letters[0]];
    let typed = [], helped = false;
    const re = new RegExp(`(?<![\\p{L}’'-])${r.word}(?![\\p{L}’'-])`, "u");
    const sentence = esc(r.text).replace(re, '<u class="df-blank">' + "_".repeat(word.length) + "</u>");
    $("dfHud").innerHTML = `<span>${i + 1} / ${rounds.length}</span><span>⭐ ${score}</span>`;
    stage.innerHTML = `<div class="df-word">
      <figure class="df-panel df-pic"><img src="${esc(r.img)}" alt="Image du manuel, page ${r.a.printedPage}"><figcaption>${esc(lv.name)}, page ${r.a.printedPage}</figcaption></figure>
      <div class="df-wordside">
        <div class="df-sentence"><button type="button" class="df-play" aria-label="Écouter la phrase">🔊</button>${sentence}</div>
        <div class="df-slots2" aria-live="polite">${word.map(() => '<span class="df-l"></span>').join("")}</div>
        <div class="df-keys">${letters.map((x, k) => `<button type="button" class="df-key" data-k="${k}">${esc(x.c.toUpperCase())}</button>`).join("")}</div>
        <div class="df-poolbtns"><button type="button" class="btn df-ghost" id="dfErase">⌫ Effacer</button><button type="button" class="btn df-ghost" id="dfHint">💡 Une lettre</button></div>
      </div></div>`;
    stage.querySelector(".df-play").onclick = () => dfSay(r.text);
    const slots = stage.querySelectorAll(".df-l"), keys = stage.querySelectorAll(".df-key");
    function paint(){ slots.forEach((s, k) => { s.textContent = typed[k] != null ? letters[typed[k]].c.toUpperCase() : ""; s.classList.toggle("f", typed[k] != null); }); keys.forEach((b, k) => b.disabled = typed.includes(k)); }
    function check(){
      if (typed.length < word.length) return;
      const got = typed.map(k => letters[k].c).join("");
      if (got === r.word){
        dfTone(true); if (!helped) score++;
        slots.forEach(s => s.classList.add("ok"));
        stage.querySelector(".df-blank").textContent = r.word; stage.querySelector(".df-blank").classList.add("ok");
        i++;
        setTimeout(() => { if (!stage.isConnected) return; i < rounds.length ? ask() : finish(g, stage, score, rounds.length); }, 1300);
      } else {
        dfTone(false); const box = stage.querySelector(".df-slots2"); box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
        setTimeout(() => { typed = []; paint(); }, 600);
      }
    }
    keys.forEach(b => b.onclick = () => { if (typed.length < word.length){ typed.push(+b.dataset.k); paint(); check(); } });
    $("dfErase").onclick = () => { typed.pop(); paint(); };
    $("dfHint").onclick = () => {
      helped = true;
      /* garde le début juste, puis place la lettre suivante */
      let ok = 0; while (ok < typed.length && letters[typed[ok]].c === word[ok]) ok++;
      typed = typed.slice(0, ok);
      if (ok < word.length){ const k = letters.findIndex((x, n) => x.c === word[ok] && !typed.includes(n)); typed.push(k); }
      paint(); check();
    };
    paint();
  }
  ask();
}

window.renderDefis = renderDefis;
window.defisStop = defisStop;
window.eclairDefis = { DF, courseQuestions, whoRounds, poemSets, mysteryRounds };
}
