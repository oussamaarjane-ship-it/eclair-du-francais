/* Maternelle (PS, MS, GS) : la liste « Je m’entraîne », les jeux des Défis et les autocollants du Voyage.
   Tout vient des livres : images de data/<niveau>-imagier.json, sommaires, leçons des sons (GS). Les consignes se disent à voix haute. */
"use strict";
(() => {
const E = window.eclair, { $, esc, pad3, getJSON, store } = E;
const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const low = w => w[0].toLowerCase() + w.slice(1);
const cest = w => (/^(des|les) /i.test(w) ? "Ce sont " : "C’est ") + low(w);
/* des images qu’on ne peut pas confondre avec la bonne (groupes « g » de l’imagier) */
/* … et des images qui en contiennent une autre : une maison a une fenêtre, une tête a un nez */
const PARTS = ["maison immeuble fenêtre porte mur toit balcon terrasse cheminée escalier jardin", "tête nez œil oreille cou épaules joue bouche langue dent", "main ongle doigt poignet bras coude", "jambes genou cheville pied orteils",
  "rue avenue boulevard chaussée allée rond-point passage-clouté feu-rouge feu-vert taxi bus tramway banc", "cuisine cuisinière réfrigérateur placard four", "salon tapis rideau fauteuil télé cheminée", "salle-à-manger table-à-manger", "chambre-à-coucher chambre lit armoire rideau",
  "papa garçon grand-père", "maman maîtresse grand-mère"].map(l => l.split(" "));
const bare = w => low(w).replace(/^(une?|des|du|de la|de l’|la|les?|l’)\s?(?=\S)/, "").replace(/ /g, "-");
const inside = (a, b) => PARTS.some(p => p.includes(bare(a.w)) && p.includes(bare(b.w)));
const far = (a, b) => !inside(a, b) && a.w !== b.w && a.src !== b.src && !(a.g || []).some(g => (b.g || []).includes(g));
const others = (x, words, n) => { const out = []; for (const w of mix(words)) if (out.length < n && far(w, x) && out.every(o => far(o, w))) out.push(w); return out; };
const img = w => `<img src="${esc(w.src)}" alt="" draggable="false">`;

/* ---------- Défis ---------- */
/* Les paires : retrouver les deux mêmes images */
function pairs(stage, words, o){
  const n = { ps: 3, ms: 4 }[o.lv.id] || 6, set = mix(words).slice(0, n), cards = mix([...set, ...set]);
  let open = [], found = 0, miss = 0, busy = false; const seen = new Set();
  stage.innerHTML = `<div class="pt-pairs n${n}">${cards.map((_, i) => `<button type="button" class="pt-card" data-i="${i}" aria-label="Carte ${i + 1}, cachée"><span class="pt-back" aria-hidden="true">⚡</span></button>`).join("")}</div>`;
  const btn = i => stage.querySelector(`[data-i="${i}"]`);
  const show = i => { btn(i).innerHTML = img(cards[i]); btn(i).classList.add("up"); btn(i).setAttribute("aria-label", cards[i].w); };
  const hide = i => { btn(i).innerHTML = '<span class="pt-back" aria-hidden="true">⚡</span>'; btn(i).classList.remove("up"); btn(i).setAttribute("aria-label", `Carte ${i + 1}, cachée`); };
  stage.onclick = e => {
    const b = e.target.closest(".pt-card"); if (!b || busy || b.classList.contains("up")) return;
    const i = +b.dataset.i; show(i); open.push(i); o.say(cards[i].w);
    if (open.length < 2) return;
    const [a, c] = open; open = []; busy = true;
    if (cards[a] === cards[c]){
      found++; o.tone(true); btn(a).classList.add("ok"); btn(c).classList.add("ok");
      setTimeout(() => { if (!stage.isConnected) return; busy = false; if (found === n){ stage.onclick = null; o.finish(Math.max(1, n - Math.floor(miss / 2)), n); } }, 1000);
    } else {
      if (seen.has(a) || seen.has(c)) miss++;           // se tromper sur une carte jamais vue n’est pas une erreur
      setTimeout(() => { if (!stage.isConnected) return; hide(a); hide(c); busy = false; }, 1300);
    }
    seen.add(a); seen.add(c);
  };
}
/* Oui ou non ? : l’image et le mot entendu vont-ils ensemble ? */
function yesNo(stage, words, o){
  const list = mix(words).slice(0, 8), truth = mix(list.map((_, i) => i % 2 === 0)); let i = 0, score = 0;
  (function ask(){
    const w = list[i], other = truth[i] ? null : others(w, words, 1)[0], q = cest((other || w).w) + " ?", yes = !other; let done = false;
    stage.innerHTML = `<div class="pt-ask"><div class="pt-pic">${img(w)}</div><div class="pt-side"><p class="pt-count">${i + 1} / ${list.length}</p><button type="button" class="pt-ear" aria-label="Écouter encore">🔊</button><p class="pt-q">${esc(q)}</p>
      <div class="pt-yn"><button type="button" data-y="1" class="yes"><span aria-hidden="true">✓</span>Oui</button><button type="button" data-y="" class="no"><span aria-hidden="true">✗</span>Non</button></div></div></div>`;
    stage.querySelector(".pt-ear").onclick = () => o.say(q);
    setTimeout(() => stage.isConnected && !done && o.say(q), 350);
    stage.querySelectorAll("[data-y]").forEach(b => b.onclick = () => {
      if (done) return; done = true; const ok = !!b.dataset.y === yes; if (ok) score++;
      b.classList.add(ok ? "good" : "bad"); o.tone(ok); const a = `${yes ? "Oui" : "Non"}, ${low(cest(w.w))}.`; stage.querySelector(".pt-q").textContent = a; o.say(a);
      setTimeout(() => { if (!stage.isConnected) return; ++i < list.length ? ask() : o.finish(score, list.length); }, 2300);
    });
  })();
}
/* Le petit train : toucher les images dans l’ordre entendu */
function train(stage, words, o){
  const len = { ps: 2, ms: 3 }[o.lv.id] || 4, rounds = 5; let r = 0, score = 0;
  (function ask(){
    const first = mix(words)[0], list = [first, ...others(first, words, len - 1)], show = mix([...list, ...others(first, words.filter(w => !list.includes(w)), 1)]), text = list.map((w, k) => k ? low(w.w) : w.w).join(", ") + "."; let at = 0, bad = false;
    stage.innerHTML = `<div class="pt-train"><div class="pt-rail"><button type="button" class="pt-ear" aria-label="Écouter encore">🔊</button><span class="pt-loco" aria-hidden="true">🚂</span>${list.map((_, k) => `<span class="pt-wagon"><i>${k + 1}</i></span>`).join("")}</div>
      <p class="pt-q">${E.frVoice() ? "Écoute, puis touche les images dans l’ordre" : esc(text)}</p><p class="pt-count">${r + 1} / ${rounds}</p>
      <div class="pt-pick n${show.length}">${show.map((w, k) => `<button type="button" data-k="${k}" aria-label="Image ${k + 1}">${img(w)}</button>`).join("")}</div></div>`;
    const wagons = stage.querySelectorAll(".pt-wagon");
    stage.querySelector(".pt-ear").onclick = () => o.say(text);
    setTimeout(() => stage.isConnected && !at && o.say(text), 350);
    stage.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      if (at >= list.length || b.disabled) return; const w = show[+b.dataset.k];
      if (w !== list[at]){ bad = true; o.tone(false); b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); o.say(text); return; }
      b.disabled = true; wagons[at].innerHTML = img(w); wagons[at].classList.add("ok"); at++;
      if (at < list.length) return o.say(w.w);
      if (!bad) score++; o.tone(true); o.say("Bravo !"); stage.querySelector(".pt-rail").classList.add("go");
      setTimeout(() => { if (!stage.isConnected) return; ++r < rounds ? ask() : o.finish(score, rounds); }, 1700);
    });
  })();
}
const games = [
  { id: "touche", name: "Écoute et touche", icon: "👂", cls: "c1", src: "Mon imagier", text: "Écoute le mot et touche la bonne image.", link: (lv, u) => `${lv}-imagier-${u}-jeu` },
  { id: "paires", name: "Les paires", icon: "🃏", cls: "c2", src: "Images des livres", text: "Retourne les cartes et retrouve les deux mêmes images.", play: pairs },
  { id: "ouinon", name: "Oui ou non ?", icon: "👍", cls: "c3", src: "Images des livres", text: "Regarde l’image, écoute le mot : est-ce que c’est vrai ?", play: yesNo },
  { id: "train", name: "Le petit train", icon: "🚂", cls: "c4", src: "Images des livres", text: "Écoute les mots, puis touche les images dans le même ordre.", play: train }
];

