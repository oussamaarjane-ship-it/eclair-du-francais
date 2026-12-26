/* Un vrai parcours par niveau : page, activité, chant, classe, lecture guidée, retour, rechargement. NIVEAU=cp node outils/tests/niveaux.js */
const { chromium, BASE, ok, open, shot, end, drag } = require("./commun");
const LV = process.env.NIVEAU || "cp", SIZES = { ordinateur: { viewport: { width: 1366, height: 768 } }, tablette: { viewport: { width: 1180, height: 820 }, hasTouch: true }, telephone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
(async () => {
  const b = await chromium.launch(); const acts = JSON.parse(require("fs").readFileSync(`${__dirname}/../../data/${LV}-activities.json`)), get = t => acts.find(a => a.type === t && a.unit === 2) || acts.find(a => a.type === t);
  const oral = get("oral"), chant = get("chant"), poem = get("poesie"), quiz = get("quiz"), pg = quiz?.pdfPage || oral.pdfPage + 4, P = `#${LV}-p${String(pg).padStart(3, "0")}`;
  for (const [n, o] of Object.entries(SIZES)){
    const p = await open(b, o), T = s => `${LV} · ${n} · ${s}`, wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), bad = []; p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
    await p.goto(BASE + "index.html" + P); await p.waitForFunction(n => document.querySelector(`#fp-${n} img`)?.naturalWidth > 0, pg); ok(await wide(), T("page " + pg + " en accès direct"));
    await p.reload(); await p.waitForFunction(n => document.querySelector(`#fp-${n} img`)?.naturalWidth > 0, pg); ok((await p.evaluate(() => location.hash)) === P, T("rechargement"));
    await p.click(":is(#classeBtn, .lv-class):visible"); await p.waitForFunction(() => document.querySelector(".cl-sheet img")?.naturalWidth > 0); await p.click('#clBar [data-tool="pen"]'); const r = await p.locator(".cl-view").boundingBox(); await drag(p, [[r.x + r.width * .4, r.y + r.height * .4], [r.x + r.width * .55, r.y + r.height * .5], [r.x + r.width * .6, r.y + r.height * .45]]);
    ok(await p.evaluate(() => Object.values(eclair.classe.state.docs).some(d => d.s.length)), T("annoter la page")); if (n === "ordinateur") await shot(p, "niv-" + LV);
    await p.goBack(); await p.waitForTimeout(250); ok(!await p.$("#classe") && await p.evaluate(() => location.hash) === P, T("bouton retour : la classe se ferme, la page reste"));
    await p.evaluate(n => document.querySelector("#guideBtn").click(), pg); await p.waitForSelector("#guide"); ok(await wide(), T("lecture guidée")); await p.keyboard.press("Escape");
    const act = quiz || oral; await p.evaluate(h => location.hash = h, act.id); await p.waitForSelector(".pf-opts button"); 
    for (let i = 0; i < act.questions.length; i++){ const t = act.questions[i].answer; await p.locator(".pf-opts button").filter({ hasText: t }).evaluateAll((l, t) => (l.find(x => x.querySelector("span").textContent === t) || l[0]).click(), t); await p.click("#continueQ"); await p.click("#continueQ"); }
    ok(await p.isVisible(".pf-end") && await p.evaluate(id => JSON.parse(localStorage.getItem("eclair.essais"))[id].last, act.id) === act.questions.length && await wide(), T("activité « " + act.title.slice(0, 30) + " » terminée"));
    await p.goBack(); await p.waitForTimeout(250); ok(await p.isVisible("#reader"), T("bouton retour vers la page"));
    await p.evaluate(h => location.hash = h, oral.id); await p.waitForSelector(".bubble"); await p.evaluate(() => window.__said.length = 0); await p.locator(".bubble").first().click(); await p.waitForTimeout(100); ok((await p.evaluate(() => window.__said.length)) >= 1, T("dialogue"));
    await p.evaluate(h => location.hash = h, chant.id); await p.waitForTimeout(400); ok(await p.isVisible("#activity .song, #activity .poem") && await wide(), T("chant")); if (chant.audio) ok((await p.evaluate(u => fetch(u, { method: "HEAD" }).then(r => r.status), chant.audio)) === 200, T("fichier du chant"));
    if (poem){ await p.evaluate(h => location.hash = h, poem.id); await p.waitForTimeout(300); ok(await p.isVisible("#activity .poem"), T("poésie")); }
    await p.evaluate(h => location.hash = h, "voyage/" + LV); await p.waitForSelector("#voyage .vy-stop"); ok(await wide(), T("Voyage")); await p.evaluate(() => location.hash = "defis"); await p.waitForTimeout(400); ok(await p.isVisible("#defis") && await wide(), T("Défis"));
    ok(!p.errors.length && !bad.length, T("aucune erreur, aucun fichier absent"), [p.errors, bad]); await p.context().close();
  }
  await end(b);
})().catch(e => { console.error("✗", LV, e.message.slice(0, 400)); process.exit(1); });
