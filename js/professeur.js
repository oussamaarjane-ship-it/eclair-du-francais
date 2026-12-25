/* L’Éclair du français — « Professeur Éclair » : un indice, le temps de réessayer, puis la règle.
   Tous les textes viennent de data/aides.json : ni compte, ni service extérieur.
   Le personnage est dessiné par outils/professeur-dessin.py : salut, pense (indice), bravo (règle). */
"use strict";
{
const E = window.eclair;
const { esc, getJSON, store } = E;
let H = { exercices: {}, methode: {} }, now = null;
const load = () => getJSON("data/aides.json").then(d => H = d).catch(() => {});
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const vowel = n => /^[aeiouyhàâéèêëîïôùûœ]/i.test(n);
function because(noun, answer){
  const fem = answer === "une", genre = fem ? "féminin" : "masculin";
  return /^[aeiouyhàâéèêëîïôùûœ]/i.test(noun) ? `${cap(noun)} est un nom ${genre}. On dit donc ${answer} ${noun}.`
    : `On dit ${fem ? "la" : "le"} ${noun}. ${cap(noun)} est un nom ${genre}. On dit donc ${answer} ${noun}.`;
}
function hint(a, i){
  if (a.skill === "un-une"){ const n = a.items[i].noun; return vowel(n) ? `Mets un petit mot devant ${n} : est-ce un nom masculin ou féminin ?` : `Quel petit mot dis-tu devant ${n}, le ou la ?`; }
  if (a.dialogue){ const l = a.dialogue[a.questions[i].line], who = l.role < 0 ? "Le conteur" : a.roles[l.role]; return `${who} le dit dans l’histoire. Réécoute sa phrase.`; }
  return H.exercices[a.id]?.[0][i] || "";
}
function rule(a, i){
  if (a.skill === "un-une") return because(a.items[i].noun, a.items[i].answer);
  return a.dialogue ? "" : H.exercices[a.id]?.[1] || "";
}
/* conseil de méthode pour une page sans exercice corrigé, selon la leçon et le niveau */
function method(lv, toc, page){
  const e = toc?.units?.find(u => page >= u.start && page <= u.end)?.entries.filter(e => e.page <= page).pop(), m = H.methode[e?.kind];
  return m ? m[["cp", "ce1"].includes(lv) ? 0 : 1] || m[0] : "";
}

const face = pose => `<img class="prof-img" src="media/ui/professeur-${pose}.svg" alt="" width="200" height="212">`;

/* ---------- parcours individuel : une petite carte sous la réponse ---------- */
const off = () => store.get("prof") === "off";
async function ask(after, a, i){
  const card = document.createElement("aside"); card.className = "prof"; card.setAttribute("aria-label", "Professeur Éclair");
  after.after(card);
  const me = now = { card, a, i, open: false, state: "" };
  await load(); if (now === me) draw();
}
function draw(){
  const { card, a, i, open, state } = now, h = hint(a, i), r = rule(a, i);
  if (!h && !r) return card.remove();
  if (off()){ card.className = "prof off"; card.innerHTML = '<button type="button" data-prof="on">Activer les indices du Professeur Éclair</button>'; return; }
  card.className = "prof" + (open ? " open" : "");
  const text = state === "right" ? r : h;
  card.innerHTML = state === "right" && !r ? "" : `${face(!open ? "salut" : state === "right" ? "bravo" : "pense")}<div class="prof-b"><div class="prof-h"><button type="button" data-prof="toggle" aria-expanded="${open}"><b>Professeur Éclair</b><span>${open ? "Replier" : state === "right" ? "Voir la règle" : "Un indice"}</span></button></div>
    ${open ? `<p role="status">${esc(text)}</p><button type="button" class="prof-off" data-prof="off">Ne plus m’aider</button>` : ""}</div>`;
}
const wrong = () => { if (now && !off()){ now.state = "wrong"; now.open = true; draw(); now.card.scrollIntoView({ block: "nearest" }); } };          // l’élève peut réessayer tout de suite
const right = () => { if (now && !off()){ now.state = "right"; now.open = true; draw(); } };          // la règle vient après la bonne réponse
document.addEventListener("click", e => {
  const b = e.target.closest?.("[data-prof]"); if (!b || !now) return;
  if (b.dataset.prof === "toggle") now.open = !now.open;
  else { store.set("prof", b.dataset.prof === "off" ? "off" : "on"); now.open = b.dataset.prof === "on"; }
  draw(); now.card.querySelector("button")?.focus({ preventScroll: true });
});
window.eclair.prof = { load, hint, rule, because, method, face, ask, wrong, right };
load();
}
