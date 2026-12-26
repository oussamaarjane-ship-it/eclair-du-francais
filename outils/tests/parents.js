/* Espace Parents : aucun score inventé, individuel séparé de la classe, sauvegarde vérifiée avant remplacement. */
const { chromium, BASE, ok, open, shot, end } = require("./commun"), fs = require("fs");
const go = async (p, h) => { await p.goto("about:blank"); await p.goto(BASE + "index.html" + h); await p.waitForTimeout(350); };
const row = (p, t) => p.locator(".ep-rows > div", { hasText: t }).locator("dd").innerText();
(async () => {
  const b = await chromium.launch(), p = await open(b, { acceptDownloads: true });
  await go(p, "#niveaux"); await p.click(".foot [data-parents]"); await p.waitForSelector(".ep-rows");
  ok((await p.innerText("#epBody")).match(/Pas encore de résultat/g).length >= 5, "vide : « Pas encore de résultat »"); await shot(p, "parents-vide");
  await go(p, "#cp-p014"); await p.click(":is(#tocBtn, .lv-count):visible"); await p.click(".toc-more [data-parents]"); await p.waitForSelector(".ep-rows");
  ok(/page 14/.test(await row(p, "Livre")) && /^0 sur 36/.test(await row(p, "Activités terminées")), "page ouverte : pas une réussite");
  // ancien résultat sans score
  await p.evaluate(() => localStorage.setItem("eclair.done.cp-u01-p026-quiz", "true"));
  // exercice individuel : une erreur puis trois bonnes réponses
  await go(p, "#cp-u01-p018-exercice"); await p.click('[data-c="un"]'); for (const c of ["une", "un", "une"]){ await p.click(`.choices [data-c="${c}"]`); await p.click("#next"); }
  // classe : ne compte pas
  const before = await p.evaluate(() => localStorage.getItem("eclair.essais")); await go(p, "#cp-u01-p036-quiz"); await p.click("#activity [data-classe]"); await p.waitForSelector("[data-pick]"); await p.click("[data-pick]"); await p.click("#clReveal"); await p.click("#clMoreBtn"); await p.click('[data-do="keep"]');
  ok(before === await p.evaluate(() => localStorage.getItem("eclair.essais")) && !await p.evaluate(() => localStorage.getItem("eclair.done.cp-u01-p036-quiz")), "la classe n’écrit aucun résultat individuel");
  await p.evaluate(() => { localStorage.setItem("eclair.defis", '{"cp-1-course":3,"cp-1-mot":2}'); localStorage.setItem("eclair.voyage", '{"cp-1":{"gomme":2,"cartable":1}}'); });
  await go(p, "#niveaux"); await p.click(".foot [data-parents]"); await p.waitForSelector(".ep-rows"); await shot(p, "parents");
  ok(/^2 sur 36/.test(await row(p, "Activités terminées")), "2 activités terminées sur 36"); const r = await row(p, "Réussies"); ok(/2 réponses sur 3, dans 1 activité/.test(r) && /1 activité sans score/.test(r), "score mesuré, ancien résultat sans score", r);
  ok(/5 étoiles dans 2 défis/.test(await row(p, "Défis")) && /2 mots écrits sur 60, dont 1 sans erreur/.test(await row(p, "Voyage")), "Défis et Voyage repris"); ok(/non compté/.test(await row(p, "En classe")), "classe à part");
  ok(/C’est un… C’est une…/.test(await p.innerText(".ep-last")) && await p.getAttribute(".ep-next a", "href") === "#cp-u01-p018-exercice", "dernière activité et révision avec accès direct");
  const [d] = await Promise.all([p.waitForEvent("download"), p.click('[data-ep="export"]')]); const f = "/tmp/res.json"; await d.saveAs(f); const j = JSON.parse(fs.readFileSync(f));
  ok(!/classe|prenom|voyageName|audio/i.test(JSON.stringify(Object.keys(j.donnees))) && !JSON.stringify(j).includes('"s":['), "sauvegarde sans annotation, prénom ni son", Object.keys(j.donnees));
  const put = async o => { fs.writeFileSync("/tmp/res2.json", typeof o === "string" ? o : JSON.stringify(o)); await p.setInputFiles("#epFile", "/tmp/res2.json"); await p.waitForTimeout(300); return p.innerText("#epMsg"); };
  const all = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), keep = await all(), C = f => { const x = JSON.parse(JSON.stringify(j)); f(x); return x; };
  ok(/lisible/.test(await put("bonjour")), "fichier illisible refusé"); ok(/ne vient pas/.test(await put({ a: 1 })), "autre fichier refusé");
  for (const [n, x] of [["score impossible", C(x => x.donnees.essais["cp-u01-p018-exercice"].last = 9)], ["activité inconnue", C(x => x.donnees.termines.push("<img onerror=alert(1)>"))], ["mot inconnu", C(x => x.donnees.voyage["cp-1"].zzz = 1)], ["étoiles impossibles", C(x => x.donnees.defis["cp-1-mot"] = 50)]]) ok(/abîmée/.test(await put(x)), "refusé : " + n);
  ok(keep === await all(), "un refus ne change rien");
  await p.evaluate(() => { Object.keys(localStorage).filter(k => /done|essais|defis|voyage/.test(k)).forEach(k => localStorage.removeItem(k)); }); const empty = await all();
  ok(/Remplacer les résultats/.test(await put(j)) && empty === await all(), "rien n’est remplacé avant l’accord"); await shot(p, "parents-reprise"); await p.click('[data-ep="replace"]'); await p.waitForSelector('[data-ep="undo"]');
  ok(/^2 sur 36/.test(await row(p, "Activités terminées")), "sauvegarde reprise"); await p.click('[data-ep="undo"]'); await p.waitForTimeout(200); ok(/^0 sur 36/.test(await row(p, "Activités terminées")), "remplacement annulable");
  ok(!p.errors.length, "aucune erreur", p.errors);
  const m = await open(b, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await go(m, "#niveaux"); await m.click(".foot [data-parents]"); await m.waitForSelector(".ep-rows"); await shot(m, "parents-tel"); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "téléphone : pas de débordement");
  await m.keyboard.press("Escape"); await m.click(".foot [data-hors]"); await m.waitForSelector(".hl-list li"); await shot(m, "hors-tel"); await go(m, "#cp-p014"); await m.click(":is(#tocBtn, .lv-count):visible"); await m.waitForTimeout(300); await shot(m, "toc-tel");
  await end(b);
})().catch(e => { console.error("✗", e.message.slice(0, 500)); process.exit(1); });
