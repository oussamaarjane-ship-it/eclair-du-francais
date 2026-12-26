/* L’Éclair du français — « Partager avec la classe » : QR code et lien d’une page ou d’une activité.
   Le code est dessiné sur l’appareil (js/vendor/qrcode.js). Le lien ne contient que la ressource. */
"use strict";
{
const E = window.eclair;
const { $, esc, pad3, getJSON, level } = E;
const eleve = new URLSearchParams(location.search).has("eleve");
document.body.classList.toggle("eleve", eleve);
const KIND = { oral: "Dialogue", quiz: "Exercice", exercice: "Exercice", chant: "Chant", poesie: "Poésie" };
let box = null, from = null;

function svg(url){
  const qr = qrcode(0, "M"); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), m = 4; let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)){ let k = 1; while (c + k < n && qr.isDark(r, c + k)) k++; d += `M${c + m} ${r + m}h${k}v1h-${k}z`; c += k - 1; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR code du lien"><path fill="#fff" d="M0 0h${n + 2 * m}v${n + 2 * m}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
async function open(target){
  const m = target.match(/^(ps|ms|gs|cp|ce1|ce2|cm1|cm2|ce6)-(?:p(\d+)$|u\d)/); if (!m) return;
  close(); from = document.activeElement;
  const lv = level(m[1]), [toc, acts] = await Promise.all([getJSON(lv.toc), getJSON(lv.activities).catch(() => [])]);
  const a = m[2] ? null : acts.find(x => x.id === target); if (!m[2] && !a) return;
  const n = a ? a.pdfPage : +m[2], u = toc.units.find(x => n >= x.start && n <= x.end), entry = u?.entries.filter(x => x.page <= n).pop();
  const title = a ? a.title : entry?.title || entry?.label || "Page du manuel", printed = E.printedOf(toc, n), url = eclairLien(target, location.href), trial = !ECLAIR_CONFIG.confirmed;
  const others = acts.filter(x => x.pdfPage === n && x !== a);
  box = document.createElement("div"); box.id = "partage";
  box.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="paT" tabindex="-1">
    <button type="button" class="pa-x" data-pa="close" aria-label="Fermer">✕</button>
    <div class="pa-qr">${svg(url)}${trial ? "<b>QR d’essai · ne pas imprimer</b>" : ""}</div>
    <div class="pa-txt"><p class="pa-where">${esc(lv.name)}${u ? ` · Unité ${u.n}` : ""} · Page ${printed}</p><h2 id="paT">${esc(title.replace(/ ([»!?:;])/g, "\u00a0$1").replace(/« /g, "«\u00a0"))}</h2>
      <p>${a ? KIND[a.type] + " à faire sur le téléphone ou la tablette." : "Page du manuel à ouvrir sur le téléphone ou la tablette."}</p>
      <button type="button" class="pa-copy" data-pa="copy">Copier le lien</button>
      <label class="sr" for="paUrl">Lien</label><input id="paUrl" readonly value="${esc(url)}"><p id="paMsg" role="status"></p>
      ${a || others.length ? `<div class="pa-also"><span>Partager plutôt :</span>${a ? `<button type="button" data-partage="${lv.id}-p${pad3(n)}">La page ${printed}</button>` : ""}${others.map(x => `<button type="button" data-partage="${esc(x.id)}">${KIND[x.type]}</button>`).join("")}</div>` : ""}</div></div>`;
  box.dataset.url = url;
  (document.getElementById("classe") || document.fullscreenElement || document.body).append(box);
  box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-pa=close]")) close(); else if (e.target.closest("[data-pa=copy]")) copy(); });
  box.addEventListener("keydown", e => {
    if (e.key === "Escape"){ e.stopPropagation(); return close(); }
    if (e.key !== "Tab") return;
    const l = [...box.querySelectorAll("button,input")], i = l.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === l.length - 1){ e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
  });
  box.querySelector(".pa-copy").focus({ preventScroll: true });
}
async function copy(){
  const i = $("paUrl"); let ok = false;
  try { await navigator.clipboard.writeText(i.value); ok = true; } catch { i.focus(); i.select(); try { ok = document.execCommand("copy"); } catch {} }
  $("paMsg").textContent = ok ? "Lien copié." : "Sélectionne le lien et copie-le.";
}
function close(){ if (!box) return; box.remove(); box = null; if (from?.isConnected) from.focus({ preventScroll: true }); }
document.addEventListener("click", e => {
  const b = e.target.closest?.("[data-partage]"); if (!b) return;
  open(b.dataset.partage || `${E.reader.lv}-p${pad3(E.reader.page)}`);
});
addEventListener("hashchange", close);
window.eclair.partage = { open, close, svg, eleve, get box(){ return box; } };
}
