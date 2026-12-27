/* Bibliothèque des unités, leçon « Le son [a] » et habillage des activités du CP. */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const errors = [], bad = [];
const go = async (p, h) => { await p.goto("about:blank"); await p.goto(BASE + "index.html#" + h); await p.waitForTimeout(500); };
const go2 = async (p, h, s) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForFunction(([h, s]) => location.hash === "#" + h && document.querySelector(s), [h, s]); await p.waitForTimeout(60); };
const said = p => p.evaluate(() => __said.splice(0)), fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const loaded = (p, s) => p.evaluate(async s => { const l = [...document.querySelectorAll(s + " img")]; await Promise.all(l.map(i => i.decode().catch(() => 0))); return l.length > 0 && l.every(i => i.naturalWidth > 0); }, s);
/* bouton visible et non recouvert, au besoin après défilement */
const covered = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].filter(x => x.offsetWidth).filter(x => { x.scrollIntoView({ block: "center", behavior: "instant" }); const r = x.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t === x || x.contains(t)); }).map(x => x.className + " " + x.textContent.trim().slice(0, 20)), s);
(async () => {
  const b = await chromium.launch();
  const p = await open(b, { viewport: { width: 1536, height: 1024 } }); p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  await go(p, "cp"); ok(await p.locator(".bb-book").count() === 6 && await loaded(p, ".bb-shelves"), "six livres avec leur couverture");
  ok(await p.evaluate(() => [...document.querySelectorAll(".bb-t")].map(x => x.textContent).join()) === "L’école,La famille,Les animaux,La santé,La nature,Les vacances", "titres des unités"); ok(!await p.isVisible("header.top") && await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "les deux étagères tiennent dans l’écran");
  for (const [i, pg] of [[0, 8], [1, 40], [2, 72], [3, 104], [4, 136], [5, 168]]){ await go(p, "cp"); await p.locator(".bb-book").nth(i).click(); await p.waitForSelector(".lv-page img"); ok(await p.locator("#fp-" + pg).count() === 1, `unité ${i + 1} → page ${pg}`); }
  await go(p, "cp-p014"); await p.click(".lv-back"); await p.waitForSelector(".bb-go:not(.bb-cahier)"); ok(/Reprendre p\. 14/.test(await p.textContent(".bb-go:not(.bb-cahier)")), "« Reprendre p. 14 »"); await p.click(".bb-go:not(.bb-cahier)"); await p.waitForSelector("#fp-14"); ok(true, "… rouvre la page 14");
  await p.click(".lv-back"); await p.click(".bb-back"); await p.waitForTimeout(400); ok(await p.isVisible("#levels") && await p.isVisible("header.top"), "« Mes manuels » → les niveaux, bandeau d’origine remis");
  /* leçon */
  await go(p, "cp-p014"); await p.click(".lv-lesson"); await p.waitForSelector(".lc-card"); ok(await p.locator(".lc-card").count() === 5 && await loaded(p, ".lc-cards"), "pastille [a] → étape 1, cinq images"); await said(p);
  for (let i = 0; i < 5; i++) await p.locator(".lc-card").nth(i).click();
  let t = await said(p); ok(t.join() === "Imam,Mila,papa,mamie,lama", "chaque image dit son mot", t); ok(await p.isVisible(".lc-card i em"), "le mot s’affiche, « a » en rouge"); await shot(p, "lecon-1");
  await p.click("#lcNext"); await p.waitForSelector(".lc-scene"); ok(/lecon-a-2$/.test(p.url()) && await p.locator(".lc-steps .d").count() === 2 && await loaded(p, ".lc-scene"), "étape 2");
  await p.click(".lc-big"); await p.click(".lc-letters"); await p.click(".lc-word.w0"); await p.click(".lc-word.w1"); t = await said(p); ok(t.join() === "a,a,Imam,Mila", "haut-parleurs et lettres", t); await shot(p, "lecon-2");
  await p.click("#lcNext"); await p.waitForSelector(".find"); await said(p); ok(await p.isHidden("#lcNext"), "étape 3 : suite cachée avant la réussite");
  const c = i => p.locator(".lc-card").nth(i).click(); await c(1); ok(/on n’entend pas/.test(await p.textContent("#lcReply")) && await p.locator(".lc-card.no").count() === 1, "« livre » : pas de [a]"); await c(0); ok(/On entend/.test(await p.textContent("#lcReply")), "« lama » trouvé"); await c(0); ok(/Encore 2/.test(await p.textContent("#lcReply")), "la même image ne compte qu’une fois"); await c(2); await c(4);
  ok(/Bravo/.test(await p.textContent("#lcReply")) && await p.isVisible("#lcNext"), "bravo et suite"); await p.waitForTimeout(200); await shot(p, "lecon-3"); await p.click("#lcAgain"); ok(await p.locator(".lc-card.ok").count() === 0 && await p.isHidden("#lcNext"), "recommencer"); await c(0); await c(2); await c(4); await p.click("#lcNext"); await p.waitForSelector("#fp-15"); ok(true, "→ page 15");
  await p.goBack(); await p.waitForSelector(".find"); await p.click(".lc-prev"); await p.waitForSelector(".lc-scene"); await p.click(".lx-see"); await p.waitForSelector("#fp-14"); ok(true, "retour, puis « Voir le manuel »");
  await go(p, "cp-lecon-zz"); ok(await p.isVisible(".bb"), "leçon inconnue → unités");
  await go(p, "cp-lecon-a-2"); await p.evaluate(() => { SpeechSynthesisUtterance = undefined; eclair.utter = () => null; }); await p.click(".lc-big"); ok(/voix française/.test(await p.textContent("#lcNote")), "sans voix française : message clair");
  /* toutes les leçons, GS et CP : images présentes, son dans le mot, étape 3 réussie */
  await go(p, "cp"); for (const lv of ["cp", "gs"]){ const L = await p.evaluate(lv => fetch(`data/${lv}-lecons.json`).then(r => r.json()), lv), out = [];
    for (const [k, d] of Object.entries(L)){ if (k === "a" && lv === "cp") continue;
      for (const st of [1, 2]){ await go2(p, `${lv}-lecon-${k}${st > 1 ? "-" + st : ""}`, st > 1 ? ".lc-scene" : ".lc-card"); if (!await loaded(p, st > 1 ? ".lc-scene" : ".lc-cards")) out.push(k + " image " + st); if (!await fits(p)) out.push(k + " déborde"); }
      await said(p); await p.click(".lc-big"); if (!(await said(p)).length) out.push(k + " muet");
      await go2(p, `${lv}-lecon-${k}-3`, ".find"); const F = await p.evaluate(([lv, k]) => fetch(`data/${lv}-lecons.json`).then(r => r.json()).then(L => { const s = L[k].steps?.[2] || L[k]; return (s.find || s.cards || []).map(x => x[2]); }), [lv, k]);
      for (let i = 0; i < F.length; i++) if (F[i] === 1) await p.locator(".lc-card").nth(i).click(); if (!await p.isVisible("#lcNext")) out.push(k + " étape 3"); }
    ok(!out.length, `${lv.toUpperCase()} : ${Object.keys(L).length} leçons complètes`, out); }
  /* activités */
  for (const [h, k] of [["cp-u01-p012-oral", "Dialogue"], ["cp-u01-p018-exercice", "Exercice"], ["cp-u01-p008-chant", "Chant"], ["cp-u01-p009-poesie", "Poésie"]]){ await go(p, h); ok(await p.isVisible(".lx-act .lv-top") && (await p.textContent(".lx-crumb")).includes("L’école/" + k) && !await p.isVisible("header.top"), k + " : même bandeau"); await shot(p, "act-" + k); await p.click(".lx-back"); await p.waitForSelector(".lv-page"); }
  for (const [lv, n] of [["ps", 6], ["ms", 6], ["gs", 6], ["ce1", 6], ["ce2", 6], ["cm1", 6], ["cm2", 6], ["ce6", 6]]){ await go(p, lv); ok(await p.locator(".bb-book").count() === n && await loaded(p, ".bb-shelves") && !await p.isVisible("header.top") && await fits(p), lv + " : étagère de six livres"); }
  await go(p, ""); ok(await p.isVisible(".landscape") && await p.isVisible("header.top") && !await p.evaluate(() => document.body.classList.contains("cp-ui")), "accueil intact");
  errors.push(...p.errors);
  for (const [n, o] of [["ordinateur", { viewport: { width: 1366, height: 768 } }], ["bas", { viewport: { width: 1280, height: 600 } }], ["tablette", { viewport: { width: 1180, height: 820 }, hasTouch: true }], ["tablette debout", { viewport: { width: 820, height: 1180 }, hasTouch: true }], ["téléphone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["petit téléphone", { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }]]){
    const m = await open(b, o), out = []; await m.addInitScript(() => { try { localStorage.setItem("eclair.pos.cp", "14"); } catch (e) {} });
    for (const h of ["cp", "cp-lecon-a", "cp-lecon-a-2", "cp-lecon-a-3", "cp-u01-p012-oral", "cp-u01-p018-exercice"]){ await go(m, h); if (!await fits(m)) out.push(h + " déborde"); const x = await covered(m, ".view:not([hidden]) :is(.lv-ui a,.lv-ui button)"); if (x.length) out.push(h, ...x); }
    ok(!out.length, n + " : rien ne déborde, tout se touche", out); errors.push(...m.errors); await m.context().close();
  }
  ok(!errors.length && !bad.length, "aucune erreur, aucun fichier manquant", [errors, bad]); await end(b);
})().catch(e => { console.error("✗", e.message.slice(0, 500)); process.exit(1); });
