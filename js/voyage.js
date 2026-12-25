/* L’Éclair du français — « Le voyage du cartable volant »
   Une carte de 6 escales (une par unité), le jeu « Lettres magiques », l’album d’autocollants
   et le diplôme de fin d’unité. Les mots de chaque unité sont dans data/voyage.json.
   La progression reste sur l’appareil (localStorage). */
"use strict";
{
const { $, esc, store, getJSON, show, level } = window.eclair;
const VY = { lv: null, data: null, token: 0, timer: 0 };
const ROUND = 5, OPEN_AT = 5;                      // 5 mots par partie ; l’escale suivante s’ouvre après 5 autocollants
const REWARDS = ["⭐", "🎀", "🌈", "🪽", "👑", "🚀"];  // ce que le cartable gagne à chaque diplôme
const POS = [[10, 68], [32, 50], [52, 68], [71, 40], [89, 54], [80, 12]];   // escales sur la carte (en %)

/* ---------- progression ---------- */
const prog = () => store.get("voyage") || {};
const stickersOf = (lv, u) => prog()[`${lv}-${u}`] || {};          // { mot: 1 (normal) | 2 (doré) }
function saveSticker(lv, u, w, gold){
  const all = prog(), k = `${lv}-${u}`, cur = all[k] || {};
  if ((cur[w] || 0) < (gold ? 2 : 1)) cur[w] = gold ? 2 : 1;
  all[k] = cur; store.set("voyage", all); window.eclair.trace?.("voyage", k);
}
const countOf = (lv, u) => Object.keys(stickersOf(lv, u)).length;
const starsOf = (lv, u) => { const c = countOf(lv, u); return c >= 10 ? 3 : c >= 6 ? 2 : c >= 3 ? 1 : 0; };
const teacher = () => !!store.get("voyageOpen");
const isOpen = (lv, u) => teacher() || u === 1 || countOf(lv, u - 1) >= OPEN_AT;
const diplomas = lv => [1, 2, 3, 4, 5, 6].filter(u => countOf(lv, u) >= 10).length;
const current = lv => { for (let u = 1; u <= 6; u++) if (countOf(lv, u) < 10 && isOpen(lv, u)) return u; return 6; };
const starRow = n => `<b>${"★".repeat(n)}</b><i>${"★".repeat(3 - n)}</i>`;
const label = x => x.a + x.w;
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--){ const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- sons et voix ---------- */
let ctx = null;
function tone(ok){
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    (ok ? [660, 880, 1175] : [300, 220]).forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .09;
      o.type = ok ? "triangle" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .25);
    });
  } catch {}
}
function say(text){
  if (!("speechSynthesis" in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "fr-FR"; u.rate = .8;
  const v = window.eclair.frVoice(); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function voyageStop(){
  VY.token++; clearTimeout(VY.timer);
  try { speechSynthesis.cancel(); } catch {}
}

/* ---------- routeur : #voyage, #voyage/cp, #voyage/cp/3, #voyage/cp/album/2, #voyage/cp/diplome/2 ---------- */
async function renderVoyage(h){
  voyageStop();
  show("voyage");
  document.body.classList.add("in-voyage");
  document.querySelector('.tabs a[href="#voyage"]')?.setAttribute("aria-current", "page");
  const [, lvId, a, b] = h.split("/");
  const last = store.get("last");
  VY.lv = level(lvId)?.id || level(store.get("voyageLv"))?.id || level(last?.level)?.id || window.eclair.levels.find(l => !l.url)?.id;
  store.set("voyageLv", VY.lv);
  const token = VY.token;
  VY.data ||= await getJSON("data/voyage.json").catch(() => null);
  if (token !== VY.token) return;
  scrollTo({ top: 0, behavior: "instant" });
  const lv = level(VY.lv), units = VY.data?.[VY.lv];
  if (!units){ $("voyage").innerHTML = `<div class="vy-wrap"><p class="vy-panel">Le voyage arrive bientôt pour ce niveau.</p></div>`; return; }
  if (a === "album") return renderAlbum(lv, units, +b || current(lv.id));
  if (a === "diplome") return renderDiploma(lv, units, Math.min(6, Math.max(1, +b || 1)));
  const u = +a;
  if (u >= 1 && u <= 6){
    if (!isOpen(lv.id, u)) return location.replace(`#voyage/${lv.id}`);
    return playWords(lv, units[u - 1]);
  }
  renderMap(lv, units);
}

function levelChips(lv, path = ""){
  return `<div class="vy-lvs" role="group" aria-label="Choisir le niveau">${window.eclair.levels.filter(l => !l.url && VY.data?.[l.id]).map(l =>
    `<a href="#voyage/${l.id}${path}" class="${l.id === lv.id ? "on" : ""}" ${l.id === lv.id ? 'aria-current="true"' : ""}>${esc(l.name)}</a>`).join("")}</div>`;
}
function stats(lv){
  const st = [1, 2, 3, 4, 5, 6].reduce((t, u) => t + starsOf(lv.id, u), 0);
  const sk = [1, 2, 3, 4, 5, 6].reduce((t, u) => t + countOf(lv.id, u), 0);
  const d = diplomas(lv.id);
  return `<div class="vy-stats"><span>⭐ ${st} étoile${st > 1 ? "s" : ""}</span><a href="#voyage/${lv.id}/album">🎟️ ${sk} / 60 autocollants</a><span>🎓 ${d} diplôme${d > 1 ? "s" : ""}</span></div>`;
}

/* ---------- la carte du voyage ---------- */
function renderMap(lv, units){
  document.title = "Le voyage du cartable volant · " + lv.name + " · L’Éclair du français";
  const cur = current(lv.id), cu = units[cur - 1], d = diplomas(lv.id);
  const done = countOf(lv.id, cur);
  const msg = d === 6 ? "Bravo ! Tu as terminé tout le voyage. Ton cartable est le roi du ciel 👑"
    : done ? `On continue l’escale « ${cu.title} » ! Encore ${10 - done} autocollant${10 - done > 1 ? "s" : ""} pour ton diplôme ${cu.icon}`
    : cur === 1 ? `Bonjour ! Je suis le cartable volant. On part en voyage ? Première escale : « ${cu.title} » ${cu.icon}`
    : `Allez, on s’envole vers l’escale « ${cu.title} » ! Gagne les autocollants de l’unité ${cur} ${cu.icon}`;
  const [cx, cy] = POS[cur - 1];
  const path = "M" + POS.map(([x, y]) => `${x * 12} ${y * 6}`).join(" L");
  $("voyage").innerHTML = `<div class="vy-sky"><div class="vy-wrap">
    <div class="vy-hd">
      <div><p class="vy-kick">🎒 Le voyage du cartable volant</p><h1>${esc(lv.name)} : 6 escales, 60 autocollants</h1>${levelChips(lv)}</div>
      ${stats(lv)}
    </div>
    <div class="vy-talk"><p class="vy-bubble">${esc(msg)}</p>
      <a class="vy-go" href="#voyage/${lv.id}/${cur}">▶ ${done || cur > 1 ? "Continuer le voyage" : "Commencer le voyage"}</a>
      <a class="vy-ghost" href="#voyage/${lv.id}/album/${cur}">📒 Mon album</a></div>
    <div class="vy-map">
      <i class="vy-cloud" style="left:6%;top:6%;width:120px;height:38px"></i><i class="vy-cloud" style="left:44%;top:10%;width:160px;height:46px"></i><i class="vy-cloud" style="left:60%;top:86%;width:110px;height:34px"></i>
      <svg class="vy-path" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>
      <ol class="vy-stops">${units.map((x, i) => {
        const u = i + 1, open = isOpen(lv.id, u), c = countOf(lv.id, u);
        const cls = c >= 10 ? "done" : u === cur ? "cur" : open ? "open" : "lock";
        const inner = `<span class="vy-b">${x.icon}${c >= 10 ? '<em class="vy-medal">🎓</em>' : ""}</span><b>Unité ${u}</b><small>${esc(x.title)}</small>
          <span class="vy-st">${open ? starRow(starsOf(lv.id, u)) : "🔒"}</span>${open ? `<span class="vy-n">${c}/10</span>` : ""}`;
        return `<li class="vy-stop ${cls}" style="--x:${POS[i][0]}%;--y:${POS[i][1]}%">${open
          ? `<a href="#voyage/${lv.id}/${u}" aria-label="Unité ${u}, ${esc(x.title)} : ${c} autocollants sur 10">${inner}</a>`
          : `<span aria-label="Unité ${u}, ${esc(x.title)} : fermée. Gagne ${OPEN_AT} autocollants à l’unité ${u - 1}.">${inner}</span>`}
          ${c >= 10 ? `<a class="vy-dlink" href="#voyage/${lv.id}/diplome/${u}">Mon diplôme</a>` : ""}</li>`;
      }).join("")}</ol>
      <div class="vy-cart" style="--x:${cx}%;--y:${cy}%;--dx:${cx < 25 ? "45%" : "-145%"}" aria-hidden="true"><img src="media/ui/cartable-aile-640.webp" alt="" width="640" height="454">${d ? `<span class="vy-rw">${REWARDS.slice(0, d).join("")}</span>` : ""}</div>
    </div>
    <div class="vy-foot">
      <p>${d ? `🎁 Ton cartable a gagné : ${REWARDS.slice(0, d).join(" ")}` : "🎁 À chaque diplôme, ton cartable gagne un cadeau."}</p>
      <label class="vy-teach"><input type="checkbox" id="vyTeach" ${teacher() ? "checked" : ""}> Mode enseignant : ouvrir toutes les escales</label>
    </div>
  </div></div>`;
  $("vyTeach").onchange = e => { store.set("voyageOpen", e.target.checked); renderMap(lv, units); };
}

/* ---------- le jeu « Lettres magiques » ---------- */
function playWords(lv, unit){
  document.title = "Lettres magiques · " + lv.name + " · L’Éclair du français";
  const have = stickersOf(lv.id, unit.n);
  // d’abord les mots pas encore gagnés, puis ceux à rendre dorés
  const fresh = shuffle(unit.words.filter(x => !have[x.w])), silver = shuffle(unit.words.filter(x => have[x.w] === 1)), gold = shuffle(unit.words.filter(x => have[x.w] === 2));
  const words = [...fresh, ...silver, ...gold].slice(0, ROUND);
  const decoys = { cp: 0, ce1: 1, ce2: 1, cm1: 2, cm2: 2, ce6: 2 }[lv.id] ?? 1;
  const model = ["cp", "ce1"].includes(lv.id);
  const won = [];
  let i = 0, score = 0;
  const token = VY.token;
  $("voyage").innerHTML = `<div class="vy-game"><div class="vy-wrap">
    <div class="vy-bar"><a class="vy-back" href="#voyage/${lv.id}" aria-label="Revenir à la carte">←</a>
      <div class="vy-ttl"><h1>✨ Lettres magiques</h1><small id="vyWhere"></small></div>
      <div class="vy-prog" aria-hidden="true">${words.map(() => "<i></i>").join("")}</div>
      <span class="vy-score" id="vyScore">⭐ 0</span></div>
    <div class="vy-stage" id="vyStage"></div></div></div>`;
  const stage = $("vyStage"), bars = [...document.querySelectorAll(".vy-prog i")];

  function ask(){
    if (token !== VY.token) return;
    if (i >= words.length) return end();
    const x = words[i], target = [...x.w];
    bars.forEach((b, k) => b.className = k < i ? "d" : k === i ? "c" : "");
    $("vyWhere").textContent = `${lv.name} · Unité ${unit.n} · ${unit.title} · Mot ${i + 1} sur ${words.length}`;
    const pool = [...target];
    const abc = "aeioulrstnmcpb";
    for (let k = 0; k < decoys; k++) pool.push(abc[Math.random() * abc.length | 0]);
    const tiles = shuffle(pool.map((c, k) => ({ c, k })));
    let typed = [], errors = 0, helped = false, locked = false;
    stage.innerHTML = `<div class="vy-card"><div class="vy-pic"><span class="vy-emo" aria-hidden="true">${x.e}</span><span>Qu’est-ce que c’est ?</span></div>
        <button class="vy-snd" id="vySnd" type="button" aria-label="Écouter le mot">🔊</button></div>
      <div class="vy-play">
        <p class="vy-art">${esc(x.a.trim() || "")}${model ? ` <span class="vy-model" aria-label="Modèle : ${esc(x.w)}">${esc(x.w)}</span>` : ""}</p>
        <div class="vy-slots" id="vySlots" aria-live="polite">${target.map(() => `<button class="vy-slot" type="button" aria-label="Case vide"></button>`).join("")}</div>
        <p class="vy-help">Touche les lettres dans l’ordre pour écrire le mot. Touche une case pour enlever sa lettre.</p>
        <div class="vy-tiles" id="vyTiles">${tiles.map((t, k) => `<button class="vy-tile" type="button" style="--r:${(k % 2 ? 1 : -1) * (2 + k * 37 % 6)}deg">${esc(t.c)}</button>`).join("")}</div>
        <div class="vy-tools"><button class="vy-ghost" id="vyHint" type="button">💡 Une lettre</button><button class="vy-ghost" id="vyShow" type="button">👀 Voir le mot</button></div>
        <p class="vy-tip" id="vyTip" role="status"></p>
      </div>`;
    const slots = [...stage.querySelectorAll(".vy-slot")], keys = [...stage.querySelectorAll(".vy-tile")];
    const tip = $("vyTip");
    $("vySnd").onclick = () => say(label(x));
    setTimeout(() => token === VY.token && say(label(x)), 350);
    function paint(){
      slots.forEach((s, k) => {
        const t = typed[k];
        s.textContent = t != null ? tiles[t].c : "";
        s.classList.toggle("f", t != null);
        s.setAttribute("aria-label", t != null ? `Lettre ${tiles[t].c}` : "Case vide");
      });
      keys.forEach((b, k) => b.disabled = typed.includes(k));
    }
    function check(){
      if (typed.length < target.length || typed.includes(undefined)) return;
      const ok = typed.every((t, k) => tiles[t].c.toLowerCase() === target[k].toLowerCase());
      if (ok){
        locked = true;
        const isGold = !errors && !helped;
        saveSticker(lv.id, unit.n, x.w, isGold);
        won.push({ ...x, gold: isGold });
        score += isGold ? 2 : 1;
        $("vyScore").textContent = "⭐ " + score;
        tone(true); say(label(x));
        slots.forEach(s => s.classList.add("ok"));
        stage.querySelector(".vy-play").insertAdjacentHTML("beforeend", `<span class="vy-spark" aria-hidden="true">✨</span><span class="vy-spark s2" aria-hidden="true">✨</span><span class="vy-spark s3" aria-hidden="true">⭐</span>`);
        tip.innerHTML = `Bravo ! Tu gagnes l’autocollant « ${esc(label(x))} » ${isGold ? "<b>doré</b> " : ""}🎟️`;
        VY.timer = setTimeout(() => { i++; ask(); }, 1900);
      } else {
        errors++; tone(false);
        tip.textContent = "Presque ! Les lettres en rouge ne sont pas à leur place.";
        slots.forEach((s, k) => { if (tiles[typed[k]].c.toLowerCase() !== target[k].toLowerCase()) s.classList.add("ko"); });
        locked = true;
        VY.timer = setTimeout(() => {
          typed = typed.map((t, k) => tiles[t].c.toLowerCase() === target[k].toLowerCase() ? t : undefined);
          while (typed.length && typed[typed.length - 1] === undefined) typed.pop();
          slots.forEach(s => s.classList.remove("ko")); locked = false; paint();
        }, 900);
      }
    }
    keys.forEach((b, k) => b.onclick = () => {
      if (locked) return;
      const free = typed.indexOf(undefined);
      if (free >= 0) typed[free] = k; else if (typed.length < target.length) typed.push(k);
      tip.textContent = ""; paint(); check();
    });
    slots.forEach((s, k) => s.onclick = () => {
      if (locked || typed[k] == null) return;
      typed[k] = undefined;
      while (typed.length && typed[typed.length - 1] === undefined) typed.pop();
      paint();
    });
    $("vyHint").onclick = () => {
      if (locked) return;
      helped = true;
      const pos = target.findIndex((c, k) => typed[k] == null || tiles[typed[k]].c.toLowerCase() !== c.toLowerCase());
      if (pos < 0) return;
      if (typed[pos] != null) typed[pos] = undefined;
      const k = tiles.findIndex((t, n) => t.c.toLowerCase() === target[pos].toLowerCase() && !typed.includes(n));
      if (k < 0) return;
      while (typed.length < pos) typed.push(undefined);
      typed[pos] = k; paint(); check();
    };
    $("vyShow").onclick = () => {
      helped = true;
      tip.innerHTML = `Le mot est : <b>${esc(x.w)}</b>`;
      say(label(x));
      clearTimeout(VY.timer);
      VY.timer = setTimeout(() => { if (!locked) tip.textContent = ""; }, 2600);
    };
    paint();
  }

  function end(){
    bars.forEach(b => b.className = "d");
    const c = countOf(lv.id, unit.n), full = c >= 10, st = starsOf(lv.id, unit.n);
    const nextOpen = unit.n < 6 && isOpen(lv.id, unit.n + 1);
    tone(true);
    stage.innerHTML = `<div class="vy-end" role="status">
      <h2>${full ? "🎓 Escale réussie !" : "Bravo !"}</h2>
      <p>Tu as gagné ${won.length} autocollant${won.length > 1 ? "s" : ""} · ${c} / 10 pour l’unité ${unit.n}</p>
      <div class="vy-won">${won.map((x, k) => `<span class="vy-sk${x.gold ? " gold" : ""}" style="--d:${k * .12}s"><em>${x.e}</em><b>${esc(label(x))}</b></span>`).join("")}</div>
      <p class="vy-st big">${starRow(st)}</p>
      <div class="vy-endbtns">
        ${full ? `<a class="vy-go" href="#voyage/${lv.id}/diplome/${unit.n}">🎓 Mon diplôme</a>` : `<button class="vy-go" type="button" id="vyAgain">▶ Encore 5 mots</button>`}
        <a class="vy-ghost" href="#voyage/${lv.id}/album/${unit.n}">📒 Mon album</a>
        ${nextOpen ? `<a class="vy-ghost" href="#voyage/${lv.id}/${unit.n + 1}">Unité ${unit.n + 1} ▸</a>` : ""}
        <a class="vy-ghost" href="#voyage/${lv.id}">🗺️ La carte</a>
      </div></div>`;
    $("vyAgain")?.addEventListener("click", () => playWords(lv, unit));
    stage.querySelector(".vy-go")?.focus();
  }
  ask();
}

/* ---------- l’album d’autocollants ---------- */
function renderAlbum(lv, units, u){
  u = Math.min(6, Math.max(1, u));
  document.title = "Mon album d’autocollants · " + lv.name + " · L’Éclair du français";
  const unit = units[u - 1], have = stickersOf(lv.id, u), c = countOf(lv.id, u);
  $("voyage").innerHTML = `<div class="vy-paper"><div class="vy-wrap">
    <div class="vy-bar light"><a class="vy-back" href="#voyage/${lv.id}" aria-label="Revenir à la carte">←</a>
      <div class="vy-ttl"><h1>📒 Mon album d’autocollants</h1><small>${esc(lv.name)}</small></div>${stats(lv)}</div>
    ${levelChips(lv, "/album/" + u)}
    <div class="vy-album">
      <div class="vy-ah"><h2>Unité ${u} · ${esc(unit.title)} ${unit.icon}</h2><span>${c} / 10${c >= 10 ? " · Unité complète !" : ""}</span></div>
      <div class="vy-utabs" role="group" aria-label="Unités">${units.map((x, k) => `<a href="#voyage/${lv.id}/album/${k + 1}" class="${k + 1 === u ? "on" : ""}" ${k + 1 === u ? 'aria-current="true"' : ""}>Unité ${k + 1} <small>${countOf(lv.id, k + 1)}/10</small></a>`).join("")}</div>
      <div class="vy-grid">${unit.words.map((x, k) => {
        const g = have[x.w];
        return g ? `<button class="vy-sk${g === 2 ? " gold" : ""}" type="button" data-say="${esc(label(x))}" style="--r:${(k % 2 ? 1 : -1) * (1 + k % 3)}deg"><em>${x.e}</em><b>${esc(label(x))}</b></button>`
          : `<span class="vy-sk e" style="--r:${(k % 2 ? 1 : -1) * (1 + k % 3)}deg"><em>${x.e}</em><b>???</b></span>`;
      }).join("")}</div>
      <p class="vy-legend"><b>★</b> Autocollant doré : mot écrit sans erreur et sans aide.</p>
      <div class="vy-endbtns">
        ${isOpen(lv.id, u) ? `<a class="vy-go" href="#voyage/${lv.id}/${u}">✨ ${c >= 10 ? "Rejouer pour les autocollants dorés" : "Gagner des autocollants"}</a>` : `<span class="vy-lock">🔒 Gagne ${OPEN_AT} autocollants à l’unité ${u - 1} pour ouvrir cette escale.</span>`}
        ${c >= 10 ? `<a class="vy-ghost" href="#voyage/${lv.id}/diplome/${u}">🎓 Mon diplôme</a>` : ""}
      </div>
    </div></div></div>`;
  $("voyage").querySelectorAll("[data-say]").forEach(b => b.onclick = () => say(b.dataset.say));
}

/* ---------- le diplôme de fin d’unité ---------- */
function renderDiploma(lv, units, u){
  const unit = units[u - 1], c = countOf(lv.id, u);
  document.title = "Diplôme · Unité " + u + " · " + lv.name + " · L’Éclair du français";
  if (c < 10){
    $("voyage").innerHTML = `<div class="vy-paper"><div class="vy-wrap"><div class="vy-album vy-center">
      <h2>🎓 Le diplôme de l’unité ${u}</h2><p>Gagne les 10 autocollants de l’unité ${u} (${esc(unit.title)}) pour recevoir ton diplôme. Tu en as ${c}.</p>
      <div class="vy-endbtns">${isOpen(lv.id, u) ? `<a class="vy-go" href="#voyage/${lv.id}/${u}">✨ Jouer</a>` : ""}<a class="vy-ghost" href="#voyage/${lv.id}">🗺️ La carte</a></div></div></div></div>`;
    return;
  }
  const name = store.get("voyageName") || "";
  const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const rw = REWARDS[Math.min(5, diplomas(lv.id) - 1)];
  $("voyage").innerHTML = `<div class="vy-paper"><div class="vy-wrap vy-dwrap">
    <div class="vy-bar light vy-noprint"><a class="vy-back" href="#voyage/${lv.id}" aria-label="Revenir à la carte">←</a>
      <div class="vy-ttl"><h1>🎓 Mon diplôme</h1><small>${esc(lv.name)} · Unité ${u}</small></div></div>
    <div class="vy-dgrid">
      <div class="vy-dip"><div class="vy-inner">
        <small>L’ÉCLAIR DU FRANÇAIS</small><h2>Diplôme</h2>
        <p>de fin de l’unité ${u} · ${esc(unit.title)}<br>décerné à</p>
        <div class="vy-nm" id="vyNm">${esc(name) || "&nbsp;"}</div>
        <p>pour avoir écouté, lu et écrit les 10 mots de l’unité ${u}. Bravo, champion·ne !</p>
        <div class="vy-row">${unit.words.map(x => `<span title="${esc(label(x))}">${x.e}</span>`).join("")}</div>
        <div class="vy-row big">${"⭐".repeat(starsOf(lv.id, u))}</div>
        <div class="vy-seal"><img src="media/ui/cartable-aile-640.webp" alt="" width="640" height="454"><span>${esc(lv.name)} · ${esc(date)}<br>Signé : le cartable volant</span><div class="vy-m" aria-hidden="true">🎓</div></div>
      </div></div>
      <div class="vy-side vy-noprint">
        <label class="vy-name">Ton prénom<input id="vyName" type="text" maxlength="30" autocomplete="given-name" value="${esc(name)}" placeholder="Écris ton prénom"></label>
        <div class="vy-btns"><button class="vy-go" type="button" id="vyPrint">🖨️ Imprimer</button><button class="vy-wa" type="button" id="vyShare">📲 Envoyer aux parents</button></div>
        <p class="vy-gift">🎁 Nouveau cadeau pour ton cartable : ${rw}</p>
        <div class="vy-endbtns">${u < 6 ? `<a class="vy-ghost" href="#voyage/${lv.id}/${u + 1}">Escale suivante : unité ${u + 1} ▸</a>` : ""}<a class="vy-ghost" href="#voyage/${lv.id}/album/${u}">📒 Mon album</a></div>
      </div>
    </div></div></div>`;
  const input = $("vyName");
  input.oninput = () => { store.set("voyageName", input.value.trim()); $("vyNm").innerHTML = esc(input.value.trim()) || "&nbsp;"; };
  $("vyPrint").onclick = () => print();
  $("vyShare").onclick = async () => {
    const who = input.value.trim() || "Mon enfant";
    const text = `🎓 ${who} a obtenu le diplôme de l’unité ${u} (${unit.title}) du manuel ${lv.name} sur L’Éclair du français ! ⭐`;
    const url = location.origin + location.pathname;
    if (navigator.share){ try { await navigator.share({ title: "Diplôme · L’Éclair du français", text, url }); return; } catch (e){ if (e?.name === "AbortError") return; } }
    open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
  };
  if (!name) input.focus({ preventScroll: true });
}

window.renderVoyage = renderVoyage;
window.voyageStop = voyageStop;
}
