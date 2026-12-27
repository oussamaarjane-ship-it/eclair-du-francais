#!/usr/bin/env python3
"""Les parties qui parlent des livres de maternelle (PS, MS, GS) : écrit data/<niveau>-parties.json.

    pip install pdfplumber
    python3 outils/parties_maternelle.py <dossier des PDF nommés ps-c1.pdf, ms-manuel.pdf…> [niveau…]

Même format que outils/parties_manuels.py. Une partie par consigne (« J’entoure… », « Je dis. ») : son bouton lit la consigne,
puis les mots et les images placés dessous. Les textes viennent des PDF ; les images et leurs noms, de outils/parties/maternelle-images.txt.
Couvertures, sommaires, avant-propos et fiches d’évaluation (pour les maîtresses) gardent la lecture d’avant.
"""
import json, multiprocessing as mp, os, re, sys, unicodedata
import parties_manuels as M
ICI = os.path.dirname(os.path.abspath(__file__))
LIVRES = {"ps": [("ps-c1", 64), ("ps-c2", 64), ("ps-c3", 64)], "ms": [("ms-manuel", 112), ("ms-c1", 48), ("ms-c2", 48), ("ms-c3", 48), ("ms-math", 112)],
          "gs": [("gs-manuel", 144), ("gs-c1", 79), ("gs-c2", 79), ("gs-c3", 80), ("gs-ecr", 48), ("gs-math", 112)]}
ADULTES = re.compile(r"Sommaire|Avant-propos|Fiche d[’'′]évaluation|Compétences|Collection|Groupe d[’'′]|Les auteurs|Cher (élève|ami)")
LETTRES = {384 + n: ("Le son " if len(l) > 1 else "La lettre ") + l for n, l in zip([6, 7, 9, 10, 12, 13, 16, 17, 18, 19, 21, 22, 23, 24, 26, 27, 28, 29, 32, 33, 34, 35, 37, 38, 39, 40, 42, 43, 44, 45],
           "a m o p i t u b e l r n é d è s ou f in k on ch oi j an v g z c g".split())}
CONSIGNE = re.compile(r"^(J[’']|Je |Je$|Mots outils|Observ|Écout|Lis )")
FIN = re.compile(r"[.?!:;»][\s»”\"')]*$")
ARTICLE = re.compile(r"^(une?|des|du|de la|de l[’']|la|les?|l[’'])\s*", re.I)
cy = lambda b: b[1] + b[3] / 2
cx = lambda b: b[0] + b[2] / 2

def images():
    out, k = {}, None
    for l in open(ICI + "/parties/maternelle-images.txt", encoding="utf-8"):
        l = l.strip()
        if not l or l[0] == "#": continue
        if l[0] == "@": lv, n = l[1:].split(); k = out.setdefault((lv, int(n)), []); continue
        x, y, w, h, t = l.split(" ", 4); k.append(dict(t=t, b=[int(v) / 1000 for v in (x, y, w, h)]))
    return out

def entete(s, ps):
    """bandeaux, dates, projet, semaine, numéros de page et petits numéros des tracés"""
    t, y, rouge = s["t"].strip(), cy(s["b"]), s["c"] == "0.0,1.0,1.0,0.0"
    comic = s["f"].startswith("ComicSans")
    return (comic and s["s"] >= 20 and s["c"] == "0.0,0.0,0.0,0.0" and re.fullmatch(r"\d", t) or not ps and comic and y < .064 and s["s"] < 22 or y < (.128 if ps else .05) and s["s"] < 30 or y > .94 and re.fullmatch(r"\d{1,3}|Semaine ?\d*", t) or re.fullmatch(r"(Date ?:.*|Projet ?\d?|Semaine ?\d+|[P-] ?\d+|Avant la [MG]S)", t)
            or s["s"] < 9 or rouge and s["f"].startswith("Arial") and re.fullmatch(r"\d", t) or not re.search(r"[A-Za-zÀ-ÿœ0-9]", t))
def uni(bs):
    x, y = min(b[0] for b in bs), min(b[1] for b in bs)
    return [round(v, 4) for v in (x, y, max(b[0] + b[2] for b in bs) - x, max(b[1] + b[3] for b in bs) - y)]