/* ---------- Voyage : 10 autocollants par projet, pris dans l’imagier du projet, avec une vraie photo (near : photos trop proches pour être proposées ensemble) ---------- */
const ICONS = { ps: ["👨‍👩‍👧", "🧼", "🐔"], ms: ["🍎", "🏠", "🏙️"], gs: ["🏫", "🌾", "🚀"] };
async function voyage(id){
  const [all, photos] = await Promise.all([getJSON(`data/${id}-imagier.json`), getJSON("data/voyage-photos.json").catch(() => ({}))]), ph = photos[id];
  return Object.entries(all).map(([k, p]) => ({ n: +k, title: p.title, icon: ICONS[id][k - 1], photo: ph?.escales[k - 1], words: Array.from({ length: 10 }, (_, i) => { const w = p.words[Math.floor(i * p.words.length / 10)]; const [src, near] = ph?.mots[w.w] || [w.src]; return { w: w.w, a: "", src, g: near ? [...w.g || [], near] : w.g }; }) }));
}

/* ---------- « Je m’entraîne » ---------- */
const PAGES = [["comptines", "Comptines et chants", ["comptine", "chant"]], ["trace", "Je trace", ["trace"]], ["ecris", "J’écris", ["ecris"]], ["maths", "Je compte", ["maths"]], ["decouvre", "Je découvre", ["decouvre"]], ["cree", "Je crée", ["cree"]]];
let data = null;
async function choices(lv, unit, kind){
  const [toc, im, sons] = await Promise.all([getJSON(lv.toc), getJSON(`data/${lv.id}-imagier.json`), lv.id === "gs" ? getJSON("data/gs-lecons.json").catch(() => ({})) : {}]);
  if ($("pickLevel").value !== lv.id) return;
  data = { id: lv.id, toc, im, sons }; const has = k => toc.units.some(u => u.entries.some(e => k.includes(e.kind) && e.title));
  $("pickUnit").previousSibling.textContent = "Projet";
  $("pickUnit").innerHTML = Object.entries(im).map(([k, p]) => `<option value="${k}">${k} · ${esc(p.title)}</option>`).join("");
  $("pickKind").innerHTML = `<option value="all">Images et jeux</option>${Object.keys(sons).length ? '<option value="sons">Les sons</option>' : ""}${PAGES.filter(p => has(p[2])).map(p => `<option value="${p[0]}">${p[1]}</option>`).join("")}`;
  $("pickUnit").value = unit; if (!$("pickUnit").value) $("pickUnit").value = 1;
  $("pickKind").value = kind; if (!$("pickKind").value) $("pickKind").value = "all";
}
const item = (href, icon, cls, small, title) => `<a href="#${href}" class="workItem ${cls}"><svg class="ico" aria-hidden="true"><use href="#${icon}"/></svg><div><small>${esc(small)}</small><strong>${esc(title)}</strong></div></a>`;
function work(lv){
  if (data?.id !== lv.id) return;
  const u = +$("pickUnit").value, k = $("pickKind").value, p = data.im[u]; let out;
  if (k === "all") out = [item(`${lv.id}-imagier-${u}`, "soundI", "oral", `Mon imagier · ${p.words.length} images`, p.title), ...games.map(g => item(g.link ? g.link(lv.id, u) : `defis/${lv.id}/${u}/${g.id}`, "quizzI", "quiz", "Jeu", g.name)), item(`voyage/${lv.id}/${u}`, "quizzI", "quiz", "Voyage du cartable", "Images magiques")];
  else if (k === "sons") out = Object.entries(data.sons).filter(([, l]) => l.unit === u).map(([key, l]) => item(`${lv.id}-lecon-${key}`, "soundI", "oral", `Leçon du son · p. ${l.page}`, l.title));
  else { const [, label, kinds] = PAGES.find(x => x[0] === k);
    out = data.toc.units.filter(x => x.project === u).flatMap(x => { const b = data.toc.books.find(b => b.n === x.book); return x.entries.filter(e => kinds.includes(e.kind) && e.title).map(e => item(`${lv.id}-p${pad3(e.page)}`, k === "comptines" ? "musicI" : "bookI", "oral", `${kinds.length > 1 ? e.label : label} · ${b.title}, p. ${E.printedOf(data.toc, e.page)}`, e.title)); }); }
  $("workList").innerHTML = out.join("") || "<p>Choisis un autre projet.</p>";
  store.set("filter", [lv.id, u, k]);
}
E.petits = { games, others, low, voyage, choices, work };
})();
