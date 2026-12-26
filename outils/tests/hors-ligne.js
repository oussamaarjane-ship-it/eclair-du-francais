/* Hors connexion : téléchargement, annulation, reprise, vrai redémarrage serveur coupé, son par morceaux, mise à jour, suppression. */
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const PORT = 8790 + Math.floor(process.pid % 100); process.env.BASE = `http://localhost:${PORT}/`;
const { chromium, BASE, ok, shot, end } = require("./commun");
const serve = () => new Promise(r => { const s = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: path.resolve(__dirname, "../.."), stdio: "ignore" }); setTimeout(() => r(s), 900); });
const wait = async (p, id, k) => { for (let i = 0; i < 125; i++){ if (await p.evaluate(id => eclair.hors.status(id).then(s => s.k), id) === k) return; await p.waitForTimeout(200); } throw new Error(`${id} : jamais « ${k} »`); };
(async () => {
  let srv = await serve(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hl-")), run = async () => { const x = await chromium.launchPersistentContext(dir, { viewport: { width: 1366, height: 768 }, args: ["--autoplay-policy=no-user-gesture-required"] });
    await x.addInitScript(() => { try { sessionStorage.setItem("eclair.acces", "1b9pk53"); } catch {} }); return x; };
  let c = await run(), p = await c.newPage(); const errors = []; p.on("pageerror", e => errors.push(e.message));
  const books = []; c.on("request", r => { if (/\/pages\//.test(r.url())) books.push(r.url()); });
  await p.goto(BASE + "index.html"); await p.waitForFunction(() => navigator.serviceWorker.ready.then(r => r.active?.state === "activated"));
  ok(await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.scope)) === BASE, "service worker limité au dossier du site");
  ok(books.length < 25 && await p.evaluate(async () => { for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/pages\//.test(r.url)) return false; return true; }), "premier accès : aucun livre mis en cache", books.length);
  await p.evaluate(() => localStorage.setItem("eclair.done.cp-u01-p018-exercice", "true"));
  await p.click(".foot [data-hors]"); await p.waitForSelector(".hl-list li"); await shot(p, "hors-liste");
  // annuler puis reprendre
  await p.evaluate(() => { window.__f = window.fetch; window.fetch = async (...x) => { await new Promise(o => setTimeout(o, 60)); return __f(...x); }; });
  await p.click('[data-unit="cp-1"] [data-hl="get"]'); await p.waitForFunction(() => document.querySelector('[data-unit="cp-1"] progress')?.value > .25); await shot(p, "hors-progres");
  await p.click('[data-unit="cp-1"] [data-hl="cancel"]'); await p.waitForSelector('[data-unit="cp-1"] [data-hl="get"]:has-text("Reprendre")');
  const a = await p.evaluate(() => eclair.hors.status("cp-1")); ok(a.k === "part" && a.got > 0, "annulé, la partie reçue est gardée", a);
  await p.evaluate(() => { window.__n = 0; window.fetch = (...x) => { if (/\?v=/.test(x[0])) __n++; return __f(...x); }; });
  await p.click('[data-unit="cp-1"] [data-hl="get"]'); await wait(p, "cp-1", "full"); await p.waitForTimeout(200); await shot(p, "hors-prete");
  const again = await p.evaluate(() => __n); ok(again === a.left, "reprise : seulement le reste", [again, a.left]);
  // serveur coupé, navigateur redémarré
  await c.close(); srv.kill(); c = await run(); p = await c.newPage(); p.on("pageerror", e => errors.push(e.message));
  await p.goto(BASE + "index.html#cp-p014"); await p.waitForSelector("#fp-14 img"); await p.waitForFunction(() => { const i = document.querySelector("#fp-14 img"); return i.complete && i.naturalWidth > 500; });
  ok(true, "redémarrage hors ligne : la page 14 s’affiche"); await p.waitForTimeout(700); await shot(p, "hors-page14");
  ok(await p.evaluate(() => [...document.querySelectorAll("link[rel=stylesheet]")].every(l => l.sheet?.cssRules.length)), "styles présents");
  await p.goto(BASE + "index.html?eleve=1#cp-u01-p018-exercice"); await p.waitForSelector(".choices [data-c]"); ok(await p.evaluate(() => { const i = document.querySelector(".pic img"); return i.decode().then(() => i.naturalWidth > 0); }), "exercice et image hors ligne, depuis un lien élève");
  const media = await p.evaluate(async () => {
    const act = (await eclair.getJSON("data/cp-activities.json")).find(a => a.unit === 1 && a.type === "chant" && a.audio), r = await fetch(act.audio, { headers: { Range: "bytes=1000-1999" } }), b = await r.arrayBuffer(), sfx = await fetch(act.audio, { headers: { Range: "bytes=-500" } }), out = await fetch(act.audio, { headers: { Range: "bytes=999999999-" } });
    const au = new Audio(act.audio); await new Promise((o, k) => { au.onloadedmetadata = o; au.onerror = k; }); au.currentTime = au.duration * .6; await new Promise(o => au.onseeked = o); au.muted = true; await au.play(); const t = au.currentTime; await new Promise(o => setTimeout(o, 700)); 
    const vtt = act.cues ? (await fetch(act.cues)).status : 200;
    return { s: r.status, n: b.byteLength, cr: r.headers.get("content-range"), sfx: [sfx.status, (await sfx.arrayBuffer()).byteLength], out: out.status, moved: au.currentTime - t, at: t / au.duration, vtt };
  });
  ok(media.s === 206 && media.n === 1000 && /^bytes 1000-1999\/\d+$/.test(media.cr) && media.sfx[0] === 206 && media.sfx[1] === 500 && media.out === 416, "requêtes partielles", media);
  ok(media.moved > .3 && media.at > .5, "le chant se lit et avance hors ligne, après un saut", media); ok(media.vtt === 200, "sous-titres hors ligne");
  await p.goto("about:blank"); await p.goto(BASE + "index.html#cp-u01-p012-oral"); await p.waitForSelector("#activity [data-classe]"); await p.click("#activity [data-classe]"); await p.waitForSelector("#classe .cl-sheet img"); await p.waitForFunction(() => document.querySelector("#classe .cl-sheet img").naturalWidth > 0); ok(true, "classe interactive hors ligne"); await p.waitForTimeout(300); await shot(p, "hors-classe");
  await p.goto("about:blank"); await p.goto(BASE + "index.html#voyage"); await p.waitForTimeout(500); ok(await p.isVisible("#voyage"), "Voyage hors ligne"); await p.goto(BASE + "index.html#defis"); await p.waitForTimeout(400); ok(await p.isVisible("#defis"), "Défis hors ligne");
  await p.goto("about:blank"); await p.goto(BASE + "index.html#cp"); await p.evaluate(() => eclair.hors.open("cp")); await p.waitForSelector(".hl-list li"); 
  await p.click('[data-unit="cp-2"] [data-hl="get"]'); await p.waitForSelector('[data-unit="cp-2"] p'); ok(/interrompu|coupée|internet/i.test(await p.textContent('[data-unit="cp-2"] p')), "réseau absent : message clair", await p.textContent('[data-unit="cp-2"] p'));
  // retour en ligne : mise à jour, fichier absent, manque de place, suppression
  srv = await serve(); const fake = body => p.route("**/data/hors-ligne.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(body) }));
  ok(await p.evaluate(() => localStorage.getItem("eclair.done.cp-u01-p018-exercice")) === "true", "résultats gardés après hors ligne");
  await c.close(); c = await run(); p = await c.newPage(); p.on("pageerror", e => errors.push(e.message)); await p.goto(BASE + "index.html"); 
  const m = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../data/hors-ligne.json"))), f = m.units["cp-1"].files.find(x => /p014/.test(x[0]));
  const st = await p.evaluate(async ([k, file]) => { const c = await caches.open(eclair.hors.cacheOf("cp-1")), u = new URL("__etat", location.href).href, s = await (await c.match(u)).json(); s.files[file] = "vieux"; await c.put(u, new Response(JSON.stringify(s))); return (await eclair.hors.status("cp-1")).k; }, [0, f[0]]);
  ok(st === "old", "mise à jour signalée"); await p.evaluate(() => eclair.hors.open("cp")); await p.click('[data-unit="cp-1"] [data-hl="get"]:has-text("Mettre à jour")'); await wait(p, "cp-1", "full"); ok(true, "mise à jour faite");
  await p.evaluate(() => { navigator.storage.estimate = () => Promise.resolve({ quota: 1e6, usage: 0 }); }); await p.click('[data-unit="cp-2"] [data-hl="get"]'); await p.waitForSelector('[data-unit="cp-2"] p'); ok(/Pas assez de place/.test(await p.textContent('[data-unit="cp-2"] p')), "manque de place expliqué");
  await p.click('[data-unit="cp-1"] [data-hl="del"]'); await wait(p, "cp-1", "none"); ok(await p.evaluate(() => localStorage.getItem("eclair.done.cp-u01-p018-exercice")) === "true", "supprimer l’unité garde les résultats");
  ok(!errors.length, "aucune erreur", errors); await c.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true });
  await end({ close(){} });
})().catch(e => { console.error("✗", e.message.slice(0, 600)); process.exit(1); });
