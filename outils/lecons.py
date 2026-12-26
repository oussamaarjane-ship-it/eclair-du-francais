#!/usr/bin/env python3
"""Leçons « Le son… » de la GS et du CP, sur le modèle de la leçon [a] : data/gs-lecons.json et data/cp-lecons.json.
Usage : python3 outils/lecons.py [dossier des PDF]   (le dossier ne sert qu’à refaire les images)
LEXIQUE découpe chaque mot en lettres et sons : la lettre rouge, les bonnes réponses et les intrus en sortent tout seuls."""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
# lettres → son ; « x=y » force un son, « x_ » est muet
SON = {**{c: c for c in "abdfijklmnoprstvzgué"}, "à": "a", "â": "a", "y": "i", "î": "i", "ô": "o", "au": "o", "eau": "o", "è": "è", "ê": "è", "ai": "è", "aî": "è", "ei": "è", "eu": "eu", "œu": "eu", "ou": "ou", "an": "an", "en": "an", "am": "an", "em": "an",
       "in": "in", "ain": "in", "im": "in", "on": "on", "om": "on", "oi": "oi", "oin": "oin", "ien": "ien", "ch": "ch", "gn": "gn", "ph": "f", "ss": "s", "ç": "s", "c": "k", "qu": "k", "gu": "g", "ge": "j", "ll": "l", "rr": "r", "tt": "t", "nn": "n", "mm": "m",
       "pp": "p", "ff": "f", "ill": "ill", "il": "ill", "ui": "ui", "x": "ks", "e": "", "h": "", "es": "", "w": "w"}
