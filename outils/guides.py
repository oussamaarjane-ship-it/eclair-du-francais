"""Guides pédagogiques : PDF des auteurs -> guides/<niveau>.pdf (repères de coupe cachés), couvertures (gardées si elles existent : ce sont les vraies, envoyées par l’auteur) et data/guides.json.
Usage : python3 outils/guides.py DOSSIER   (DOSSIER contient ps.pdf, ms.pdf, gs.pdf, cp.pdf, ce1.pdf, ce2.pdf, cm1.pdf, cm2.pdf, ce6.pdf ; un fichier absent est ignoré)
Pour ajouter un niveau : relever la première page de chaque semaine dans SEMAINES. Le script vérifie que « Semaine n » est bien écrit sur la page."""
import json, pathlib, re, sys
import pymupdf
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from guides_couleur import TEINTES, colorer   # les guides de maternelle arrivent en noir et gris
ROOT = pathlib.Path(__file__).resolve().parent.parent
SEMAINES = {   # première page de chaque semaine ; une ligne par projet (maternelle, 10 semaines) ou par unité (primaire, 5 semaines)
    "ps": [[19, 25, 31, 34, 39, 44, 47, 54, 59, 62], [62, 69, 75, 77, 83, 88, 91, 97, 103, 105], [106, 112, 118, 120, 126, 131, 134, 140, 145, 147]],
    "ms": [[18, 23, 28, 32, 38, 42, 46, 52, 57, 60], [60, 65, 71, 74, 80, 85, 89, 94, 98, 102], [103, 107, 113, 117, 122, 127, 130, 136, 140, 144]],
    "gs": [[19, 27, 35, 39, 46, 53, 57, 64, 71, 75], [75, 84, 91, 97, 105, 113, 117, 126, 134, 138], [138, 147, 155, 159, 167, 175, 179, 187, 195, 199]],
    "cp": [[13, 20, 26, 30, 36], [39, 45, 52, 55, 61], [65, 71, 77, 80, 86], [89, 95, 102, 105, 111], [114, 120, 126, 129, 135], [138, 145, 150, 153, 158]],
    "ce1": [[10, 14, 19, 23, 27], [29, 35, 40, 46, 51], [54, 60, 66, 72, 78], [81, 87, 93, 99, 103], [106, 112, 118, 123, 128], [131, 138, 143, 149, 152]],
    "ce2": [[5, 16, 23, 31, 37], [41, 53, 62, 72, 79], [84, 94, 102, 111, 117], [122, 133, 142, 153, 159], [164, 175, 184, 194, 201], [206, 218, 226, 237, 244]],
    "cm1": [[12, 23, 32, 43, 51], [56, 68, 77, 88, 96], [101, 114, 124, 136, 144], [149, 164, 174, 188, 196], [201, 215, 225, 238, 247], [253, 266, 276, 290, 299]],
    "cm2": [[12, 23, 33, 45, 52], [58, 69, 78, 89, 98], [102, 115, 126, 136, 145], [151, 163, 173, 184, 193], [198, 209, 220, 232, 242], [247, 261, 273, 285, 294]],
    "ce6": [[12, 22, 30, 39, 46], [51, 62, 71, 81, 88], [94, 106, 116, 127, 134], [140, 152, 160, 171, 177], [182, 193, 202, 213, 219], [224, 235, 243, 253, 260]],
}
PROJETS = {"ps": ["Ma famille, ma maison", "Mon corps", "Mes amis les animaux"], "ms": ["Le corps, la nutrition, l’hygiène", "La famille, la maison", "Le quartier et ses équipements"], "gs": ["L’école et les amis", "La ville, la campagne", "La technologie et la communication"]}
DEBUT = {"ce2": [],   # pages 3 et 4 vides dans le PDF reçu (avant-propos et considérations pédagogiques)
         "cm1": [[3, "Avant-propos"], [5, "Considérations pédagogiques"]],   # page 4 : le titre seul
         "cp": [[3, "Avant-propos"], [4, "Considérations pédagogiques"], [6, "Progression annuelle"], [8, "Trame méthodologique"]]}
