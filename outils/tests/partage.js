/* QR code : décodé à l’écran, bon lien, ouverture dans une session neuve en mode élève. JSQR=/chemin/jsQR.js */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const jsQR = require(process.env.JSQR || "jsqr");
const decode = async p => {
  const png = (await p.locator(".pa-qr svg").screenshot()).toString("base64");
  const d = await p.evaluate(async b => { const i = new Image(); i.src = "data:image/png;base64," + b; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return [i.width, i.height, [...x.getImageData(0, 0, i.width, i.height).data]]; }, png);
  return (jsQR.default || jsQR)(new Uint8ClampedArray(d[2]), d[0], d[1])?.data;
};
(async () => {
  const b = await chromium.launch(); const p = await open(b, { viewport: { width: 1366, height: 768 } });
  await p.goto(BASE + "index.html#cp-p018"); await p.waitForSelector(".lv-count"); await p.waitForTimeout(400);
  await p.click(".lv-count"); await p.click(".toc-qr"); await p.waitForSelector("#partage"); await shot(p, "qr-page");
  const u1 = await decode(p); ok(u1 === BASE + "index.html?eleve=1#cp-p018", "QR de la page 18", u1);
  ok(/CP · Unité 1 · Page 18/.test(await p.textContent(".pa-where")) && /essai/.test(await p.textContent(".pa-qr b")), "niveau, page imprimée et mention d’essai");
  await p.click(".pa-also button"); await p.waitForTimeout(200); const u2 = await decode(p); ok(u2 === BASE + "index.html?eleve=1#cp-u01-p018-exercice", "QR de l’exercice, distinct de la page", u2);
  await p.keyboard.press("Escape"); ok(!await p.$("#partage"), "Échap ferme");
  await p.goto(BASE + "index.html#cm2-p088"); await p.waitForTimeout(500); await p.click("#moreBtn"); await p.click("#shareBtn"); await p.waitForSelector("#partage"); ok(/Page 86/.test(await p.textContent(".pa-where")) && /cm2-p088$/.test(await decode(p)), "CM2 : page imprimée 86, fichier 88"); await p.keyboard.press("Escape");
  // depuis la classe, avec annotations et réponse révélée
  await p.goto(BASE + "index.html#cp-u01-p018-exercice"); await p.click("#activity [data-classe]"); await p.waitForSelector("#classe"); await p.click("[data-pick]"); await p.click("#clReveal");
  await p.click("#clShare"); await p.waitForSelector("#classe #partage"); await shot(p, "qr-classe"); const u3 = await decode(p); ok(u3 === u2, "lien depuis la classe : aucune trace de la séance", u3);
  await p.keyboard.press("Escape"); ok(!await p.$("#partage") && !!await p.$("#classe"), "Échap ferme le partage, pas la classe"); ok(!p.errors.length, "aucune erreur", p.errors);
  // élève : téléphone, session neuve
  for (const [u, sel] of [[u1, "#reader"], [u3, "#activity"]]){
    const s = await open(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await s.goto(u); await s.waitForSelector(sel); await s.waitForTimeout(400);
    ok(!await s.locator("[data-classe]:visible, [data-partage]:visible").count(), "mode élève sans outils du professeur : " + sel);
    ok(!await s.locator(".ok:visible,.good:visible,.right:visible").count() && await s.evaluate(() => !localStorage.getItem("eclair.classe") && !sessionStorage.getItem("eclair.classe")), "aucune réponse révélée, aucune séance");
    await shot(s, "eleve-" + sel.slice(1)); ok(!s.errors.length, "aucune erreur", s.errors); await s.context().close();
  }
  const m = await open(b, { viewport: { width: 390, height: 844 } }); await m.goto(BASE + "index.html#cp-u01-p018-exercice"); await m.click("#activity [data-partage]"); await m.waitForSelector("#partage"); await shot(m, "qr-tel"); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "téléphone : pas de débordement");
  await end(b);
})();
