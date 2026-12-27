#!/usr/bin/env python3
"""Ajoute une chanson de maternelle au site : le son, les paroles et la page.
    python3 outils/chanson.py ps-u01-p004-chant chanson.mp3 1-chansons-principales.md
La liste (Markdown) donne le titre et les paroles de chaque nom de fichier.
Relancer pour remplacer une chanson. Puis : pages_lecons.py, generer-offline.py, generer-hors-ligne.py.
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# paroles absentes du livre : la page garde sa lecture ; place du bouton (x, y en % de la page) s’il gênerait en haut au milieu
HORS_LIVRE = {"ps-u01-p004-chant": None, "ps-u02-p068-chant": None, "ps-u03-p132-chant": None, "ms-u01-p008-chant": [77, 11.5]}
# lettres écrites comme elles se prononcent pour l’outil de musique : à remettre comme dans le livre avant l’ajout
PHONETIQUE = {"gs-u02-p083-comptine", "gs-u02-p085-comptine", "gs-u03-p119-comptine"}

name, mp3, liste = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]).read_text()
if name in PHONETIQUE:
    sys.exit(f"{name} : remettre d’abord les lettres comme dans le livre.")
part = next((p for p in re.split(r"(?m)^## ", liste) if f"`{name}.mp3`" in p), None) or sys.exit(f"{name} n’est pas dans la liste.")
title = re.match(r"\d+\. (.+)", part)[1].strip()
text = re.search(r"\*\*Paroles :\*\*\n```\n(.*?)\n```", part, re.S)[1]
blocks, seen, lines = re.findall(r"(?m)^\[([^\]]*)\]\n?([^\[]*)", text), set(), []
for tag, b in ((t, b.strip()) for t, b in blocks):
    if not b:
        continue
    if b in seen:            # déjà écrit : « (Refrain) », rien pour un couplet répété
        lines += ["", "(Refrain)"] if tag == "Chorus" else []
        continue
    seen.add(b)
    lines += ([""] if lines else []) + b.split("\n")
lv, unit, page = re.match(r"(ps|ms|gs)-u(\d+)-p(\d+)", name).groups()
toc = json.loads((ROOT / f"data/{lv}-toc.json").read_text())
page = int(page)
book = next(b for b in toc["books"] if b["start"] <= page <= b["end"])
sound = f"media/{lv}/{name}.mp3"
shutil.copyfile(mp3, ROOT / sound)
seconds = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)], capture_output=True, text=True, check=True).stdout)
act = {"id": name, "level": lv, "unit": int(unit), "printedPage": page - book["start"] + 1, "pdfPage": page, "type": "chant", "title": title, "action": "Écouter le chant", "skill": "Chant",
       "lines": lines, "lyrics": lines, "audio": sound, "duration": round(seconds, 2),
       "art": {"src": f"media/{lv}/unites/u{book['n']}.webp", "w": 512, "h": 512, "alt": ""}}
if name in HORS_LIVRE:
    act["extra"] = True
    if HORS_LIVRE[name]:
        act["at"] = HORS_LIVRE[name]
path = ROOT / f"data/{lv}-activities.json"
acts = [a for a in json.loads(path.read_text()) if a["id"] != name] + [act]
path.write_text(json.dumps(sorted(acts, key=lambda a: (a["pdfPage"], a["id"])), ensure_ascii=False, separators=(",", ":")) + "\n")
print(f"{title} : page {act['printedPage']} ({book['title']}), {len(lines)} lignes, {seconds:.0f} s")
