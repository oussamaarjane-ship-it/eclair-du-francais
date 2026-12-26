/* Séance témoin CP, unité 1 : p. 12 → p. 14 → tableau → p. 18 → p. 14 → quitter. */
const { chromium, BASE, ok, open, shot, drag, end } = require("./commun");
(async () => {
  const b = await chromium.launch(), p = await open(b);
  const progress = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /done|defis|voyage/.test(k)).sort()));
  const box = async i => p.locator(".cl-sheet").nth(i || 0).boundingBox();
  await p.goto(BASE + "#cp-p012"); await p.waitForSelector("#fp-12");
  await p.waitForTimeout(700);
  await p.evaluate(() => { document.getElementById("flow").scrollTop += 180; localStorage.setItem("eclair.defis", '{"cp-1-mot":2}'); });
  await p.waitForTimeout(300);
  const before = await p.evaluate(() => ({ h: location.hash, top: document.getElementById("flow").scrollTop, lay: localStorage.getItem("eclair.layout") })), prog0 = await progress();
  await p.click(":is(#classeBtn, .lv-class):visible"); await p.waitForSelector("#classe .cl-sheet:not(.wait)");
  ok(/CP.*Unité 1.*Page 12/.test(await p.textContent("#clWhere")), "niveau, unité et page affichés");
  await shot(p, "1-page-12");

  /* 1. dialogue */
  await p.click("#clActs [data-act='cp-u01-p012-oral']"); await p.waitForTimeout(400);
  ok(await p.locator(".cl-sheet").count() === 1 && /panel1/.test(await p.locator(".cl-sheet img").getAttribute("src")), "première illustration projetée");
  ok(/•/.test(await p.locator(".cl-line span").first().textContent()), "répliques masquées au départ");
  await shot(p, "2-dialogue-masque");
  await p.click("#clPlay"); await p.waitForTimeout(500); await p.click("#clPlay");
  const n1 = await p.evaluate(() => __said.length); await p.waitForTimeout(400);
  ok(n1 > 0 && n1 === await p.evaluate(() => __said.length), "lecture puis pause");
  await p.click("#clMask"); ok(/Mila et Imam/.test(await p.locator(".cl-line span").first().textContent()), "répliques montrées");
  await p.locator(".cl-line").nth(2).click(); await p.waitForTimeout(150);
  ok((await p.evaluate(() => __said.at(-1))).startsWith("Oui, mes chéris"), "une réplique réécoutée");

  /* 2. page 14 */
  await p.fill("#clPage", "14"); await p.press("#clPage", "Enter"); await p.waitForTimeout(500);
  ok(/Page 14/.test(await p.textContent("#clWhere")), "aller à la page 14");
  await p.click("[aria-label='Écouter : Voici Mila'] >> nth=0"); await p.waitForTimeout(100);
  ok(await p.evaluate(() => __said.at(-1)) === "Voici Mila", "« Voici Mila » lu seul");
  let s = await box(); const P = (u, v) => [s.x + u * s.width, s.y + v * s.height];
  await p.click("[data-tool=loupe]"); await drag(p, [P(.64, .6), P(.95, .84)]); await p.waitForTimeout(200);
  s = await box(); ok(s.height > 1500, "loupe agrandit « Voici Mila »", s.height);
  ok(Math.abs(s.width / s.height - 1001 / 1415) < .002, "page non déformée");
  await p.click("[data-tool=pen]");
  const circle = [...Array(17)].map((_, i) => P(.862 + .014 * Math.cos(i * Math.PI / 8), .797 + .011 * Math.sin(i * Math.PI / 8)));
  await drag(p, circle); await p.waitForTimeout(100);
  ok(await p.locator(".cl-ink path").count() === 1, "le a est entouré");
  const ink = () => p.evaluate(() => { const r = document.querySelector(".cl-ink path").getBoundingClientRect(), s = document.querySelector(".cl-sheet").getBoundingClientRect(); return [(r.x + r.width / 2 - s.x) / s.width, (r.y + r.height / 2 - s.y) / s.height]; });
  const near = (a, u, v) => Math.abs(a[0] - u) < .004 && Math.abs(a[1] - v) < .004;
  ok(near(await ink(), .862, .797), "cercle sur le a", await ink());
  await shot(p, "3-page-14-loupe");
  const cam = await box();
  await p.click("#clBoard"); await p.waitForTimeout(200); const t = await box();
  await drag(p, [[t.x + 400, t.y + 200], [t.x + 330, t.y + 180], [t.x + 290, t.y + 260], [t.x + 340, t.y + 330], [t.x + 400, t.y + 280], [t.x + 405, t.y + 190], [t.x + 410, t.y + 320], [t.x + 440, t.y + 330]]);
  ok(await p.locator(".cl-ink path").count() === 1, "tableau séparé du livre"); await shot(p, "4-tableau");
  await p.click("#clBoard"); await p.waitForTimeout(300);
  const back = await box(); ok(Math.abs(back.x - cam.x) < 1 && Math.abs(back.height - cam.height) < 1, "retour au même cadrage");
  ok(near(await ink(), .862, .797), "cercle toujours en place");
  await p.click("#clBack"); await p.waitForTimeout(200); ok(near(await ink(), .862, .797) && (await box()).height < 800, "cadrage précédent retrouvé");
  await p.click("#clMoreBtn"); await p.click("[data-do=in]"); await p.waitForTimeout(100);
  for (const vp of [{ width: 820, height: 1180 }, { width: 390, height: 844 }, { width: 1366, height: 768 }]){ await p.setViewportSize(vp); await p.waitForTimeout(250); ok(near(await ink(), .862, .797), `cercle en place à ${vp.width}×${vp.height}`, await ink()); }
  await p.click("#clUndo"); ok(await p.locator(".cl-ink path").count() === 0, "annuler"); await p.click("#clRedo"); ok(await p.locator(".cl-ink path").count() === 1, "rétablir");

  /* caches */
  await p.click("#clMoreBtn"); await p.click("[data-do=fit]"); await p.waitForTimeout(150); s = await box();
  await p.click("[data-tool=cache]"); await drag(p, [P(.67, .765), P(.9, .82)]); await drag(p, [P(.1, .765), P(.36, .82)]);
  ok(await p.locator(".cl-cache").count() === 2, "deux caches");
  await p.click("[data-tool=main]"); const said = await p.evaluate(() => __said.length);
  await p.mouse.click(...P(.78, .795)); await p.waitForTimeout(120);
  ok(await p.locator(".cl-cache.open").count() === 1 && await p.evaluate(() => __said.length) === said, "un cache se révèle seul et bloque la zone dessous");
  await shot(p, "5-caches");
  await p.locator(".cl-cache.open .tog").click(); ok(await p.locator(".cl-cache.open").count() === 0, "cache remis");
  await p.click("[data-tool=cache]"); const c0 = await p.locator(".cl-cache").nth(1).boundingBox();
  await drag(p, [[c0.x + 60, c0.y + 20], [c0.x + 60, c0.y - 60]]); const c1 = await p.locator(".cl-cache").nth(1).boundingBox();
  ok(c1.y < c0.y - 60 && await p.locator(".cl-cache.open").count() === 0, "cache déplacé sans être révélé");
  await p.click("[data-caches=del]"); ok(await p.locator(".cl-cache").count() === 0, "caches supprimés");
  await p.click("[data-tool=mark]"); await drag(p, [P(.7, .8), P(.87, .8)]); await p.click("[data-tool=erase]"); await drag(p, [P(.75, .74), P(.75, .84)]);
  ok(await p.locator(".cl-ink path").count() === 1, "gomme : seul le trait touché part");

  /* 3. page 18 : les trois réponses */
  await p.click("[data-tool=main]"); await p.fill("#clPage", "18"); await p.press("#clPage", "Enter"); await p.waitForTimeout(400);
  await p.click(".cl-hot.act"); await p.waitForTimeout(400);
  ok(!/une gomme|C’est une/.test(await p.textContent(".cl-pane")), "réponse non dévoilée");
  await p.click("[data-pick=un]"); ok(!await p.locator(".good,.bad").count(), "proposition enregistrée sans verdict"); await shot(p, "6-exercice-proposition");
  await p.click("#clReveal"); const why = await p.textContent(".cl-why");
  ok(/On dit la gomme\. Gomme est un nom féminin\. On dit donc une gomme\./.test(why) && await p.locator(".bad").count() === 1, "mauvaise proposition puis correction", why); await shot(p, "7-exercice-correction");
  await p.click("#clReveal"); ok(!await p.locator(".good").count(), "masquer");
  await p.click("[data-pick=une]"); await p.click("#clReveal"); ok(/Bravo/.test(await p.textContent(".cl-why")), "gomme : une");
  for (const [w, r] of [["cartable", "un"], ["trousse", "une"]]){
    await p.click("#clNextQ"); await p.waitForTimeout(200); ok(new RegExp(w).test(await p.locator(".cl-sheet img").getAttribute("src")), "image " + w);
    await p.click(`[data-pick=${r}]`); await p.click("#clReveal"); ok(new RegExp(`C’est ${r} ${w}`).test(await p.textContent(".cl-q")) && /Bravo/.test(await p.textContent(".cl-why")), `${w} : ${r}`);
  }
  /* 4. retour et sortie */
  await p.fill("#clPage", "14"); await p.press("#clPage", "Enter"); await p.waitForTimeout(300);
  ok(await p.locator(".cl-ink path").count() === 1 && near(await ink(), .862, .797), "annotation retrouvée page 14");
  await p.click("[data-open=fix]"); ok(/Pas de corrigé vérifié/.test(await p.textContent(".cl-pane")), "pas de solution inventée");
  await p.click("#clQuit"); await shot(p, "8-quitter"); await p.click("[data-v=keep]"); await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({ h: location.hash, top: document.getElementById("flow").scrollTop, lay: localStorage.getItem("eclair.layout") }));
  ok(after.h === before.h && Math.abs(after.top - before.top) < 3 && after.lay === before.lay, "page, cadrage et mode de départ retrouvés", { before, after });
  ok(await progress() === prog0, "aucune étoile ni réussite attribuée à un élève", await progress());
  ok(await p.evaluate(() => __live === 0 && !document.getElementById("classe") && !document.querySelector("body > [inert]")), "son arrêté, écran nettoyé");
  await p.reload(); await p.waitForSelector("#fp-12"); await p.waitForTimeout(400); await p.click(":is(#classeBtn, .lv-class):visible"); await p.fill("#clPage", "14"); await p.press("#clPage", "Enter"); await p.waitForTimeout(300);
  ok(await p.locator(".cl-ink path").count() === 1, "séance conservée après rechargement");
  await p.evaluate(() => { document.getElementById("classe").requestFullscreen = () => Promise.reject(new Error("refus")); }); await p.click("#clFull"); await p.waitForTimeout(100);
  ok(/indisponible/.test(await p.textContent("#clToast")), "plein écran refusé : la projection continue");
  await p.click("#clMoreBtn"); await p.click("[data-do=forget]"); await p.click("[data-v=yes]"); ok(await p.locator(".cl-ink path").count() === 0 && !await p.evaluate(() => localStorage.getItem("eclair.classe")), "séance effacée");
  await p.goBack(); await p.waitForTimeout(300); ok(!await p.locator("#classe").count() && await p.locator("#reader").isVisible(), "bouton retour du navigateur : on revient au livre");
  ok(await p.evaluate(() => __overlap) === 0, "jamais deux voix à la fois"); ok(!p.errors.length, "aucune erreur", p.errors);
  await end(b);
})().catch(e => { console.error(e); process.exit(1); });