CACHE = {"oi": "a", "oin": "in", "ien": "in", "ui": "i", "ks": "k s", "gn": "n", "eu": "", "é": "", "è": ""}   # sons cachés dans un autre
PROCHE = {"é": {"è", "ê"}, "è": {"é", "ê"}}
LEXIQUE = """moto: m o t o|gomme: g o mm e|lama: l a m a|tomate: t o m a t e|stylo: s t y l o|livre: l i v r e|ciseaux: c=s i s=z eau x_|calculatrice: c a l c u l a t r i c=s e|tableau: t a b l eau
lunettes: l u n e=è tt es|voiture: v oi t u r e|tulipe: t u l i p e|lune: l u n e|pull: p u ll|plume: p l u m e|chapeau: ch a p eau|bureau: b u r eau|vélo: v é l o|bonnet: b o nn et=ê|banane: b a n a n e|domino: d o m i n o
nez: n ez=é|tortue: t o r t u e|feu: f eu|pneu: p n eu|œuf: œu f|cerises: c=s e=eu r i s=z es|râteau: r â t eau|ordinateur: o r d i n a t eu r|parapluie: p a r a p l ui e|reine: r ei n e|chèvre: ch è v r e|crêpe: c r ê p e|fraises: f r ai s=z es
baleine: b a l ei n e|bras: b r a s_|biberon: b i b e=eu r on|poubelle: p ou b e=è ll e|poule: p ou l e|loup: l ou p_|kangourou: k an g ou r ou|douze: d ou z e|sucre: s u c r e|ascenseur: a sc=s en s eu r|salon: s a l on|tasse: t a ss e
orange: o r an ge|tente: t en t e|champignon: ch am p i gn on|pantalon: p an t a l on|chou: ch ou|cheval: ch e=eu v a l|ballons: b a ll on s_|marrons: m a rr on s_|chaton: ch a t on|dé: d é|douche: d ou ch e|radis: r a d i s_|panda: p an d a
poire: p oi r e|boîte: b oî=oi t e|poisson: p oi ss on|vapeur: v a p eu r|savon: s a v on|frein: f r ein=in|médecin: m é d e_ c=s in|train: t r ain|lapin: l a p in|farine: f a r i n e|éléphant: é l é ph an t_|foin: f oin|point: p oin t_|poing: p oin g_
sac: s a c|casquette: c a s qu e=è tt e|kiwi: k i w i|école: é c o l e|chien: ch ien|musicien: m u s=z i c=s ien|indien: in d ien|magicien: m a g=j i c=s ien|lézard: l é z a r d_|oiseau: oi s=z eau|soleil: s o l e=è il|écureuil: é c u r eu il|médaille: m é d a ill e|oreille: o r e=è ill e
jus: j u s_|cage: c a ge|gigot: g=j i g o t_|garage: g a r a ge|gants: g an t_ s_|langue: l an gu e|figue: f i gu e|agneau: a gn eau|peigne: p ei gn e|montagne: m on t a gn e|cigogne: c=s i g o gn e|fruits: f r ui t_ s_|biscuit: b i s c ui t_|huile: h ui l e|nuit: n ui t_
cartable: c a r t a b l e|cahier: c a h i er=é|maîtresse: m aî t r e=è ss e|papa: p a p a|tablier: t a b l i er=é|maman: m a m an|fourmi: f ou r m i|porte: p o r t e|dromadaire: d r o m a d ai r e|pomme: p o mm e|miroir: m i r oi r|pyjama: p y j a m a|trousse: t r ou ss e|tartine: t a r t i n e|toboggan: t o b o gg=g an
renard: r e=eu n a r d_|lion: l i on|pelote: p e=eu l o t e|laitue: l ai t u e|fusée: f u s=z ée=é|robinet: r o b i n et=ê|dents: d en t_ s_|épée: é p ée=é|drapeau: d r a p eau|bébé: b é b é|dattes: d a tt es|citrouille: c=s i t r ou ill e|garçon: g a r ç on|salade: s a l a d e|mouton: m ou t on|scie: sc=s i e|couteau: c ou t eau
bouton: b ou t on|chenille: ch e=eu n ill e|dindon: d in d on|canon: c a n on|bonbon: b on b on|niche: n i ch e|confiture: c on f i t u r e|arrosoir: a rr o s=z oi r|enveloppe: en v e=eu l o pp e|valise: v a l i s=z e|jumelles: j u m e=è ll es|jupe: j u p e|gâteau: g â t eau|cerceau: c=s e=è r c=s eau|coq: c o q=k
barrage: b a rr a ge|tigre: t i g r e|aigle: ai g l e|escargot: e=è s c a r g o t_|gorille: g o r ill e|zoo: z oo=o|ceinture: c=s ein=in t u r e|bateau: b a t eau|château: ch â t eau|prunes: p r u n es|pluie: p l ui e|placard: p l a c a r d_|souris: s ou r i s_|feutre: f eu t r e|thé: th=t é
chaussures: ch au ss u r es|ambulance: am b u l an c=s e|barque: b a r qu e|abricots: a b r i c o t_ s_|bouteille: b ou t e=è ill e|banc: b an c_|fenêtre: f e=eu n ê t r e|loupe: l ou p e|casserole: c a ss e_ r o l e|crayon: c r a=è y on|téléphone: t é l é ph o n e|panier: p a n i er=é|ananas: a n a n a s|café: c a f é|cheminée: ch e_ m i n ée=é
deux: d eu x_|cadeau: c a d eau|règle: r è g l e|maison: m ai s=z on|raisin: r ai s=z in|balai: b a l ai|sirène: s i r è n e|maçon: m a ç on|sapin: s a p in|poussette: p ou ss e=è tt e|roue: r ou e|foulard: f ou l a r d_|ours: ou r s|fourchette: f ou r ch e=è tt e|four: f ou r|fleur: f l eu r|flûte: f l û=u t e|girafe: g=j i r a f e|policier: p o l i c=s i er=é
singe: s in ge|cinq: c=s in q=k|chocolat: ch o c o l a t_|citron: c=s i t r on|montre: m on t r e|pompier: p om p i er=é|chat: ch a t_|chameau: ch a m eau|étoiles: é t oi l es|armoire: a r m oi r e|doigt: d oi g_ t_|balançoire: b a l an ç oi r e|croissant: c r oi ss an t_|journal: j ou r n a l|antenne: an t e=è nn e|ampoule: am p ou l e
manteau: m an t eau|tambour: t am b ou r|lavabo: l a v a b o|vache: v a ch e|olives: o l i v es|guidon: gu i d on|bague: b a gu e|pingouin: p in g ou in|guêpe: gu ê p e|zèbre: z è b r e|gazelle: g a z e=è ll e|douze: d ou z e|concombre: c on c om b r e|éponge: é p on ge|peigne: p ei gn e|coiffeur: c oi ff eu r"""
MOTS = {}
for x in re.split(r"[|\n]", LEXIQUE):
    w, t = x.split(": "); out = []
    for g in t.split():
        if g.endswith("_"): out.append((g[:-1], ""))
        elif "=" in g: out.append(tuple(g.split("=")))
        else: out.append((g, SON[g]))
    assert "".join(g for g, _ in out) == w, (w, out); MOTS[w] = out
