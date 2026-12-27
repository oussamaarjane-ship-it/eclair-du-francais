#!/usr/bin/env python3
"""Maternelle (PS, MS, GS) : sommaires, textes lus à voix haute et « Mon imagier », tirés des PDF des livres.
Usage : python3 outils/maternelle.py <dossier des PDF nommés ps-c1.pdf, ms-manuel.pdf…>   (pip install pymupdf pillow)
Un niveau réunit plusieurs livres mis bout à bout ; chaque livre commence sur une page impaire, comme le papier."""
import json, re, sys, unicodedata, pathlib
import pymupdf
from PIL import Image, ImageDraw

SRC = pathlib.Path(sys.argv[1]); SANS_IMAGES = "--sans-images" in sys.argv; ROOT = pathlib.Path(__file__).resolve().parent.parent
P = {"ps": ["La famille, la maison", "Mon corps", "Mes amis les animaux"], "ms": ["Le corps, la nutrition, l’hygiène", "La famille, la maison", "Le quartier"],
     "gs": ["L’école et les amis", "La ville et la campagne", "La communication et la technologie"]}
# livre : fichier, pages, titre, titre long, première page de chaque projet (ou numéro du projet)
BOOKS = {
 "ps": [("ps-c1", 64, "La famille", "La famille, la maison", 1), ("ps-c2", 64, "Mon corps", "Mon corps", 2), ("ps-c3", 64, "Les animaux", "Mes amis les animaux", 3)],
 "ms": [("ms-manuel", 112, "Manuel", "Manuel", [6, 42, 78]), ("ms-c1", 48, "Mon corps", "Cahier 1 : le corps, la nutrition, l’hygiène", 1), ("ms-c2", 48, "Ma maison", "Cahier 2 : la famille, la maison", 2),
        ("ms-c3", 48, "Le quartier", "Cahier 3 : le quartier", 3), ("ms-math", 112, "Maths", "Maths et découverte", [8, 42, 76])],
 "gs": [("gs-manuel", 144, "Manuel", "Manuel", [8, 44, 92]), ("gs-c1", 79, "L’école", "Cahier 1 : l’école et les amis", 1), ("gs-c2", 79, "La campagne", "Cahier 2 : la ville et la campagne", 2),
        ("gs-c3", 80, "Le monde", "Cahier 3 : la communication", 3), ("gs-ecr", 48, "J’écris", "Cahier d’écriture", [4, 16, 32]), ("gs-math", 112, "Maths", "Maths et découverte", [8, 44, 78])]}
SONS = {12: "a", 16: "m", 22: "o", 26: "p", 32: "i", 36: "t", 48: "u", 50: "b", 54: "eu", 56: "l", 62: "r", 64: "n", 68: "é", 70: "d", 76: "è", 78: "s", 82: "ou", 84: "f", 96: "in", 98: "k", 102: "on",
        104: "ch", 110: "oi", 112: "j", 116: "an", 118: "v", 124: "g", 126: "z", 130: "c", 132: "g"}
LETTRES = dict(zip([6, 7, 9, 10, 12, 13, 16, 17, 18, 19, 21, 22, 23, 24, 26, 27, 28, 29, 32, 33, 34, 35, 37, 38, 39, 40, 42, 43, 44, 45], "a m o p i t u b e l r n é d è s ou f in k on ch oi j an v g z c g".split()))
COMPTINES = {13: "Le chat du pacha", 17: "Mon amie la mouette", 23: "L’escargot", 27: "Le papillon", 33: "La fête à la souris", 37: "As-tu vu ?", 49: "Lulu la tortue", 51: "Barbara et Bruno", 55: "Le renard bleu",
             57: "Demoiselle hirondelle", 63: "Le jardin", 65: "La lune", 69: "Dorothée", 71: "Le dindon", 77: "Grand-mère", 79: "Sassi la souris", 83: "Où ?", 85: "Qui est le chef ?", 97: "Le conseil du requin", 99: "Pako le musicien",
             103: "Des animaux contents", 105: "Le chat", 111: "Le petit poisson", 113: "La girafe", 117: "La souris blanche", 119: "Les corvées", 125: "Dagobert le guerrier", 127: "Le zèbre", 131: "As-tu vu ?", 133: "À chacun une tâche"}
