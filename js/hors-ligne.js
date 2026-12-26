/* L’Éclair du français — « Hors connexion » : installer le site et télécharger une unité à la fois.
   Les fichiers vont dans le stockage du navigateur (Cache Storage). Les résultats de l’élève sont ailleurs (localStorage) :
   supprimer un téléchargement n’y touche pas. */
"use strict";
{
const E = window.eclair;
const { $, esc, getJSON, level } = E;
const can = "serviceWorker" in navigator && "caches" in window && isSecureContext && location.protocol !== "file:";
const BASE = new URL("./", location.href).href, P = "eclair|" + new URL(BASE).pathname + "|", STATE = BASE + "__etat";
const mo = n => n < 1e6 ? "moins de 1 Mo" : (n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(".", ",") + " Mo";
const cacheOf = id => P + "unite-" + id;
let box = null, from = null, lv = "cp", list = null, installer = null;
const jobs = {};                                    // téléchargements en cours : { ctl, got, total, msg }
const notes = {};                                   // dernier message par unité

if (can) addEventListener("load", () => navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {}));
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installer = e; if (box) draw(); });
addEventListener("appinstalled", () => { installer = null; if (box) draw(); });

/* ---------- état d’une unité ---------- */
async function manifest(fresh){ if (list && !fresh) return list; const r = await fetch("data/hors-ligne.json", { cache: "no-cache" }); if (!r.ok) throw new Error("liste"); return list = await r.json(); }
async function state(id){ if (!(await caches.has(cacheOf(id)))) return null; const r = await (await caches.open(cacheOf(id))).match(STATE); return r ? r.json() : { files: {}, missing: [] }; }
async function status(id){
  const u = list.units[id], s = await state(id), total = u.files.reduce((t, f) => t + f[1], 0);
  if (!s) return { k: "none", total, got: 0 };
  const got = u.files.filter(f => s.files[f[0]] === f[2]).reduce((t, f) => t + f[1], 0), left = u.files.filter(f => s.files[f[0]] !== f[2]);
  return { k: !left.length ? "full" : s.done ? "old" : "part", total, got, left: left.length, missing: s.missing || [] };
}

/* ---------- télécharger, reprendre, mettre à jour ---------- */
async function download(id){
  if (jobs[id]) return;
  const ctl = new AbortController(), job = jobs[id] = { ctl, got: 0, total: 1 }; notes[id] = ""; draw();
  let s, c, dirty = 0; const save = () => { dirty = 0; return c.put(STATE, new Response(JSON.stringify(s), { headers: { "Content-Type": "application/json" } })); };
  try {
    const u = (await manifest(true)).units[id]; job.total = u.files.reduce((t, f) => t + f[1], 0);
    const before = await state(id); s = before || { files: {}, missing: [] }; s.missing = [];
    const todo = u.files.filter(f => s.files[f[0]] !== f[2]); job.got = job.total - todo.reduce((t, f) => t + f[1], 0);
    const need = job.total - job.got, room = await navigator.storage?.estimate?.().catch(() => null);
    if (room?.quota && room.quota - room.usage < need * 1.05) throw Object.assign(new Error(), { name: "QuotaExceededError", free: room.quota - room.usage });
    navigator.storage?.persist?.().catch(() => {});
    c = await caches.open(cacheOf(id)); await save(); tick(id);
    let k = 0, stop = null;
    const one = async () => {
      while (k < todo.length && !stop){
        const [f, size, hash] = todo[k++];
        try {
          const r = await fetch(BASE + f + "?v=" + hash, { cache: "no-store", signal: ctl.signal });
          if (r.status === 404){ s.missing.push(f); continue; }
          if (!r.ok) throw new Error("réseau");
          const b = await r.blob();                    // lu en entier : une coupure ne laisse pas un fichier tronqué
          await c.put(BASE + f, new Response(b, { headers: { "Content-Type": r.headers.get("Content-Type") || b.type, "Content-Length": String(b.size) } }));
          s.files[f] = hash; job.got += size; tick(id); if (++dirty >= 12) await save();
        } catch (x) { stop ||= x; ctl.abort(); }
      }
    };
    await Promise.all([one(), one(), one(), one()]);
    if (stop) throw stop;
    /* les fichiers qui ne servent plus sont retirés à la mise à jour */
    const used = new Set(u.files.map(f => f[0])); for (const f of Object.keys(s.files)) if (!used.has(f)){ delete s.files[f]; await c.delete(BASE + f); }
    s.done = !s.missing.length; s.at = Date.now(); await save();
    notes[id] = s.done ? "" : `${s.missing.length} fichier${s.missing.length > 1 ? "s" : ""} introuvable${s.missing.length > 1 ? "s" : ""} sur le site. Le reste est prêt.`;
  } catch (x) {
    if (c && s) await save().catch(() => {});
    notes[id] = job.cancel ? "Arrêté. Tu peux reprendre où tu en étais."
      : x.name === "QuotaExceededError" ? `Pas assez de place sur l’appareil${x.free != null ? ` (${mo(Math.max(0, x.free))} libres)` : ""}. Supprime une unité, puis reprends.`
      : navigator.onLine === false ? "Connexion coupée. Reprends quand internet revient." : "Le téléchargement s’est interrompu. Tu peux le reprendre.";
  }
  delete jobs[id]; draw();
}
function cancel(id){ if (jobs[id]){ jobs[id].cancel = true; jobs[id].ctl.abort(); } }
async function remove(id){ await caches.delete(cacheOf(id)); notes[id] = "Téléchargement supprimé. Les résultats sont gardés."; draw(); }
function tick(id){
  const j = jobs[id], b = box?.querySelector(`[data-unit="${id}"]`); if (!j || !b) return;
  const p = b.querySelector("progress"); if (p) p.value = j.got / j.total; const t = b.querySelector(".hl-size"); if (t) t.textContent = `${mo(j.got)} sur ${mo(j.total)}`;
}

