/* Guides pédagogiques : code demandé, étagère, toutes les semaines du sommaire, dessin des pages, recherche, zoom, liens vers le manuel, téléphone. */
const { chromium, BASE, ok, open, shot, end } = require("./commun"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../.."), G = JSON.parse(fs.readFileSync(ROOT + "/data/guides.json")), K = /codeProfs: "([^"]*)"/.exec(fs.readFileSync(ROOT + "/js/config.js", "utf8"))[1];
const prof = async (b, o) => { const p = await open(b, o); await p.addInitScript(k => { try { sessionStorage.setItem("eclair.profs", k); } catch {} }, K); return p; };
const drawn = (p, n) => p.waitForFunction(n => document.querySelector(`.gp-page[data-p="${n}"] .gp-text span`), n, { timeout: 15000 }), num = p => p.inputValue("#gpN");
const go = async (p, h, s) => { await p.goto("about:blank"); await p.goto(BASE + "index.html#" + h); await p.waitForSelector(s); };
const encre = (p, n) => p.evaluate(n => { const c = document.querySelector(`.gp-page[data-p="${n}"] canvas`), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 40) if (d[i] + d[i + 1] + d[i + 2] < 380) k++; return k; }, n);
(async () => {
  const b = await chromium.launch(), errors = [], bad = [];
  const q = await open(b); for (const h of ["guides", "guide-cp", "guide-ce1-p010"]){ await go(q, h, "#profCode"); ok(!await q.locator(".gp-shelf,.gp-page").count(), "fermé sans le code : " + h); }
  await q.goto(BASE + "index.html#niveaux"); ok(await q.locator('.tabs a[href="#guides"]').isVisible(), "« Guides » dans la barre du haut"); errors.push(...q.errors);
  const p = await prof(b); p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  await go(p, "guides", ".gp-card"); ok(await p.locator(".gp-card").count() === Object.keys(G).length, Object.keys(G).length + " guides sur l’étagère"); await p.evaluate(() => Promise.all([...document.querySelectorAll(".gp-card img")].map(i => i.decode()))); await shot(p, "guides");
  await Promise.all([Object.keys(G).slice(0, 4), Object.keys(G).slice(4)].map(async ls => { const p = await prof(b);
    for (const lv of ls){ const g = G[lv], out = []; await go(p, "guide-" + lv, ".gp-page"); await drawn(p, 1);
      if (await p.locator(".gp-page").count() !== g.pages) out.push("pages");
      for (const [u, r] of g.weeks.entries()) for (const [w, n] of r.entries()){ if (w % 4 && w !== r.length - 1) continue; await p.locator(`[data-w="${u}-${w}"]`).click(); await drawn(p, n); if (+await num(p) !== n || await encre(p, n) < 200) out.push([u + 1, w + 1, n]); if (!await p.evaluate(([n, w]) => new RegExp("semaine\\s*" + w, "i").test(document.querySelector(`.gp-page[data-p="${n}"] .gp-text`).textContent), [n, w + 1])) out.push(["semaine absente", n]); }
      await p.fill("#gpN", String(g.pages)); await p.press("#gpN", "Enter"); await drawn(p, g.pages); if (await p.locator(".gp-sheet canvas").count() > 9) out.push("mémoire");
      ok(!out.length, lv + " : " + g.pages + " pages, sommaire juste", out); }
    errors.push(...p.errors); }));
  await go(p, "guide-cp-p013", ".gp-page"); await drawn(p, 13); ok(await num(p) === "13", "adresse directe, page 13"); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(150); ok(await num(p) === "14" && /p014$/.test(p.url()), "flèche : page 14");
  const w0 = await p.evaluate(() => document.querySelector(".gp-sheet").offsetWidth); await p.click('.gp-pill [data-z="1"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => document.querySelector(".gp-sheet").offsetWidth) > w0 * 1.2 && await num(p) === "14", "zoom sans perdre la page"); await p.click(".gp-pill .lv-pct");
  await p.fill("#gpQ", "syllabique"); await p.waitForSelector(".gp-hits a"); ok(/trouvée/.test(await p.textContent(".gp-state")), "recherche « syllabique »"); await p.locator(".gp-hits a").first().click(); await p.waitForSelector(".gp-text .hit"); ok(true, "mot surligné dans la page"); await shot(p, "guides-recherche");
  await p.fill("#gpQ", "zzzz"); await p.waitForFunction(() => /Aucune/.test(document.querySelector(".gp-state").textContent)); ok(await p.isVisible(".gp-toc"), "rien trouvé : message, sommaire toujours là"); await p.fill("#gpQ", ""); 
  await go(p, "guide-cp-p016", ".gp-page"); await p.locator('.gp-page[data-p="16"] .gp-cap a').first().click(); await p.waitForSelector("#fp-12 img"); ok(true, "« Manuel 12 » ouvre le manuel"); await p.goBack(); await p.waitForSelector(".gp-page"); await p.waitForTimeout(300); ok(await num(p) === "16", "retour au guide, même page");
  await p.click(".gp-back"); await p.waitForSelector(".gp-card"); ok(/Reprendre page 16/.test(await p.innerText('.gp-card[href^="#guide-cp"]')), "« Reprendre page 16 »");
  const [d] = await Promise.all([p.waitForEvent("download"), p.locator(".gp-dl").first().click()]); ok(/\.pdf$/.test(d.suggestedFilename()) && fs.statSync(await d.path()).size > 5e5, "téléchargement du PDF", d.suggestedFilename());
  await go(p, "enseignants/ce2/3", ".es-guide"); await p.click(".es-guide"); await p.waitForSelector(".gp-page"); await p.waitForTimeout(200); ok(await num(p) === String(G.ce2.weeks[2][0]), "Espace enseignants → unité 3 du guide CE2"); await go(p, "enseignants/cm1/1", ".es-files"); ok(!!G.cm1 === !!await p.locator(".es-guide").count(), "CM1 : pas de lien tant que le guide manque");
  await p.context().route("**/guides/ce1.pdf", r => r.abort()); await go(p, "guide-ce1", ".gp-fail"); ok(/connexion/.test(await p.innerText(".gp-fail")), "sans connexion : message clair"); errors.push(...p.errors);
  for (const [n, o] of [["tablette", { viewport: { width: 1180, height: 820 }, hasTouch: true }], ["tablette debout", { viewport: { width: 820, height: 1180 }, hasTouch: true }], ["téléphone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["petit téléphone", { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }]]){
    const m = await prof(b, o), out = []; for (const h of ["guides", "guide-cm2-p069", "enseignants/cp/1"]){ await go(m, h, ".es"); await m.waitForTimeout(300); if (await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)) out.push(h + " déborde"); }
    await go(m, "guide-ce6-p051", ".gp-page"); await drawn(m, 51); if (await m.isVisible(".gp-menu")){ await m.click(".gp-menu"); await m.locator('[data-w="2-1"]').click(); await drawn(m, G.ce6.weeks[2][1]); if (!await m.isVisible(".gp-scroll") || +await num(m) !== G.ce6.weeks[2][1]) out.push("sommaire"); }
    ok(!out.length, n + " : rien ne déborde, sommaire utilisable", out); errors.push(...m.errors); await m.context().close(); }
  ok(!errors.length && !bad.length, "aucune erreur, aucun fichier manquant", [errors, bad]); await end(b);
})().catch(e => { console.error("✗", e.message.slice(0, 500)); process.exit(1); });