def morceaux(s):
    """« la main … le pied … la jambe » : trois mots ; une phrase à trou reste entière"""
    m = [(x.start(), x.end()) for x in re.finditer(r"[^…\s][^…]*", s["t"])]
    mots = [s["t"][a:z].strip() for a, z in m]
    if len(m) < 2 or not all(len(x.split()) < 5 and not re.search(r"[.,?!]$", x) for x in mots): return [s]
    return [{**s, "t": t, "b": M.part_box(s, a, z) or s["b"]} for (a, z), t in zip(m, mots)]
def suite(a, b, consigne=False):
    """b continue la ligne a"""
    p, q = a["l"][-1], b["b"]; dy = q[1] - p[1]
    if not 0 < dy < max(p[3], q[3]) * (1.95 if consigne else 1.75) or min(p[0] + p[2], q[0] + q[2]) <= max(p[0], q[0]) or abs(a["s"] - b["s"]) > 1 or a["f"] != b["f"]: return False
    if FIN.search(a["t"]) and not (consigne and a["t"][-1] == ":" and b["t"][:1].islower()) or b["t"][:1] in "-•●": return False
    if a["t"][-1] != "-" and re.search(r"\w ?-", a["t"]) and p[2] < .3: return False
    if consigne: return b["t"][:1].islower() or b["t"][:1] in "«(" or p[2] > .55
    return (abs(cx(p) - cx(q)) < .02 or abs(p[0] - q[0]) < (.03 if p[2] > .3 else .012)) and b["t"][:1].islower() and " " in a["t"] and len(a["t"]) > 5
def recoller(S):
    """ligne justifiée, coupée en mots par les grands blancs"""
    out = []
    for s in sorted(S, key=lambda s: (round(s["b"][1], 3), s["b"][0])): 
        if out and abs(out[-1][-1]["b"][1] - s["b"][1]) < .002 and out[-1][-1]["s"] == s["s"] and 0 < s["b"][0] - out[-1][-1]["b"][0] - out[-1][-1]["b"][2] < .032: out[-1].append(s)
        else: out.append([s])
    return [x for l in out for x in ([{**l[0], "t": " ".join(s["t"] for s in l), "b": uni([s["b"] for s in l]), "w": [[0, l[0]["b"][0], l[-1]["b"][0] + l[-1]["b"][2]]]}] if len(l) > 3 and any(re.search(r"[.,!?]$", s["t"]) for s in l) else l)]
def lignes(S, consigne=False):
    out = []
    for s in sorted(S, key=lambda s: (s["b"][1], s["b"][0])):
        a = next((a for a in out if suite(a, s, consigne)), None)
        if a: a["t"] = a["t"][:-1] + s["t"] if re.search(r"\w-$", a["t"]) else a["t"] + " " + s["t"]; a["l"].append(s["b"])
        else: out.append({**s, "l": [s["b"]]})
    return out
def proche(a, b):
    """le mot imprimé et le nom de l’image désignent la même chose"""
    f = lambda t: {re.sub(r"(s|x|es|e)$", "", w)[:6] for w in re.findall(r"[a-z]{3,}", unicodedata.normalize("NFD", ARTICLE.sub("", t.lower().replace("œ", "oe"))).encode("ascii", "ignore").decode())} - {"les", "des", "une", "dan", "sur", "est", "son", "sa"}
    return bool(f(a) & f(b))
def rangs(E):
    """ordre de lecture : rangée par rangée, de gauche à droite"""
    out, L = [], []
    for e in sorted(E, key=lambda e: cy(e["b"])):
        if L and cy(e["b"]) - cy(L[0]["b"]) > max(.012, min(.045, min(x["b"][3] for x in L + [e]) * .5)): out += sorted(L, key=lambda e: e["b"][0]); L = []
        L.append(e)
    return out + sorted(L, key=lambda e: e["b"][0])

