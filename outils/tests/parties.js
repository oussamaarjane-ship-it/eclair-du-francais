/* CP : un bouton de son par partie, chaque mot et chaque dessin parle et s’entoure. UNITE=1..6 (toutes par défaut). */
const { chromium, ok, open, shot, end, BASE } = require("./commun");
const fs = require("fs"), D = JSON.parse(fs.readFileSync(__dirname + "/../../data/cp-parties.json"));
const start = [8, 40, 72, 104, 136, 168], U = process.env.UNITE;
const pages = Object.keys(D).map(Number).filter(n => !U || start.findLastIndex(s => s <= n) + 1 === +U);
const said = p => p.evaluate(() => window.__said.splice(0));
const go = async (p, n) => { await p.goto("about:blank"); await p.goto(`${BASE}index.html#cp-p${String(n).padStart(3, "0")}`); await p.waitForSelector(`#fp-${n} .lv-part`); };
(async () => {
  for (const n of pages) for (const q of D[n]){
    if (!q.n || !q.e.length || /unité|semaine|date/i.test(q.n)) ok(false, `p. ${n} : partie « ${q.n} »`);
    for (const e of q.e) if (!e.t || e.b.some(x => x < -.001 || x > 1) || e.b[0] + e.b[2] > 1.001 || e.b[1] + e.b[3] > 1.001 || /Semaine \d|^Unité \d/.test(e.t)) ok(false, `p. ${n} : élément`, e);
  }
  const b = await chromium.launch();
  for (const [name, o] of [["ordinateur", {}], ["téléphone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]){
    const p = await open(b, o); let bad = [], covered = [];
    for (const n of pages){
      await go(p, n);
      const r = await p.evaluate(n => { const g = document.querySelector("#fp-" + n), W = g.getBoundingClientRect();
        const parts = [...g.querySelectorAll(".lv-part")].map(x => x.getBoundingClientRect());
        return { parts: parts.length, dits: g.querySelectorAll(".lv-dit").length, out: parts.filter(x => x.left < W.left || x.right > W.right + 1).length, near: parts.some((a, i) => parts.some((c, j) => j > i && Math.hypot(a.x - c.x, a.y - c.y) < a.width)) }; }, n);
      const E = D[n].reduce((s, q) => s + q.e.length, 0); if (r.parts !== D[n].length || r.dits !== E || r.out || r.near) bad.push([n, r]);
      /* le milieu de chaque mot est atteignable (sauf sous la pastille du coin, sur un téléphone : le bouton de la partie le lit) */
      const c = await p.evaluate(n => [...document.querySelectorAll(`#fp-${n} .lv-dit`)].filter(x => { x.scrollIntoView({ block: "nearest" }); const r = x.getBoundingClientRect(), pts = [[.5, .5], [.2, .5], [.8, .5], [.5, .85], [.15, .85]]; return !pts.some(([a, b]) => { const e = document.elementFromPoint(r.x + r.width * a, r.y + r.height * b); return e?.closest(".lv-dit") === x || e?.closest(".lv-play"); }); }).map(x => x.dataset.t), n);
      if (c.length) covered.push([n, c]);
    }
    ok(!bad.length, `${name} : ${pages.length} pages, boutons et mots en place`, bad); ok(!covered.length, `${name} : tous les mots sont touchables`, covered);
    const n = pages.find(n => D[n].some(q => q.n === "J'entends")); if (n){
      await go(p, n); await said(p); const i = D[n].findIndex(q => q.n === "J'entends"), q = D[n][i];
      await p.locator(`[data-id="dit-${n}-${i}-1"]`).click(); await p.waitForTimeout(30);
      ok((await said(p)).join() === (q.e[1].s || q.e[1].t) && await p.locator(`#fp-${n} .lv-dit.on svg`).isVisible(), `${name} : toucher un dessin le dit et l’entoure`); await shot(p, "partie-" + name);
      await p.locator(`button[data-part="${n}-${i}"]`).click(); await p.waitForFunction(k => window.__said.length >= k, q.e.length, { timeout: 15000 });
      await p.waitForTimeout(700); const s = await said(p); ok(s.join() === q.e.map(e => e.s || e.t).join(), `${name} : le bouton lit seulement sa partie`, s);
      await p.evaluate(n => document.querySelector(`#fp-${n} img`).click(), n); await p.waitForTimeout(100); ok(!(await said(p)).length, `${name} : l’en-tête de la page ne parle pas`);
    }
    ok(!p.errors.length, `${name} : aucune erreur`, p.errors); await p.context().close();
  }
  await end(b);
})();
