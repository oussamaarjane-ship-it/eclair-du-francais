#!/usr/bin/env python3
"""Construit data/cp-parties.json : les parties de chaque page du CP, et ce que dit chaque mot ou dessin.

    python3 outils/parties.py [dossier des boîtes]

Lit outils/parties/unite*.txt (la transcription, relue page par page) et outils/parties/boites.json
(les cadres repérés sur les images des pages, repère 1500 x 2121).

    @22                               page
    10 | J'entends | 13=un stylo; …   titre (numéros de cadres) | nom | éléments
    <12 | Mots outils | …             bouton à gauche du titre au lieu de la droite
    ~ | La lettre i | …               pas de titre : le bouton suit le dernier élément de la première ligne
Éléments : 3=mot, 3,5,7=a/b/c (un chacun), 3,5=/i/ (le même son pour tous), 3=ez~é (écrit, dit), 3=début > (la phrase continue à la ligne), 3+4=phrase (cadres réunis),
T(x x x): v+i@y, … (tableau « Je combine »),
[x1 y1 x2 y2]=… (à la main, repère des planches de relecture : 760 px par page).
"""
import json, re, sys, glob, os
ICI = os.path.dirname(os.path.abspath(__file__)); W, H = 1500, 2121; K = 1500 / 760
SONS = dict(m="meu", l="leu", p="peu", n="neu", t="teu", r="reu", b="beu", s="seu", ch="cheu", d="deu", v="veu", f="feu",
            k="queu", z="zeu", ill="ille", j="jeu", g="gueu", gn="gneu", q="queu", c="queu", qu="queu")

GRAPHIES = dict(ai="è", ei="è", ê="è", en="an", em="an", am="an", om="on", ez="é", et="é", er="é", im="in", ain="in", ein="in", yn="in", au="o", eau="o", œu="eu", ph="feu", eil="eille", ail="aille", ouil="ouille", ouill="ouille", euil="euille", nouil="nouille", pouill="pouille", y="i")

def combine(e):
    """T(85 162 246): v+i@694, … : le tableau « Je combine », trois colonnes et une hauteur par ligne ; g~jeu+i quand la lettre change de son."""
    m = re.match(r"T\(([\d ]+)\):(.*)", e); xs = [int(x) for x in m[1].split()]
    for l in m[2].split(","):
        c, v, y = re.fullmatch(r"(\S+?)\+(\S+)@(\d+)", l.strip()).groups(); y = int(y)
        c, _, dit = c.partition("~"); v, _, dv = v.partition("~")
        for x, t, n in zip(xs, (c, v, c + v), (13, 14, 21)):
            yield f"[{x - n} {y - 11} {x + n} {y + 11}]", f"{t}~{dit}" if dit and t == c else f"{t}~{dv}" if dv and t == v else f"{t}~{GRAPHIES.get(t, t)}" if t == c + v else f"{t}~{GRAPHIES.get(t) or SONS.get(t, t)}" if t in GRAPHIES or t in SONS else f"/{t}/"

def grille(e):
    """G(x y largeur hauteur pas_x pas_y)=un lama/un lapin/… : pages d'images, cinq cases par rangée."""
    m = re.match(r"G\(([\d. ]+)\)=(.*)", e); x, y, w, h, px, py = map(float, m[1].split())
    for i, t in enumerate(m[2].split("/")):
        a, b = x + i % 5 * px + 5, y + i // 5 * py + 5
        yield f"[{a:.0f} {b:.0f} {a + w - 10:.0f} {b + h - 10:.0f}]", t

def cadre(j, bo, ou):
    m = re.fullmatch(r"\[([\d ]+)\]", j)
    if m:
        a, b, c, d = map(int, m[1].split()); dx = 760 if a >= 760 else 0
        return [(a - dx) * K, 60 + b * K, (c - a) * K, (d - b) * K]
    if not j.isdigit() or int(j) >= len(bo): raise SystemExit(f"{ou} : cadre {j!r} inconnu")
    return bo[int(j)]

def union(l):
    x, y = min(b[0] for b in l), min(b[1] for b in l)
    return [x, y, max(b[0] + b[2] for b in l) - x, max(b[1] + b[3] for b in l) - y]

def etendre(j):
    m = re.fullmatch(r"(\d+)-(\d+)", j)
    return [str(i) for i in range(int(m[1]), int(m[2]) + 1)] if m else [j]

def groupes(ids, bo, ou):
    out = []
    for g in ids.split(","):
        if "+" in g: out.append(union([cadre(i, bo, ou) for p in g.split("+") for i in etendre(p.strip())]))
        else: out += [cadre(i, bo, ou) for i in etendre(g.strip())]
    return out

