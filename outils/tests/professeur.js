/* Professeur Éclair : indice, nouvel essai, règle ; replier, désactiver ; en classe à la demande. */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
(async () => {
  const b = await chromium.launch(), p = await open(b);
  await p.goto(BASE + "index.html#cp-u01-p018-exercice"); await p.waitForSelector(".prof button");
  ok(!await p.$(".prof.open"), "replié au départ");
  await p.click('.choices [data-c="un"]');
  ok(/Quel petit mot dis-tu devant gomme, le ou la \?/.test(await p.textContent(".prof p")), "erreur « un gomme » : indice attendu"); await p.waitForTimeout(450); await shot(p, "prof-indice"); ok(await p.evaluate(() => document.querySelector(".prof-img").naturalWidth > 0 && /pense/.test(document.querySelector(".prof-img").src)), "personnage affiché, il réfléchit");
  ok(!/On dit donc/.test(await p.textContent("#activity")), "la règle attend la bonne réponse");
  await p.click('.choices [data-c="une"]'); ok(/On dit la gomme\. Gomme est un nom féminin\. On dit donc une gomme\./.test(await p.textContent(".prof p")), "règle après la correction"); ok(/bravo/.test(await p.getAttribute(".prof-img", "src")), "il félicite"); await p.waitForTimeout(450); await shot(p, "prof-regle");
  await p.click('[data-prof="toggle"]'); ok(!await p.$(".prof p"), "repliable"); await p.click('[data-prof="toggle"]'); await p.click('[data-prof="off"]');
  await p.click("#next"); await p.waitForTimeout(100); await p.click('.choices [data-c="une"]'); ok(!await p.$(".prof p"), "désactivé : plus d’indice");
  await p.click('[data-prof="on"]'); ok(!!await p.$(".prof p"), "réactivable");
  // toutes les questions ont un indice et une règle
  const miss = await p.evaluate(async () => { const o = []; for (const l of ["cp", "ce1", "ce2"]) for (const a of await eclair.getJSON(`data/${l}-activities.json`)) if (a.type === "quiz") a.questions.forEach((q, i) => { if (!eclair.prof.hint(a, i) || !eclair.prof.rule(a, i)) o.push(a.id); }); return o; });
  ok(!miss.length, "218 questions avec indice et règle", miss);
  await p.goto("about:blank"); await p.goto(BASE + "index.html#ce2-u02-p054-quiz"); await p.waitForSelector(".pf-opts button"); await p.waitForTimeout(300);
  for (const o of await p.$$(".pf-opts button")) if (/^Tu viens/.test(await o.textContent())) await o.click(); await p.click("#continueQ");
  ok(/inversion/.test(await p.textContent(".prof p")), "CE2 : indice de grammaire"); await shot(p, "prof-ce2");
  // en classe
  await p.goto("about:blank"); await p.goto(BASE + "index.html#cp-u01-p018-exercice"); await p.click("#activity [data-classe]"); await p.waitForSelector("#clHint");
  ok(!await p.$(".cl-prof"), "en classe : seulement à la demande"); await p.click("#clHint");
  ok(await p.evaluate(() => { const h = document.querySelector(".cl-prof").getBoundingClientRect(), s = document.querySelector(".cl-sheet").getBoundingClientRect(); return h.left >= s.right || h.top >= s.bottom; }), "en classe : ne couvre pas la page"); await shot(p, "prof-classe");
  await p.goto("about:blank"); await p.goto(BASE + "index.html#cm1-p016"); await p.waitForTimeout(500); await p.click("#classeBtn"); await p.waitForSelector("#classe"); await p.click('[data-open="fix"]'); ok(!!await p.$(".cl-prof"), "CM1 : conseil de méthode"); await shot(p, "prof-cm1");
  const m = await open(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await m.goto(BASE + "index.html#cp-u01-p018-exercice"); await m.waitForSelector(".prof button"); await m.click('.choices [data-c="un"]'); await m.waitForTimeout(500); await shot(m, "prof-tel"); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "téléphone : pas de débordement");
  await m.goto("about:blank"); await m.goto(BASE + "index.html#cm1-p016"); await m.waitForSelector("#fp-16 [data-guide]", { state: "attached" }); await m.evaluate(() => document.querySelector("#fp-16 [data-guide]").click()); await m.waitForSelector(".gd-prof summary"); await m.click(".gd-prof summary"); await m.waitForTimeout(200); await shot(m, "prof-guide");
  ok(!p.errors.length && !m.errors.length, "aucune erreur", p.errors); await end(b);
})();
