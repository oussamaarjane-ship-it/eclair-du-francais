/* Mon imagier (maternelle) : images et mots, écoute en suite, jeu complet, erreurs douces, tailles d’écran. */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const errors = [], bad = [];
const go = async (p, h) => { await p.goto("about:blank"); await p.goto(BASE + "index.html#" + h); await p.waitForSelector(".im"); await p.waitForTimeout(200); };
const said = p => p.evaluate(() => __said.splice(0));
(async () => {
  const b = await chromium.launch(), p = await open(b, { viewport: { width: 1366, height: 768 } }); p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  for (const lv of ["ps", "ms", "gs"]) for (const n of [1, 2, 3]){
    await go(p, `${lv}-imagier-${n}`); const r = await p.evaluate(async ([lv, n]) => { const d = (await (await fetch(`data/${lv}-imagier.json`)).json())[n].words, im = [...document.querySelectorAll(".im-card img")]; im.forEach(i => { i.loading = "eager"; }); await Promise.all(im.map(i => i.decode().catch(() => 0))); return [d.length, im.filter(i => i.naturalWidth > 60).length, new Set(d.map(w => w.w)).size]; }, [lv, n]);
    ok(r[0] === r[1] && r[0] === r[2] && r[0] > 10, `${lv} ${n} : ${r[0]} images`, r); }
  await go(p, "ps-imagier-2"); await said(p); await p.locator(".im-card").nth(1).click(); ok((await said(p)).join() === "Un sèche-mains", "toucher une image dit son mot");
  await p.click("#imAll"); await p.waitForTimeout(1700); const t = await said(p); ok(t.length >= 2 && t[0] === "Le dentifrice" && t[1] === "Un sèche-mains", "Tout écouter : les mots à la suite", t); await p.click("#imAll"); await said(p); await p.waitForTimeout(900); ok(!(await said(p)).length && /Tout écouter/.test(await p.textContent("#imAll")), "Arrêter");
  await p.click("#imAll"); await p.click('.im-tabs a[aria-label^="Imagier 3"]'); await p.waitForTimeout(1200); await said(p); await p.waitForTimeout(900); ok(!(await said(p)).length && await p.locator('.im-tabs [aria-current]').textContent() === "3", "changer d’imagier arrête la voix");
  for (const [lv, n] of [["ps", 3], ["gs", 4]]){
    await go(p, `${lv}-imagier-1-jeu`); let wrong = 0; await p.waitForTimeout(700);
    for (let k = 0; k < 8; k++){
      await p.waitForFunction(k => document.querySelectorAll(".im-stars .d").length === k && !document.querySelector(".im-card.ok") && __said.some(t => /^Touche /.test(t)), k); if (k === 0) ok(await p.locator(".im-choice .im-card").count() === n, `${lv} : ${n} images au choix`);
      const w = (await said(p)).filter(t => /^Touche /.test(t)).pop().slice(7, -1).toLowerCase(), names = await p.evaluate(() => [...document.querySelectorAll(".im-choice .im-card b")].map(x => x.textContent.trim().toLowerCase())), i = names.indexOf(w); if (i < 0){ ok(false, "mot demandé absent", [w, names]); break; }
      if (k === 0){ const c = p.locator(".im-choice .im-card").nth((i + 1) % n); await c.click(); const s = await said(p); wrong = /^Ça, c/.test(s[0]) && s[0].toLowerCase().includes("touche " + w) && await p.locator(".im-stars .d").count() === 0; ok(wrong, "erreur : le mot touché est dit, puis la consigne", s); }
      await p.locator(".im-choice .im-card").nth(i).click(); }
    await p.waitForSelector(".im-win"); ok(await p.locator(".im-got img").count() === 8, `${lv} : bravo, 8 images gagnées`); await shot(p, "imagier-bravo-" + lv); await p.click("#imAgain"); await p.waitForSelector(".im-choice"); ok(await p.locator(".im-stars .d").count() === 0, "rejouer"); }
  await go(p, "ps-imagier-1"); await p.evaluate(() => { SpeechSynthesisUtterance = undefined; eclair.utter = () => null; }); await p.locator(".im-card").first().click(); ok(/voix française/.test(await p.textContent("#imNote")), "sans voix française : message clair");
  await p.click(".lx-row a"); await p.waitForSelector(".bb"); ok(/#ps$/.test(p.url()), "retour à « Mes livres »"); errors.push(...p.errors);
  for (const [n, o] of [["1536", { viewport: { width: 1536, height: 1024 } }], ["bas", { viewport: { width: 1280, height: 600 } }], ["tablette", { viewport: { width: 1180, height: 820 }, hasTouch: true }], ["tablette debout", { viewport: { width: 820, height: 1180 }, hasTouch: true }], ["téléphone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["petit téléphone", { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }]]){
    const m = await open(b, o), out = []; for (const h of ["ms-imagier-1", "ps-imagier-1-jeu", "gs-imagier-2-jeu"]){ await go(m, h); out.push(...await m.evaluate(h => [...(document.documentElement.scrollWidth > innerWidth ? [h + " déborde"] : []), ...(/jeu/.test(h) && document.documentElement.scrollHeight > innerHeight + 1 ? [h + " défile " + document.documentElement.scrollHeight] : []), ...[...document.querySelectorAll(".im a,.im button")].filter(x => { x.scrollIntoView({ block: "center", behavior: "instant" }); const r = x.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t === x || x.contains(t)); }).map(x => h + " couvert " + x.className + x.id)], h)); }
    ok(!out.length, n + " : rien ne déborde, tout se touche", out); errors.push(...m.errors); await m.context().close(); }
  ok(!errors.length && !bad.length, "aucune erreur, aucun fichier manquant", [errors, bad]); await end(b);
})().catch(e => { console.error("✗", e.message.slice(0, 500)); process.exit(1); });
