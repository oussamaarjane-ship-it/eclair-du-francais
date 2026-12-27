/* Livre ouvert (tous les niveaux) : pages, étapes, flèches, zoom, clavier, voix, exercice, classe interactive, tablette et téléphone. */
const { chromium, BASE, ok, open, shot, drag, end } = require("./commun");
const errors = [], bad = [];
const go = async (p, h) => { await p.goto("about:blank"); await p.goto(BASE + "index.html#" + h); await p.waitForSelector(".lv-page:not(.blank) img"); await p.waitForTimeout(150); };
const pages = p => p.evaluate(() => [...document.querySelectorAll(".lv-page[data-p]")].map(x => +x.dataset.p).join());
const still = p => p.waitForFunction(() => !document.querySelector(".lv-leaf"));
const count = p => p.textContent(".lv-count"), step = p => p.evaluate(() => document.querySelector(".lv-steps [aria-current] b")?.textContent);
(async () => {
  const b = await chromium.launch();
  const p = await open(b, { viewport: { width: 1536, height: 1024 } }); p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  await go(p, "cp-p014"); ok(await pages(p) === "14,15" && await count(p) === "14 – 15 / 208", "deux pages : 14 et 15"); ok(await step(p) === "Je lis", "étape « Je lis »"); await shot(p, "livre");
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll(".lv-page")].map(x => x.getBoundingClientRect()); return r.every(x => x.top > 80 && x.bottom < innerHeight - 60 && x.right < innerWidth) && Math.abs(r[0].right - r[1].left) < 1; }), "le livre tient entier dans l’écran");
  ok(!await p.isVisible(".rbar") && !await p.isVisible("header.top"), "anciennes barres absentes");
  for (const [label, page] of [["J’écoute", "12,13"], ["Je combine", "16,17"], ["Je m’entraîne", "18,19"], ["Je lis", "14,15"]]){ await p.click(`.lv-steps a:has-text("${label}")`); await p.waitForTimeout(120); await still(p); ok(await pages(p) === page && await step(p) === label, `« ${label} » ouvre ${page}`); }
  await p.click(".lv-turn.next"); await still(p); ok(await pages(p) === "16,17" && /p016$/.test(p.url()), "flèche suivante"); await p.click(".lv-turn.prev"); await still(p); ok(await pages(p) === "14,15", "flèche précédente");
  await p.keyboard.press("ArrowRight"); await still(p); ok(await pages(p) === "16,17", "flèche du clavier"); await p.keyboard.press("ArrowLeft"); await still(p);
  await p.click('.lv-weeks a[aria-label="Semaine 2"]'); await p.waitForTimeout(150); ok(await pages(p) === "20,21", "semaine 2");
  await go(p, "cp-p014"); const w = () => p.evaluate(() => document.querySelector(".lv-page").offsetWidth), w0 = await w();
  await p.click('[data-z="1"]'); await p.click('[data-z="1"]'); ok(Math.abs(await w() / w0 - 1.5) < .02 && await p.textContent(".lv-pct") === "150 %", "zoom à 150 %"); await shot(p, "livre-zoom");
  const l0 = await p.evaluate(() => lvScroll.scrollLeft); await drag(p, [[900, 500], [700, 480]]); ok(await p.evaluate(() => lvScroll.scrollLeft) > l0 + 100 && await pages(p) === "14,15", "page agrandie : glisser la déplace"); ok(await p.evaluate(() => __said.length) === 0, "… sans lancer la voix"); await p.click(".lv-pct"); ok(await w() === w0, "retour à 100 %"); await p.waitForTimeout(300);
  await p.evaluate(() => { __slow = 400; }); await p.click("#fp-14 .lv-play"); await p.waitForTimeout(150); ok(await p.isVisible("#say") && await p.evaluate(() => __said.length > 0 && document.querySelectorAll("#fp-14 .hot.reading").length === 1), "écouter la page 14, passage encadré"); await shot(p, "livre-voix");
  await p.click("#sPlay"); ok(await p.evaluate(() => __live) === 0, "pause"); await p.click("#sGuide"); await p.waitForTimeout(300); ok(await p.isVisible(".gd-prof, #guide"), "lecture guidée depuis la voix"); await p.keyboard.press("Escape");
  await go(p, "cp-p008"); await p.click("#fp-8 .lv-play"); await p.waitForTimeout(400); ok(await p.isVisible("#mini"), "chant : lecteur affiché"); await p.click(".lv-turn.next"); await still(p); ok(!await p.isVisible("#mini") && await p.evaluate(() => eclair.audio.paused), "tourner la page arrête le chant");
  await go(p, "cp-p012"); await p.click("#fp-12 .fp-paper"); await p.waitForTimeout(150); ok(await p.evaluate(() => __said.length) > 0 && await p.isVisible("#sOpen"), "toucher la page 12 lit le dialogue");
  await go(p, "cp-p018"); await p.click("#fp-18 a.lv-play"); await p.waitForSelector(".choices [data-c]"); ok(/exercice$/.test(p.url()), "exercice encadré"); await p.click(".backArrow"); await p.waitForTimeout(300); ok(await pages(p) === "18,19" && await p.isVisible("#livre"), "retour au livre, page 18");
  await p.click(".lv-class"); await p.waitForSelector("#classe .cl-sheet img"); ok(true, "Classe interactive s’ouvre"); await p.evaluate(() => { location.hash = "cp-p014"; }); await p.waitForTimeout(400);
  await go(p, "cp-p014"); await p.click(".lv-count"); ok(await p.isVisible("#toc"), "sommaire"); await p.click('#tocList a[data-p="44"]'); await p.waitForTimeout(200); ok(await pages(p) === "44,45" && await p.textContent(".lv-unit h1") === "La famille", "sommaire → unité 2");
  ok(await p.getAttribute(".lv-back", "href") === "#cp" && await p.getAttribute(".lv-home", "href") === "#", "« Mes unités » et accueil");
  for (const [h, want, dis] of [["cp-p001", "1", ".prev"], ["cp-p208", "208", ".next"]]){ await go(p, h); ok(await pages(p) === want && await p.isDisabled(".lv-turn" + dis), `page ${want} : bout du livre`); }
  /* toutes les pages : image, étapes */
  await go(p, "cp-p002"); const miss = []; for (let n = 2; n <= 206; n += 2){ const r = await p.evaluate(async n => { eclair.page.go(n); await new Promise(r => setTimeout(r, 25)); const im = [...document.querySelectorAll(".lv-page[data-p] img")]; await Promise.all(im.map(i => i.decode().catch(() => 0))); return im.length === 2 && im.every(i => i.naturalWidth > 500) && !!document.querySelector(".lv-steps a") && (n < 8 || n > 199 || document.querySelectorAll(".lv-steps [aria-current]").length === 1); }, n); if (!r) miss.push(n); }
  ok(!miss.length, "les 208 pages s’affichent, avec leur étape", miss);
  /* les autres niveaux : toutes les doubles pages, dans l’ordre des livres */
  for (const [lv, total] of [["ps", 192], ["ms", 368], ["gs", 544], ["ce1", 0], ["ce2", 0], ["cm1", 0], ["cm2", 0], ["ce6", 0]]){
    await go(p, lv + "-p012"); const r = await p.evaluate(async lv => { const N = eclair.allLevels.find(l => l.id === lv).pages, bad = []; for (let n = 2; n < N; n += 2){ if (lv === "gs" && (n === 224 || n === 304)) continue; /* pages blanches entre deux cahiers */ eclair.page.go(n); await new Promise(r => setTimeout(r, 12)); const im = [...document.querySelectorAll(".lv-page[data-p] img")]; await Promise.all(im.map(i => i.decode().catch(() => 0))); if (!im.length || !im.every(i => i.naturalWidth > 400) || !document.querySelector(".lv-steps a") || !document.querySelector(`#fp-${n}`)) bad.push(n); } return { N, bad }; }, lv);
    ok(!r.bad.length && (!total || r.N === total), `${lv} : ${r.N} pages affichées`, r.bad); }
  await go(p, "gs-p107"); await p.evaluate(() => __said.splice(0)); await p.locator("#fp-107 .lv-dit[data-t=\"Un lapin\"]").first().click(); await p.waitForTimeout(80); ok((await p.evaluate(() => __said)).join() === "Un lapin", "GS : toucher le lapin sur la page dit « Un lapin »", await p.evaluate(() => __said));
  errors.push(...p.errors);
  for (const [name, o, one] of [["tablette couchée", { viewport: { width: 1180, height: 820 }, hasTouch: true }, false], ["tablette debout", { viewport: { width: 820, height: 1180 }, hasTouch: true }, true], ["téléphone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, true], ["petit téléphone", { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }, true], ["ordinateur 1366", { viewport: { width: 1366, height: 768 } }, false], ["ordinateur 1280×600", { viewport: { width: 1280, height: 600 } }, false]]){
    const m = await open(b, o); await go(m, "cp-p014"); ok(await pages(m) === (one ? "14" : "14,15"), name + (one ? " : une page" : " : deux pages")); await shot(m, "livre-" + name.replace(/\W+/g, "-"));
    const out = await m.evaluate(() => [...document.querySelectorAll(".lv a, .lv button")].filter(x => x.offsetWidth && !x.closest(".lv-scroll")).filter(x => { const r = x.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) return true; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !x.disabled && !(t === x || x.contains(t)); }).map(x => x.className || x.textContent.trim()));
    ok(!out.length && await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " : tous les boutons accessibles", out);
    if (one){ await m.click(".lv-turn.next"); await m.waitForTimeout(150); ok(await pages(m) === "15", name + " : page suivante"); }
    errors.push(...m.errors); await m.context().close();
  }
  ok(!errors.length && !bad.length, "aucune erreur, aucun fichier manquant", [errors, bad]); await end(b);
})().catch(e => { console.error("✗", e.message.slice(0, 500)); process.exit(1); });
