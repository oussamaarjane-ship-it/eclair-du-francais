#!/usr/bin/env python3
"""Contrôle des zones de lecture (data/<niveau>-read.json) avant de les faire lire.

    pip install wordfreq pyspellchecker
    python3 outils/controler-lecture.py            # corrige, marque et écrit outils/lecture-a-valider.csv
    python3 outils/generer-offline.py              # ensuite : copie de données pour file://

Ce que fait le script, toujours dans le même ordre (le relancer ne change plus rien) :
 1. pose les zones relues à l’œil (outils/lecture-corrections.json) ;
 2. répare les accidents sûrs de la reconnaissance automatique (« Jeretiens », puce lue « e »…) ;
 3. retire les doublons : une zone qui répète le texte d’autres zones qu’elle recouvre ;
 4. marque "d": 1 les zones douteuses. La lecture guidée les montre mais ne les fait pas lire comme modèle.
"""
import collections, csv, json, pathlib, re, sys
from spellchecker import SpellChecker
from wordfreq import zipf_frequency

ROOT = pathlib.Path(__file__).resolve().parent.parent
OCR = ("cp", "ce1", "ce2")                      # pages lues par reconnaissance ; les autres viennent du texte du PDF
LEVELS = OCR + ("cm1", "cm2", "ce6")
MOT = re.compile(r"[A-Za-zÀ-ÿœŒ0-9’']+")
TITRES = r"Je combine|Je lis|J['’]entends|J['’]écris|Je retiens|Je comprends|Je construis|J['’]apprends|Je m['’]entraîne|Je m['’]évalue|Je découvre|Je reconnais|Je produis|Mots outils|Activité (?:de|orale)|Récapitulatif|pour comprendre"
dico = SpellChecker(language="fr")

def connu(w, noms):
    if w in noms or re.fullmatch(r"\d+(?:er|e|h\d*)?", w): return True
    for p in re.split("[’']", w.strip("’'")):
        if len(p) < 2 or p in noms: continue
        p = p.lower()
        if p not in dico and zipf_frequency(p, "fr") < 2.2: return False
    return True

def repare(t):
    t = t.replace("ïi", "i").replace("aïî", "aî").replace("ÿ", "")
    t = re.sub(r"^[VT‘]e (?=retiens|lis|dis|comprends|construis)", "Je ", t)
    t = re.sub(r"\bJe?(retiens|lis|dis|construis|comprends|combine|produis)\b", r"Je \1", t)
    t = re.sub(r"\b[em]J(?=e |['’])", "J", t)
    t = re.sub(r"\bUnité(?=\d)", "Unité ", t)
    t = re.sub(r"\b[1I]l(?= [a-zà-ÿ])", "Il", t) if re.match(r"[1I]l ", t) else re.sub(r"\b1l\b", "il", t)
    t = re.sub(r"(^|[.!?] )e (?=[A-ZÀ-Ý])", r"\1", t)          # puce « • » lue « e »
    t = re.sub(r"^[eÀà] (?=[A-ZÀ-Ý])|^e (?=[a-zà-ÿ]{3})", "", t)
    t = re.sub(r"^[‘'’`]+(?=J)", "", t)
    return question(re.sub(r"\s+", " ", t).strip())

INTERRO = re.compile(r"(?:Quel(?:le)?s? (?:est|sont|âge|temps|conseils?)|Que (?:peux|penses|font|fait|fais|vois|voyez|représente|produisent|faut)|Qu['’]est|Qu['’]a|Qui (?:est|sont|a|parle)|Où (?:se|est|sont|va|vont)|Pourquoi|Comment|Combien|Est-ce|De quoi|À quoi|D['’]après).*[a-zà-ÿ]$")
def question(t):                                # la reconnaissance perd souvent le « ? » final : l’intonation en dépend
    return t + " ?" if INTERRO.fullmatch(t) and (not t.startswith("D") or re.search(r"\b(?:quoi|que|quel)\b", t)) else t

def liste(t): return len(re.findall(r"\s[-–]\s?|\s?[-–]\s", t)) >= 2

