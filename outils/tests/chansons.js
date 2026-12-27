/* Chansons de la maternelle : le bouton « Je chante » sur la page, le lecteur, les paroles. node outils/tests/chansons.js
   En parallèle : PART=0/4, 1/4, 2/4, 3/4. */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const SIZES = { ordinateur: { viewport: { width: 1366, height: 768 } }, telephone: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } };
const [PART, OF] = (process.env.PART || "0/1").split("/").map(Number); let k = 0;
(async () => {
  const b = await chromium.launch();
  for (const [n, o] of Object.entries(SIZES)) for (const lv of ["ps", "ms", "gs"]){
    const p = await open(b, { ...o, deviceScaleFactor: 2 }); await p.goto(BASE + "index.html");
    const acts = await p.evaluate(l => fetch(`data/${l}-activities.json`).then(r => r.json()), lv);
    for (const a of acts){ if (k++ % OF !== PART) continue;
      const T = s => `${a.id} · ${n} · ${s}`, page = "#" + lv + "-p" + String(a.pdfPage).padStart(3, "0");
      await p.goto("about:blank"); await p.goto(BASE + "index.html" + page);
      const go = p.locator(`[data-song="${a.id}"]`); await go.waitFor();
      ok(await go.evaluate(x => { const r = x.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return x.contains(t) && r.height >= 40 && r.left >= 0 && r.right <= innerWidth; }), T("bouton visible, assez grand"));
      await p.waitForFunction(() => [...document.querySelectorAll(".lv-page img")].every(i => i.complete)); await shot(p, `${a.id}-${n}-page`);
      await go.click(); await p.waitForFunction(() => !document.getElementById("mini").hidden && document.getElementById("mCur").textContent !== "0:00");
      ok(await p.textContent("#mTitle") === a.title, T("la chanson joue")); await shot(p, `${a.id}-${n}-joue`);
      if (a.extra){ await p.evaluate(() => __said.splice(0)); await p.locator(`.lv-play[data-play="${a.pdfPage}"]`).click(); await p.waitForFunction(() => __said.length); ok(await p.evaluate(() => document.getElementById("mini").hidden), T("la page se lit toujours, la chanson s’arrête")); await go.click(); }
      await p.click("#mLyrics"); await p.waitForSelector("#lyrics li"); ok(await p.locator("#lyrics button").count() === a.lyrics.filter(l => l && !/^\(/.test(l)).length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), T("paroles"));
      await p.click(".song .player #sPlay, .song .player #sResume, .song .player #sPause >> visible=true").catch(() => {}); await shot(p, `${a.id}-${n}-paroles`);
      await p.click("a.backArrow"); await p.waitForFunction(h => location.hash === h, page); ok(p.errors.length === 0, T("retour à la page, aucune erreur"), p.errors);
    }
    await p.context().close();
  }
  await end(b);
})();
