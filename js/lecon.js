/* Leçons interactives des sons (GS et CP), d’après la maquette « Le son [a] ». Contenu : data/gs-lecons.json et data/cp-lecons.json (outils/lecons.py).
   Trois étapes : j’entends, j’écoute et je répète, je m’entraîne. Tout se fait à la voix de l’appareil. */
(() => {
const E = window.eclair, { $, esc, pad3 } = E, L = E.livre, el = $("lecon"), S = {};
const speaker = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M4 9.500v5h3.500L12.500 19V5L7.500 9.500z"/><path d="M15.500 9.200a4 4 0 0 1 0 5.600M18.200 6.800a7.500 7.500 0 0 1 0 10.400"/></svg>'.replace(/(\.\d)00/g, "$1");
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
/* la lettre du son en rouge dans le mot */
const red = (w, k, mark) => mark ? esc(mark).replace(/\[(.*?)\]/g, "<em>$1</em>") : esc(w).replace(new RegExp(k, "gi"), m => `<em>${m}</em>`);

function say(text, btn){
  E.quiet(); el.querySelectorAll(".on").forEach(x => x.classList.remove("on"));
  const u = E.utter(text, "reader", 0, S.lv.id), note = $("lcNote");
  if (!u){ note.textContent = "Active une voix française sur ton appareil pour écouter."; return; }
  btn?.classList.add("on"); const off = () => btn?.classList.remove("on"); u.onend = off; u.onerror = off;
  speechSynthesis.speak(u);
}
const card = ([src, word, a, b], i, extra = "") => `<button class="lc-card" type="button" data-i="${i}" ${extra}><span><img src="${esc(src)}" alt="" draggable="false"></span><b>${speaker}<i>${red(word, S.d.sound, typeof a === "string" ? a : b)}</i></b></button>`;

function body(st){
  if (st.words) return `<div class="lc-scene"><img class="lc-bg" src="${esc(S.d.fond)}" alt="" width="1774" height="887"><span class="lc-sign" aria-hidden="true">${esc(S.d.sign)}</span>
      <button class="lc-letters" type="button" data-say="${S.d.say || S.d.sound}" aria-label="Écouter le son ${S.d.sound}"><svg viewBox="${S.d.letters.box}" role="img" aria-label="${esc(S.d.letters.label)}">${S.d.letters.paths.map(p => `<path fill-rule="evenodd" d="${p}"/>`).join("")}</svg></button>
      <button class="lc-big" type="button" data-say="${S.d.say || S.d.sound}" aria-label="Écouter le son [${S.d.sound}]">${speaker}</button>
      ${st.words.map((x, i) => { const [src, w, mark] = Array.isArray(x) ? x : ["", x]; return `<button class="lc-word w${i}${src ? " pic" : ""}" type="button" data-say="${esc(w)}" aria-label="Écouter ${esc(w)}"><span>${speaker}</span>${src ? `<img src="${esc(src)}" alt="" draggable="false">` : ""}<b>${red(w, S.d.sound, mark)}</b></button>`; }).join("")}</div>`;
  if (st.cards) return `<div class="lc-cards n${st.cards.length}">${st.cards.map((c, i) => card(c, i, `aria-label="Écouter ${esc(c[1])}"`)).join("")}</div>`;
  return `<div class="lc-cards find">${st.find.map((c, i) => card(c, i, `aria-label="Image : ${esc(c[1])}"`)).join("")}</div><p class="lc-reply" id="lcReply" role="status"></p>`;
}
function draw(){
  const n = S.step, st = S.d.steps[n - 1], base = `#${S.lv.id}-lecon-${S.key}`, book = `#${S.lv.id}-p${pad3(S.d.page)}`;
  S.found = new Set();
  el.innerHTML = `<div class="lc lv-ui step${n}">${L.topBar(S.lv)}
    <div class="lx-row">${L.crumb(book, [S.unit, S.d.kind, "p. " + S.d.page])}
      <div class="lc-steps" role="img" aria-label="Étape ${n} sur ${S.d.steps.length}">${S.d.steps.map((_, i) => `<i class="${i < n ? "d" : ""}"></i>`).join("")}</div>${L.see(S.lv, S.d.page)}</div>
    <div class="lc-main"><h1 tabindex="-1">${esc(st.title)}</h1>${body(st)}</div>
    <footer class="lc-foot"><a class="lc-prev" href="${n > 1 ? `${base}-${n - 1}` : book}">${L.svg("back")}Retour</a><p id="lcNote" role="status">${esc(st.hint)}</p>
      <a class="lc-next" id="lcNext" href="${st.then ? "#" + st.then : `${base}-${n + 1}`}"${st.find ? " hidden" : ""}>${esc(st.next)}${arrow}</a></footer></div>`;
}
el.addEventListener("click", e => {
  const s = e.target.closest("[data-say]"); if (s) return say(s.dataset.say, s);
  if (e.target.closest("#lcAgain")){ draw(); el.querySelector(".lc-card").focus(); return; }
  const c = e.target.closest(".lc-card"); if (!c) return;
  const st = S.d.steps[S.step - 1], [, word, good] = (st.cards || st.find)[+c.dataset.i];
  c.classList.add("seen"); say(word, c);
  if (!st.find) return;
  const reply = $("lcReply"), total = st.find.filter(x => x[2]).length;
  if (good){ S.found.add(c.dataset.i); c.classList.add("ok"); c.setAttribute("aria-pressed", "true"); } else c.classList.add("no");
  if (S.found.size === total){
    reply.className = "lc-reply done"; reply.innerHTML = `${E.prof.face("bravo")}<b>Bravo ! Tu as trouvé les ${total} images.</b><button type="button" id="lcAgain">Recommencer</button>`;
    el.querySelectorAll(".lc-card").forEach(x => { x.disabled = !x.classList.contains("ok"); });
    $("lcNext").hidden = false; $("lcNote").textContent = ""; E.store.set(`lecon.${S.lv.id}-${S.key}`, true);
  } else reply.innerHTML = good ? `<b class="g">Oui ! On entend [${S.d.sound}] dans « ${esc(word)} ».</b> Encore ${total - S.found.size}.` : `Dans « ${esc(word)} », on n’entend pas [${S.d.sound}]. Écoute une autre image.`;
});
E.lecon = async (lv, key, step) => {
  const h = location.hash, [all, themes, toc] = await Promise.all([E.getJSON(`data/${lv.id}-lecons.json`).catch(() => ({})), E.getJSON("data/voyage.json").catch(() => ({})), E.getJSON(lv.toc).catch(() => null)]);
  if (location.hash !== h) return; const d = all[key]; if (!d){ location.replace("#" + lv.id); return; }
  Object.assign(S, { lv, key, d, step, unit: toc?.books?.find(b => d.page >= b.start && d.page <= b.end)?.title || themes[lv.id]?.find(x => x.n === d.unit)?.title || "Unité " + d.unit });
  E.show("lecon"); document.body.classList.add("cp-ui"); document.title = `${d.title} · ${lv.name} · L’Éclair du français`; E.store.set("pos." + lv.id, d.page);
  draw(); scrollTo({ top: 0, behavior: "instant" });
};
})();