/* ---------- fenêtre ---------- */
async function open(id){
  close(); from = document.activeElement; if (level(id)) lv = id;
  box = document.createElement("div"); box.id = "hors"; box.className = "ec-win";
  box.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="hlT" tabindex="-1"><button type="button" class="ec-x" data-hl="close" aria-label="Fermer">✕</button><h2 id="hlT">Hors connexion</h2><div id="hlBody"><p>Un instant…</p></div></div>`;
  document.body.append(box); box.addEventListener("click", click); box.addEventListener("keydown", keys);
  box.firstElementChild.focus({ preventScroll: true }); await draw();
}
function keys(e){
  if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); return close(); }
  if (e.key !== "Tab") return;
  const l = [...box.querySelectorAll("button:enabled")], i = l.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === l.length - 1){ e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
}
function close(){ if (!box) return; box.remove(); box = null; if (from?.isConnected) from.focus({ preventScroll: true }); }
let drawing = 0;
async function draw(){
  if (!box) return;
  const n = ++drawing, body = box.querySelector("#hlBody");
  if (!can){ body.innerHTML = "<p>Ce navigateur ne permet pas de garder les unités hors connexion. Essaie avec une version récente de Chrome, Edge, Firefox ou Safari.</p>"; return; }
  try { await manifest(); } catch { if (n === drawing && box) body.innerHTML = '<p>La liste des unités est introuvable. Vérifie internet, puis réessaie.</p><button type="button" class="ec-btn" data-hl="retry">Réessayer</button>'; return; }
  const [toc, all] = await Promise.all([getJSON(level(lv).toc), Promise.all(Object.keys(list.units).map(async id => [id, await status(id)]))]);
  if (n !== drawing || !box) return;
  const st = Object.fromEntries(all), used = all.reduce((t, [, s]) => t + (s.got || 0), 0), voice = E.frVoice(), focus = document.activeElement?.dataset?.hl && document.activeElement.closest("[data-unit]")?.dataset.unit;
  body.innerHTML = `<p>Télécharge une unité avec internet, puis ouvre-la partout sans internet : pages, chants, poésies, exercices et classe interactive.</p>
    ${installer ? '<button type="button" class="ec-btn gold" data-hl="install">Installer L’Éclair sur cet appareil</button>' : ""}
    <div class="ec-tabs" role="group" aria-label="Niveau">${E.allLevels.map(l => `<button type="button" data-lv="${l.id}" aria-pressed="${l.id === lv}">${esc(l.name)}</button>`).join("")}</div>
    <ul class="hl-list">${toc.units.map(u => {
      const id = `${lv}-${u.n}`, s = st[id], j = jobs[id], title = u.title || u.entries.find(e => e.kind === "chant")?.title || "";
      const b = (k, t, c = "") => `<button type="button" class="ec-btn ${c}" data-hl="${k}">${t}</button>`;
      return `<li data-unit="${id}"><div class="hl-n"><b>${toc.books ? esc(toc.books[u.book - 1].title) : "Unité " + u.n}</b><span>${esc(title)}</span></div>
        <span class="hl-size">${j ? `${mo(j.got)} sur ${mo(j.total)}` : s.k === "full" ? `Prête · ${mo(s.total)}` : s.k === "none" ? `Environ ${mo(s.total)}` : s.k === "old" ? `Mise à jour · ${mo(s.total - s.got)}` : `${mo(s.got)} sur ${mo(s.total)}`}</span>
        <div class="hl-do">${j ? b("cancel", "Annuler") : s.k === "none" ? b("get", "Télécharger cette unité", "gold") : (s.k === "full" ? "" : b("get", s.k === "old" ? "Mettre à jour" : "Reprendre", "gold")) + b("del", "Supprimer")}</div>
        ${j ? `<progress max="1" value="${j.got / j.total}" aria-label="Téléchargement de l’unité ${u.n}"></progress>` : ""}${notes[id] ? `<p role="status">${esc(notes[id])}</p>` : ""}</li>`; }).join("")}</ul>
    <p class="hl-note">${used ? `Place utilisée : ${mo(used)}. ` : ""}Les chants et les poésies enregistrés marchent sans internet. ${!voice ? "La voix qui lit les textes dépend de l’appareil." : voice.localService ? "La voix qui lit les textes est installée sur cet appareil." : "Sur cet appareil, la voix qui lit les textes a besoin d’internet."}</p>`;
  if (focus) box.querySelector(`[data-unit="${focus}"] button`)?.focus({ preventScroll: true });
}
function click(e){
  if (e.target === box) return close();
  const b = e.target.closest("button"); if (!b) return; const id = b.closest("[data-unit]")?.dataset.unit;
  if (b.dataset.lv){ lv = b.dataset.lv; return void draw(); }
  switch (b.dataset.hl){
    case "close": return close();
    case "retry": return void draw();
    case "get": return void download(id);
    case "cancel": return cancel(id);
    case "del": return void remove(id);
    case "install": { const i = installer; installer = null; return void i.prompt().finally?.(draw); }
  }
}
document.addEventListener("click", e => { const b = e.target.closest?.("[data-hors]"); if (b){ e.preventDefault(); open(b.dataset.hors || E.reader.lv || "cp"); } });
window.eclair.hors = { open, close, download, cancel, remove, status: async id => { await manifest(); return status(id); }, cacheOf };
}
