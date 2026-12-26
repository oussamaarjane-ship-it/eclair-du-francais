/* « Mon imagier » (maternelle) : les images des livres disent leur nom, puis un jeu d’écoute sans rien à lire.
   Le contenu est dans data/<niveau>-imagier.json (outils/maternelle.py). Tout se fait à la voix de l’appareil. */
(() => {
const E = window.eclair, { $, esc } = E, L = E.livre, el = $("lecon"), S = {};
const speaker = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M4 9.5v5h3.5L12.5 19V5L7.5 9.5z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.8a7.5 7.5 0 0 1 0 10.4"/></svg>';
const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.7 6.2.8-4.600 4.300 1.200 6.200L12 17l-5.500 3 1.200-6.200L3.100 9.500l6.200-.8z"/></svg>'.replace(/(\.\d)00/g, "$1");
const ROUNDS = 8, mine = () => S.run === run; let run = 0, timer = 0;
const low = w => w[0].toLowerCase() + w.slice(1);
const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* dit un texte puis appelle next ; sans voix française, le mot reste écrit et le jeu continue */
function say(text, btn, next){
  E.quiet(); clearTimeout(timer); el.querySelectorAll(".on").forEach(x => x.classList.remove("on"));
  const me = ++S.say, u = E.utter(text, "reader", 0, S.lv.id); btn?.classList.add("on");
  const end = () => { if (me !== S.say || !el.querySelector(".im")) return; btn?.classList.remove("on"); next?.(); };
  if (!u){ const n = $("imNote"); if (n) n.textContent = "Active une voix française sur ton appareil pour écouter."; timer = setTimeout(end, 1500); return; }
  u.onend = end; u.onerror = end; speechSynthesis.speak(u);
}
const frame = (title, body, foot) => { el.innerHTML = `<div class="im lv-ui">${L.topBar(S.lv)}<div class="lx-row">${L.crumb("#" + (S.game ? `${S.lv.id}-imagier-${S.n}` : S.lv.id), [S.game ? "Mon imagier" : "Mes livres"])}
    ${S.game ? `<div class="im-stars" role="img" aria-label="${S.stars} étoiles sur ${ROUNDS}">${Array.from({ length: ROUNDS }, (_, i) => `<i class="${i < S.stars ? "d" : ""}">${star}</i>`).join("")}</div>` : `<div class="im-tabs" role="group" aria-label="Choisir un imagier">${Object.entries(S.all).map(([k, p]) => `<a href="#${S.lv.id}-imagier-${k}"${+k === S.n ? ' aria-current="page"' : ""} aria-label="Imagier ${k} : ${esc(p.title)}">${k}</a>`).join("")}</div>`}<span></span></div>
    <h1 tabindex="-1">${esc(title)}</h1>${body}<p class="im-note" id="imNote" role="status"></p>${foot || ""}</div>`; };
const card = (w, i, cls = "") => `<button class="im-card ${cls}" type="button" data-i="${i}" aria-label="${S.game ? "Image " + (i + 1) : "Écouter : " + esc(w.w)}"><span><img src="${esc(w.src)}" alt="" draggable="false" loading="${S.game ? "eager" : "lazy"}"></span><b>${speaker}${esc(w.w)}</b></button>`;

/* ---------- l’imagier ---------- */
function album(){
  const p = S.all[S.n]; S.words = p.words;
  frame(p.title, `<div class="im-grid">${p.words.map((w, i) => card(w, i)).join("")}</div>`,
    `<footer class="im-foot"><button class="im-all" type="button" id="imAll">${speaker}<span>Tout écouter</span></button><a class="im-play" href="#${S.lv.id}-imagier-${S.n}-jeu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>Je joue</a></footer>`);
}
function all(i){
  const c = el.querySelectorAll(".im-card")[i], b = $("imAll"); S.auto = !!c; b.classList.toggle("stop", S.auto); b.lastElementChild.textContent = S.auto ? "Arrêter" : "Tout écouter";
  if (!c) return; c.scrollIntoView({ block: "center", behavior: E.reduceMotion ? "instant" : "smooth" });
  say(S.words[i].w, c, () => { timer = setTimeout(() => S.auto && mine() && $("imAll") && all(i + 1), 550); });
}
function stop(){ S.say++; clearTimeout(timer); E.quiet(); el.querySelectorAll(".on").forEach(x => x.classList.remove("on")); if ($("imAll")) all(-1); }

/* ---------- le jeu : « Touche la banane » ---------- */
function start(){ S.stars = 0; S.queue = mix(S.all[S.n].words).slice(0, ROUNDS); round(); }
function round(){
  const target = S.queue[S.stars], far = w => w !== target && !(w.g || []).some(g => (target.g || []).includes(g)) && w.w !== target.w;
  const others = []; for (const w of mix(S.all[S.n].words)) if (others.length < (S.lv.id === "ps" ? 2 : 3) && far(w)) others.push(w);
  S.words = mix([target, ...others]); S.target = target; S.done = false;
  frame("Écoute et touche", `<button class="im-ask" type="button" id="imAsk" aria-label="Écouter encore">${speaker}</button><div class="im-choice n${S.words.length}">${S.words.map((w, i) => card(w, i)).join("")}</div>`);
  timer = setTimeout(ask, 450);
}
function ask(){ if (mine() && $("imAsk")) say("Touche " + low(S.target.w) + ".", $("imAsk")); }
function pick(c, w){
  if (S.done || c.classList.contains("no")) return;
  if (w !== S.target){ c.classList.add("no", "seen"); say(`Ça, c’est ${low(w.w)}. Touche ${low(S.target.w)}.`.replace("c’est des", "ce sont des").replace("c’est les", "ce sont les"), $("imAsk")); return; }
  S.done = true; S.stars++; c.classList.add("ok", "seen"); el.querySelectorAll(".im-stars i").forEach((x, i) => x.classList.toggle("d", i < S.stars)); el.querySelector(".im-stars").setAttribute("aria-label", `${S.stars} étoiles sur ${ROUNDS}`);
  say(`Bravo ! ${w.w}.`, c, () => { timer = setTimeout(() => { if (mine()) S.stars >= S.queue.length ? win() : round(); }, 650); });
}
function win(){
  E.store.set(`imagier.${S.lv.id}-${S.n}`, true); const next = S.n % 3 + 1;
  frame("Bravo !", `<div class="im-win">${E.prof.face("bravo")}<div class="im-got">${S.queue.map(w => `<img src="${esc(w.src)}" alt="${esc(w.w)}">`).join("")}</div>
    <div class="im-foot"><button class="im-all" type="button" id="imAgain">Rejouer</button><a class="im-play" href="#${S.lv.id}-imagier-${next}">Imagier ${next}</a></div></div>`);
  say("Bravo ! Tu connais tous ces mots."); el.querySelector("h1").focus({ preventScroll: true });
}
el.addEventListener("click", e => {
  if (!e.target.closest(".im")) return;
  if (e.target.closest("#imAll")){ S.auto ? stop() : all(0); return; }
  if (e.target.closest("#imAsk")) return ask();
  if (e.target.closest("#imAgain")) return start();
  const c = e.target.closest(".im-card"); if (!c) return; const w = S.words[+c.dataset.i];
  if (S.game) return pick(c, w); if (S.auto) stop(); say(w.w, c);
});
addEventListener("hashchange", () => { run++; S.auto = false; clearTimeout(timer); });
E.imagier = async (lv, n, game) => {
  const h = location.hash, all = await E.getJSON(`data/${lv.id}-imagier.json`).catch(() => null);
  if (location.hash !== h) return; if (!all?.[n]){ location.replace("#" + lv.id); return; }
  Object.assign(S, { lv, n, all, game, run, say: (S.say || 0) + 1, stars: 0, auto: false });
  E.show("lecon"); document.body.classList.add("cp-ui"); document.title = `Mon imagier · ${lv.name} · L’Éclair du français`; scrollTo({ top: 0, behavior: "instant" });
  game ? start() : album();
};
})();
