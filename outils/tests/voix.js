/* Dialogues enregistrés, du CP au CE6 : chaque réplique a son fichier, une seule voix à la fois, relais par la voix de l’appareil. */
const { chromium, BASE, ok, open, shot, end } = require("./commun");
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }), p = await open(b, { voix: true });
  await p.addInitScript(() => { window.__clips = []; window.__playing = new Set();
    const A = window.Audio; window.Audio = function(...x){ const a = new A(...x);
      a.addEventListener("playing", () => { __clips.push({ f: a.src.split("/").pop(), rate: a.playbackRate }); __playing.add(a); });
      for (const e of ["pause", "ended"]) a.addEventListener(e, () => __playing.delete(a)); return a; }; });
  const clips = () => p.evaluate(() => __clips.map(c => c.f)), go = h => p.evaluate(h => location.hash = h, h);
  await p.goto(BASE + "#cp-u01-p012-oral"); await p.waitForSelector(".bubble");
  const COUNT = { cp: [18, 195], ce1: [24, 241], ce2: [24, 259], cm1: [24, 242], cm2: [24, 222], ce6: [24, 228] };
  for (const lv in COUNT){
    const m = await p.evaluate(async lv => { const acts = (await (await fetch(`data/${lv}-activities.json`)).json()).filter(a => a.type === "oral" && a.dialogue?.length), lines = acts.flatMap(a => a.dialogue);
      const bad = []; await Promise.all(lines.map(async d => { if (!d.audio || !(await fetch(d.audio, { method: "HEAD" })).ok) bad.push(d.text); }));
      return { dialogues: acts.length, lines: lines.length, files: new Set(lines.map(d => d.audio)).size, bad }; }, lv);
    ok(m.dialogues === COUNT[lv][0] && m.lines === COUNT[lv][1] && m.files === m.lines && !m.bad.length, `${lv} : ${COUNT[lv]} dialogues et répliques, tous les fichiers présents`, m);
  }

  await p.locator(".bubble").nth(1).click(); await p.waitForFunction(() => __clips.length === 1);
  ok((await clips())[0] === "cp-u01-p012-oral-01.mp3", "une réplique : son propre fichier", await clips());
  await p.locator(".bubble").nth(2).click(); await p.waitForFunction(() => __clips.length === 2);
  ok(await p.evaluate(() => __playing.size) === 1, "changer de réplique coupe la précédente");
  await p.waitForFunction(() => !__playing.size, null, { timeout: 9000 }); await p.waitForTimeout(500);
  ok((await clips()).length === 2, "une réplique seule n’enchaîne pas");

  await p.evaluate(() => __clips.length = 0); await p.click("#listenAll"); await p.waitForFunction(() => __clips.length >= 2, null, { timeout: 15000 });
  ok((await clips()).slice(0, 2).join() === "cp-u01-p012-oral-00.mp3,cp-u01-p012-oral-01.mp3", "écouter l’histoire : les répliques s’enchaînent", await clips());
  await shot(p, "voix-dialogue"); await p.click("#listenAll"); await p.waitForTimeout(500); ok(!await p.evaluate(() => __playing.size), "pause");

  await p.selectOption("#myPart", "0"); await p.evaluate(() => __clips.length = 0); await p.click("#listenAll");
  await p.waitForFunction(() => /À toi/.test(document.querySelector("#pfNow").textContent), null, { timeout: 15000 });
  ok((await clips()).length === 1, "je joue Mila : la voix de Mila se tait", await clips());

  await p.click("#listenAll"); await p.waitForFunction(() => __clips.length >= 2); await go("cp-p012"); await p.waitForTimeout(500);
  ok(!await p.evaluate(() => __playing.size), "quitter la page arrête la voix");
  await p.waitForSelector("#fp-12"); await p.evaluate(() => __clips.length = 0); await p.evaluate(() => eclair.page.play(12)); await p.waitForFunction(() => __clips.length === 1);
  ok((await clips())[0] === "cp-u01-p012-oral-00.mp3", "écouter depuis la page du manuel");

  await p.evaluate(() => { eclair.quiet(); __clips.length = 0; document.querySelector("#guideBtn").click(); }); await p.waitForSelector("#guide"); await p.click('#guide [data-do="play"]'); await p.waitForFunction(() => __clips.length === 1);
  ok(await p.evaluate(() => __clips[0].rate) === .85, "lecture guidée : même voix, plus lente"); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  ok(!await p.evaluate(() => __playing.size), "fermer la lecture guidée arrête la voix");

  await p.context().route("**/cp/voix/**", r => r.abort()); await p.evaluate(() => __said.length = 0); await go("cp-u02-p044-oral"); await p.waitForFunction(() => /p044|douleur/i.test(document.querySelector("#activity")?.textContent || "") && document.querySelector(".bubble"));
  await p.locator(".bubble").nth(1).click(); await p.waitForFunction(() => __said.length === 1);
  ok(await p.evaluate(() => __said.length) === 1, "fichier inaccessible : la voix de l’appareil lit la réplique");
  await p.context().unroute("**/cp/voix/**");
  for (const lv of ["ce1", "ce2", "cm1", "cm2", "ce6"]){
    const id = await p.evaluate(async lv => (await (await fetch(`data/${lv}-activities.json`)).json()).find(a => a.type === "oral").id, lv);
    await go(id); await p.waitForFunction(id => location.hash === "#" + id && document.querySelector(".bubble"), id); await p.waitForTimeout(500); await p.evaluate(() => { __said.length = __clips.length = 0; });
    await p.locator(".bubble").nth(1).click(); await p.waitForFunction(() => __clips.length === 1);
    ok((await clips())[0] === id + "-01.mp3" && await p.evaluate(() => !__said.length), lv + " : la voix enregistrée joue", await clips());
  }
  ok(!p.errors.length, "aucune erreur", p.errors);
  await end(b);
})();
