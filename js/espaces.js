/* L’Éclair du français — trois espaces ajoutés en décembre 2026 :
   « Mon bilan » (fin d’unité, note et leçons à revoir), « Espace enseignants » (fiches à imprimer et corrigés), « La collection » ; et « Cahier d’activités », l’étagère des cahiers interactifs (cahier/).
   Les questions sont celles des exercices du manuel (data/<niveau>-activities.json), les règles celles de data/aides.json.
   Routes : #cm1-bilan-1, #enseignants/cm1/1, #cm1-fiche-1-2, #cm1-fiche-1-bilan (+ « -corrige »), #collection, #cahiers. */
"use strict";
{
const E = window.eclair, L = E.livre, { $, esc, pad3, getJSON, store, level } = E;
const el = $("espace"), TAILLE = 10;           // questions d’un bilan
const barre = L.topBar({ name: "-" }).replace(/<i><\/i><a class="lv-badge".*?<\/a>/, "");
const hash = s => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.codePointAt(0), 16777619) >>> 0; return x; };
const shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/* une terminaison (-ou, -aux), un « ? » ou un guillemet ne passent pas seuls à la ligne */
const rich = s => esc(String(s).replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0")).replace(/(^|[\s(])(-\p{L}+)/gu, '$1<span class="nb">$2</span>');
const here = h => location.hash.slice(1) === h;
const skillOf = a => a.type === "exercice" ? "Étude de la langue" : a.skill;
const unitTitle = (themes, lv, u) => themes[lv]?.find(x => x.n === u)?.title || "Unité " + u;

/* ---------- code de l’Espace enseignants : même écran que le code du site, avec un autre code ----------
   Demandé à chaque nouvelle ouverture (sessionStorage). Il garde les corrigés loin des élèves ; ce n’est pas un coffre-fort. */
const entree = () => { try { return !ECLAIR_CONFIG.codeProfs || sessionStorage.getItem("eclair.profs") === ECLAIR_CONFIG.codeProfs; } catch { return !ECLAIR_CONFIG.codeProfs; } };
function verrou(suite, titre = "Espace enseignants"){
  open(titre);
  el.innerHTML = `<div class="es es-lock"><form autocomplete="off"><div aria-hidden="true">🔒</div><h1>${titre}</h1><p>Réservé aux enseignants. Entrez le code.</p>
    <label class="sr" for="profCode">Code des enseignants</label><input id="profCode" type="password" required><button type="submit">Entrer</button><output role="alert"></output><a href="#">Retour à l’accueil</a></form></div>`;
  const f = el.querySelector("form"), i = $("profCode"); i.focus({ preventScroll: true });
  f.onsubmit = e => {
    e.preventDefault();
    if (hash("eclair-profs|" + i.value.trim().toUpperCase()).toString(36) !== ECLAIR_CONFIG.codeProfs){ i.value = ""; i.focus(); f.querySelector("output").textContent = "Code incorrect, réessayez."; return; }
    try { sessionStorage.setItem("eclair.profs", ECLAIR_CONFIG.codeProfs); } catch {}
    suite();
  };
}

/* les exercices d’une unité, chacun avec ses questions à deux réponses */
async function lessons(lv, unit){
  const [acts, aides] = await Promise.all([getJSON(lv.activities), getJSON("data/aides.json").catch(() => ({ exercices: {} }))]);
  return acts.filter(a => a.unit === unit && (a.type === "quiz" || a.type === "exercice")).sort((a, b) => a.pdfPage - b.pdfPage).map(a => ({
    a, skill: skillOf(a), rule: aides.exercices[a.id]?.[1] || (a.skill === "un-une" ? "« Un » va avec un nom masculin, « une » avec un nom féminin." : ""),
    qs: a.type === "quiz" ? a.questions : a.items.map(x => ({ text: `C’est … ${x.noun}.`, answer: x.answer, other: a.choices.find(c => c !== x.answer) }))
  }));
}
/* une question par leçon, puis une deuxième, jusqu’à dix : toutes les leçons comptent */
function pick(ls, mix = x => x){
  const piles = ls.map(l => mix(l.qs).map(q => ({ q, l }))), out = [], seen = new Set();
  for (let r = 0; out.length < TAILLE && piles.some(p => p.length > r); r++)
    for (const p of piles){ const x = p[r]; if (x && out.length < TAILLE && !seen.has(x.q.text + x.q.answer)){ seen.add(x.q.text + x.q.answer); out.push(x); } }
  return out;
}
function open(title, lvId){
  E.show("espace"); document.body.classList.add("cp-ui"); document.title = title + " · L’Éclair du français";
  if (lvId) document.querySelector(`#topNav a[data-lv="${lvId}"]`)?.setAttribute("aria-current", "page");
  scrollTo({ top: 0, behavior: "instant" });
}

/* ---------- Mon bilan ---------- */
async function bilan(lv, unit){
  const h = `${lv.id}-bilan-${unit}`, [ls, themes] = await Promise.all([lessons(lv, unit), getJSON("data/voyage.json").catch(() => ({}))]);
  if (!here(h) || !ls.length) return;
  open(`Bilan de l’unité ${unit}, ${lv.name}`, lv.id);
  const S = { list: [], i: 0, got: [] }, name = unitTitle(themes, lv.id, unit), old = () => (store.get("bilans") || {})[`${lv.id}-${unit}`];
  el.innerHTML = `<div class="es lv-ui">${L.topBar(lv)}<div class="lx-row">${L.crumb("#" + lv.id, ["Mes unités", "Unité " + unit, "Mon bilan"])}<span></span><span></span></div><main class="es-in es-narrow" id="esBox"></main></div>`;
  const box = $("esBox"), draw = html => { box.innerHTML = html; scrollTo({ top: 0, behavior: "instant" }); };
  function intro(){
    const n = pick(ls).length, o = old();
    draw(`<section class="es-card es-start">${E.prof.face("salut")}<h1>Mon bilan</h1><p class="es-sub">Unité ${unit} : ${esc(name)}</p>
      <p>${n} questions sur les leçons de l’unité. Réponds à tout, puis regarde ta note et ce que tu dois revoir.</p>
      <button class="es-go" type="button" data-b="start">Commencer</button>${o ? `<p class="es-old">Meilleure note : <b>${o.best} sur ${o.total}</b></p>` : ""}</section>`);
  }
  function question(focus){
    const { q, l } = S.list[S.i], n = S.list.length, opts = hash(q.text) % 2 ? [q.answer, q.other] : [q.other, q.answer];
    draw(`<section class="es-card"><div class="es-bar" role="img" aria-label="Question ${S.i + 1} sur ${n}">${S.list.map((_, k) => `<i class="${k < S.i ? "d" : k === S.i ? "c" : ""}"></i>`).join("")}</div>
      <p class="es-lab">${esc(l.skill)} · question ${S.i + 1} sur ${n}</p><h2 tabindex="-1">${rich(q.text)}</h2>
      <div class="es-opts" role="radiogroup" aria-label="Réponses">${opts.map(t => `<button type="button" role="radio" aria-checked="false" data-o="${esc(t)}"><i></i><span>${esc(t)}</span></button>`).join("")}</div>
      <div class="es-foot"><button class="es-go" type="button" data-b="next" disabled>${S.i + 1 === n ? "Voir ma note" : "Suivant"}</button></div></section>`);
    if (focus) box.querySelector("h2").focus({ preventScroll: true });
  }
  function result(){
    const n = S.list.length, ok = S.list.filter((x, i) => S.got[i] === x.q.answer).length, all = store.get("bilans") || {}, k = `${lv.id}-${unit}`;
    all[k] = { best: Math.max(ok, all[k]?.total === n ? all[k].best : 0), last: ok, total: n, at: new Date().toISOString() }; store.set("bilans", all);
    const by = {}; S.list.forEach((x, i) => { const s = by[x.l.skill] ||= [0, 0]; s[1]++; s[0] += S.got[i] === x.q.answer; });
    const bad = S.list.map((x, i) => ({ ...x, got: S.got[i] })).filter(x => x.got !== x.q.answer), again = [...new Set(bad.map(x => x.l))], r = ok / n;
    draw(`<section class="es-card es-end"><div class="es-note" style="--p:${r * 100}%"><b>${ok}</b><span>sur ${n}</span></div>
      <div><h1 tabindex="-1">${r === 1 ? "Parfait !" : r >= .8 ? "Très bien !" : r >= .5 ? "C’est bien, continue !" : "On révise ensemble !"}</h1><p>${bad.length ? `${again.length > 1 ? again.length + " leçons sont" : "Une leçon est"} à revoir avant de recommencer.` : `Tu connais toutes les leçons de l’unité ${unit}.`}</p></div>
      <div class="es-skills">${Object.entries(by).map(([s, [a, b]]) => `<div><span>${esc(s)}</span><progress max="${b}" value="${a}" aria-label="${esc(s)}"></progress><b>${a}/${b}</b></div>`).join("")}</div></section>
      ${bad.length ? `<h2 class="es-h">À revoir</h2>${again.map(l => `<section class="es-card es-rev"><p class="es-lab">${esc(l.skill)} · page ${l.a.printedPage}</p><h3>${esc(l.a.title)}</h3>
        ${bad.filter(x => x.l === l).map(x => `<p class="es-fix">${rich(x.q.text)}<br><s>${esc(x.got)}</s> <b>${esc(x.q.answer)}</b></p>`).join("")}${l.rule ? `<p class="es-rule">${rich(l.rule)}</p>` : ""}
        <a class="es-btn" href="#${l.a.id}">Refaire l’exercice</a></section>`).join("")}` : ""}
      <div class="es-acts"><button class="es-btn" type="button" data-b="start">Recommencer le bilan</button><a class="es-btn" href="#${lv.id}">Mes unités</a></div>`);
    box.querySelector("h1").focus({ preventScroll: true });
  }
  box.onclick = e => {
    const o = e.target.closest("[data-o]"), b = e.target.closest("[data-b]")?.dataset.b;
    if (o){ box.querySelectorAll("[data-o]").forEach(x => x.setAttribute("aria-checked", x === o)); S.got[S.i] = o.dataset.o; box.querySelector("[data-b]").disabled = false; }
    if (b === "start"){ Object.assign(S, { list: pick(ls, shuffle), i: 0, got: [] }); question(true); }
    if (b === "next"){ if (++S.i < S.list.length) question(true); else result(); }
  };
  intro();
}

/* ---------- fiches à imprimer ---------- */
const PAR_FICHE = 4;
const chunks = ls => { const o = []; for (let i = 0; i < ls.length; i += PAR_FICHE) o.push(ls.slice(i, i + PAR_FICHE)); return o; };
const choice = (q, fixed) => (hash(q.text) % 2 ? [q.answer, q.other] : [q.other, q.answer]).map(t => `<span class="fi-o${fixed && t === q.answer ? " ok" : ""}"><i></i>${esc(t)}</span>`).join("");
function sheet(lv, unit, name, title, body, fixed){
  return `<article class="fi-page"><header><div class="fi-brand">${document.querySelector(".top .brand svg").outerHTML}<b>L’Éclair du français</b></div><p>${esc(lv.name)} · Unité ${unit} : ${esc(name)}</p></header>
    <h1>${esc(title)}${fixed ? " <em>Corrigé</em>" : ""}</h1>${fixed ? "" : `<div class="fi-id"><span>Nom et prénom</span><span>Classe</span><span>Date</span></div>`}${body}</article>`;
}
async function fiche(lv, unit, key, fixed){
  const h = `${lv.id}-fiche-${unit}-${key}${fixed ? "-corrige" : ""}`, [ls, themes] = await Promise.all([lessons(lv, unit), getJSON("data/voyage.json").catch(() => ({}))]);
  if (!here(h)) return;
  const name = unitTitle(themes, lv.id, unit), group = key === "bilan" ? null : chunks(ls)[key - 1];
  if (key !== "bilan" && !group) return location.replace(`#enseignants/${lv.id}/${unit}`);
  let page;
  if (group) page = sheet(lv, unit, name, "Fiche d’exercices " + key, group.map(l => `<section class="fi-l"><h2><small>${esc(l.skill)}</small>${esc(l.a.title)}<span>p. ${l.a.printedPage}</span></h2>${l.rule ? `<p class="fi-r"><b>Je retiens</b> ${rich(l.rule)}</p>` : ""}
      <ol>${l.qs.map(q => `<li><p>${rich(q.text)}</p><div>${choice(q, fixed)}</div></li>`).join("")}</ol></section>`).join("") + (fixed ? "" : `<section class="fi-l"><h2><small>J’écris</small>Écris deux phrases avec des mots de la fiche.</h2><div class="fi-w"><i></i><i></i><i></i></div></section>`), fixed);
  else { const list = pick(ls); page = sheet(lv, unit, name, "Bilan de l’unité " + unit, `${fixed ? "" : `<p class="fi-note">Note : <span></span> / ${list.length}</p>`}<ol class="fi-b">${list.map(({ q, l }) => `<li><p>${rich(q.text)} <small>${esc(l.skill)}</small></p><div>${choice(q, fixed)}</div></li>`).join("")}</ol>`, fixed); }
  open(`${group ? "Fiche " + key : "Bilan"}, unité ${unit}, ${lv.name}`, lv.id);
  const base = `#${lv.id}-fiche-${unit}-${key}`;
  el.innerHTML = `<div class="es lv-ui es-print"><div class="es-no">${L.topBar(lv)}<div class="lx-row">${L.crumb(`#enseignants/${lv.id}/${unit}`, ["Espace enseignants", group ? "Fiche " + key : "Bilan"])}<span></span><span></span></div>
    <div class="es-tools"><div class="es-seg" role="group" aria-label="Version"><a href="${base}"${fixed ? "" : ' aria-current="true"'}>Fiche élève</a><a href="${base}-corrige"${fixed ? ' aria-current="true"' : ""}>Corrigé</a></div><button class="es-go" type="button" id="esPrint">Imprimer</button></div></div>
    <div class="fi-wrap">${page}</div></div>`;
  $("esPrint").onclick = () => print();
}

/* ---------- Espace enseignants ---------- */
const NOMS = { chant: "Chant", poeme: "Poésie", projet: "Projet de classe", oral: "Activité orale", lecture: "Lecture", grammaire: "Grammaire", conjugaison: "Conjugaison", orthographe: "Orthographe", vocabulaire: "Vocabulaire", ecrit: "Production écrite", consolidation: "Consolidation", evaluation: "Évaluation" };
async function profs(lvId, unit){
  const h = location.hash.slice(1), last = store.get("prof.classe") || ["cp", 1], lv = E.levels.find(l => l.id === (lvId || last[0])) || E.levels[0]; unit = Math.min(6, Math.max(1, +unit || (lvId ? 1 : last[1])));
  const [ls, toc, acts, themes, guide] = await Promise.all([lessons(lv, unit), getJSON(lv.toc), getJSON(lv.activities), getJSON("data/voyage.json").catch(() => ({})), getJSON("data/guides.json").then(g => g[lv.id]).catch(() => null)]);
  if (!here(h)) return;
  store.set("prof.classe", [lv.id, unit]); open("Espace enseignants", lv.id);
  const u = toc.units.find(x => x.n === unit), name = unitTitle(themes, lv.id, unit), rows = u.entries.filter(e => NOMS[e.kind]);
  const files = [...chunks(ls).map((g, i) => ({ key: i + 1, t: "Fiche d’exercices " + (i + 1), d: [...new Set(g.map(l => l.skill))].join(", ") })), { key: "bilan", t: "Bilan de l’unité", d: `${pick(ls).length} questions notées` }];
  el.innerHTML = `<div class="es lv-ui">${barre}<a class="retour" href="#" aria-label="Revenir au menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>Menu</a><main class="es-in"><header class="es-head"><h1>Espace enseignants</h1><p>Choisissez le niveau et l’unité : les fiches, les corrigés et les supports à projeter sont prêts.</p></header>
    <nav class="es-pick" aria-label="Niveau">${E.levels.map(l => `<a href="#enseignants/${l.id}/${unit}"${l === lv ? ' aria-current="true"' : ""}>${esc(l.name)}</a>`).join("")}</nav>
    <nav class="es-pick es-units" aria-label="Unité">${toc.units.map(x => `<a href="#enseignants/${lv.id}/${x.n}"${x.n === unit ? ' aria-current="true"' : ""}><b>${x.n}</b><span>${esc(unitTitle(themes, lv.id, x.n))}</span></a>`).join("")}</nav>
    ${guide ? `<a class="es-guide" href="#guide-${lv.id}-p${pad3(guide.weeks[unit - 1][0])}"><img src="media/ui/guides/${lv.id}.webp" width="420" height="${Math.round(420 / guide.ratio)}" alt=""><span><b>Guide pédagogique ${esc(lv.name)}</b><small>Le déroulement de l’unité ${unit}, semaine par semaine</small></span></a>` : ""}
    <h2 class="es-h">À imprimer</h2><div class="es-files">${files.map(f => `<section class="es-card"><h3>${f.t}</h3><p>${esc(f.d)}</p><div><a class="es-btn" href="#${lv.id}-fiche-${unit}-${f.key}">Fiche élève</a><a class="es-btn" href="#${lv.id}-fiche-${unit}-${f.key}-corrige">Corrigé</a></div></section>`).join("")}</div>
    <h2 class="es-h">Les leçons de l’unité ${unit} : ${esc(name)}</h2><ul class="es-list">${rows.map((e, i) => { const end = rows[i + 1]?.page || u.end + 1, a = acts.find(x => x.pdfPage >= e.page && x.pdfPage < end && /^(quiz|exercice|oral)$/.test(x.type)), name1 = (a && a.type !== "oral" ? a.title : e.title) || a?.title;
      return `<li><span class="es-p">p. ${E.printedOf(toc, e.page)}</span><a class="es-t" href="#${lv.id}-p${pad3(e.page)}">${name1 && name1 !== NOMS[e.kind] ? `<small>${NOMS[e.kind]}</small>${esc(name1)}` : NOMS[e.kind]}</a>
        <span class="es-do">${a ? `<button class="es-btn" type="button" data-classe="${esc(a.id)}">Projeter</button>` : ""}<button class="es-btn" type="button" data-partage="${lv.id}-p${pad3(e.page)}">QR code</button></span></li>`; }).join("")}</ul></main></div>`;
}

/* ---------- La collection ---------- */
/* textes repris des couvertures et des avant-propos des manuels */
const LIVRES = { ps: "3 fichiers, un par projet", ms: "1 manuel, 3 cahiers de projet et 1 cahier de maths", gs: "1 manuel, 3 cahiers de projet, 1 cahier d’écriture et 1 cahier de maths", cp: "1 manuel, 1 cahier d’activités et 1 cahier d’écriture", ce1: "1 manuel et 2 cahiers d’activités", ce2: "1 manuel et 2 cahiers d’activités", cm1: "1 manuel et 2 cahiers d’activités", cm2: "1 manuel et 2 cahiers d’activités", ce6: "1 manuel et 2 cahiers d’activités" };
const METHODE = [
  ["Du modelage à l’autonomie", "L’enseignement est explicite : le maître montre, la classe s’exerce avec lui, puis en groupe, et l’élève finit seul."],
  ["Une lecture syllabique au CP", "L’élève ne lit que des sons déjà vus. Il avance pas à pas, à pas sûrs."],
  ["L’oral d’abord", "Dialogues, contes, chants et poésies ouvrent chaque unité et préparent la lecture."],
  ["Six projets de classe par an", "Au primaire, chaque unité mène à une réalisation de groupe que les élèves présentent."]];
async function collection(){
  const lists = (await Promise.all(E.levels.map(l => getJSON(l.activities).catch(() => [])))).flat(); if (!here("collection")) return;
  const n = f => lists.filter(f).length; open("La collection");
  const shelf = (t, ls) => `<h3>${t}</h3><div class="co-books">${ls.map(l => `<a href="#${l.id}"><img src="${esc(l.cover)}" alt="" width="480" height="679" loading="lazy"><b>${esc(l.name)}</b><span>${esc(l.grade)}</span><small>${LIVRES[l.id] || ""}</small></a>`).join("")}</div>`;
  el.innerHTML = `<div class="es lv-ui">${barre}<a class="retour" href="#" aria-label="Revenir au menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>Menu</a><main class="es-in co"><header class="co-head"><div><h1>La collection L’Éclair du français</h1><p>Une méthode de français pour l’école, de la petite section à la 6e année du primaire.</p><a class="es-go" href="#co-contact" data-go="coContact">Nous contacter</a></div>
      <img src="media/ui/collection.webp" width="1200" height="640" alt="Les couvertures des manuels de la collection"></header>
    <section><h2>Les manuels</h2>${shelf("Maternelle", E.allLevels.filter(l => l.stage))}${shelf("Primaire", E.levels)}</section>
    <section><h2>La méthode</h2><div class="co-m">${METHODE.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join("")}</div></section>
    <section class="co-web"><h2>Le manuel continue en ligne</h2><dl><div><dt>${n(a => a.type === "oral")}</dt><dd>dialogues à écouter</dd></div><div><dt>${n(a => /^(quiz|exercice)$/.test(a.type))}</dt><dd>exercices corrigés</dd></div><div><dt>${n(a => /^(chant|poesie)$/.test(a.type))}</dt><dd>chants et poésies</dd></div><div><dt>${E.levels.length * 6}</dt><dd>bilans d’unité</dd></div></dl>
      <p>Les enseignants projettent les pages, impriment les fiches et partagent une leçon par QR code.</p><a class="es-btn" href="#enseignants">Espace enseignants</a></section>
    <section class="co-c" id="coContact"><img src="media/ui/edition-pe.webp" width="250" height="215" alt="Edition PE"><div><h2>Diffusion Al Ouma</h2><p>15 - 17, rue Al Imam Kastallani, Habous, Casablanca</p><p class="co-tel"><a href="tel:+212522440744">05 22 44 07 44</a><a href="tel:+212522319489">05 22 31 94 89</a><span>Fax : 05 22 30 65 69</span></p></div></section></main></div>`;
  el.querySelector("[data-go]").onclick = e => { e.preventDefault(); $("coContact").scrollIntoView({ behavior: E.reduceMotion ? "instant" : "smooth" }); };
}

/* ---------- Cahier d’activités : une étagère de cahiers (#cahiers), puis les unités du cahier (#cahiers-ce1) ----------
   levels.json, « cahier » : un cahier par niveau, une ligne par unité : [numéro, titre, première page, dernière page, tome].
   Couvertures : media/covers/cahier-<niveau>.webp (600 x 770). */
async function cahiers(lv0){
  const L = E.allLevels.filter(l => l.cahier), un = L.find(l => l.id === lv0), { svg, topBar, COLORS } = E.livre;
  open(un ? `Cahier d’activités ${un.name}` : "Cahier d’activités");
  const ici = l => { try { const [p, t] = (localStorage.getItem(`eclair.cahier.${l.id}.ici`) || "").split("-").reverse(); if (!+p) return ""; const u = l.cahier.at(-1)[4] > 1 && l.cahier.find(u => u[4] === +(t || 1) && p >= u[2] && p <= u[3]); return `Reprendre ${u ? `unité ${u[0]}, ` : ""}page ${p}`; } catch { return ""; } };
  const livre = l => `<div class="bb-cell"><a class="bb-book ca-book" style="--c:${esc(l.color)}" href="#cahiers-${l.id}" aria-label="Cahier d’activités ${esc(l.name)}"><span class="bb-art"><img src="media/covers/cahier-${l.id}.webp" alt="" width="600" height="770"></span></a><b class="ca-nom">${esc(l.name)}</b></div>`;
  const unite = (l, [n, t, p, , tome], i) => `<div class="bb-cell"><a class="bb-book ca-unite" style="--c:${COLORS[i % 6]}" href="cahier/?n=${l.id}#${tome > 1 ? tome + "-" : ""}${p}" aria-label="Unité ${n} : ${esc(t)}"><span class="bb-art"><img src="media/${l.id}/unites/u${n}.webp" alt="" width="512" height="512"></span><span class="bb-n" aria-hidden="true">${n}</span><b class="bb-t" aria-hidden="true">${esc(t)}</b></a></div>`;
  el.innerHTML = un
    ? `<div class="bb lv-ui">${topBar(un)}<div class="bb-in"><div class="bb-head ca-un"><a class="bb-back" href="#cahiers">${svg("back")}Les cahiers</a><h1>Mon cahier d’activités</h1><div class="bb-acts"><a class="bb-go" href="cahier/?n=${un.id}">${svg("crayon")}${ici(un) || "Commencer"}</a></div></div>
      <div class="bb-shelves">${un.cahier.map((u, i) => unite(un, u, i)).join("")}</div></div></div>`
    : `<div class="bb lv-ui">${barre}<div class="bb-in"><a class="retour" href="#" aria-label="Revenir au menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>Menu</a><div class="bb-head ca-tete"><h1>Cahiers d’activités</h1><p>Touche ton cahier pour l’ouvrir.</p></div>
      <div class="bb-shelves ca-livres">${L.map(livre).join("")}</div></div></div>`;
}

/* le code et l’habillage servent aussi à la rubrique des guides (js/guides.js) */
E.profs = { entree, verrou, open, barre, el };

/* appelé par le routeur ; renvoie false si l’adresse n’est pas à nous */
E.espaces = h => {
  let m;
  if (/^enseignants(\/|$)|-fiche-/.test(h) && !entree()) return verrou(() => E.espaces(h)), true;
  if (h === "collection") return collection();
  if ((m = h.match(/^cahiers(?:-(\w+))?$/))) return cahiers(m[1]);
  if ((m = h.match(/^enseignants(?:\/(\w+)\/([1-6]))?$/))) return profs(m[1], m[2]);
  if ((m = h.match(/^(cp|ce1|ce2|cm1|cm2|ce6)-bilan-([1-6])$/)) && level(m[1])) return bilan(level(m[1]), +m[2]);
  if ((m = h.match(/^(cp|ce1|ce2|cm1|cm2|ce6)-fiche-([1-6])-([1-3]|bilan)(-corrige)?$/)) && level(m[1])) return fiche(level(m[1]), +m[2], m[3], !!m[4]);
  return false;
};
}
