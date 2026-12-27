"""Met en couleur les guides de maternelle, reçus en noir et gris (appelé par guides.py).
Les gris (bandeaux, cadres, étiquettes) prennent la couleur du niveau, les titres en gras une teinte foncée lisible ; le texte courant reste noir. Aucun mot n’est touché."""
import re
import numpy as np
import pymupdf
TEINTES = {"ps": ("#f2a100", "#a84a00"), "ms": ("#e8609a", "#b01e5b"), "gs": ("#3b82f6", "#1b4fc4")}   # couleur du niveau (levels.json), teinte foncée des titres
OR = [(0, "#5a3200"), (110, "#e08a00"), (185, "#ffc21f"), (255, "#ffffff")]                              # éclair du logo
JETON = re.compile(rb"\((?:\\.|[^\\()]|\((?:\\.|[^\\()])*\))*\)|<<|>>|<[0-9A-Fa-f\s]*>|\[|\]|/[^\s/<>\[\]()]+|[^\s/<>\[\]()]+", re.S)


def rgb(h): return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
def clair(c, t): return [x + (1 - x) * t for x in c]
def op(c, o): return (" ".join(f"{x:.3f}" for x in c) + f" {o}").encode()
def gris(name, v):   # luminosité 0-1 d’une couleur neutre, sinon None
    if name in (b"g", b"G"): return v[0]
    if name in (b"rg", b"RG"): return v[0] if max(v) - min(v) < .01 else None
    return 1 - v[3] if max(v[:3]) == 0 else None

def flux(s, main, dark, gras, bandeau=False):
    """Réécrit un flux de dessin. gras : noms des polices grasses. bandeau : dans l’en-tête et le pied de page, le noir aussi prend la couleur."""
    out, last, nums, bold, fill, pile, name = [], 0, [], False, b"0 g", [], None
    def ton(l, trait):
        if l > .99: return None
        if l < .15: return (main if bandeau else dark if trait else None)
        return clair(main, {True: 0, False: .5}[l < .45] if l < .7 else .72 if l < .87 else .84)
    for m in JETON.finditer(s):
        t = m[0]
        if re.fullmatch(rb"[-+]?\d*\.?\d+", t): nums.append((m.start(), float(t))); continue
        n = {b"g": 1, b"G": 1, b"rg": 3, b"RG": 3, b"k": 4, b"K": 4}.get(t)
        if n and len(nums) >= n:
            a, v = nums[-n][0], [x for _, x in nums[-n:]]; l = gris(t, v); c = None if l is None else ton(l, t.isupper()); new = s[a:m.end()]
            if c: new = op(c, "RG" if t.isupper() else "rg")
            if not t.isupper():
                fill = new
                if bold and l is not None and l < .15: new = op(dark, "rg")
            out += [s[last:a], new]; last = m.end()
        elif t in (b"scn", b"sc"):                                                # encre unique (0 = blanc, 1 = noir) : seul le gris clair change
            fill = None
            if len(nums) == 1 and .05 < nums[0][1] < .5: a = nums[0][0]; out += [s[last:a], op(ton(1 - nums[0][1], False), "rg")]; last = m.end()
        elif t == b"q": pile.append((bold, fill))
        elif t == b"Q" and pile: bold, fill = pile.pop()
        elif t[:1] == b"/": name = t[1:].decode("latin1")
        elif t == b"Tf":
            b = name in gras
            if b != bold and fill in (b"0 g", b"0 0 0 1 k", b"0 0 0 rg"): out += [s[last:m.end()], b"\n" + (op(dark, "rg") if b else fill)]; last = m.end()
            bold = b
        if t[:1] != b"/": nums = []
    return b"".join(out + [s[last:]])

def image(doc, xref, dark, logo):
    px = pymupdf.Pixmap(doc, xref); g = np.frombuffer(px.samples, np.uint8).reshape(px.height, px.stride)[:, :px.width].astype(float); f = (g / 255)[..., None]
    out = np.array(dark) * 255 * (1 - f) + 255 * f
    if logo:   # l’éclair gris devient doré ; les lettres autour gardent la teinte foncée
        from scipy import ndimage
        W = px.width; mid = ndimage.binary_opening((g > 60) & (g < 250), iterations=6); lab, n = ndimage.label(mid); k = 1 + int(np.argmax(ndimage.sum(mid, lab, range(1, n + 1))))
        bolt = ndimage.binary_fill_holes(ndimage.binary_dilation(lab == k, iterations=16)) & (np.abs(np.arange(W) - ndimage.center_of_mass(lab == k)[1]) < W * .09)
        xs = [a for a, _ in OR]; gold = np.stack([np.interp(g, xs, [rgb(h)[c] * 255 for _, h in OR]) for c in range(3)], -1); out = np.where(bolt[..., None], gold, out)
    out = out.round().astype(np.uint8); return pymupdf.Pixmap(pymupdf.csRGB, px.width, px.height, out.tobytes(), False)

def colorer(doc, lv):
    main, dark = map(rgb, TEINTES[lv]); formes = set(); avant = [p.get_text() for p in doc]
    for p in doc:
        gras = {f[4] for f in p.get_fonts() if "Bold" in f[3]}; p.clean_contents(sanitize=False); x = p.get_contents()[0]
        doc.update_stream(x, flux(doc.xref_stream(x), main, dark, gras))
        for f in p.get_xobjects():
            if f[0] not in formes: formes.add(f[0]); doc.update_stream(f[0], flux(doc.xref_stream(f[0]), main, dark, set(), True))
    for im in doc[0].get_images(): doc[0].replace_image(im[0], pixmap=image(doc, im[0], dark, im[2] > 2200))
    assert avant == [p.get_text() for p in doc], "le texte a changé"
