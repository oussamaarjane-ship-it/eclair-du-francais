/* Tablette et téléphone (simulés) : dessin au doigt, pincement, rotation, double page. */
const { chromium, BASE, ok, open, shot, drag, end } = require("./commun");
(async () => {
  const b = await chromium.launch();
  for (const [name, viewport] of [["tablette", { width: 1180, height: 820 }], ["mobile", { width: 390, height: 844 }]]){
    const p = await open(b, { viewport, hasTouch: true, isMobile: true }), cdp = await p.context().newCDPSession(p);
    const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await p.goto(BASE + "#cp-p014"); await p.waitForSelector("#fp-14"); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " : lecteur sans débordement"); await shot(p, name + "-lecteur");
    await p.tap(":is(#classeBtn, .lv-class):visible"); await p.waitForSelector(".cl-sheet:not(.wait)");
    await p.tap("[data-tool=pen]"); const s = await p.locator(".cl-sheet").boundingBox();
    const X = u => s.x + u * s.width, Y = v => s.y + v * s.height;
    await touch("touchStart", [[X(.3), Y(.5)]]); for (let i = 1; i < 8; i++) await touch("touchMove", [[X(.3 + i * .05), Y(.5 + i * .02)]]); await touch("touchEnd", []);
    ok(await p.locator(".cl-ink path").count() === 1 && await p.evaluate(() => __said.length) === 0 && /Page 14/.test(await p.textContent("#clWhere")), name + " : trait au doigt, sans son ni changement de page");
    await touch("touchStart", [[X(.4), Y(.5)], [X(.6), Y(.5)]]); for (let i = 1; i < 6; i++) await touch("touchMove", [[X(.4 - i * .04), Y(.5)], [X(.6 + i * .04), Y(.5)]]); await touch("touchEnd", []);
    ok((await p.locator(".cl-sheet").boundingBox()).width > s.width * 1.8 && await p.locator(".cl-ink path").count() === 1, name + " : pincer agrandit sans dessiner");
    const small = await p.evaluate(() => [...document.querySelectorAll("#classe button")].filter(x => x.offsetParent && !x.matches(".cl-hot")).map(x => [x.id || x.dataset.tool || x.textContent, Math.round(x.offsetWidth), Math.round(x.offsetHeight)]).filter(x => x[1] < 44 || x[2] < 44));
    ok(!small.length, name + " : boutons d’au moins 44 px", small);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " : pas de débordement"); await shot(p, name + "-stylo");
    await p.fill("#clPage", "18"); await p.press("#clPage", "Enter"); await p.tap("[data-tool=main]"); await p.waitForTimeout(300);
    await p.tap("#clActs [data-act]"); await p.waitForTimeout(300); await p.tap("[data-pick=une]"); await p.tap("#clReveal"); await shot(p, name + "-correction");
    ok(await p.locator(".good").count() === 1, name + " : correction");
    ok(!p.errors.length, name + " : aucune erreur", p.errors); await p.context().close();
  }
  /* double page */
  const p = await open(b); await p.goto(BASE + "#ce1-p014"); await p.waitForSelector("#fp-14");
  await p.click(":is(#classeBtn, .lv-class):visible"); await p.waitForTimeout(400); await p.click("#clMoreBtn"); await p.click("#clDouble"); await p.waitForTimeout(400); await p.evaluate(() => { const m = document.getElementById("clMore"); if (m && !m.hidden) document.getElementById("clMoreBtn").click(); }); ok(await p.locator(".cl-sheet").count() === 2, "double page : deux calques");
  await p.click("[data-tool=pen]"); const r = await p.locator(".cl-sheet").evaluateAll(l => l.map(x => { const b = x.getBoundingClientRect(); return [+x.dataset.i, b.x + b.width / 2, b.y + b.height / 2]; }));
  for (const [, x, y] of r) await drag(p, [[x, y], [x + 60, y + 30]]);
  ok(await p.evaluate(() => Object.keys(eclair.classe.state.docs).filter(k => eclair.classe.state.docs[k].s.length).sort().join()) === "ce1/p014,ce1/p015", "chaque page garde ses traits"); await shot(p, "double-page");
  await p.click("#clQuit"); await p.click("[data-v=drop]"); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelectorAll("#livre .lv-page[data-p]").length) === 2 && !await p.evaluate(() => localStorage.getItem("eclair.classe")), "retour en double page, séance effacée");
  await end(b);
})().catch(e => { console.error(e); process.exit(1); });