MANUEL = re.compile(r"(?i)manuel\s*(?:pages?|pp?)?\s*[.:]*\s*(\d{1,3})(?!\s*[’'\d])(?:\s*(?:/|-|–|et|à)\s*(\d{1,3})(?!\d|\s*[’']))?")

def main(src):
    out = {}
    for lv in ("ps", "ms", "gs", "cp", "ce1", "ce2", "cm1", "cm2", "ce6"):
        f = src / f"{lv}.pdf"
        if not f.exists(): continue
        d = pymupdf.open(f); texts = [re.sub(r"\s+", " ", p.get_text()) for p in d]; weeks = SEMAINES[lv]
        for u, row in enumerate(weeks, 1):
            assert row == sorted(row), (lv, u)
            for w, p in enumerate(row, 1): assert re.search(rf"(?i)semaine\s*{w}\b", texts[p - 1]), f"{lv} : « Semaine {w} » absente page {p}"
        for n, t in enumerate(texts, 1):
            m = re.match(r"\s*-\s*(\d+)\s*-", t); assert not m or int(m[1]) == n, (lv, n, m[1])
        # pages du manuel citées, gardées seulement si elles sont dans l’unité en cours
        man, stage = {}, lv in ("ps", "ms", "gs")
        if not stage:
            toc = json.loads((ROOT / f"data/{lv}-toc.json").read_text()); sh = toc.get("printedShift") or {"from": 9999, "by": 0}
            for n, t in enumerate(texts, 1):
                us = [i for i, r in enumerate(weeks) if r[0] <= n and (i + 1 == len(weeks) or n <= weeks[i + 1][0])]; got = []
                for m in MANUEL.finditer(t):
                    a, b = int(m[1]), int(m[2] or 0); b = b if a < b <= a + 5 else a
                    fa, fb = [x - sh["by"] if x - sh["by"] >= sh["from"] else x for x in (a, b)]
                    if any(toc["units"][i]["start"] <= fa and fb <= toc["units"][i]["end"] for i in us) and not any(g[0] <= fa and fb <= g[1] for g in got):
                        got = [g for g in got if not (fa <= g[0] and g[1] <= fb)] + [[fa, fb]]
                if got: man[n] = sorted(got)
        out[lv] = {"pages": len(d), "ratio": round(d[0].trimbox.width / d[0].trimbox.height, 4), "part": "Projet" if stage else "Unité",
                   "front": DEBUT.get(lv, [[3, "Avant-propos"], [4, "Considérations pédagogiques"]]), "titles": PROJETS.get(lv, []), "weeks": weeks, "manuel": man,
                   "trame": [n for n, t in enumerate(texts, 1) if re.search(r"(?i)trame méthodologique (unité|ud?)|UD3 Semaine 3|Durée Act", t)]}
        if lv in TEINTES: colorer(d, lv)
        px = d[0].get_pixmap(clip=d[0].trimbox, dpi=110); (ROOT / "media/ui/guides").mkdir(parents=True, exist_ok=True)
        if not (ROOT / f"media/ui/guides/{lv}.webp").is_file(): Image.frombytes("RGB", (px.width, px.height), px.samples).resize((420, round(420 / out[lv]["ratio"])), Image.LANCZOS).save(ROOT / f"media/ui/guides/{lv}.webp", quality=82, method=6)
        for p in d: p.set_cropbox(p.trimbox)
        d.set_metadata({"title": f"Guide pédagogique {lv.upper()} · L’Éclair du français"})
        o = ROOT / f"guides/{lv}.pdf"; o.parent.mkdir(exist_ok=True); d.save(o, garbage=4, deflate=True, use_objstms=1)
        print(lv, len(d), "pages,", round(o.stat().st_size / 1e6, 2), "Mo,", len(man), "pages renvoient au manuel")
    (ROOT / "data/guides.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
main(pathlib.Path(sys.argv[1]))
