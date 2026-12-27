/* Outils communs des tests (Playwright). Voix simulée : on vérifie ce qui est demandé à la voix, pas le son. */
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8766/";
const OUT = process.env.OUT || "";
let failed = 0;
function ok(cond, name, detail = ""){ if (!cond) failed++; console.log((cond ? "✓ " : "✗ ") + name + (cond || detail === "" ? "" : " → " + JSON.stringify(detail))); }
async function open(browser, opts = {}){
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...opts, code: undefined, voix: undefined });
  /* les répliques enregistrées sont coupées : la voix simulée prend le relais ; outils/tests/voix.js les teste avec { voix: true } */
  if (!opts.voix) await ctx.route("**/media/*/voix/**", r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(6000); page.errors = [];
  page.on("pageerror", e => page.errors.push(e.message));
  await page.addInitScript(code => { if (code) try { sessionStorage.setItem("eclair.acces", "1azpyg4"); } catch {}
    window.__said = []; window.__live = 0; window.__overlap = 0;
    let cur = null, timer = 0; window.__cur = () => cur;
    window.SpeechSynthesisUtterance = function(t){ this.text = t; };
    const fake = { getVoices: () => [{ name: "Amélie", lang: "fr-FR" }, { name: "Thomas", lang: "fr-FR" }], addEventListener(){}, removeEventListener(){},
      cancel(){ clearTimeout(timer); cur = null; window.__live = 0; },
      speak(u){ if (cur) window.__overlap++; cur = u; window.__live = 1; window.__said.push(u.text); u.onstart?.({}); timer = setTimeout(() => { cur = null; window.__live = 0; u.onend?.({}); }, window.__slow || 60); } };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  }, opts.code !== false);
  return page;
}
const shot = (page, name) => OUT ? page.screenshot({ path: `${OUT}/${name}.png` }) : null;
const drag = async (page, pts) => { await page.mouse.move(...pts[0]); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); };
const end = async b => { await b.close(); console.log(failed ? `${failed} échec(s)` : "Tout est bon"); process.exit(failed ? 1 : 0); };
module.exports = { chromium, BASE, ok, open, shot, drag, end };
