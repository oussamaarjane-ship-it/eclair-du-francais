/* Maternelle (PS, MS, GS) : barre des niveaux, « Je m’entraîne », Défis, Voyage et Espace Parents. NIVEAU=ps [TAILLE=telephone] node outils/tests/petits.js */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const LV = process.env.NIVEAU || "ps", ALL = ["PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2", "CE6"];
const SIZES = { ordinateur: { viewport: { width: 1366, height: 768 } }, petit: { viewport: { width: 1024, height: 768 } }, tablette: { viewport: { width: 768, height: 1024 }, hasTouch: true }, telephone: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } };
(async () => {
  const b = await chromium.launch();
  for (const [n, o] of Object.entries(SIZES).filter(([n]) => !process.env.TAILLE || n === process.env.TAILLE)){
    const p = await open(b, o), T = s => `${LV} · ${n} · ${s}`, bad = []; p.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
    const go = async h => { await p.goto("about:blank"); await p.goto(BASE + "index.html#" + h); }, wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), said = () => p.evaluate(() => __said.splice(0));
    await go(""); await p.waitForSelector("#levelGrid a");
    const nav = await p.evaluate(() => [...document.querySelectorAll("#topNav a")].map(a => { const r = a.getBoundingClientRect(); return [a.textContent, r.left >= 0 && r.right <= innerWidth && a.scrollWidth <= a.clientWidth + 1, r.top]; }));
    ok(nav.map(x => x[0]).join() === ALL.join() && nav.every(x => x[1] && x[2] === nav[0][2]) && await wide(), T("les 9 niveaux visibles dans la barre"), nav);
    await p.click(`#topNav a[data-lv="${LV}"]`); await p.waitForSelector(".bb-book"); ok((await p.evaluate(() => location.hash)) === "#" + LV, T("la barre ouvre le niveau"));

    await go("activites"); await p.waitForSelector("#workList a"); await p.selectOption("#pickLevel", LV); await p.waitForFunction(l => document.querySelector("#workList a")?.getAttribute("href").startsWith("#" + l), LV);
    ok(await p.locator("#pickUnit option").count() === 3 && await p.locator("#workList a").count() === 6 && await wide(), T("Activités : 3 projets, 6 activités"));
    const kinds = await p.locator("#pickKind option").evaluateAll(l => l.map(x => x.value)), counts = {};
    for (const u of ["1", "2", "3"]) for (const k of kinds){ await p.selectOption("#pickUnit", u); await p.selectOption("#pickKind", k); counts[k + u] = await p.locator("#workList a").count(); }
    ok(Object.entries(counts).every(([, c]) => c > 0), T("Activités : aucune liste vide"), counts);
    await p.reload(); await p.waitForSelector("#workList a"); ok(await p.inputValue("#pickLevel") === LV && await p.inputValue("#pickUnit") === "3", T("Activités : le choix est gardé"));
    await p.selectOption("#pickLevel", "ce1"); await p.waitForFunction(() => document.querySelectorAll("#pickUnit option").length === 6 && /ce1/.test(document.querySelector("#workList a")?.hash)); ok(true, T("Activités : retour au primaire"));

    await go(`defis/${LV}/5`); await p.waitForSelector(".df-card"); ok(await p.locator(".df-chip").count() === 9 && await p.locator(".df-unit").count() === 3 && await p.locator(".df-card").count() === 4 && await wide(), T("Défis : 9 niveaux, 3 projets, 4 jeux"));
    await go(`defis/${LV}/1/paires`); await p.waitForSelector(".pt-card"); ok(await wide(), T("Les paires"));
    const cards = await p.locator(".pt-card").count(), at = {}; await said();
    for (let i = 0; i < cards; i++){ const c = p.locator(".pt-card").nth(i); if (await c.evaluate(x => x.classList.contains("up"))) continue; await c.click(); const w = (await said())[0], old = at[w]; at[w] ??= i;
      const up = await p.locator(".pt-card.up:not(.ok)").count(); if (up === 0){ await p.waitForTimeout(1100); continue; }
      if (up === 2){ await p.waitForTimeout(1400); if (old !== undefined){ await p.locator(".pt-card").nth(old).click(); await c.click(); await said(); await p.waitForTimeout(1100); } } }
    ok(Object.keys(at).length === cards / 2, T("Les paires : chaque image existe, dite à voix haute"), [at, cards]);
    await go(`defis/${LV}/2/ouinon`); await p.waitForSelector(".pt-yn"); await shot(p, `ouinon-${LV}-${n}`);
    const all = await p.evaluate(async l => (await fetch(`data/${l}-imagier.json`)).json(), LV); let words = all[2].words;
    for (let i = 0; i < (n === "ordinateur" ? 8 : 1); i++){ await p.waitForFunction(i => document.querySelector(".pt-count").textContent.startsWith(i + 1 + " "), i);
      const [src, q] = await p.evaluate(() => [document.querySelector(".pt-pic img").getAttribute("src"), document.querySelector(".pt-q").textContent]), w = words.find(x => x.src === src).w, yes = q.toLowerCase().endsWith(" " + w.toLowerCase() + " ?") || q.toLowerCase().endsWith("’" + w.toLowerCase() + " ?"); await p.click(yes ? ".yes" : ".no"); if (!await p.$(".good")){ ok(false, "réponse juste refusée", [w, q]); } }
    if (n === "ordinateur"){ await p.waitForSelector(".df-end"); ok(/8 sur 8/.test(await p.textContent(".df-end")), T("Oui ou non : partie complète, 8 sur 8")); }
    words = all[3].words; await go(`defis/${LV}/3/train`); await p.waitForSelector(".pt-pick"); await p.waitForFunction(() => __said.length); ok(await wide(), T("Le petit train"));
    for (let r = 0; r < (n === "ordinateur" ? 5 : 1); r++){ await p.waitForFunction(r => document.querySelector(".pt-count")?.textContent.startsWith(r + 1 + " ") && __said.some(t => /, /.test(t)), r);
      const order = (await said()).filter(t => /, /.test(t)).pop().slice(0, -1).split(", ").map(x => x.toLowerCase());
      if (r === 0){ const wrong = await p.locator(".pt-pick button").evaluateAll((l, src) => l.findIndex(x => x.querySelector("img").getAttribute("src") !== src), words.find(x => x.w.toLowerCase() === order[0]).src); await p.locator(".pt-pick button").nth(wrong).click(); ok(await p.locator(".pt-wagon.ok").count() === 0, T("Le petit train : une erreur ne monte pas")); await said(); }
      for (const w of order) await p.click(`.pt-pick button:has(img[src="${words.find(x => x.w.toLowerCase() === w).src}"])`); }
    if (n === "ordinateur"){ await p.waitForSelector(".df-end"); ok(/4 sur 5/.test(await p.textContent(".df-end")), T("Le petit train : 4 sur 5 après une erreur")); }

    await go(`voyage/${LV}`); await p.waitForSelector(".vy-stop"); ok(await p.locator(".vy-stop").count() === 3 && await p.locator(".vy-lvs a").count() === 9 && await wide(), T("Voyage : 3 escales, 9 niveaux"));
    const photos = await p.evaluate(async l => (await (await fetch("data/voyage-photos.json")).json())[l].mots, LV);
    words = all[1].words.map(x => ({ ...x, src: photos[x.w]?.[0] })); await go(`voyage/${LV}/1`);
    for (let g = 0; g < (n === "ordinateur" ? 2 : 1); g++){ if (g) await p.click("#vyAgain");
      for (let i = 0; i < 5; i++){ await p.waitForFunction(i => new RegExp(`Image ${i + 1} `).test(document.querySelector("#vyWhere")?.textContent) && !document.querySelector(".vy-choice .ok") && __said.some(t => /^Touche /.test(t)), i); if (!i) ok(await wide(), T("Images magiques"));
        const w = (await said()).filter(t => /^Touche /.test(t)).pop().slice(7, -1); const srcs = words.filter(x => x.w.toLowerCase() === w.toLowerCase()).map(x => x.src), k = await p.locator(".vy-choice img").evaluateAll((l, s) => l.findIndex(x => s.includes(x.getAttribute("src"))), srcs); await p.locator(".vy-choice button").nth(k).click(); }
      await p.waitForSelector(".vy-end"); }
    if (n === "ordinateur"){ const d = await p.evaluate(l => JSON.parse(localStorage.getItem("eclair.voyage"))[l + "-1"], LV); ok(Object.keys(d).length === 10 && Object.values(d).every(x => x === 2), T("Voyage : 10 autocollants dorés")); await go(`voyage/${LV}/diplome/1`); await p.waitForSelector(".vy-dip"); await p.waitForTimeout(400); ok(await p.locator(".vy-dip .vy-row img").evaluateAll(l => l.length === 10 && l.every(i => i.naturalWidth > 0)), T("diplôme avec les 10 images")); await shot(p, "diplome-" + LV); await go(`voyage/${LV}/2`); await p.waitForSelector(".vy-choice"); ok(true, T("l’escale 2 s’ouvre"));
      await p.evaluate(l => { localStorage.setItem(`eclair.imagier.${l}-1`, "true"); localStorage.setItem(`eclair.pos.${l}`, "5"); eclair.parents.open(l); }, LV); await p.waitForSelector(".ep-rows"); const t = await p.textContent(".ep-rows"); ok(/10 images reconnues sur 30, dont 10 sans erreur/.test(t) && /étoile/.test(t) && !/Activités terminées/.test(t), T("Espace Parents"), t);
      const back = await p.evaluate(async () => { const s = JSON.stringify(eclair.parents.snapshot()); const r = await eclair.parents.check(s); return [JSON.parse(s).donnees, r.donnees]; }); ok(back[1].petits?.length === 1 && back[1].pages[LV] === 5 && Object.keys(back[1].voyage[LV + "-1"]).length === 10, T("sauvegarde et reprise"), back); }
    ok(!p.errors.length && !bad.length, T("aucune erreur, aucun fichier absent"), [p.errors, bad]); await p.context().close();
  }
  await end(b);
})().catch(e => { console.error("✗", LV, e.message.slice(0, 500)); process.exit(1); });
