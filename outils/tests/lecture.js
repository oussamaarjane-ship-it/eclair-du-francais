/* Lecture guidée : zones, mots, syllabes, sons, groupes de sens, enregistrement en mémoire. */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const go = async (p, h) => { await p.goto("about:blank"); await p.goto(BASE + "index.html" + h); await p.waitForFunction(() => { const b = document.querySelector("#guideBtn"); return b && !b.hidden && +b.dataset.guide === eclair.reader.page; }); await p.waitForTimeout(250); };
const tap = p => p.evaluate(() => document.querySelector("#guideBtn").click());
const said = p => p.evaluate(() => window.__said.splice(0));
(async () => {
  const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  let p = await open(b, { permissions: ["microphone"] });
  await go(p, "#cp-p014"); await tap(p); await p.waitForSelector("#guide");
  await p.waitForTimeout(400); await shot(p, "guide-cp14");
  const texts = await p.evaluate(async () => (await (await fetch("data/cp-read.json")).json())[14].map(z => z.t));
  ok(texts.includes("Voici Imam") && texts.includes("Voici Mila") && !texts.some(t => /Imam.*Mila/.test(t)), "p. 14 : « Voici Imam » et « Voici Mila » séparés");
  await said(p); await p.click('[data-do="nom"]'); await p.click('[data-do="son"]'); const s = await said(p); ok(s[0] === "a" && /ami/.test(s[1]), "nom de la lettre et son distincts", s);
  await go(p, "#cp-p016"); await tap(p); await said(p); await p.click('[data-do="nom"]'); await p.click('[data-do="son"]'); const m = await said(p); ok(m[0] === "aime" && /^ma\. mamie$/.test(m[1]), "m : le nom « aime », le son dans « ma, mamie »", m);
  for (let i = 0; i < 30 && !/C’est mamie/.test(await p.textContent(".gd-text")); i++) await p.click('[data-do="next"]');
  await said(p); await p.evaluate(() => window.__slow = 1500); await p.click('[data-do="play"]');
  ok(await p.evaluate(() => document.querySelector(".gd-text").classList.contains("now")), "sans minutage : toute la phrase est surlignée");
  await p.evaluate(() => { const u = window.__cur(); u.onboundary({ name: "word", charIndex: 6 }); });
  ok(await p.evaluate(() => [...document.querySelectorAll(".gd-text .now")].map(x => x.textContent).join()) === "mamie" , "avec repères : le mot suivi est surligné");
  await p.evaluate(() => window.__slow = 60);
  await p.click('.gd-w[data-word="mamie"]'); await p.waitForTimeout(100);
  ok((await p.$$eval(".syl", x => x.map(y => y.textContent).join("-"))) === "ma-mie", "syllabes de mamie"); await shot(p, "guide-cp16");
  ok(await p.evaluate(() => !!document.querySelector(".gd-box")), "la zone est repérée sur la page");
  // enregistrement
  ok(await p.evaluate(() => { const r = eclair.guide.recorder; return !r.stream; }), "aucun micro avant le clic");
  const net = []; p.on("request", r => { if (r.method() !== "GET") net.push(r.url()); });
  const before = await p.evaluate(() => JSON.stringify(localStorage));
  await p.click('[data-do="rec"]'); await p.waitForSelector('[data-do="recstop"]'); await p.evaluate(() => window.__tr = eclair.guide.recorder.stream.getTracks()); await p.waitForTimeout(900); await shot(p, "guide-micro");
  await p.click('[data-do="recstop"]'); await p.waitForSelector('[data-do="mine"]:enabled');
  ok(await p.evaluate(() => __tr.every(t => t.readyState === "ended")), "micro libéré à l’arrêt");
  await p.click('[data-do="mine"]'); await p.waitForTimeout(200); ok(!/Impossible/.test(await p.textContent("#gdMsg")), "je m’écoute");
  await p.click('[data-do="wipe"]'); ok(await p.isDisabled('[data-do="mine"]') && await p.evaluate(() => !eclair.guide.recorder.url), "effacer");
  await p.click('[data-do="rec"]'); await p.waitForSelector('[data-do="recstop"]'); await p.evaluate(() => window.__tr = eclair.guide.recorder.stream.getTracks());
  await p.click('[data-do="close"]'); ok(await p.evaluate(() => __tr.every(t => t.readyState === "ended") && !eclair.guide.recorder.url), "micro libéré et son effacé à la sortie");
  ok(!net.length, "aucun envoi", net); ok(before === await p.evaluate(() => JSON.stringify(localStorage)), "aucun enregistrement permanent");
  ok(!p.errors.length, "aucune erreur", p.errors); await p.context().close();
  // refus du micro
  p = await open(b); await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error("x"), { name: "NotAllowedError" })); });
  await go(p, "#cm1-p014"); await tap(p); await p.waitForTimeout(300);
  for (let i = 0; i < 20 && !await p.$('[data-do="group"]'); i++) await p.click('[data-do="next"]');
  await shot(p, "guide-cm1"); await said(p); await p.click('[data-do="group"]'); ok((await said(p)).length === 1, "groupe de mots écouté seul");
  ok(!await p.$(".syl"), "pas de syllabes au CM1");
  await p.click('[data-do="rec"]'); await p.waitForTimeout(150); ok(/pas autorisé/.test(await p.textContent("#gdMsg")), "refus expliqué");
  await p.click('[data-do="play"]'); ok((await said(p)).length === 1, "le modèle reste disponible après refus"); await p.context().close();
  // tous niveaux + dialogue + téléphone
  p = await open(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  for (const h of ["#cp-p012", "#ce1-p020", "#ce2-p014", "#cm2-p014", "#ce6-p014"]){
    await go(p, h); await tap(p); await p.waitForSelector("#guide"); await p.waitForTimeout(300); await said(p); await p.click('[data-do="play"]:enabled').catch(() => {}); await p.waitForFunction(() => __said.length).catch(() => {});   // réplique enregistrée : la voix simulée prend le relais un instant après
    ok((await said(p)).length === 1 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "téléphone " + h); await shot(p, "guide-tel" + h.replace("#", "-"));
    await p.keyboard.press("Escape"); ok(!await p.$("#guide"), "Échap ferme");
  }
  ok(!p.errors.length, "aucune erreur (téléphone)", p.errors);
  await end(b);
})();
