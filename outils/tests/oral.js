/* Activité orale, du CP au CE6 : chaque image parle, chaque dialogue va jusqu’au bout, les questions imprimées sont lues.
   Pour aller plus vite : node outils/tests/oral.js cp ce1 (seulement ces niveaux). */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
const LV = process.argv.slice(2).length ? process.argv.slice(2) : ["cp", "ce1", "ce2", "cm1", "cm2", "ce6"], COUNT = { cp: 18, ce1: 24, ce2: 24, cm1: 24, cm2: 24, ce6: 24 };
(async () => {
  const b = await chromium.launch();
  await Promise.all(LV.map(async lv => {
    /* téléphone : les boutons y sont les plus serrés */
    const p = await open(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await p.goto(BASE + "#" + lv + "-p012"); await p.waitForSelector(".lv-page");
    await p.addScriptTag({ content: "window.__slow = 1" });
    const { ids, o } = await p.evaluate(async lv => { const J = f => fetch(f).then(r => r.json());
      return { ids: (await J(`data/${lv}-activities.json`)).filter(a => a.type === "oral" && a.dialogue?.length).map(a => [a.pdfPage, a.id, a.dialogue.map(d => d.text)]), o: await J(`data/${lv}-oral.json`) }; }, lv), bad = { missing: [], overlap: [], image: [], whole: [], voice: [] };
    for (const [n, id, lines] of ids){
      const d = o[n]; if (!d || d.id !== id || d.l.length !== lines.length){ bad.missing.push(n); continue; }
      await p.evaluate(h => location.hash = h, `${lv}-p${String(n).padStart(3, "0")}`); await p.waitForSelector(`.lv-page[data-p="${n}"] .lv-part, [data-part^="${n}-"]`);
      const r = await p.evaluate(async ([n, d, lines]) => {
        const T = () => __said.splice(0).map(x => x.trim()), bar = document.querySelector("#sayBar"), out = { overlap: 0, image: [], whole: "", voice: 0, open: 0 };
        const B = [...document.querySelectorAll(`.lv-part[data-part^="${n}-"]`)], R = B.map(x => x.getBoundingClientRect());
        R.forEach((a, i) => R.forEach((c, j) => { if (j > i && Math.hypot(a.x - c.x, a.y - c.y) < a.width) out.overlap++; }));
        const imgs = (d.i || []).length, first = d.s ? 1 : 0, questions = (d.q || []).flatMap(q => q.e.map(e => e.t));
        if (B.length !== imgs + first + (d.q || []).length) out.image.push("boutons " + B.length);
        /* la voix simulée répond tout de suite ; on saute les silences entre les phrases */
        const real = window.setTimeout; window.setTimeout = (f, t, ...x) => real(f, 0, ...x);
        const wait = async count => { const end = Date.now() + 8000; let last = 0; while (Date.now() < end && window.__n() < count) await new Promise(r => real(r, 4)); await new Promise(r => real(r, 25)); };
        window.__n = () => __said.length;
        for (let k = 0; k < imgs; k++){
          const want = lines.filter((x, i) => d.l[i].includes(k + 1)); T();
          document.querySelector(`.lv-part[data-part="${n}-${k + first}"]`).click();
          if (!document.querySelector(`[data-id="img-${n}-${k + 1}"].reading svg`)) out.voice++;
          await wait(want.length); const got = T(); if (!want.length || got.join("|") !== want.join("|")) out.image.push([k + 1, want.length, got.length]);
        }
        T(); eclair.quiet(); document.querySelector(`.lv-play[data-play="${n}"]`)?.click();
        const want = lines.concat(questions); await wait(want.length); const got = T();
        window.setTimeout = real; if (got.join("|") !== want.map(x => x.trim()).join("|")) out.whole = [want.length, got.length, got.find((x, i) => x !== want[i])];
        eclair.quiet(); return out;
      }, [n, d, lines]);
      if (r.overlap) bad.overlap.push(n); if (r.image.length) bad.image.push([n, r.image]); if (r.whole) bad.whole.push([n, r.whole]); if (r.voice) bad.voice.push(n);
    }
    ok(ids.length === COUNT[lv] && !bad.missing.length, `${lv} : ${COUNT[lv]} dialogues, chacun relié à ses images`, bad.missing);
    ok(!bad.image.length, `${lv} : chaque image a son bouton et dit toutes ses répliques`, bad.image);
    ok(!bad.voice.length, `${lv} : l’image lue est encadrée`, bad.voice);
    ok(!bad.whole.length, `${lv} : le bouton de la page lit tout, du premier mot au dernier`, bad.whole);
    ok(!bad.overlap.length, `${lv} : aucun bouton n’en cache un autre (téléphone)`, bad.overlap);
    ok(!p.errors.length, `${lv} : aucune erreur`, p.errors);
    await p.context().close();
  }));

  if (LV.includes("cp")){
    const p = await open(b); await p.goto(BASE + "#cp-p012"); await p.waitForSelector('.lv-part[data-part="12-0"]');
    /* une voix qui oublie de dire qu’elle a fini, puis une phrase en erreur : la lecture continue */
    await p.evaluate(() => { window.__mode = "muet"; let on = false; Object.defineProperty(speechSynthesis, "speaking", { get: () => on, configurable: true });
      speechSynthesis.speak = u => { __said.push(u.text); if (__mode === "erreur" && __said.length === 1){ setTimeout(() => u.onerror?.({}), 20); return; } on = true; setTimeout(() => { on = false; if (__mode !== "muet") u.onend?.({}); }, 500); }; });
    await p.click('.lv-part[data-part="12-0"]'); await p.waitForFunction(() => __said.length >= 3, null, { timeout: 9000 });
    ok(true, "voix qui ne dit pas qu’elle a fini : la phrase suivante arrive quand même");
    await p.evaluate(() => { eclair.quiet(); __said.length = 0; __mode = "erreur"; }); await p.click('.lv-part[data-part="12-0"]'); await p.waitForFunction(() => __said.length >= 2);
    ok(true, "une phrase en erreur ne coupe pas la lecture");
    await p.evaluate(() => eclair.quiet()); await p.waitForTimeout(700); await p.evaluate(() => __said.length = 0);
    const box = await p.locator('[data-id="img-12-2"]').boundingBox(); await p.mouse.click(box.x + box.width * .6, box.y + box.height * .6); await p.waitForFunction(() => __said.length >= 1);
    ok(/^Image 2/.test(await p.evaluate(() => __said[0])), "toucher une image lit cette image", await p.evaluate(() => __said));
    await shot(p, "oral-cp-12");
    await p.goto(BASE + "#cm2-p220"); await p.waitForSelector('.lv-part[data-part="220-5"]'); await p.click('.lv-part[data-part="220-5"]'); await p.waitForSelector(".lv-dit.reading svg");
    ok(true, "question lue : entourée"); await shot(p, "oral-cm2-220");
  }
  await end(b);
})();
