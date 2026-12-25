#!/usr/bin/env python3
"""Régénère js/offline.js (copie des données pour l’ouverture en file://).
À lancer après toute modification de data/ ou des sous-titres :
    python3 outils/generer-offline.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
assets = {}
for path in sorted([*ROOT.glob("data/*.json"), *ROOT.glob("media/**/*.vtt")]):
    text = path.read_text(encoding="utf-8")
    assets[path.relative_to(ROOT).as_posix()] = json.loads(text) if path.suffix == ".json" else text
out = ROOT / "js/offline.js"
out.write_text("window.eclairLocal=" + json.dumps(assets, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
print(f"{len(assets)} fichiers copiés dans {out.relative_to(ROOT)}")
