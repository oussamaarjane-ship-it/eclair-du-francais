/* Mon bilan, fiches à imprimer (une page A4 chacune, corrigé juste), Espace enseignants, La collection ; ordinateur et téléphone. */
const { chromium, BASE, ok, open, end } = require("./commun.js");
const K = require("fs").readFileSync(__dirname + "/../../js/config.js", "utf8").match(/codeProfs: "([^"]*)"/)[1];   // code des enseignants déjà entré (écran testé dans code-profs.js)
const go = async (p, h) => { await p.goto(BASE + "#" + h); await p.waitForTimeout(350); };
(async () => {
  const b = await chromium.launch(), bad = [], p = await open(b); await p.addInitScript(k => { try { sessionStorage.setItem("eclair.profs", k); } catch {} }, K); p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  const acts = {}; for (const l of ["cp", "ce1", "ce2", "cm1", "cm2", "ce6"]) acts[l] = await (await p.request.get(BASE + `data/${l}-activities.json`)).json();
  const right = {}; for (const l in acts) for (const a of acts[l]) if (a.type === "quiz") for (const q of a.questions) right[q.text.replace(/\s+/g, " ")] = [...(right[q.text.replace(/\s+/g, " ")] || []), q.answer];
  const text = async s => (await p.innerText(s)).replace(/\s+/g, " ").trim();
  await go(p, "cm1-p044"); await p.click(".lv-bilan"); await p.waitForSelector("[data-b=start]"); ok(/cm1-bilan-1$/.test(p.url()), "bilan ouvert depuis l’unité");
  const run = async good => { await p.click("[data-b=start]"); let n = 0; while (await p.locator("[data-o]").count()){ const r = right[await text("#esBox h2")], o = await p.$$eval("[data-o]", l => l.map(x => x.dataset.o)); await p.locator("[data-o]").nth(o.findIndex(x => r.includes(x) === good)).click(); await p.click("[data-b=next]"); n++; } return n; };
  ok(await run(true) === 10 && await text(".es-note") === "10 sur 10" && !await p.locator(".es-rev").count(), "dix bonnes réponses : 10 sur 10");
  await run(false); ok(await text(".es-note") === "0 sur 10" && await p.locator(".es-rev").count() === 8, "tout faux : les huit leçons à revoir");
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("eclair.bilans"))["cm1-1"]); ok(kept.best === 10 && kept.last === 0, "meilleure note gardée", kept);
  await p.click(".es-rev a"); await p.waitForSelector(".pf-opts button"); ok(/quiz$/.test(p.url()), "refaire l’exercice");
  await go(p, "niveaux"); await p.evaluate(() => window.eclair.parents.open("cm1")); await p.waitForSelector(".ep-rows"); ok(/Unité 1 : 0 sur 10/.test(await p.innerText(".ep-rows")), "bilan dans l’Espace Parents");
  ok(!!await p.evaluate(async () => (await window.eclair.parents.check(JSON.stringify(window.eclair.parents.snapshot()))).donnees.bilans["cm1-1"]), "bilan dans la sauvegarde");
  const tall = [], wrong = []; let sheets = 0;
  for (const l in acts) for (let u = 1; u <= 6; u++) for (const k of ["1", "2", "bilan"]){
    await p.evaluate(h => location.hash = h, `${l}-fiche-${u}-${k}-corrige`); await p.waitForTimeout(60);
    if (!await p.locator(".fi-page").count()) continue; sheets++;
    for (const [q, a] of await p.$$eval(".fi-page li", x => x.map(i => [i.querySelector("p").firstChild.textContent, i.querySelector(".ok")?.textContent]))){ const t = q.replace(/\s+/g, " ").trim(); if (!right[t]?.includes(a) && !/^C’est … /.test(t)) wrong.push([l, u, k, t, a]); }
    await p.evaluate(h => location.hash = h, `${l}-fiche-${u}-${k}`); await p.waitForTimeout(60);
    if (await p.evaluate(() => { const f = document.querySelector(".fi-page"); return f.scrollHeight > 293 * 96 / 25.4; })) tall.push([l, u, k]);
  }
  ok(!wrong.length, `corrigés justes sur ${sheets} fiches`, wrong.slice(0, 4)); ok(!tall.length, "chaque fiche tient sur une page A4", tall);
  await go(p, "cm1-fiche-1-1"); const pdf = (await p.pdf({ preferCSSPageSize: true })).toString("latin1"); ok((pdf.match(/\/Type\s*\/Page\b/g) || []).length === 1, "impression : une seule page");
  await go(p, "niveaux"); await p.click('.tabs a[href="#cahiers"]'); await p.waitForSelector(".ca-units a"); ok(await p.locator(".ca-units a").count() === 30 && await p.locator(".ca-head .es-go").count() === 5, "« Cahier d’activités » dans la barre du haut : un cahier par niveau, 30 unités");
  { const l = await p.$$eval(".ca-units a, .ca-head a", x => x.map(a => a.href)), im = await p.$$eval(".ca-units img", x => x.map(i => i.src)), mal = []; for (const u of new Set([...l.map(h => h.replace(/cahier\/\?n=([\w-]+).*/, "data/cahiers/$1.json")), ...im])) if (!(await p.request.get(u)).ok()) mal.push(u); ok(!mal.length, "chaque unité a son cahier et son image", mal); }
  await p.goto(BASE + "cahier/?n=cm1-2#42"); await p.waitForURL(/n=cm1#2-42$/); await p.waitForSelector("#steps button"); ok(/Page 42.*Unité 5/.test(await p.innerText("#num").then(t => t.replace(/\s+/g, " "))), "CM1 : un seul cahier, unité 5 page 42 (ancienne adresse comprise)");
  await p.evaluate(() => location.hash = "111"); await p.waitForFunction(() => location.hash === "#111"); await p.click("#next"); await p.waitForTimeout(300); ok(/#2-8$/.test(p.url()) && /Unité 4/.test(await p.innerText("#num")), "CM1 : l’unité 4 suit l’unité 3"); await p.click("#menu"); ok(await p.locator("#tlist section").count() === 6 && await p.locator("#tlist button").count() === 208, "sommaire : six unités, 208 pages");
  await go(p, "cahiers"); ok(/unité 4, page 8/.test(await p.innerText("#ca-cm1 .es-go")), "« Reprendre unité 4, page 8 »");
  await go(p, "cahiers-cm2"); await p.waitForTimeout(400); ok(await p.evaluate(() => Math.abs(document.getElementById("ca-cm2").getBoundingClientRect().top) < 160), "#cahiers-cm2 descend au CM2");
  await go(p, "niveaux"); await p.click('.tabs a[href="#cahiers"]'); await p.waitForSelector(".ca-units a");
  await p.locator(".ca-units a").nth(2).click(); await p.waitForURL(/cahier\/\?n=cp#42$/); await p.waitForTimeout(600); ok(await p.evaluate(() => localStorage.getItem("eclair.cahier.cp.ici")) === "42", "le cahier s’ouvre à la page 42"); await p.goBack(); await p.waitForSelector(".ca-units a"); ok(/page 42/.test(await p.locator(".ca-head .es-go").first().innerText()), "« Reprendre page 42 »");
  await go(p, "enseignants/ce1/3"); ok(await p.locator(".es-files .es-card").count() === 3 && await p.locator("[data-classe]:visible").count() > 5, "espace enseignants CE1, unité 3");
  await p.locator(".es-list [data-classe]").first().click(); await p.waitForSelector("body.in-classe"); ok(true, "projeter une leçon"); await p.goBack(); await p.waitForTimeout(300); ok(/enseignants\/ce1\/3$/.test(p.url()) && await p.isVisible(".es-list"), "retour à l’espace enseignants");
  await p.locator(".es-list [data-partage]").first().click(); await p.waitForTimeout(300); ok(await p.locator("svg[aria-label^='QR']").count() === 1, "QR code d’une leçon");
  await go(p, "collection"); ok(await p.locator(".co-books a").count() === 9 && await p.getAttribute(".co-tel a", "href") === "tel:+212522440744", "neuf niveaux et contact");
  const m = await open(b, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), wide = []; await m.addInitScript(k => { try { sessionStorage.setItem("eclair.profs", k); } catch {} }, K);
  for (const h of ["collection", "cahiers", "enseignants/cm2/6", "cm1-bilan-1", "cm1-fiche-1-1", "cp-p030", "cm1-p044"]){ await go(m, h); if (await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(h); }
  ok(!wide.length, "téléphone : rien ne déborde", wide); ok(!bad.length && !p.errors.length && !m.errors.length, "aucune erreur", [...bad, ...p.errors, ...m.errors]);
  await end(b);
})();