CHANTS = {10: "C’est la rentrée", 46: "Ville et village", 94: "La technologie"}
KINDS = [("bilan", "Fiche (d’évaluation|et)"), ("revise", "[Ss]ynthèse|Consolidation"), ("mots", "Vocabulaire thématique"), ("ecoute", "pré-lecture"), ("trace", "graphisme"), ("cree", "artistiques?"), ("ensemble", "Socialisation"),
         ("bouge", "sensorimotrice"), ("decouvre", "Activité de découverte"), ("maths", "pré-mathématique"), ("imagier", "Mon imagier"), ("comptine", "Comptine"), ("chant", "Chanson"), ("raconte", "Saynète|Dialogue|Récit|Conte"),
         ("parle", "Exploitation orale"), ("sons", "Conscience phonologique"), ("ecris", "d’écriture"), ("joue", "récréative"), ("lecture", "Activités? de lecture")]
LABEL = {"bilan": "Mon bilan", "revise": "Je révise", "mots": "Les mots", "ecoute": "J’écoute", "trace": "Je trace", "cree": "Je crée", "ensemble": "Vivre ensemble", "bouge": "Je bouge", "decouvre": "Je découvre", "maths": "Je compte",
         "imagier": "Mon imagier", "comptine": "La comptine", "chant": "Je chante", "raconte": "Je raconte", "parle": "Je parle", "sons": "J’entends", "ecris": "J’écris", "joue": "Je joue", "lecture": "Je lis"}
# pages de l’imagier : images légendées du livre
PICK = {"ps": {1: {"ps-c1": [30, 40, 48, 58]}, 2: {"ps-c2": [30, 38, 40, 48]}, 3: {"ps-c3": [30, 38, 40, 48]}},
        "ms": {1: {"ms-manuel": [11, 18, 19, 28, 33], "ms-math": [13, 19]}, 2: {"ms-manuel": [44, 54, 55, 58, 59, 62, 64, 65, 68, 69, 75]}, 3: {"ms-manuel": [80, 81, 84, 90, 91, 94, 95, 98, 100, 101, 104, 105, 110]}},
        "gs": {1: {"gs-manuel": [19, 29, 39]}, 2: {"gs-manuel": [59, 73, 87]}, 3: {"gs-manuel": [107, 121, 135]}}}
DROP = {"La fille donne", "Le garçon joue", "La main gauche", "La main droite", "Un timbre", "Un bouton", "Un trottoir", "Une opération"}
NAME = {"Les pommes": "Les pommes de terre", "la chambre à coucher": "La chambre à coucher", "un rond-point": "Un rond-point", "Une station- service": "Une station-service", "Un sèche mains": "Un sèche-mains"}
# images trop proches pour être proposées ensemble dans le jeu
NEAR = ["couloir hall", "réfrigérateur congélateur armoire placard", "pied orteils cheville", "tête joue bouche langue dents dent", "main doigt poignet ongle", "genou jambes", "rue boulevard avenue chaussée allée jardin", "cuisine cuisinière four",
        "salle-de-bains baignoire douche lavabo", "bus gare-routière", "taxi voiture-de-police poste-de-police", "marché marchand-de-légumes épicerie", "école collège lycée immeuble", "vitrine magasin boutique pharmacie", "café restaurant snack",
        "fruits banane orange raisin poire", "chambre chambre-à-coucher lit", "salon fauteuil", "maison toit", "chien chiot niche", "oiseau cage", "poisson bocal", "poule poussin", "pantalon pyjama", "papa grand-père", "maman grand-mère", "bras épaules", "laitue salade",
        "douche pommeau", "banque poste", "pomme cerises tomate"]
ART = re.compile(r"^(une?|des|du|de la|de l’|la|les?|l’)\s?(?=\w)", re.I)
ap = lambda t: re.sub(r"\s+", " ", t.replace("'", "’")).strip()
core = lambda t: ART.sub("", t.lower())
slug = lambda t: re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", t.lower().replace("œ", "oe")).encode("ascii", "ignore").decode()).strip("-")