def page(S, I, ps, lettre=None):
    S = [M.propre(s) for s in S]
    if ADULTES.search(" ".join(s["t"] for s in S)): return None
    if any("smileys sous" in s["t"] for s in S): S = [s for s in S if s["c"] != "1.0"]   # notes de fabrication restées en blanc sur la page
    S = [s for s in S if not entete(s, ps)]
    est = lambda s: s["f"].startswith(("Arial-Bold", "ComicSansMS-Bold")) and 13 <= s["s"] <= 17 and s["c"] != "0.0,1.0,1.0,0.0" or s["f"].startswith("ComicSans") and CONSIGNE.match(s["t"])
    C = lignes([s for s in S if est(s)], True); reste = [s for s in S if not est(s)]
    # une fin de consigne en couleur, sur la même ligne (« … avec “m”. »)
    haut = min([c["b"][1] for c in C], default=1)
    gros = lambda s: s["f"].split("-")[0] in ("Arial", "Calibri", "ComicSansMS") and s["s"] >= 20 and s["b"][1] < min(haut, .2) and len(s["t"]) > 2 and (s["c"] != "1.0,0.8,0.0,0.0")
    T = lignes([s for s in reste if gros(s)], True); reste = [s for s in reste if not gros(s)]
    E = [dict(t=l["t"], b=uni(l["l"]), l=l["l"]) for l in lignes([m for s in recoller(reste) for m in morceaux(s)])]
    # le petit personnage à gauche d’une consigne n’est pas une image à nommer
    def icone(i):
        b = i["b"]
        return b[2] < .13 and b[3] < .1 and any(-.03 < c["l"][0][0] - cx(b) < .125 and b[1] - .012 < cy(c["l"][0]) < b[1] + b[3] + .02 for c in C)
    I = [dict(t=i["t"], b=i["b"], i=1) for i in I if not icone(i)]
    # texte imprimé deux fois, avec un petit décalage (ombre ou correction)
    E = [e for k, e in enumerate(E) if not any(abs(e["b"][0] - o["b"][0]) < .004 and abs(e["b"][1] - o["b"][1]) < .002 and abs(e["b"][2] - o["b"][2]) < .012 and e["t"][:5] == o["t"][:5] for o in E[k + 1:])]
    # le mot imprimé dans l’image : un seul élément ; un cadre autour d’un mot n’est pas une image
    J = []
    for i in I:
        x, y, w, h = i["b"]; D = [e for e in E if x - .01 < cx(e["b"]) < x + w + .01 and y - .004 < cy(e["b"]) < y + h + .004 and e["b"][3] < .06]
        L = [e for e in D if proche(e["t"], i["t"])]
        if len(D) < 3 and len(L) == 1 and len(L[0]["t"]) < 45: E.remove(L[0]); i["t"] = L[0]["t"]; i["b"] = uni([i["b"], L[0]["b"]]); i["g"] = 1
        elif D and (h < .07 or re.match("le (chiffre|nombre)|un (rond|carré|rectangle)", i["t"])): continue
        if not any(j["t"] == i["t"] and abs(cx(j["b"]) - cx(i["b"])) < .01 and abs(cy(j["b"]) - cy(i["b"])) < .01 for j in J): J.append(i)
    I = J
    # légende sous l’image : un seul élément ; dans « Je dis » et les pages de mots, la légende dit toujours l’image
    def leçon(i):
        A = [c for c in C if c["l"][0][1] < i["b"][1] + .02]
        return re.match(r"Je dis\W*$|J.observe\W*$|J.observe.*je lis", max(A, key=lambda c: c["l"][0][1])["t"]) if A else not C
    for i in I:
        x, y, w, h = i["b"]
        if i.get("g"): continue
        L = [e for e in E if len(e["t"]) < 45 and abs(cx(e["b"]) - cx(i["b"])) < max(.06, min(.1, w * .3)) and -.015 < e["b"][1] - y - h < (.08 if leçon(i) else .06) and re.search("[a-z]{2}", e["t"]) and e["b"][3] < .03 and not any(c["l"][0][0] < x + w and x < c["l"][0][0] + c["l"][0][2] and y + h - .02 < cy(c["l"][0]) < cy(e["b"]) + .025 for c in C) and (proche(e["t"], i["t"]) or leçon(i))]
        if L: e = min(L, key=lambda e: e["b"][1]); E.remove(e); i["t"] = e["t"]; i["b"] = uni([i["b"], e["b"]]); i["g"] = 1
    E += I
    if not C and not T and not E: return []
    P = [dict(n=c["t"], z=uni(c["l"]), l=c["l"], e=[]) for c in sorted(C, key=lambda c: (round(c["b"][1], 2), c["b"][0]))]
    for t in T: t["t"] = re.sub(r"^Projet[ …\d]*", "", t["t"])
    T = [t for t in T if t["t"]]
    tete = [dict(n=" ".join(t["t"] for t in T), z=uni([b for t in T for b in t["l"]]), l=[b for t in T for b in t["l"]], e=[])] if T else []
    if lettre: tete = [dict(n=lettre, z=[.11, .026, .4, .046], l=[[.11, .026, .4, .046]], e=[])]   # cahier d’écriture : les lettres du haut sont dessinées
    libre = []
    for e in E:
        y = e["b"][1] + min(e["b"][3] / 2, .03)
        A = [p for p in P if cy(p["l"][0]) - .012 <= y]
        if not A: libre.append(e); continue
        m = max(p["z"][1] for p in A); A = [p for p in A if m - p["z"][1] < .02]
        # deux consignes côte à côte : la plus proche
        min(A, key=lambda p: abs(cx(p["z"]) - cx(e["b"])))["e"].append(e)
    if libre:
        if tete: tete[0]["e"] = libre
        elif P and min(e["b"][1] for e in libre) > P[0]["z"][1] - .06: P[0]["e"] += libre
        else: tete = [dict(n="Les images" if all("i" in e for e in libre) else rangs(libre)[0]["t"][:60], z=None, e=libre)]
    out = []
    for p in tete + P:
        els = [M.element(p["n"], p["l"])] if p["z"] else []
        for e in rangs(p["e"]):
            x = M.element(e["t"], e.get("l", [e["b"]]))
            if not x: continue
            if "i" in e: x["b"] = [round(v, 4) for v in e["b"]]; x["_i"] = 1
            b = x["b"]; b[0], b[1] = max(0, b[0]), max(0, b[1]); b[2], b[3] = round(min(b[2], 1 - b[0]), 4), round(min(b[3], 1 - b[1]), 4); els.append(x)
        els = [e for e in els if e]
        if els: out.append(dict(n=p["n"], z=p["z"], h=1, e=els))
    return out