# images : bandes « J’entends » du CP (page → quatre mots, « - » : non repris) ; cahier d’écriture et manuel de la GS ; imagier
BANDES = {16: "moto gomme lama tomate", 22: "stylo livre ciseaux calculatrice", 24: "tableau livre stylo calculatrice", 32: "lunettes voiture tulipe lune", 34: "pull plume tulipe chapeau", 46: "bureau tableau moto vélo", 48: "bonnet lunettes banane domino", 54: "nez - école -",
 56: "tableau tortue stylo voiture", 64: "feu pneu œuf cerises", 66: "râteau ordinateur voiture parapluie", 78: "reine chèvre crêpe fraises", 80: "baleine bras biberon poubelle", 86: "poule loup kangourou douze", 88: "sucre ascenseur salon tasse", 96: "orange tente champignon pantalon",
 98: "chèvre champignon chou cheval", 110: "salon ballons marrons chaton", 112: "dé douche radis panda", 118: "poire boîte poisson voiture", 120: "vapeur voiture vélo savon", 128: "frein médecin train lapin", 130: "farine œuf feu éléphant", 142: "foin point - poing", 144: "sac casquette kiwi école",
 150: "chien musicien indien magicien", 152: "- - lézard oiseau", 160: "soleil écureuil médaille oreille", 162: "- jus cage gigot", 174: "garage gants langue figue", 176: "agneau peigne montagne cigogne", 184: "fruits biscuit huile nuit"}
CREME = {80, 86}
PETITS = {3: "e1 plume e2 pantalon e3 poire e4 prunes e5 pluie e6 placard", 2: "e2 voiture e3 bateau e5 domino e6 château", 4: "e1 ciseaux e2 souris e3 stylo e4 confiture", 5: "e1 feutre e2 cartable e5 thé", 6: "e1 chaussures e3 ambulance e4 jus", 7: "m1 barque e2 abricots e3 tableau e4 bouteille e5 banc",
 8: "e1 pneu e2 cheval e3 pelote e4 coiffeur e5 fenêtre", 9: "e2 poule e3 lunettes e5 loup e6 loupe", 10: "m1 casserole e1 ordinateur e3 crayon e4 robinet", 11: "e1 téléphone e2 panier e3 nez e4 banane e5 ananas e6 bonnet", 12: "e1 café e2 cheminée e3 vélo e5 épée", 13: "e1 douche e4 deux e6 cadeau",
 14: "m2 règle m3 maison m4 raisin m5 chèvre e2 peigne e3 balai e4 sirène", 15: "m1 citrouille m2 salade m3 scie e1 balançoire e2 maçon e3 poisson e4 poussette e5 sapin", 16: "m1 trousse e1 roue e2 foulard e4 ours e5 fourchette", 17: "e1 policier e2 four e3 fleur e4 fourmi e5 flûte e6 girafe", 18: "e1 lapin e2 singe e3 dindon e5 cinq",
 19: "e2 casquette e5 coq e6 chocolat", 20: "m1 canon m2 bonbon e1 ballons e2 citron e4 montre e5 pompier", 21: "m1 chenille e2 champignon e3 chou e4 chat e5 chameau", 22: "m1 arrosoir e1 étoiles e2 armoire e3 doigt e6 croissant", 23: "m1 journal m2 jumelles e1 pyjama e4 jupe",
 24: "m2 antenne e1 ampoule e2 manteau e4 tambour e5 panda", 25: "e2 lavabo e4 vache e6 olives", 26: "m1 tigre e1 guidon e2 aigle e3 bague e4 pingouin e5 guêpe e6 gants", 27: "e1 zèbre e2 gazelle e3 douze", 28: "m1 ceinture m2 cerises e4 concombre", 29: "m1 barrage m4 garage e4 éponge"}
slug = lambda t: re.sub(r"[^a-z0-9]+", "-", __import__("unicodedata").normalize("NFD", t.replace("œ", "oe")).encode("ascii", "ignore").decode())
img = lambda lv, w: f"media/sons/{lv}/{slug(w)}.webp"

