#!/usr/bin/env python3
"""Régénère data/hors-ligne.json (fichiers de l’application et de chaque unité, avec taille et empreinte)
et inscrit la version de l’application dans sw.js. À lancer en dernier, après toute modification :

    python3 outils/generer-offline.py && python3 outils/generer-hors-ligne.py
"""
import hashlib, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
def item(p):
    data = (ROOT / p).read_bytes()
    return [p, len(data), hashlib.sha1(data).hexdigest()[:10]]
def glob(*patterns): return sorted({f.relative_to(ROOT).as_posix() for g in patterns for f in ROOT.glob(g) if f.is_file()})
def media(o):
    if isinstance(o, dict): return {x for v in o.values() for x in media(v)}
    if isinstance(o, list): return {x for v in o for x in media(v)}
    return {o} if isinstance(o, str) and re.match(r"(media|pages)/\S+\.\w+$", o) else set()

levels = json.loads((ROOT / "data/levels.json").read_text())
trip, photos = (json.loads((ROOT / f"data/{n}.json").read_text()) for n in ("voyage", "voyage-photos"))
def voyage(i, k):   # photos du voyage : celles de l’unité, et les escales de la carte ; en maternelle, tout le niveau
    if i in photos: return sorted(media({x: photos[i][x] for x in ("escales", "mots")}))
    return sorted(media(trip[i][k]) | {u["photo"] for u in trip[i]}) if i in trip else []
own = {f for lv in levels for f in glob(f"data/{lv['id']}-*.json")}
app = [f for f in glob("index.html", "manifest.webmanifest", "favicon.*", "apple-touch-icon.png", "css/*.css", "js/*.js", "js/vendor/*.js", "fonts/*.woff*", "data/*.json", "media/ui/*.webp", "media/ui/*.svg", "media/ui/icone-*.png", "media/covers/*", "media/*/unites/*")
       if f not in own and f not in ("js/offline.js", "data/hors-ligne.json")]
units = {}
for lv in levels:
    i = lv["id"]; toc = json.loads((ROOT / lv["toc"]).read_text()); acts = json.loads((ROOT / lv["activities"]).read_text()); common = glob(f"data/{i}-*.json")
    for k, u in enumerate(toc["units"]):
        # les pages du début accompagnent l’unité 1, celles de la fin la dernière unité
        first = 1 if k == 0 else u["start"]; last = lv["pages"] if k == len(toc["units"]) - 1 else toc["units"][k + 1]["start"] - 1
        files = [f"pages/{i}/{q}/p{n:03d}.webp" for n in range(first, last + 1) for q in ("std", "thumb")]
        files += sorted(media([a for a in acts if a["unit"] == u["n"]]))
        files += voyage(i, k)
        # leçons interactives (data/<niveau>-lecons.json) : toutes les images du dossier de la leçon
        lessons = ROOT / f"data/{i}-lecons.json"
        for key, l in (json.loads(lessons.read_text()) if lessons.is_file() else {}).items():
            if l["unit"] == u["n"]: files += glob(f"media/{i}/lecon-{key}/*") + sorted(media(l))
        if (ROOT / f"data/{i}-imagier.json").is_file() and k == 0: files += sorted(media(json.loads((ROOT / f"data/{i}-imagier.json").read_text())))
        files = common + list(dict.fromkeys(files))
        missing = [f for f in files if not (ROOT / f).is_file()]
        if missing: print(f"ATTENTION {i} unité {u['n']} : absents {missing[:5]}")
        units[f"{i}-{u['n']}"] = {"pages": [first, last], "files": [item(f) for f in files if f not in missing]}
out = {"app": [item(f) for f in app], "units": units}
out["version"] = hashlib.sha1(json.dumps(out["app"]).encode()).hexdigest()[:10]
(ROOT / "data/hors-ligne.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
sw = ROOT / "sw.js"; sw.write_text(re.sub(r'const VERSION = "[^"]*"', f'const VERSION = "{out["version"]}"', sw.read_text()))
print(f"application {out['version']} : {len(app)} fichiers, {sum(x[1] for x in out['app']) / 1e6:.1f} Mo ; unités : " + ", ".join(f"{k} {sum(x[1] for x in v['files']) / 1e6:.0f} Mo" for k, v in units.items()))