def dire(t):
    m = re.fullmatch(r"/([a-zéèœ]+)/", t.strip())
    if m: return m[1], SONS.get(m[1], m[1])
    if "~" in t: return tuple(t.strip().split("~"))
    t = t.strip(); return t, "ne plus" if t == "ne… plus" else {"à": "a", "y": "i"}.get(t)   # la voix lirait « a accent grave »

def fr(b): return [round(b[0] / W, 4), round(b[1] / H, 4), round(b[2] / W, 4), round(b[3] / H, 4)]

def gros(p, els):
    """Le bouton (6 % de la largeur sur un téléphone) cache-t-il un élément ?"""
    return any(e["b"][0] < p[0] + .07 and e["b"][0] + e["b"][2] > p[0] and abs(e["b"][1] + e["b"][3] / 2 - p[1]) < .02 + e["b"][3] / 2 for e in els)

def lire(txt, boites):
    pages, page = {}, None
    for n, l in enumerate(open(txt, encoding="utf-8"), 1):
        l = l.strip()
        if not l: continue
        if l[0] == "@": page = l[1:]; pages[page] = []; bo = boites.get(page, []); continue
        ou = f"{os.path.basename(txt)}:{n} (p{page})"
        titre, nom, reste = [x.strip() for x in l.split("|", 2)]
        els = []
        paires = [p for e in reste.split(";") if e.strip() for p in (combine(e.strip()) if e.strip().startswith("T(") else grille(e.strip()) if e.strip().startswith("G(") else [e.strip().split("=", 1)])]
        for ids, s in paires:
            e = f"{ids}={s}"
            une = re.fullmatch(r"\s*\d+-\d+\s*", ids) and not re.search("[/~]", s)   # 8-11=phrase : cadres réunis
            bs = [union(groupes(ids, bo, ou))] if une else groupes(ids, bo, ou)
            son = re.fullmatch(r"/[^/]+/", s.strip())
            says = [s] if son else s.split("," if re.match(r"\s*/", s) else "/")
            if len(says) == 1: says *= len(bs)
            if len(says) != len(bs): raise SystemExit(f"{ou} : {len(bs)} cadres pour {len(says)} mots : {e}")
            for b, t in zip(bs, says):
                suite = t.rstrip().endswith(" >"); mot, voix = dire(t.rstrip().removesuffix(" >")); o = dict(b=fr(b), t=mot)
                if suite: o["c"] = 1
                if voix and voix != mot: o["s"] = voix
                els.append(o)
        gauche = titre[0] == "<"; titre = titre.lstrip("<>")
        if titre == "~":
            b0 = els[0]["b"]; l1 = [e["b"] for e in els if abs(e["b"][1] + e["b"][3] / 2 - b0[1] - b0[3] / 2) < .02]
            T = union(l1); bt = [round(T[0] + T[2] + .012, 4), round(T[1] + T[3] / 2, 4)]
            if b0[0] > .6:                       # bilan : deux rangées dans le coin, le bouton suit la seconde, un peu plus bas
                T = union([e["b"] for e in els if e["b"][1] > b0[1] + .02] or l1); bt = [round(T[0] + T[2] + .02, 4), round(T[1] + T[3] / 2 + .018, 4)]
            T = None
        else:
            b = union([cadre(i, bo, ou) for p in titre.split("+") for i in etendre(p)])
            cy = b[1] + b[3] / 2
            if b[3] > 60: cy = b[1] + b[3] * (.70 if b[3] > 110 else .52)   # dessin et titre dans le même cadre
            T = fr(b); bt = [round((b[0] - 90 if gauche else b[0] + b[2] + 9) / W, 4), round((cy - 46 if gauche else cy) / H, 4)]
            if gros(bt, els) and b[0] > 400 and b[2] < 300: bt[1] = round(bt[1] - .009, 4)   # au milieu de la page : un peu plus haut
            elif gros(bt, els): bt[0] = max(.012, round(b[0] / W - .165, 4)) if b[0] > 200 else .012   # la place est prise : dans la marge, devant le titre
        p = dict(n=nom, p=bt, e=els)
        if T: p["z"] = T
        pages[page].append(p)
    return pages

if __name__ == "__main__":
    boites = json.load(open(f"{ICI}/parties/boites.json"))
    d = {}
    for f in sorted(glob.glob(f"{ICI}/parties/unite*.txt")): d.update(lire(f, boites))
    json.dump(d, open(f"{ICI}/../data/cp-parties.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(d), "pages,", sum(len(p) for p in d.values()), "parties,", sum(len(q["e"]) for p in d.values() for q in p), "éléments")
