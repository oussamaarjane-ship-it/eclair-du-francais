/* Code de l’Espace enseignants, essayé avec un code de test : espace et fiches fermés, élèves non concernés, code redemandé dans un nouvel onglet. */
const { execFileSync } = require("child_process"), { chromium, BASE, ok, open, shot, end } = require("./commun.js");
const CODE = "Essai-7", K = execFileSync("node", [__dirname + "/../code-enseignants.js", CODE]).toString().trim();
(async () => {
  const b = await chromium.launch();
  for (const [n, o] of [["ordinateur", {}], ["telephone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]){
    const p = await open(b, o), cfg = async r => { const t = await (await r.fetch()).text(); await r.fulfill({ body: t.replace(/codeProfs: "[^"]*"/, `codeProfs: "${K}"`), contentType: "text/javascript" }); };
    await p.context().route("**/js/config.js*", cfg);
    for (const h of ["enseignants", "enseignants/cm1/2", "cm1-fiche-1-1-corrige", "cp-fiche-2-bilan"]){ await p.goto(BASE + "#" + h); await p.waitForSelector("#profCode"); ok(!await p.locator(".es-files,.fi-page").count(), `${n} : fermé, ${h}`); }
    await shot(p, "code-profs-" + n);
    await p.fill("#profCode", "0000"); await p.click(".es-lock button"); ok(/incorrect/.test(await p.innerText(".es-lock output")) && !await p.locator(".fi-page").count(), n + " : mauvais code refusé");
    await p.fill("#profCode", CODE.toLowerCase()); await p.click(".es-lock button"); await p.waitForSelector(".fi-page"); ok(/cp-fiche-2-bilan$/.test(p.url()), n + " : bon code, la page demandée s’ouvre");
    await p.goto(BASE + "#enseignants/cm1/1"); await p.reload(); await p.waitForSelector(".es-files"); ok(true, n + " : pas redemandé dans le même onglet");
    const q = await p.context().newPage(); await q.addInitScript(() => sessionStorage.setItem("eclair.acces", "1azpyg4")); await q.goto(BASE + "#enseignants"); await q.waitForSelector("#profCode"); ok(true, n + " : redemandé dans un nouvel onglet");
    for (const [h, s] of [["cm1-bilan-1", "[data-b=start]"], ["collection", ".co-books"], ["cm1-u01-p017-quiz", ".pf-opts button"]]){ await q.goto(BASE + "#" + h); await q.waitForSelector(s); } ok(true, n + " : bilan, collection et exercices sans ce code");
    ok(!p.errors.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n + " : aucune erreur, rien ne déborde", p.errors);
  }
  await end(b);
})();
