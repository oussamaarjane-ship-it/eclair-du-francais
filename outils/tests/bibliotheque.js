// « Choisis ton manuel » : la bibliothèque de l’accueil, de 320 à 1440 px.
const { chromium, BASE, open } = require("./commun.js");
// La pile de livres (PS, un par projet) compte pour un seul livre.
let bad = 0; const ok = (c, t, d) => { console.log(c ? "✓" : "✗", t, c ? "" : JSON.stringify(d ?? "")); if (!c) bad++; };
const LV = ["ps", "ms", "gs", "cp", "ce1", "ce2", "cm1", "cm2", "ce6"];
(async () => {
  const b = await chromium.launch();
  await Promise.all([[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]].map(async ([w, h]) => {
    const p = await open(b, { viewport: { width: w, height: h }, reducedMotion: "reduce", hasTouch: w < 800 }), err = [];
    p.on("pageerror", e => err.push(e.message)); p.on("response", r => { if (r.status() >= 400) err.push(r.url()); }); p.on("requestfailed", r => { if (/bibliotheque|covers/.test(r.url())) err.push(r.url()); });
    await p.goto(BASE + "#"); await p.waitForSelector(".lib-card img");
    await p.evaluate(() => document.fonts.ready.then(() => 0)); const haut = await p.evaluate(() => document.getElementById("levels").offsetHeight);
    await p.click("#openBook"); await p.waitForTimeout(700);
    const y = await p.evaluate(() => document.getElementById("levels").getBoundingClientRect().top);
    ok(Math.abs(y) < h / 2, `${w} : « Choisir mon manuel » descend à la bibliothèque`, y);
    await p.waitForFunction(() => [...document.querySelectorAll(".lib-card img")].every(i => i.complete && i.naturalWidth)).catch(() => err.push("couvertures"));
    const r = await p.evaluate(() => {
      const q = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, cards = [...document.querySelectorAll("#levelGrid > .lib-card")], all = cards.flatMap((c, k) => [...c.querySelectorAll(".lib-pile, :not(.lib-pile) > img, b")].concat(getComputedStyle(c.querySelector(".lib-txt > span")).position === "absolute" ? [] : c.querySelector(".lib-txt > span")).map(e => [k, e.tagName, q(e)]));
      const hit = []; all.forEach((a, i) => all.slice(i + 1).forEach(c => { const [x, z] = [a[2], c[2]]; if (Math.min(x[2], z[2]) - Math.max(x[0], z[0]) > 1 && Math.min(x[3], z[3]) - Math.max(x[1], z[1]) > 1) hit.push([a[0], a[1], c[0], c[1]]); }));
      const s = q(document.getElementById("levels"));
      return { hit, out: all.filter(a => a[2][0] < s[0] || a[2][2] > s[2] || a[2][3] > s[3]).length, rangs: new Set(cards.map(c => Math.round(q(c)[3]))).size, large: document.documentElement.scrollWidth - innerWidth, petit: Math.min(...cards.map(c => Math.min(c.offsetWidth, c.offsetHeight))), noms: cards.map(c => c.textContent.trim().replace(/\s+/g, " ")), h: document.getElementById("levels").offsetHeight, fond: getComputedStyle(document.getElementById("levels")).backgroundImage };
    });
    ok(!r.hit.length && !r.out, `${w} : rien ne se chevauche ni ne dépasse`, r); ok(r.rangs === 3 && r.noms.length === 9, `${w} : trois étagères, neuf livres`, r); ok(r.large <= 0, `${w} : pas de défilement horizontal`, r.large);
    ok(r.petit >= 44, `${w} : liens assez grands pour le doigt`, r.petit); ok(r.h === haut, `${w} : aucun saut quand les couvertures arrivent`, [haut, r.h]); ok(r.fond.includes(w <= 740 ? "bibliotheque-mobile.webp" : "bibliotheque.webp"), `${w} : bon décor`, r.fond);
    ok(r.noms.every(n => n.length > 6), `${w} : description dans le nom du lien`, r.noms);
    const c = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), l = q("#levels"), h = q("#home"); return { haut: l.top - q(".landscape").bottom, vague: getComputedStyle(document.querySelector(".wave")).display, sol: getComputedStyle(document.querySelector("#levels"), "::after").backgroundImage, reste: h.bottom - q(".foot").bottom, bas: h.bottom - l.bottom, w: innerWidth }; });
    ok(Math.abs(c.haut) < 1 && c.vague === "none", `${w} : pas de bande blanche sous le paysage`, c);
    ok(Math.abs(c.reste) < 1 && c.bas < (w <= 740 ? 1.005 * w / 941 * 1950 : 1.075 * w / 1713 * 900) && c.sol.includes(w <= 740 ? "sol-mobile" : "sol.webp"), `${w} : le parquet descend jusqu’en bas`, c);
    await p.focus("#levelGrid > .lib-card"); await p.keyboard.press("Tab"); ok(await p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return e.matches(".lib-card:nth-child(2)") && s.outlineStyle === "solid" && getComputedStyle(e.querySelector("img")).transitionDuration === "0s"; }), `${w} : focus visible, sans animation`);
    const mal = []; for (let i = 0; i < 9; i++) { const c = p.locator("#levelGrid > .lib-card").nth(i); await (w < 800 ? c.tap() : c.click()); await p.waitForFunction(l => location.hash.startsWith("#" + l), LV[i], { timeout: 4000 }).catch(() => mal.push(LV[i])); await p.goBack(); await p.waitForSelector("#levelGrid > .lib-card", { state: "visible" }); }
    ok(!mal.length, `${w} : les neuf liens ouvrent leur manuel, retour à l’accueil`, mal); ok(!err.length, `${w} : aucune erreur`, err);
  }));
  await b.close(); console.log(bad ? `${bad} problème(s)` : "Tout est bon"); process.exit(bad ? 1 : 0);
})();
