/* L’Éclair du français — « Espace Parents » : ce que l’enfant a ouvert, terminé et réussi sur cet appareil.
   Rien n’est envoyé. Les scores existent seulement depuis l’ajout de ce suivi : on n’en invente pas pour avant.
   Clés : eclair.done.<activité> (terminée), eclair.essais (scores mesurés), eclair.dernier (dernière activité), eclair.defis, eclair.voyage. */
"use strict";
{
const E = window.eclair;
const { $, esc, pad3, store, getJSON, level } = E;
const KIND = { oral: "Dialogue", quiz: "Exercice", exercice: "Exercice" };
const GAMES = { course: "La course du cartable", qui: "Qui a dit ça ?", poesie: "La poésie en désordre", mot: "Le mot mystère", paires: "Les paires", ouinon: "Oui ou non ?", train: "Le petit train" };
const asks = a => a.type === "quiz" || a.type === "exercice" || a.type === "oral" && a.questions?.length;     // ce qui peut se réussir
let box = null, from = null, lv = "cp", undo = null, pending = null;

/* appelé par les activités, les Défis et le Voyage à la fin d’un essai individuel ; jamais par la classe interactive */
E.trace = (kind, id, ok, total) => {
  const at = new Date().toISOString();
  if (kind === "activite" && total){ const all = store.get("essais") || {}, x = all[id] || { n: 0, best: 0 }; all[id] = { n: x.n + 1, last: ok, best: Math.max(x.best, ok), total, at }; store.set("essais", all); }
  store.set("dernier", { kind, id, at });
};
const keys = () => { const o = []; try { for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); } catch {} return o; };
const doneIds = () => keys().filter(k => k.startsWith("eclair.done.") && localStorage.getItem(k) === "true").map(k => k.slice(12));
const when = at => { const d = new Date(at); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
const s = (n, w) => `${n} ${w.split(" ").map(x => n > 1 ? x + "s" : x).join(" ")}`;

/* ---------- lecture des résultats ---------- */
async function report(){
  const acts = await getJSON(level(lv).activities), toc = await getJSON(level(lv).toc), pool = acts.filter(asks), done = new Set(doneIds()), tries = store.get("essais") || {};
  const mine = pool.filter(a => done.has(a.id)), scored = pool.filter(a => tries[a.id]), good = scored.reduce((t, a) => t + tries[a.id].last, 0), total = scored.reduce((t, a) => t + tries[a.id].total, 0);
  const stars = Object.entries(store.get("defis") || {}).filter(([k]) => k.startsWith(lv + "-")), stickers = Object.entries(store.get("voyage") || {}).filter(([k]) => k.startsWith(lv + "-"));
  /* révision : d’abord l’exercice le moins réussi, sinon la suite de l’unité en cours */
  const weak = scored.filter(a => tries[a.id].last < tries[a.id].total).sort((a, b) => tries[a.id].last / tries[a.id].total - tries[b.id].last / tries[b.id].total || tries[a.id].at.localeCompare(tries[b.id].at))[0];
  const pos = +store.get("pos." + lv) || 0, next = pool.find(a => !done.has(a.id) && a.pdfPage >= pos) || pool.find(a => !done.has(a.id));
  return { pool, mine, scored, good, total, weak, next: mine.length || pos > 1 ? next : null, pos: pos > 1 ? pos : 0, toc, tries,
    stars: stars.reduce((t, [, n]) => t + n, 0), games: stars.length, stickers: stickers.reduce((t, [, o]) => t + Object.keys(o).length, 0), gold: stickers.reduce((t, [, o]) => t + Object.values(o).filter(x => x === 2).length, 0) };
}
async function lastOne(){
  const d = store.get("dernier"); if (!d) return null;
  const id = d.id.split("-")[0], l = level(id); if (!l) return null;
  if (d.kind === "activite"){ const a = (await getJSON(l.activities)).find(x => x.id === d.id), t = (store.get("essais") || {})[d.id]; return a && { at: d.at, text: `${KIND[a.type]} « ${a.title} »`, sub: `${l.name}, unité ${a.unit}${t ? ` · ${t.last} sur ${t.total} du premier coup` : ""}`, href: "#" + a.id }; }
  const [, u, g] = d.id.split("-"), part = l.stage ? "projet" : "unité"; return { at: d.at, text: d.kind === "defis" ? `Défi « ${GAMES[g] || "de l’éclair"} »` : "Le voyage du cartable volant", sub: `${l.name}, ${part} ${u}`, href: d.kind === "defis" ? "#defis" : `#voyage/${id}/${u}` };
}
function together(){
  try { const d = JSON.parse(localStorage.getItem("eclair.classe")); const n = Object.values(d?.fix || {}).filter(x => x.pick).length; return n; } catch { return 0; }
}

/* ---------- écran ---------- */
async function open(id){
  close(); from = document.activeElement; const last = store.get("dernier")?.id.split("-")[0] || store.get("last")?.level;
  lv = level(id)?.id || level(last)?.id || "cp"; undo = pending = null;
  box = document.createElement("div"); box.id = "parents"; box.className = "ec-win";
  box.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="epT" tabindex="-1"><button type="button" class="ec-x" data-ep="close" aria-label="Fermer">✕</button><h2 id="epT">Espace Parents</h2><div id="epBody"></div>
    <div class="ep-save"><button type="button" class="ec-btn" data-ep="export">Sauvegarder les résultats</button><button type="button" class="ec-btn" data-ep="import">Reprendre une sauvegarde</button><input type="file" id="epFile" accept=".json,application/json" hidden></div><div id="epMsg" role="status"></div>
    <p class="hl-note">Le suivi reste sur cet appareil et dans ce navigateur. Rien n’est envoyé. Si plusieurs enfants utilisent l’appareil, leurs résultats se mélangent.</p></div>`;
  document.body.append(box); box.addEventListener("click", click); box.addEventListener("keydown", key); $("epFile").addEventListener("change", pick);
  box.firstElementChild.focus({ preventScroll: true }); await draw();
}
function close(){ if (!box) return; box.remove(); box = null; if (from?.isConnected) from.focus({ preventScroll: true }); }
function key(e){
  if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); return close(); }
  if (e.key !== "Tab") return;
  const l = [...box.querySelectorAll("button:enabled,a[href]")], i = l.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === l.length - 1){ e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
}
async function draw(){
  const [r, last] = await Promise.all([report(), lastOne()]); if (!box) return;
  const small = level(lv).stage === "maternelle", wins = [1, 2, 3].filter(k => store.get(`imagier.${lv}-${k}`)), won = wins.length, todo = [1, 2, 3].find(k => !wins.includes(k)) || 1;
  const notes = Object.entries(store.get("bilans") || {}).filter(([k]) => k.startsWith(lv + "-")).sort();
  const L = level(lv), go = a => `<a class="ec-btn gold" href="#${esc(a.id)}">Ouvrir</a>`, n = together(), page = r.pos ? E.printedOf(r.toc, r.pos) : 0;
  $("epBody").innerHTML = `<section class="ep-last"><h3>Dernière activité</h3>${last ? `<div><p><b>${esc(last.text)}</b><br>${esc(last.sub)}${when(last.at) ? " · " + when(last.at) : ""}</p><a class="ec-btn" href="${esc(last.href)}">Revoir</a></div>` : "<p>Pas encore de résultat.</p>"}</section>
    <div class="ec-tabs" role="group" aria-label="Niveau">${E.allLevels.map(l => `<button type="button" data-lv="${l.id}" aria-pressed="${l.id === lv}">${esc(l.name)}</button>`).join("")}</div>
    <dl class="ep-rows">${small ? `
      <div><dt>Imagiers gagnés</dt><dd><b>${won}</b> sur 3<progress max="3" value="${won}" aria-label="Imagiers gagnés"></progress></dd></div>` : `
      <div><dt>Activités terminées</dt><dd><b>${r.mine.length}</b> sur ${r.pool.length}<progress max="${r.pool.length}" value="${r.mine.length}" aria-label="Activités terminées"></progress></dd></div>
      <div><dt>Réussies du premier coup</dt><dd>${r.scored.length ? `<b>${r.good}</b> ${r.good > 1 ? "réponses" : "réponse"} sur ${r.total}, dans ${s(r.scored.length, "activité")}` : "Pas encore de résultat"}${r.mine.length > r.scored.length ? `<small>${s(r.mine.length - r.scored.length, "activité")} sans score, ${r.mine.length - r.scored.length > 1 ? "terminées" : "terminée"} avant ce suivi.</small>` : ""}</dd></div>
      <div><dt>Bilans</dt><dd>${notes.length ? notes.map(([k, x]) => `Unité ${k.slice(-1)} : <b>${x.last}</b> sur ${x.total}`).join("<br>") : "Pas encore de résultat"}</dd></div>`}
      <div><dt>Défis</dt><dd>${r.games ? `<b>${r.stars}</b> ${r.stars > 1 ? "étoiles" : "étoile"} dans ${s(r.games, "défi")}` : "Pas encore de résultat"}</dd></div>
      <div><dt>Voyage</dt><dd>${r.stickers ? `<b>${r.stickers}</b> ${r.stickers > 1 ? (small ? "images reconnues" : "mots écrits") : small ? "image reconnue" : "mot écrit"} sur ${small ? 30 : 60}${r.gold ? `, dont ${r.gold} sans erreur` : ""}` : "Pas encore de résultat"}</dd></div>
      <div><dt>Livre</dt><dd>${page ? `Ouvert à la page ${page}<small>Une page ouverte ne compte pas comme une réussite.</small>` : "Pas encore ouvert"}</dd></div>
      ${n ? `<div><dt>En classe</dt><dd>${s(n, "réponse")} de la classe ${n > 1 ? "gardées" : "gardée"}<small>Travail collectif, non compté ici.</small></dd></div>` : ""}
    </dl>
    <section class="ep-next"><h3>${small ? "À écouter ensemble" : "À revoir"}</h3>${small ? `<div><p><b>Mon imagier ${todo}</b><br>${esc(L.name)} · les images du livre disent leur nom</p><a class="ec-btn gold" href="#${lv}-imagier-${todo}">Ouvrir</a></div>` : r.weak ? `<div><p><b>${esc(r.weak.title)}</b><br>${esc(L.name)}, page ${r.weak.printedPage} · ${r.tries[r.weak.id].last} sur ${r.tries[r.weak.id].total} la dernière fois</p>${go(r.weak)}</div>`
      : r.next ? `<div><p><b>${esc(r.next.title)}</b><br>${esc(L.name)}, page ${r.next.printedPage} · pas encore ${r.next.type === "oral" ? "terminé" : "fait"}</p>${go(r.next)}</div>`
      : r.mine.length === r.pool.length ? "<p>Tout est terminé pour ce niveau. Bravo !</p>" : "<p>Pas encore de résultat pour ce niveau.</p>"}</section>`;
}

/* ---------- sauvegarde et reprise ---------- */
const SMALL = /^(imagier\.(ps|ms|gs)-[1-3]|lecon\.(gs|cp)-[a-z]{1,8})$/;           // imagiers et leçons des sons réussis
const FIELDS = ["essais", "dernier", "defis", "voyage", "bilans"];           // ni prénom, ni son, ni annotations de classe
function snapshot(){
  const d = { termines: doneIds() }; for (const k of FIELDS) if (store.get(k)) d[k] = store.get(k);
  const small = keys().map(k => k.slice(7)).filter(k => SMALL.test(k) && store.get(k)); if (small.length) d.petits = small;
  d.pages = Object.fromEntries(E.allLevels.map(l => [l.id, store.get("pos." + l.id)]).filter(([, n]) => n));
  return { application: "eclair-du-francais", version: 1, date: new Date().toISOString(), donnees: d };
}
function save(){
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify(snapshot(), null, 1)], { type: "application/json" }));
  a.href = url; a.download = `eclair-resultats-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  msg("<p>Sauvegarde prête dans les téléchargements. Elle ne contient ni prénom, ni enregistrement, ni annotation du professeur.</p>");
}
const msg = h => { const m = $("epMsg"); if (m) m.innerHTML = h; };
const obj = o => !!o && typeof o === "object" && !Array.isArray(o), int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b, date = d => typeof d === "string" && d.length < 40 && !isNaN(new Date(d));
/* renvoie des données propres, ou lève une erreur : rien d’inconnu n’entre dans le site */
async function check(text){
  let f; try { f = JSON.parse(text); } catch { throw "Ce fichier n’est pas une sauvegarde lisible."; }
  if (!obj(f) || f.application !== "eclair-du-francais" || !obj(f.donnees)) throw "Ce fichier ne vient pas de L’Éclair du français.";
  if (f.version !== 1) throw "Cette sauvegarde vient d’une autre version du site.";
  const d = f.donnees, known = new Map(), out = {}, bad = () => { throw "Cette sauvegarde est abîmée. Rien n’a été changé."; };
  for (const l of E.allLevels) for (const a of await getJSON(l.activities)) known.set(a.id, a);
  const words = [await getJSON("data/voyage.json"), ...await Promise.all(E.allLevels.filter(l => l.stage).map(l => getJSON(`data/${l.id}-imagier.json`)))];
  const unit = /^((cp|ce1|ce2|cm1|cm2|ce6)-[1-6]|(ps|ms|gs)-[1-3])$/, game = /^((cp|ce1|ce2|cm1|cm2|ce6)-[1-6]-(course|qui|poesie|mot)|(ps|ms|gs)-[1-3]-(paires|ouinon|train))$/;
  if (!Array.isArray(d.termines) || !d.termines.every(x => known.has(x))) bad(); out.termines = [...new Set(d.termines)];
  if (d.essais !== undefined){ if (!obj(d.essais)) bad(); out.essais = {}; for (const [k, x] of Object.entries(d.essais)){ const a = known.get(k), t = a?.questions?.length || a?.items?.length; if (!a || !obj(x) || x.total !== t || !int(x.last, 0, t) || !int(x.best, x.last, t) || !int(x.n, 1, 1e5) || !date(x.at)) bad(); out.essais[k] = { n: x.n, last: x.last, best: x.best, total: x.total, at: x.at }; } }
  if (d.defis !== undefined){ if (!obj(d.defis) || !Object.entries(d.defis).every(([k, n]) => game.test(k) && int(n, 0, 3))) bad(); out.defis = { ...d.defis }; }
  if (d.bilans !== undefined){ if (!obj(d.bilans)) bad(); out.bilans = {}; for (const [k, x] of Object.entries(d.bilans)){ if (!unit.test(k) || !obj(x) || !int(x.total, 1, 10) || !int(x.best, 0, x.total) || !int(x.last, 0, x.best) || !date(x.at)) bad(); out.bilans[k] = { best: x.best, last: x.last, total: x.total, at: x.at }; } }
  if (d.voyage !== undefined){ if (!obj(d.voyage) || !Object.entries(d.voyage).every(([k, o]) => unit.test(k) && obj(o) && Object.keys(o).length <= 10 && Object.entries(o).every(([w, n]) => w.length < 40 && JSON.stringify(words).includes(JSON.stringify(w)) && int(n, 1, 2)))) bad(); out.voyage = d.voyage; }
  if (d.dernier !== undefined){ const x = d.dernier; if (!obj(x) || !date(x.at) || !(x.kind === "activite" ? known.has(x.id) : x.kind === "defis" ? game.test(x.id) : x.kind === "voyage" && unit.test(x.id))) bad(); out.dernier = { kind: x.kind, id: x.id, at: x.at }; }
  if (d.petits !== undefined){ if (!Array.isArray(d.petits) || !d.petits.every(k => typeof k === "string" && SMALL.test(k))) bad(); out.petits = [...new Set(d.petits)]; }
  if (d.pages !== undefined){ if (!obj(d.pages) || !Object.entries(d.pages).every(([k, n]) => level(k) && int(n, 1, level(k).pages))) bad(); out.pages = d.pages; }
  return { date: date(f.date) ? f.date : "", donnees: out };
}
function write(d){
  for (const k of keys()) if (k.startsWith("eclair.done.") || k.startsWith("eclair.pos.") || SMALL.test(k.slice(7)) || FIELDS.includes(k.slice(7))) localStorage.removeItem(k);
  d.termines.forEach(id => store.set("done." + id, true)); for (const k of FIELDS) if (d[k]) store.set(k, d[k]); (d.petits || []).forEach(k => store.set(k, true));
  for (const [k, n] of Object.entries(d.pages || {})) store.set("pos." + k, n);
}
const sum = d => `${s(d.termines.length, "activité")} ${d.termines.length > 1 ? "terminées" : "terminée"}, ${Object.values(d.defis || {}).reduce((a, b) => a + b, 0)} étoiles de défis, ${Object.values(d.voyage || {}).reduce((t, o) => t + Object.keys(o).length, 0)} mots du Voyage`;
async function pick(e){
  const f = e.target.files[0]; e.target.value = ""; if (!f) return; pending = null;
  try { if (f.size > 2e6) throw "Ce fichier est trop gros pour une sauvegarde."; pending = await check(await f.text()); }
  catch (x) { return msg(`<p class="bad">${esc(typeof x === "string" ? x : "Impossible de lire ce fichier.")}</p>`); }
  msg(`<div class="ep-ask"><p><b>Remplacer les résultats de cet appareil ?</b></p><p>Sauvegarde${pending.date ? " du " + when(pending.date) : ""} : ${sum(pending.donnees)}.<br>Sur cet appareil : ${sum(snapshot().donnees)}.</p><button type="button" class="ec-btn red" data-ep="replace">Remplacer</button> <button type="button" class="ec-btn" data-ep="no">Annuler</button></div>`);
  box.querySelector("[data-ep=no]").focus();
}
async function click(e){
  if (e.target === box || e.target.closest("a[href]")) return close();
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.lv){ lv = b.dataset.lv; await draw(); return void box?.querySelector(`[data-lv="${lv}"]`)?.focus({ preventScroll: true }); }
  switch (b.dataset.ep){
    case "close": return close();
    case "export": return save();
    case "import": return $("epFile").click();
    case "no": pending = null; return msg("<p>Rien n’a été changé.</p>");
    case "replace": if (!pending) return; undo = snapshot().donnees; write(pending.donnees); pending = null; await draw(); return msg('<div class="ep-ask"><p>Les résultats ont été repris.</p><button type="button" class="ec-btn" data-ep="undo">Annuler ce remplacement</button></div>');
    case "undo": if (!undo) return; write(undo); undo = null; await draw(); return msg("<p>Les résultats d’avant sont revenus.</p>");
  }
}
document.addEventListener("click", e => { const b = e.target.closest?.("[data-parents]"); if (b) open(b.dataset.parents); });
addEventListener("hashchange", close);
E.parents = { open, close, snapshot, check };
}