def aller(j):
    lv, n, f, i, I = j; S = M.lire((f, i))[1]["s"]; P = page(S, I, lv == "ps", LETTRES.get(n) if lv == "gs" else None)
    if not P: return lv, n, None
    P = [q for q, r in zip(P, P[1:] + [None]) if not (r and q["n"] == r["n"] and len(q["e"]) == 1)]   # consigne cachée sous un dessin
    for q in P:   # titre d’une double page : la page de gauche le lit
        if q["e"][0]["b"][0] < -.3: q["e"].pop(0); q["n"] = q["e"][0]["t"] if q["e"] else ""; q["z"] = None
    P = [q for q in P if q["e"]]
    for q in P:   # titre imprimé à cheval sur deux pages
        q["n"] = re.sub(r"(?<=.) Activité orale$", "", q["n"])
        for e in q["e"]: e["t"] = re.sub(r"(?<=.) Activité orale$", "", e["t"])
        for b in [e["b"] for e in q["e"]] + [q["z"]] * bool(q["z"]): b[2] = min(b[2], round(.995 - b[0], 4))
    for q in P:
        for e in q["e"]: e.pop("_i", None)
    M.cadres(P); M.serrer(P)
    for q in P: q["p"] = M.bouton(q, P)
    # deux boutons ne se touchent pas
    for _ in range(4):
        for a in P:
            for b in P:
                if a is not b and abs(a["p"][0] - b["p"][0]) < .06 and abs(a["p"][1] - b["p"][1]) < .042:
                    q = max(a, b, key=lambda q: q["p"][1]); q["p"][1] = round(min(.97, min(a["p"][1], b["p"][1]) + .043), 4)
    return lv, n, [{k: v for k, v in (("n", q["n"]), ("p", q["p"]), ("e", q["e"]), ("z", q["z"])) if v} for q in P]

if __name__ == "__main__":
    src, lvs = sys.argv[1], sys.argv[2:] or list(LIVRES); I = images(); J = []
    for lv in lvs:
        k = 0
        for f, c in LIVRES[lv]:
            J += [(lv, k + i + 1, f"{src}/{f}.pdf", i, I.get((lv, k + i + 1), [])) for i in range(c)]; k += c + c % 2
    R = {lv: {} for lv in lvs}
    with mp.Pool() as p:
        for lv, n, P in p.imap(aller, J, 8):
            if P: R[lv][str(n)] = P
    for lv, d in R.items():
        json.dump(d, open(f"{ICI}/../data/{lv}-parties.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(lv, len(d), "pages", sum(map(len, d.values())), "parties", sum(len(q["e"]) for P in d.values() for q in P), "éléments")