def images(src):
    import numpy as np, pymupdf
    from PIL import Image
    from scipy import ndimage
    def filets(pic):   # traits du tableau restés seuls au bord de l’image, séparés d’elle par du blanc
        a = np.asarray(pic.convert("RGB")).astype(int)
        for _ in range(6):
            n = a.shape
            for ax in (0, 1):
                on = (a.min(2) < 236).any(1 - ax); L, k = ndimage.label(on); S = ndimage.find_objects(L)
                if k < 2: continue
                big = max(s[0].stop - s[0].start for s in S)
                for s, cote in ((S[0][0], slice(S[0][0].stop, None)), (S[-1][0], slice(0, S[-1][0].start))):
                    if s.stop - s.start < .06 * len(on) and big > .12 * len(on): a = a[cote] if ax == 0 else a[:, cote]; break
            if a.shape == n: break
        m = a.min(2) < 236; y, x = np.where(m); return Image.fromarray(a[y.min():y.max() + 1, x.min():x.max() + 1].astype("uint8"))
    def save(pic, lv, w):
        if w not in ("etoiles", "pluie", "robinet", "12", "douze", "domino", "frein"): pic = filets(pic)
        side = int(max(pic.size) * 1.1); o = Image.new("RGB", (side, side), "white"); o.paste(pic, ((side - pic.width) // 2, (side - pic.height) // 2)); o.thumbnail((340, 340), Image.LANCZOS)
        p = ROOT / img(lv, w); p.parent.mkdir(parents=True, exist_ok=True); o.save(p, quality=84, method=6)
    def clean(im, x0, x1):   # fond pâle et pointillés effacés, voisins retirés : x0-x1 est la case
        a = np.asarray(im).astype(int); H, W = a.shape[:2]; 
        # filets bleus et pointillés roses des tableaux : des lignes ou des colonnes presque unies
        cy = (a[..., 2] > 200) & (a[..., 0] < 170) & (a[..., 1] > 150); pk = (a[..., 0] > 170) & (a[..., 1] < 150) & (a[..., 2] > 80) & (a[..., 2] < 200)
        edge = lambda i, n, m=.22: i < n * m or i > n * (1 - m)
        for i in range(H):
            if cy[i].mean() > .55 and edge(i, H, .1): a[max(0, i - 2):i + 3] = 255 if x0 < 0 else a[H // 2, 2]
        for j in range(W if x0 >= 0 else 0):
            if pk[:, j].mean() > .28 and edge(j, W): a[:, max(0, j - 3):j + 4] = np.array((224, 240, 252)) if x0 >= 0 else 255
        rim = np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)]); bg = np.median(rim, 0).astype(int)
        d = abs(a - bg).max(2); fg = d > 16; lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=3)); keep = np.zeros_like(fg)
        for i, s in enumerate(ndimage.find_objects(lab), 1):
            m = lab[s] == i; h, w = s[0].stop - s[0].start, s[1].stop - s[1].start; cx = (s[1].start + s[1].stop) / 2
            if m.sum() < 500 or w < 14 or not x0 < cx < x1 or (h < 14 and w > 40) or (w < 24 and h > 60 and x0 >= 0): continue
            if (s[1].start < 5 and cx < W * .17 or s[1].stop > W - 5 and cx > W * .83) and x0 >= 0: continue
            if s[1].stop - s[1].start > 1.5 * (x1 - x0): continue
            keep[s] |= m
        out = np.where(keep[..., None], a, 255).astype("uint8"); solid = ndimage.binary_fill_holes(keep & fg); out[~solid] = 255
        ys, xs = np.where(keep & fg)
        return Image.fromarray(out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]) if len(ys) else None
    for page, ws in BANDES.items():
        im = Image.open(ROOT / f"pages/cp/hd/p{page:03d}.webp").convert("RGB"); W, H = im.size; a = np.asarray(im).astype(int)[int(H * .18):int(H * .36)]
        y = np.where((abs(a - np.array((224, 240, 252))).max(2) < 9).sum(1) > W * .12)[0]
        y0, y1 = (int(H * .2177), int(H * .3233)) if page in CREME else (y[0] + int(H * .18), y[-1] + int(H * .18)); X0, w = W * .0745, W * (.926 - .0745) / 4
        for k, t in enumerate(ws.split()):
            if t == "-" or (ROOT / img("cp", t)).exists(): continue
            l, r = int(X0 + k * w - w * .12), int(X0 + (k + 1) * w + w * .12); l = max(l, int(X0) + 6); r = min(r, int(W * .926) - 6)
            pic = clean(im.crop((l, y0 + 8, r, y1 - 8)), X0 + k * w - l, X0 + (k + 1) * w - l)
            if pic: save(pic, "cp", t)
            else: print("vide", page, t)
    man, ecr = pymupdf.open(src / "gs-manuel.pdf"), pymupdf.open(src / "gs-ecr.pdf")
    MP = [12, 16, 22, 26, 32, 36, 48, 50, 54, 56, 62, 64, 68, 70, 76, 78, 82, 84, 96, 98, 102, 104, 110, 112, 116, 118, 124, 126, 130, 132]; EP = [6, 7, 9, 10, 12, 13, 16, 17, 18, 19, 21, 22, 23, 24, 26, 27, 28, 29, 32, 33, 34, 35, 37, 38, 39, 40, 42, 43, 44, 45]
    def rects(p, y0, y1):
        R = [r for r in (pymupdf.Rect(x["bbox"]) & p.rect for x in p.get_image_info()) if 20 < r.width < 140 and 15 < r.height < 130 and y0 < r.y0 and r.y1 < y1]; O = []
        for r in sorted(R, key=lambda r: -r.width * r.height):
            if not any((r & q).is_valid and abs(r & q) > .5 * abs(r) for q in O): O.append(r)
        return sorted(O, key=lambda r: (round(r.y0 / 60), r.x0))
    for i, s in PETITS.items():
        s = s.split()
        for c, t in zip(s[::2], s[1::2]):
            if (ROOT / img("gs", t)).exists(): continue
            p, lim = (man[MP[i] - 1], (120, 260)) if c[0] == "m" else (ecr[EP[i] - 1], (560, 850)); r = rects(p, *lim)[int(c[1:])]
            px = p.get_pixmap(clip=pymupdf.Rect(r.x0 + 1.2, r.y0 + 1.2, r.x1 - 1.2, r.y1 - 1.2), dpi=260); im = Image.frombytes("RGB", (px.width, px.height), px.samples); pic = clean(im, -9, im.width + 9)
            save(pic or im, "gs", t)
