/* Écran à code : fermé sans le code, refus d’un mauvais code, mémoire du bon. CODE=… node outils/tests/acces.js */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
(async () => {
  const b = await chromium.launch(), CODE = process.env.CODE;
  for (const url of ["index.html", "index.html#cp-p014", "index.html#cp-u01-p012-oral", "cp/", "cm2/"]){
    const p = await open(b, { code: false }); await p.goto(BASE + url); await p.waitForTimeout(500);
    ok(await p.isVisible("#acces") && !await p.isVisible("header"), "fermé : " + url);
    if (url === "index.html") await shot(p, "acces");
    await p.fill("#accesCode", "0000"); await p.click("#accesForm button");
    ok(await p.isVisible("#acces") && /incorrect/.test(await p.textContent("#accesMsg")), "mauvais code refusé");
    if (CODE){
      await p.fill("#accesCode", CODE); await p.click("#accesForm button"); ok(!await p.isVisible("#acces"), "bon code accepté");
      await p.reload(); ok(!await p.isVisible("#acces"), "code retenu après rechargement"); ok(!p.errors.length, "aucune erreur", p.errors);
    }
    await p.context().close();
  }
  await end(b);
})();
