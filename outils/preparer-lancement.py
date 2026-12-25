#!/usr/bin/env python3
"""Prépare une COPIE du site pour son adresse définitive. Ne publie rien et refuse de modifier ce dépôt sans --ici.

    python3 outils/preparer-lancement.py /chemin/copie https://exemple.org/ [--ouvrir] [--ici]

Sans --ouvrir : l’adresse change partout, le code d’accès et « noindex » restent.
Avec --ouvrir : lancement autorisé, le code est retiré et Google peut indexer.
Le site marche à la racine d’un domaine comme dans un sous-dossier (https://exemple.org/dossier/).
"""
import json, os, re, subprocess, sys
from pathlib import Path

args = [a for a in sys.argv[1:] if not a.startswith("--")]; ouvrir = "--ouvrir" in sys.argv
if len(args) != 2: sys.exit(__doc__)
S, url = Path(args[0]).resolve(), args[1]; HERE = Path(__file__).resolve().parent
if S == HERE.parent and "--ici" not in sys.argv: sys.exit("Arrêt : travaillez sur une copie, ou ajoutez --ici quand le changement est décidé.")
if not re.fullmatch(r"https://[a-z0-9.-]+/([\w.-]+/)*", url): sys.exit("Arrêt : adresse complète en https:// avec un « / » final.")
idx = S / "index.html"; t = idx.read_text()
old = re.search(r'<link rel="canonical" href="([^"]+)"', t).group(1)
t = t.replace(old, url)                                     # canonique, partage, données structurées
if ouvrir:
    t = re.sub(r"<!-- ACCES.*?<!-- /ACCES -->\n?", "", t, flags=re.S)
    t = re.sub(r'<meta name="robots"[^>]*>(<!--.*?-->)?', '<meta name="robots" content="index, follow">', t)
idx.write_text(t)
env = {**os.environ, "SITE": url.rstrip("/"), "LAUNCH": "1" if ouvrir else ""}
subprocess.run([sys.executable, "-I", str(HERE / "pages_lecons.py"), str(S)], env=env, check=True)   # leçons, sitemap.xml, robots.txt
cfg = S / "js/config.js"; c = cfg.read_text()
cfg.write_text(re.sub(r'publicUrl: "[^"]*"', f'publicUrl: "{url}"', c))        # « confirmed » reste à la main, après essai réel
subprocess.run([sys.executable, str(S / "outils/generer-hors-ligne.py")], check=True, stdout=subprocess.DEVNULL)
files = [f for f in S.rglob("*") if f.is_file() and f.suffix in {".html", ".xml", ".txt", ".js", ".webmanifest"} and "outils" not in f.parts and ".git" not in f.parts]
left = [str(f.relative_to(S)) for f in files if old != url and old.rstrip("/") in f.read_text(errors="ignore")]
print("adresse :", url, "| ouvert" if ouvrir else "| fermé", "| ancienne adresse restante :", left or "aucune")