def lines(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                r = pymupdf.Rect(s["bbox"])
                if not s["text"].strip(): continue
                if out and abs(out[-1][1].y0 - r.y0) < 4 and -2 < r.x0 - out[-1][1].x1 < 9: out[-1] = (out[-1][0] + s["text"], out[-1][1] | r)
                else: out.append((s["text"], r))
    return [(ap(t), r) for t, r in out]
def box(r, page):   # zone dans la page rognée, en proportions
    t = page.trimbox; return [round(v, 4) for v in ((r.x0 - t.x0) / t.width, (r.y0 - t.y0) / t.height, r.width / t.width, r.height / t.height)]

def entry(book, n, page):
    ls = lines(page); full = " ".join(t for t, _ in ls)
    m = re.search(r"Semaine (\d+)", full); w = int(m[1]) if m else 0
    if book == "gs-ecr" and n in LETTRES: return w, "ecris", f"{'La lettre' if len(LETTRES[n]) == 1 else 'Les lettres'} « {LETTRES[n]} »"
    if book == "gs-manuel" and n in COMPTINES: return w, "comptine", COMPTINES[n]
    if book == "gs-manuel" and n in CHANTS: return w, "chant", CHANTS[n]
    if book == "gs-manuel" and n in (8, 44, 92): return w, "raconte", "Les personnages"
    k = next((k for k, x in KINDS if re.search(x, full)), None)
    if book == "gs-manuel" and n in SONS: return w, "lecture", f"Le son [{SONS[n]}]" if n not in (130, 132) else f"La lettre « {SONS[n]} »"
    if n < 4 or (book == "gs-manuel" and n in (4, 5, 6, 7)) or re.search("Sommaire", full): return None
    big = [(round(s["size"], 1), ap(s["text"]), s["bbox"][1]) for b in page.get_text("dict")["blocks"] for l in b.get("lines", []) for s in l["spans"] if len(s["text"].strip()) > 2]
    skip = re.compile(r"^(J[’e]|Projet|Date|Semaine|Activit|Vocab|Socialis|Consolid|Compt|Chans|Mon imagier|Je |Exploit|Consci|[\d .…:/]+$|Fiche|Synth|Épisode|Episode|Récit|Conte|Dialog|Sayn|de synth|et de sout)", re.I)
    t = [x for x in big if 60 < x[2] < (260 if k == "comptine" else 150) and not skip.match(x[1]) and x[0] >= 12]
    top = max((x[0] for x in t), default=0); y = min((x[2] for x in t if x[0] == top), default=0)
    title = ap(" ".join(x[1] for x in t if x[0] == top and abs(x[2] - y) < 6)) if t else ""
    if book.endswith("math"):
        if k in ("bilan", "revise"): return w, k, ""
        return (w, "maths" if re.search(r"nombre|forme|ligne|gauche|droite|dans|devant|haut|intérieur|que|grand|quadr|algor|situation|résol|compar|long|terme|quantit", title, re.I) else "decouvre", title) if n % 2 == 0 and n >= 8 and title else None
    if not k or (book == "gs-manuel" and k == "lecture"): return None
    if title.endswith(".") or title[:1].islower() and not title.startswith("à ") or title == "Les sons": title = ""
    title = title[:1].upper() + title[1:]
    return w, k, "" if k in ("revise", "bilan", "imagier", "raconte", "parle", "sons", "chant") else title

def words(lv, docs, off):
    out = {}
    for proj, src in PICK[lv].items():
        seen, res = set(), []
        for b, pages in src.items():
            for n in pages:
                page = docs[b][n - 1]; ok = lambda r: 34 < r.width < 260 and 30 < r.height < 230 and r.y0 > 75 and r.y1 < 850
                im = [r for r in (pymupdf.Rect(x["bbox"]) & page.rect for x in page.get_image_info()) if ok(r)]
                dr = [r for r in (pymupdf.Rect(x["rect"]) for x in page.get_drawings()) if ok(r) and .6 < r.width / r.height < 2.2]
                for t, r in lines(page):
                    if not (ART.match(t) or t in ("Papa", "Maman")) or len(t) > 26 or r.y0 < 100 or t.endswith(".") or t in DROP: continue
                    cx = (r.x0 + r.x1) / 2
                    def near(S):
                        c = [(abs(r.y0 - q.y1), i, q) for i, q in enumerate(S) if abs((q.x0 + q.x1) / 2 - cx) < 30 and -14 < r.y0 - q.y1 < 34]
                        return min(c)[2] if c else None
                    q, c = near(im), near(dr); round_ = False
                    if c and (not q or c.contains(q) or abs(c.width - q.width) < 30): q = c; round_ = b != "ms-math" and lv != "ps" and n not in (11, 33, 44, 84)
                    w = NAME.get(t, t)
                    if not q or core(w) in seen: continue
                    q = pymupdf.Rect(q); q.y1 = min(q.y1, r.y0 + (0 if round_ else -1)) if not round_ else q.y1
                    seen.add(core(w)); m = 1.5 if not round_ else 0; c2 = pymupdf.Rect(q.x0 + m, q.y0 + m, q.x1 - m, q.y1 - m)
                    name = f"media/{lv}/mots/{slug(core(w))}.webp"
                    x = {"w": w, "src": name, "p": off[b] + n, "b": box(q, page)}
                    g = [i for i, s in enumerate(NEAR) if core(w).replace(" ", "-") in s.split()]
                    if g: x["g"] = g
                    res.append(x)
                    if SANS_IMAGES: continue
                    px = page.get_pixmap(clip=c2, dpi=230); pic = Image.frombytes("RGB", (px.width, px.height), px.samples)
                    if round_:
                        k = 4; mask = Image.new("L", (pic.width * k, pic.height * k), 0); e = .022
                        ImageDraw.Draw(mask).ellipse((mask.width * e, mask.height * e, mask.width * (1 - e), mask.height * (1 - e)), fill=255)
                        pic = Image.composite(pic, Image.new("RGB", pic.size, "white"), mask.resize(pic.size, Image.LANCZOS))
                    pic.thumbnail((340, 340), Image.LANCZOS); pic = pic if slug(core(w)) in ("poste-de-police", "rangement", "salle-de-sport", "marche") else filets(pic); (ROOT / name).parent.mkdir(parents=True, exist_ok=True); pic.save(ROOT / name, quality=84, method=6)
        out[str(proj)] = {"title": P[lv][proj - 1], "words": res}
    return out

def filets(im):   # restes du cadre bleu autour de l’image : traits fins, au bord
    import numpy as np
    from scipy import ndimage
    a = np.asarray(im.convert("RGB")).astype(int).copy(); H, W = a.shape[:2]
    m = (a[..., 2] > 195) & (a[..., 2] - a[..., 0] > 38) & (a[..., 1] > 135) & (a[..., 2] - a[..., 1] < 90); m = ndimage.binary_closing(np.pad(m, 3), iterations=2)[3:-3, 3:-3]
    lab, _ = ndimage.label(m, np.ones((3, 3))); hit = np.zeros_like(m)
    for i, s in enumerate(ndimage.find_objects(lab), 1):
        c = lab[s] == i; h, w = c.shape; edge = s[0].start < H * .06 or s[0].stop > H * .94 or s[1].start < W * .06 or s[1].stop > W * .94
        if edge and max(h / H, w / W) > .16 and c.sum() < 14 * max(h, w) and ndimage.distance_transform_edt(np.pad(c, 1)).max() <= 4.5: hit[s] |= c
    if hit.any(): a[ndimage.binary_dilation(hit, iterations=2)] = 255
    return Image.fromarray(a.astype("uint8"))

for lv, books in BOOKS.items():
    docs = {b[0]: pymupdf.open(SRC / f"{b[0]}.pdf") for b in books}; off, o, units, shelf, read = {}, 0, [], [], {}
    for i, (b, pages, short, title, proj) in enumerate(books, 1):
        off[b] = o; shelf.append({"n": i, "title": short, "long": title, "start": o + 1, "end": o + pages})
        starts = proj if isinstance(proj, list) else [1]
        for j, s in enumerate(starts):
            first, last = 1 if j == 0 else s, (starts[j + 1] - 1 if j + 1 < len(starts) else pages); es = []
            num = j + 1 if isinstance(proj, list) else proj
            for n in range(first, last + 1):
                e = entry(b, n, docs[b][n - 1])
                if not e or (es and (es[-1]["kind"], es[-1]["title"], es[-1]["week"]) == (e[1], e[2], e[0]) and e[1] != "comptine"): continue
                es.append({"page": o + n, "kind": e[1], "label": LABEL[e[1]], "title": e[2], "week": e[0]})
            units.append({"n": len(units) + 1, "book": i, "project": num, "title": P[lv][num - 1], "start": o + first, "end": o + last, "entries": es})
        for n, page in enumerate(docs[b], 1):
            z = []
            for x in page.get_text("blocks"):
                r, t = pymupdf.Rect(x[:4]), ap(x[4])
                if x[6] or r.y0 < 48 or r.y0 > 838 or not re.search(r"[A-Za-zÀ-ÿ]{3}", t) or re.match(r"^(Projet ?\d?|Date ?:?|Semaine ?\d*|[\d .…_/|-]+)$", t): continue
                w = re.findall(r"[A-Za-zÀ-ÿœ]+", t)
                if sum(map(len, w)) / len(w) < 2.4: continue
                z.append({"b": box(r, page), "t": re.sub(r"[_…]{2,}|\.{4,}", " ", t)})
            if z and n > 1: read[str(o + n)] = sorted(z, key=lambda v: (round(v["b"][1] * 25), v["b"][0]))
        o += pages + pages % 2
    dump = lambda name, v: (ROOT / f"data/{lv}-{name}.json").write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")) + "\n")
    dump("toc", {"level": lv.upper(), "pageCount": o, "printedOffset": 0, "front": [], "units": units, "back": [], "books": shelf}); dump("read", read); (ROOT / f"data/{lv}-activities.json").exists() or dump("activities", [])   # les chansons (outils/chanson.py) sont gardées
    im = words(lv, docs, off); dump("imagier", im)
    print(lv, o, "pages,", len(units), "parties,", [len(v["words"]) for v in im.values()], "mots")