if len(sys.argv) > 1: images(pathlib.Path(sys.argv[1]))

# leçons : clé, son, page, unité, ce que dit la voix, écriture de la lettre
CP = [("m", 16, "meu"), ("i", 22, "i"), ("l", 24, "leu"), ("u", 32, "u"), ("p", 34, "peu"), ("o", 46, "o"), ("n", 48, "neu"), ("é", 54, "é"), ("t", 56, "teu"), ("eu", 64, "eu"), ("r", 66, "reu"), ("è", 78, "è"), ("b", 80, "beu"), ("ou", 86, "ou"), ("s", 88, "seu"), ("an", 96, "an"), ("ch", 98, "cheu"),
      ("on", 110, "on"), ("d", 112, "deu"), ("oi", 118, "oi"), ("v", 120, "veu"), ("in", 128, "in"), ("f", 130, "feu"), ("oin", 142, "oin"), ("k", 144, "queu"), ("ien", 150, "ien"), ("z", 152, "zeu"), ("ill", 160, "ille"), ("j", 162, "jeu"), ("g", 174, "gueu"), ("gn", 176, "gneu"), ("ui", 184, "ui")]
VOIX = {k: v for k, _, v in CP} | {"a": "a"}
GS = [("a", 12), ("m", 16), ("o", 22), ("p", 26), ("i", 32), ("t", 36), ("u", 48), ("b", 50), ("eu", 54), ("l", 56), ("r", 62), ("n", 64), ("é", 68), ("d", 70), ("è", 76), ("s", 78), ("ou", 82), ("f", 84), ("in", 96), ("k", 98), ("on", 102), ("ch", 104), ("oi", 110), ("j", 112), ("an", 116), ("v", 118), ("g", 124), ("z", 126)]
CLE = {"é": "eaigu", "è": "egrave"}
IMAGIER = {re.sub(r"^(une?|des|du|de la|la|les?|l’)\s?(?=\w)", "", w["w"].lower()): w["src"] for p in json.loads((ROOT / "data/gs-imagier.json").read_text()).values() for w in p["words"]}
def pic(lv, w):
    o = [img(lv, w), img("gs" if lv == "cp" else "cp", w)]; o = o[:1] + [IMAGIER.get(w, "")] + o[1:]
    return next((p for p in o if p and (ROOT / p).is_file()), None)
