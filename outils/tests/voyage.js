/* Voyage : une vraie photo pour chaque mot et chaque escale, sur les 9 niveaux, avec son auteur. [TAILLE=telephone] node outils/tests/voyage.js */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const SIZES = { ordinateur: { viewport: { width: 1366, height: 768 } }, telephone: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } };
(async () => {
  const b = await chromium.launch();
  for (const [n, o] of Object.entries(SIZES).filter(([n]) => !process.env.TAILLE || n === process.env.TAILLE)){
    const p = await open(b, o), T = s => `${n} · ${s}`, bad = []; p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
    const go = async h => { await p.goto("about:blank"); await p.goto(BASE + "index.html#" + h); }, wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    const seen = (sel, count) => p.waitForFunction(([s, c]) => { const l = [...document.querySelectorAll(s)]; return l.length === c && l.every(i => i.complete && i.naturalWidth > 0); }, [sel, count]).then(() => true, () => false);
    await go("voyage"); await p.waitForSelector(".vy-stop"); await p.evaluate(() => localStorage.setItem("eclair.voyageOpen", "true"));
    const trip = await p.evaluate(async () => (await fetch("data/voyage.json")).json()), info = await p.evaluate(async () => (await fetch("data/voyage-photos.json")).json());
    const files = [...Object.values(trip).flat().flatMap(u => [u.photo, ...u.words.map(w => w.src)]), ...["ps", "ms", "gs"].flatMap(l => [...info[l].escales, ...Object.values(info[l].mots).map(m => m[0])])];
    ok(files.length === 6 * 66 + 9 + ["ps", "ms", "gs"].reduce((t, l) => t + Object.keys(info[l].mots).length, 0) && files.every(f => info.credits[f?.match(/^media\/voyage\/(.+)\.webp$/)?.[1]]), T("chaque mot et chaque escale ont une photo et un auteur"));
    for (const lv of ["ps", "ms", "gs", "cp", "ce1", "ce2", "cm1", "cm2", "ce6"]){
      const small = !!info[lv], units = small ? 3 : 6; await go("voyage/" + lv);
      ok(await seen(".vy-b > img", units) && await wide(), T(lv + " : photos des escales")); await shot(p, `carte-${lv}-${n}`);
      for (let u = 1; u <= units; u++){ await go(`voyage/${lv}/album/${u}`); if (!await seen(".vy-sk em img", 10) || !await wide()) ok(false, T(`album ${lv} ${u}`)); }
      await go(`voyage/${lv}/1`); ok(small ? await p.waitForSelector(".vy-choice img").then(() => true) : await seen(".vy-emo img", 1), T(lv + " : photo dans le jeu")); ok(await wide(), T(lv + " : jeu sans débordement")); await shot(p, `jeu-${lv}-${n}`);
    }
    await go("voyage/photos"); await p.waitForSelector(".vy-credits li"); ok(await p.locator(".vy-credits li").count() === Object.keys(info.credits).length && await wide(), T("crédits des photos"));
    ok(!p.errors.length && !bad.length, T("aucune erreur, aucun fichier absent"), [p.errors, bad]); await p.context().close();
  }
  await end(b);
})().catch(e => { console.error("✗", e.message.slice(0, 500)); process.exit(1); });
