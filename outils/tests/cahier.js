/* Cahier d'activités : fait tous les exercices de toutes les pages avec le corrigé, à la souris, au format demandé.
   NIVEAU=cp FORMAT=mobile|ordi PART=0/4 node outils/tests/cahier.js   (plusieurs parts en parallèle ; PAGES=8,26 : seulement ces pages) */
const fs = require("fs"), path = require("path"), { chromium, BASE, ok, open, end } = require("./commun.js");
const LV = process.env.NIVEAU || "cp", mobile = process.env.FORMAT === "mobile", [part, parts] = (process.env.PART || "0/1").split("/").map(Number);
const ONLY = process.env.PAGES?.split(",").map(Number), D = JSON.parse(fs.readFileSync(path.join(__dirname, `../../data/cahiers/${LV}.json`)));
(async () => {
  const b = await chromium.launch(), p = await open(b, mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {}); const bad = [], small = []; let done = 0;
  const at = async sel => { const l = typeof sel === "string" ? p.locator(sel) : sel; await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const drag = async (a, z) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, { steps: 2 }); await p.mouse.move(...z, { steps: 2 }); await p.mouse.up(); };
  await p.goto(`${BASE}cahier/?n=${LV.split("-")[0]}`); await p.waitForSelector("#steps button");
  for (const [k, g] of D.pages.entries()) { if (ONLY ? !ONLY.includes(g.n) : k % parts !== part) continue;
    await p.evaluate(n => { location.hash = n; }, (/-2$/.test(LV) ? "2-" : "") + g.n); await p.waitForFunction(([n, u]) => { const t = document.querySelector("#num").textContent; return t.startsWith("Page " + n) && (!u || t.includes("Unité " + u)); }, [g.n, LV.includes("-") && D.unites.find(u => g.n >= u.de && g.n <= u.a).n]);
    for (const [i, e] of g.ex.entries()) { const id = `p${g.n} ex${i + 1} ${e.kind}`;
      try {
        await p.click(`#steps button:nth-child(${i + 1})`);
        await p.evaluate(() => document.querySelectorAll("#body .it").forEach(x => x.id = "it" + x.i));
        const it = n => `#body #it${n}`;
        /* une mauvaise réponse d’abord : elle doit être refusée */
        const w = e.kind === "mix" ? -1 : e.items.findIndex(x => x.k === "tap" && !x.ok); if (w >= 0 && i === 0) { await p.click(it(w)); await p.click("#go"); if (await p.locator("#steps .done").count()) bad.push(id + " accepte une erreur"); await p.waitForTimeout(1350); }
        if (e.kind === "draw") { const z = await p.locator(".pad").boundingBox(); await p.locator(".pad").scrollIntoViewIfNeeded(); if (await p.locator("#tools .stk").count()) await p.click("#tools .stk"); await p.locator(".pad").evaluate(x => x.scrollIntoView({ block: "center" })); const q = await p.locator(".pad").boundingBox(); await drag([q.x + 40, q.y + q.height / 2], [q.x + 130, q.y + q.height / 2 + 40]); }
        else if (e.kind === "find") { for (const f of e.find) { const y = e.rowsTxt.findIndex(r => r.toLowerCase().includes(f.toLowerCase())), x = e.rowsTxt[y].toLowerCase().indexOf(f.toLowerCase()); await p.locator("#body .solo").evaluate(q => q.scrollIntoView({ block: "center" })); const r = await p.locator("#body .gridl").boundingBox(), c = (u, v) => [r.x + (u + .5) * r.width / e.cols, r.y + (v + .5) * r.height / e.rowsTxt.length]; await drag(c(x, y), c(x + f.length - 1, y)); } }
        else if (e.kind === "link") { for (const [n, a] of e.items.entries()) if (a.k === "A" && a.to.length) { await p.locator("#body .solo").evaluate(q => q.scrollIntoView({ block: "center" })); const u = await at(it(n)), z = await at(it(a.to.at(-1))), u2 = await p.locator(it(n)).boundingBox(); if (Math.abs(u2.y + u2.height / 2 - u[1]) < 2) await drag(u, z); else { await p.click(it(n)); await p.click(it(a.to.at(-1))); } } }
        else if (e.kind === "sort") { for (const [n, a] of e.items.entries()) { await p.click(`[data-w="${n}"]`); await p.click(`.colb[data-c="${a.to[0]}"] .fr`, { force: true, position: { x: 5, y: 5 } }).catch(() => p.locator(`.colb[data-c="${a.to[0]}"]`).evaluate(q => q.click())); } }
        else if (e.kind === "mix") {
          const q = e.items.findIndex(x => x.ok); if (q >= 0 && !i) { await p.locator(`#body [data-f="${q}"]`).fill("zzz"); await p.click("#go"); if (await p.locator("#steps .done").count()) bad.push(id + " accepte une erreur"); await p.waitForTimeout(1350); }
          for (const [n, a] of e.items.entries()) {
            if (a.k === "in") { const u = a.u ? e.items.filter((o, j) => j < n && o.u && String(o.ok) === String(a.ok)).length : 0; await p.locator(`#body [data-f="${n}"]`).fill(a.ok ? a.ok[u] || a.ok[0] : "ma réponse"); }
            else { const v = a.v > 0 ? a.v : a.v === -1 && !e.items.some(o => o.l) && n < 2 ? 1 : 0; if (v) { const z = await p.locator(`#body [data-k="${n}"]`).count() ? `#body [data-k="${n}"]` : it(n); for (let c = 0; c < v; c++) await p.click(z); const r = await p.locator(z).boundingBox(); if (Math.min(r.width, r.height) < 20) small.push(`${id} ${Math.round(r.width)}×${Math.round(r.height)}`); } } } }
        else if (e.kind === "write") { for (let n = 0; n < e.items.length; n++) await p.locator(".ask textarea").nth(n).fill("ma réponse numéro " + (n + 1)); }
        else if (e.kind === "read") { for (let n = 0; n < e.items.length; n++) await p.click(`.line[data-i="${n}"]`); }
        else { const seen = new Set(); for (const [n, a] of e.items.entries()) { if (a.k !== "tap" || !a.ok || a.ok === 2 && !a.g || a.g && seen.has(a.g)) continue; seen.add(a.g); const r = await p.locator(it(n)).boundingBox(); if (Math.min(r.width, r.height) < 20) small.push(`${id} ${Math.round(r.width)}×${Math.round(r.height)}`); await p.click(it(n)); } }
        const fini = p.locator(`#steps button:nth-child(${i + 1}).done`); if (!await fini.count()) await p.click("#go"); if (await fini.count()) done++; else bad.push(id + " : " + await p.textContent("#msg"));
      } catch (x) { bad.push(id + " : " + x.message.split("\n")[0]); }
      const o = await p.evaluate(() => document.documentElement.scrollWidth) - p.viewportSize().width; if (o > 1) bad.push(`${id} déborde de ${o}px`);
      if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/${mobile ? "m" : "d"}-${String(g.n).padStart(3, "0")}-${i + 1}.jpg`, type: "jpeg", quality: 60 });
    }
    if (!bad.some(x => x.startsWith(`p${g.n} `))) { await p.click("#go"); await p.waitForSelector("#film:not([hidden])"); await p.click("#fx").catch(async x => { bad.push(`p${g.n} film : ` + x.message.split("\n")[0]); if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/film-${g.n}.jpg` }); await p.keyboard.press("Escape"); }); }
  }
  const n = D.pages.filter((g, k) => ONLY ? ONLY.includes(g.n) : k % parts === part).reduce((a, g) => a + g.ex.length, 0);
  ok(done === n && !bad.length, `${mobile ? "téléphone" : "ordinateur"} ${part + 1}/${parts} : ${done} exercices réussis sur ${n}`, bad); ok(!small.length, "cases assez grandes (20 px au moins, zone de toucher élargie autour)", [...new Set(small)].slice(0, 12)); ok(!p.errors.length, "aucune erreur", p.errors);
  const v = Object.values(D.voix).filter(f => !fs.existsSync(path.join(__dirname, D.dv ? `../../media/${D.dv}${f}.mp3` : `../../media/${LV}/cahier/voix/${f}.mp3`))), said = await p.evaluate(() => window.__said); ok(!v.length && (D.dv || !said.length), "toutes les voix sont enregistrées, la voix de l’appareil n’est pas utilisée", [v, said]);
  await end(b);
})();