def sounds(w): return {s for _, s in MOTS[w] if s} | {h for _, s in MOTS[w] for h in CACHE.get(s, "").split()}
def rouge(w, s): return "".join(f"[{g}]" if p == s else g for g, p in MOTS[w])
def glyphs(s):
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    d = "/usr/share/fonts/truetype/liberation/LiberationSerif-"; x, out = 0, []
    for text, f in ((s, TTFont(d + "BoldItalic.ttf")), (s[0].upper() + s[1:], TTFont(d + "Bold.ttf"))):
        gs, cm, pen = f.getGlyphSet(), f.getBestCmap(), SVGPathPen(f.getGlyphSet(), lambda v: str(round(v)))
        for c in text: gs[cm[ord(c)]].draw(TransformPen(pen, (.12, 0, 0, -.12, x, 190))); x += gs[cm[ord(c)]].width * .12
        out.append(pen.getCommands()); x += 34
    return {"box": f"0 0 {round(x - 34)} 250", "paths": out, "label": f"{s} en minuscules et {s[0].upper() + s[1:]}"}
def lesson(lv, s, page, unit, i):
    own = [w for w in (BANDES.get(page, "").split() if lv == "cp" else []) if w != "-" and any(p == s for _, p in MOTS[w])]
    if lv == "gs": own = [w for v in [PETITS.get(i, "").split()[1::2]] for w in v if any(p == s for _, p in MOTS[w])]
    pool = [w for w in MOTS if pic(lv, w)]; good = [w for w in pool if any(p == s for _, p in MOTS[w])]
    first = lambda l: sorted(l, key=lambda w: (len(MOTS[w]), (pool.index(w) * 7 + i * 5) % 31))
    cards = (own + [w for w in first(good) if w not in own])[:5 if lv == "gs" else max(4, min(5, len(own)))]
    rest = [w for w in first(good) if w not in cards]; yes = (rest + cards[::-1])[:3]
    away = [w for w in pool if s not in sounds(w) and not PROCHE.get(s, set()) & sounds(w) and w not in ("deux", "cinq", "point", "école", "nuit")]; no = [away[(i * 17 + j * 53 + 11) % len(away)] for j in range(9)]; no = list(dict.fromkeys(no))[:3]
    order = [yes[0], no[0], yes[1], no[1], no[2], yes[2]] if i % 3 == 0 else [no[0], yes[0], no[1], yes[1], yes[2], no[2]] if i % 3 == 1 else [yes[0], no[0], no[1], yes[1], no[2], yes[2]]
    k = CLE.get(s, s); c = lambda w: [pic(lv, w), w, rouge(w, s)]
    print(lv, s, "|", " ".join(rouge(w, s) for w in cards), "| oui", " ".join(rouge(w, s) for w in yes), "| non", " ".join(no))
    return k, {"unit": unit, "page": page, "kind": "Lecture", "title": f"Le son [{s}]", "sound": s, "say": VOIX[s], "fond": "media/cp/lecon-a/fond.webp", "sign": "ÉCOLE PRIMAIRE" if lv == "cp" else "ÉCOLE MATERNELLE", "letters": glyphs(s), "steps": [
        {"title": f"J’entends [{s}]", "hint": "Touche chaque image.", "next": f"Le son [{s}]", "cards": [c(w) for w in cards]},
        {"title": f"Le son [{s}]", "hint": "Écoute et répète.", "next": "Je m’entraîne", "words": [c(w) for w in sorted(cards, key=len)[:2]]},
        {"title": f"Où entends-tu [{s}] ?", "hint": f"Touche les 3 images où tu entends [{s}].", "next": f"Lire la page {page + 1}" if lv == "cp" else "Retour au livre", "find": [[pic(lv, w), w, int(w in yes), rouge(w, s)] for w in order], "then": f"{lv}-p{page + (1 if lv == 'cp' else 0):03d}"}]}
if __name__ == "__main__":
    f = ROOT / "data/cp-lecons.json"; a = json.loads(f.read_text())["a"]; toc = {lv: json.loads((ROOT / f"data/{lv}-toc.json").read_text())["units"] for lv in ("cp", "gs")}
    unit = lambda lv, p: next(u["n"] for u in toc[lv] if u["start"] <= p <= u["end"])
    cp = {"a": a} | dict(lesson("cp", s, p, unit("cp", p), i) for i, (s, p, _) in enumerate(CP)); gs = dict(lesson("gs", s, p, unit("gs", p), i) for i, (s, p) in enumerate(GS))
    for lv, d in (("cp", cp), ("gs", gs)): (ROOT / f"data/{lv}-lecons.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n")