def douteuse(t, noms, ocr):
    mots = MOT.findall(t)
    if not mots: return "sans mot"
    if re.search(r"[|\\<>{}_~æ€$#@]", t): return "signe inattendu"
    syll = liste(t) or all(len(w) <= 8 and w.islower() for w in mots)
    for w in mots:
        if connu(w, noms): continue
        if syll and w.isalpha() and len(w) <= 10 and re.search("[aeiouyàâéèêëîïôùûœ]", w.lower()): continue   # syllabe ou pseudo-mot
        return "mot inconnu : " + w
    if not ocr: return ""
    if re.search(r"[A-Za-zÀ-ÿ]\d|\d[A-Za-zÀ-ÿ]{3}", t): return "chiffre collé"
    if not liste(t):
        for w in re.findall(r"(?<![\w’'])[A-Za-zÀ-ÿ](?![\w’'])", t):
            if w not in ("a", "à", "y", "A", "À", "Y", "ô"): return "lettre isolée : " + w
    if re.search(r".\s+(?:%s)" % TITRES, t) or re.match(r"(?:%s)\s*:?\s+\S+.*\S" % TITRES, t) and not re.fullmatch(r"(?:Je lis|J['’]écris|Je dis) (?:des|les|la|le|à) [^.]{3,60}\.?|Activité (?:de lecture|orale).{0,3}|Récapitulatif de .*|Je lis à haute voix.*|Je découvre et je comprends.*|J['’]entends[, /]+[Jj]e vois.*", t): return "zones mêlées"
    if re.search(r"[a-zà-ÿ][A-ZÀ-Ý]|(?:^|\s)[A-ZÀ-Ý]{2}[a-z]", t): return "majuscule mal placée"
    if re.search(r"(?:^|\s)à\.?$|\bune? (?:une?|il|elle)\b|\ba (?:une?) (?:une?|il|elle|I)\b", t) and not liste(t): return "phrase coupée"
    if re.search(r"[a-zà-ÿ] (?:à|a|e)$", t) and len(mots) < 6: return "phrase coupée"
    return ""

def aplat(t): return re.sub(r"\W+", "", t).lower()

def doublon(z, zones):
    """Une grande zone qui redit ce que disent déjà au moins deux zones qu’elle contient."""
    x, y, w, h = z["b"]; mien = aplat(z["t"]); dedans = 0; n = 0
    for o in zones:
        if o is z or o["b"][2] * o["b"][3] >= w * h: continue
        a, b, c, d = o["b"]; cx, cy = a + c / 2, b + d / 2
        if x <= cx <= x + w and y <= cy <= y + h and len(aplat(o["t"])) > 3 and aplat(o["t"]) in mien: dedans += len(aplat(o["t"])); n += 1
    return n >= 2 and dedans >= .6 * len(mien)

def main():
    fixes = json.loads((ROOT / "outils/lecture-corrections.json").read_text())
    faibles = []; bilan = []
    for lv in LEVELS:
        path = ROOT / f"data/{lv}-read.json"; data = json.loads(path.read_text()); ocr = lv in OCR
        relues = {str(n) for n in fixes.get("relues", {}).get(lv, [])} | set(fixes.get(lv, {}))
        for n, zs in fixes.get(lv, {}).items(): data[n] = json.loads(json.dumps(zs))
        vus = collections.Counter(w for zs in data.values() for z in zs for w in set(MOT.findall(z["t"])) if w[0].isupper() and w[1:].islower() and len(w) > 3)
        noms = {w for w, k in vus.items() if k >= 2} | set(fixes.get("noms", []))
        total = dout = retire = 0
        for n in sorted(data, key=int):
            zs = data[n]
            if n not in relues:
                for z in zs:
                    z.pop("d", None)
                    if ocr: z["t"] = repare(z["t"])
                keep = [z for z in zs if z["t"] and not (ocr and doublon(z, zs))]
                retire += len(zs) - len(keep); zs = data[n] = keep
                for z in zs:
                    r = douteuse(z["t"], noms, ocr) if ocr else ""      # texte du PDF : exact, seule la coupe peut surprendre
                    if r: z["d"] = 1; dout += 1; faibles.append([lv, n, r, z["t"]])
            total += len(zs)
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        bilan.append(f"{lv}: {total} zones, {dout} à valider, {retire} doublons retirés, {len(relues)} pages relues")
    with open(ROOT / "outils/lecture-a-valider.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";"); w.writerow(["niveau", "page", "raison", "texte lu"]); w.writerows(faibles)
    print("\n".join(bilan))

main()
