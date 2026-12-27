#!/usr/bin/env python3
"""Fabrique data/<niveau>-cahier.json à partir du PDF du cahier et de son contenu (cp.py).
Usage : python3 outils/cahier/construire.py cp chemin/du/cahier.pdf [--pages]   (--pages refait aussi les images de page)
Demande pdfplumber, numpy, Pillow et pdftocairo. Coordonnées de sortie : points PDF / 0,80752."""
import importlib, json, os, re, subprocess, sys, unicodedata, io
import numpy as np, pdfplumber
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
K = .80752; X0, Y0, W, H = 20.88, 20.88, 595.44, 765.36   # page rognée
lv, pdf = sys.argv[1], sys.argv[2]
C = importlib.import_module(lv); doc = pdfplumber.open(pdf); err = []
U = lambda r: [round(v / K, 1) for v in r]
wh = lambda b: [b[0], b[1], b[2] - b[0], b[3] - b[1]]
uni = lambda l: [min(b[0] for b in l), min(b[1] for b in l), max(b[2] for b in l), max(b[3] for b in l)]
norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower().replace('œ', 'oe').replace('’', "'").replace('ʼ', "'").replace('«', '').replace('»', '')) if c.isalnum())
SUF = re.compile(r'^(.*?)([*+?]?)$')
OK = {'*': 1, '+': 1, '?': 2, '': 0}
def tok(w): m = SUF.match(w); return m[1].replace('_', ' '), OK[m[2]]

class Page:
    def __init__(s, n):
        p = doc.pages[n - 1]; s.n = n
        s.ch = [(c['text'], c['x0'], c['top'], c['x1'], c['bottom'], c['fontname']) for c in p.chars if c['text'].strip()]
        s.im = [(i['x0'], max(i['top'], 0), i['x1'], i['bottom']) for i in p.images]
        g = [(r['x0'], r['top'], r['x1'], r['bottom'], r.get('stroke'), r.get('fill'), r.get('non_stroking_color') or ()) for k in ('rects', 'curves') for r in getattr(p, k)]
        s.box = [b[:4] for b in g if b[4]]; red = lambda c: len(c) == 4 and c[0] < .2 and c[1] > .8 and c[2] > .4 and c[3] < .3 or len(c) == 3 and c[0] > .8 and c[1] < .3
        s.dot = [b[:4] for b in g if b[5] and 4 < b[2] - b[0] < 11 and 4 < b[3] - b[1] < 11 and red(b[6])]
        s.face = []
        for b in g:
            if b[5] and 18 < b[2] - b[0] < 32 and 18 < b[3] - b[1] < 32 and abs((b[2] - b[0]) - (b[3] - b[1])) < 3 and len(b[6]) == 4 and b[6][2] > .8 and b[6][1] < .2 and not any(abs(f[0] - b[0]) < 4 and abs(f[1] - b[1]) < 4 for f in s.face): s.face.append(b[:4])
        hl = [(l['x0'], l['x1'], l['top']) for l in p.lines if abs(l['top'] - l['bottom']) < 1 and 20 < l['x1'] - l['x0'] < 60]
        s.cell = []
        for a in hl:
            for b in hl:
                if abs(a[0] - b[0]) < 2 and abs(a[1] - b[1]) < 2 and 14 < b[2] - a[2] < 36: 
                    r = (a[0], a[2], a[1], b[2])
                    if not any(abs(c[0] - r[0]) < 3 and abs(c[1] - r[1]) < 3 for c in s.cell): s.cell.append(r)
        s.dash = [(l['x0'], l['top'], l['x1'], l['bottom']) for l in p.lines if l['x1'] - l['x0'] > 60 and abs(l['top'] - l['bottom']) < 2]
        L = []
        for c in sorted(s.ch, key=lambda c: (c[2] + c[4]) / 2):
            if 'Times' in c[5]: continue
            y = (c[2] + c[4]) / 2
            if L and abs(L[-1][0] - y) < 5: L[-1][1].append(c)
            else: L.append([y, [c]])
        s.sec = [min(c[2] for c in cs) * .5 + max(c[4] for c in cs) * .5 for y, cs in L if 80 < y < 735 and re.search(r"(J[’'e]|je|mJ’)", ''.join(x[0] for x in sorted(cs, key=lambda c: c[1])))]
        s.img = None
    def pix(s):
        if s.img is None:
            q = subprocess.run(['pdftoppm', '-gray', '-r', '144', '-f', str(s.n), '-l', str(s.n), pdf], capture_output=True).stdout
            s.img = np.array(Image.open(io.BytesIO(q)))
        return s.img
    def inz(s, L, z, m=0): return [b for b in L if z[1] - m <= (b[1] + b[3]) / 2 <= z[3] + m and z[0] <= (b[0] + b[2]) / 2 <= z[2]]
    def lines(s, z, times=True):
        """caractères de la zone regroupés en lignes, chaque ligne en morceaux séparés par un blanc"""
        L = []
        for c in sorted((c for c in s.ch if z[1] - 2 <= (c[2] + c[4]) / 2 <= z[3] + 2 and z[0] - 1 <= c[1] and c[3] <= z[2] + 4 and (not times or 'Times' in c[5] or 'Cursive' in c[5])), key=lambda c: (c[2] + c[4]) / 2):
            y = (c[2] + c[4]) / 2
            if L and abs(L[-1][0] - y) < 6: L[-1][1].append(c)
            else: L.append([y, [c]])
        return [(y, sorted(cs, key=lambda c: c[1])) for y, cs in L]
    def find(s, text, z, used):
        """cadre d'un texte dans la zone, même s'il passe à la ligne"""
        t = norm(text); seg = []
        for y, cs in s.lines(z):
            cur = [cs[0]]
            for a, b in zip(cs, cs[1:]):
                if b[1] - a[3] > 26 or b[0] == '•': seg.append(cur); cur = []
                cur.append(b)
            seg.append(cur)
        def rec(t, y, x):
            if not t: return []
            for g in seg:
                gy = g[0][2]
                if y is not None and not (4 < gy - y < 34 and abs(g[0][1] - x) < 26): continue
                a = [c for c in g if id(c) not in used]; st = ''.join(norm(c[0]) for c in a); k = [i for i, c in enumerate(a) for _ in norm(c[0])]
                for m in re.finditer('(?=' + t + ')', st):
                    i, p, q = m.start(), k[m.start()], k[m.start() + len(t) - 1]; cut = lambda u, v: v[1] - u[3] > 1.8
                    if mot and (p and not a[p - 1][0] in '•-–.' and not cut(a[p - 1], a[p]) or q + 1 < len(a) and a[q + 1][0].isalnum() and not cut(a[q], a[q + 1])): continue
                    return a[p:q + 1]
                for m in range(min(len(t) - 1, len(st)), 3, -1):
                    if st.endswith(t[:m]):
                        q = a[k[len(st) - m]:]; r = rec(t[m:], gy, q[0][1])
                        if r is not None: return q + r
            return None
        mot = True; r = rec(t, None, 0)
        if r is None: mot = False; r = rec(t, None, 0)
        if r is None: err.append(f'p{s.n} texte introuvable : {text}'); return None
        used.update(id(c) for c in r); return uni([c[1:5] for c in r])
    def tokens(s, z, rows, tag, words=None):
        """mots d'un encadré, écriture cursive comprise : les plus grands blancs de chaque ligne séparent les mots"""
        a = s.pix(); f = 2; dark = a < 135; L = s.lines(z); ys = [y for y, cs in L if len(cs) > 1 or len(L) <= len(rows)]
        if len(ys) != len(rows):
            ys = sorted(ys); 
            while len(ys) > len(rows): i = min(range(len(ys) - 1), key=lambda i: ys[i + 1] - ys[i]); ys[i:i + 2] = [sum(ys[i:i + 2]) / 2]
            if len(ys) < len(rows): err.append(f'p{s.n} {tag}: {len(ys)} lignes au lieu de {len(rows)}'); return None
        bd = [max(z[1], ys[0] - 14)] + [(p + q) / 2 for p, q in zip(ys, ys[1:])] + [min(z[3], ys[-1] + 15)]; out = []
        for r, (y0, y1) in enumerate(zip(bd, bd[1:])):
            ex = [c for _, cs in L for c in cs if y0 < (c[2] + c[4]) / 2 < y1]; ex.sort(key=lambda c: c[1]); w = [norm(x) for x in words[r]] if words else []
            if words and ''.join(norm(c[0]) for c in ex) == ''.join(w):
                k = 0; ex = [c for c in ex if norm(c[0])]
                for x in w:
                    n = 0; g = []
                    while n < len(x): g.append(ex[k]); n += len(norm(ex[k][0])); k += 1
                    p, q = min(c[1] for c in g), max(c[3] for c in g); sub = dark[int(y0 * f) + 1:int(y1 * f) - 1, int(p * f):int(q * f) + 1]; yy = np.where(sub.any(1))[0]
                    out.append([p, y0 + .5 + yy[0] / f, q, y0 + .5 + (yy[-1] + 1) / f, r, 9])
                continue
            col = dark[int(y0 * f) + 1:int(y1 * f) - 1, int(z[0] * f):int(z[2] * f)]; xs = np.where(col.any(0))[0]
            if not len(xs): err.append(f'p{s.n} {tag}: ligne vide'); return None
            gaps = sorted(((b - a, a, b) for a, b in zip(xs, xs[1:]) if b - a > 1), reverse=True)[:rows[r] - 1]
            if len(gaps) < rows[r] - 1: err.append(f'p{s.n} {tag}: ligne {r + 1}, pas assez de mots'); return None
            cut = sorted((g[1], g[2]) for g in gaps); st = [xs[0]] + [c[1] for c in cut]; en = [c[0] for c in cut] + [xs[-1]]
            for p, q in zip(st, en):
                yy = np.where(col[:, p:q + 1].any(1))[0]; out.append([z[0] + p / f, y0 + .5 + yy[0] / f, z[0] + (q + 1) / f, y0 + .5 + (yy[-1] + 1) / f, r, (min(gaps)[0] / f if gaps else 99)])
        return out

def item(k, h, s='', ok=0, m=None, **x):
    return dict(k=k, h=U(wh(h)), **({'s': s} if s else {}), **({'ok': ok} if k == 'tap' else {}), **({'m': U(wh(m))} if m else {}), **x)
grow = lambda b, x, y=None: [b[0] - x, b[1] - (x if y is None else y), b[2] + x, b[3] + (x if y is None else y)]
def fit_cols(L, n, tag):
    if len(L) != n: err.append(f'{tag}: {len(L)} éléments au lieu de {n}')
    return len(L) == n
def rowsort(L, gap=12):
    out = []
    for b in sorted(L, key=lambda b: (b[1] + b[3]) / 2):
        if out and (b[1] + b[3]) / 2 - out[-1][0] < gap: out[-1][1].append(b)
        else: out.append([(b[1] + b[3]) / 2, [b]])
    return [sorted(r[1], key=lambda b: b[0]) for r in out]

TINT = ['#5b83e8', '#4fd6a8', '#c77bd6', '#4cc3f2', '#83d96f', '#ff6db4']
LET = {'a': 'a', 'm': 'm'}
def build(P, i, e, top, bot):
    t = e['t']; tag = f'p{P.n} ex{i + 1}'; z = [62, top + 14, 578, bot - 19 if bot < 740 else 741]; o = dict(c=e.get('c', ''), zone=None, items=[]); it = o['items']; used = set()
    fr = lambda b: U(wh(b))
    if t == 'projet':
        big = [b for b in P.box if b[2] - b[0] > 300 and b[3] - b[1] > 400]; b = big[0] if big else ([64, 150, 573, 738] if not e.get('lignes') else [95, 170, 573, 738])
        o.update(c='Je réalise mon projet : ' + e['titre'] + '.', kind='draw', zone=fr(b)); return o
    if t == 'faces':
        o.update(c=o['c'] or 'J’entoure la bonne réponse.', kind='ring'); F = P.inz(P.face, z, 8); n = len(e['s'])
        if not fit_cols(F, 2 * n, tag + ' visages'): return o
        vert = sum(abs(a[0] - b[0]) < 5 for a in F for b in F) > 0 and e.get('inline') or e.get('inverse')
        if vert:
            cols = sorted({round(f[0] / 40) for f in F}); by = {}
            for f in F: by.setdefault(min(by, key=lambda q: abs(q - f[0])) if by and min(abs(q - f[0]) for q in by) < 20 else f[0], []).append(f)
            pr = [(sorted(v, key=lambda f: f[1])[j], sorted(v, key=lambda f: f[1])[j + 1]) for _, v in sorted(by.items()) for j in range(0, len(v), 2)]
        else:
            pr = []; rest = sorted(F, key=lambda f: f[0])
            while rest:
                a = rest.pop(0); c = min((b for b in rest if abs(b[1] - a[1]) < 8), key=lambda b: b[0], default=None)
                if c is None: err.append(tag + ' visage seul'); return o
                rest.remove(c); pr.append((a, c))
            half = lambda q: q[0][0] > 420 if e.get('colonnes') else 0
            pr.sort(key=lambda q: (half(q), q[0][1]))
        zb = max((b for b in P.box if b[2] - b[0] > 480 and z[1] - 14 < (b[1] + b[3]) / 2 < z[3]), key=lambda b: b[3] - b[1], default=z); o['zone'] = fr(zb); o['rows'] = []; txt = []
        for g, ((s, ok), (a, b)) in enumerate(zip(e['s'], pr), 1):
            if e.get('inverse'): a, b = b, a
            cy = (min(a[1], b[1]) + max(a[3], b[3])) / 2; fx = min(a[0], b[0])
            if e.get('inline'):
                h = max((max(a[3], b[3]) - min(a[1], b[1])) / 2, 20); left = zb[0] + 3 if fx < 340 or e.get('colonnes') is None else 292; tx = [left + 1, cy - h - 5, fx - 4, cy + h + 5]
                q = P.inz(P.im, tx) + [c[1:5] for c in P.ch if tx[0] < c[1] < tx[2] and tx[1] < (c[2] + c[4]) / 2 < tx[3]]; tx = grow(uni(q), 4, 2)
            else:
                tx = P.find(s, z, used)
                if not tx: continue
                tx = grow(tx, 4, 3)
            it.append(item('talk', tx, s)); u = uni([a, b])
            for f, good, nm in ((a, ok != 0, 'oui'), (b, ok != 1, 'non')): it.append(item('tap', grow(f, 3), '', (2 if ok == 2 else int(good)), grow(f, 3), g=g, name=nm))
            o['rows'].append([fr(tx), fr(grow(u, 5))]); txt.append(tx)
        if not e.get('inline') and txt:
            pics = [b for b in P.inz(P.im, zb) if b[2] < min(q[0] for q in txt) + 25 and b[2] - b[0] > 25 and b[3] - b[1] > 25]
            if pics: u = uni(pics); o['pic'] = fr([max(u[0], zb[0] + 1), max(u[1], zb[1] + 1), min(u[2], min(q[0] for q in txt) - 1), min(u[3], zb[3] - 1)])
        return o
    if t == 'relie':
        o.update(c=o['c'] or 'Je relie.', kind='link'); D = P.inz(P.dot, z, 6); rows = rowsort(D, 9); n = len(e['a'])
        rows = [r for r in rows if len(r) >= 2]
        while len(rows) > 2:
            i0 = min(range(len(rows) - 1), key=lambda k: rows[k + 1][0][1] - rows[k][0][1]); rows[i0:i0 + 2] = [sorted(rows[i0] + rows[i0 + 1], key=lambda b: b[0])]
        if len(rows) != 2 or any(len(r) != n for r in rows): err.append(f'{tag} points {[len(r) for r in rows]} au lieu de {n}'); return o
        big = [b for b in P.box if b[2] - b[0] > 480 and z[1] - 16 < (b[1] + b[3]) / 2 < z[3] and b[3] - b[1] > 60]; zb = big[0] if big else [64, z[1], 574, z[3]]; o['zone'] = fr(zb)
        for r, names, k in ((rows[0], e['a'], 'A'), (rows[1], e['b'], 'B')):
            cx = [(b[0] + b[2]) / 2 for b in r]; ed = [zb[0] + 1] + [(p + q) / 2 for p, q in zip(cx, cx[1:])] + [zb[2] - 1]
            for j, b in enumerate(r):
                h = [ed[j], zb[1] + 1, ed[j + 1], b[3] + 3] if k == 'A' else [ed[j], b[1] - 2, ed[j + 1], zb[3] - 1]
                w = (h[2] - h[0] - 100) / 2
                if w > 0: h[0] = max(h[0], cx[j] - 55); h[2] = min(h[2], cx[j] + 55)
                it.append(item(k, h, names[j].replace('_', ' '), d=[round(cx[j] / K, 1), round((b[1] + b[3]) / 2 / K, 1)], **({'to': [n + e['b'].index(names[j])]} if k == 'A' else {})))
        o['solo'] = fr([zb[0] + 1, zb[1] + 1.5, zb[2] - 1, zb[3] - 1]); return o
    if t == 'cols':
        o.update(c=o['c'] or 'Je relie.', kind='link', cols=1); big = [b for b in P.box if b[2] - b[0] > 480 and z[1] - 16 < (b[1] + b[3]) / 2 < z[3] + 4 and b[3] - b[1] > 60]; zb = big[0] if big else [64, z[1], 574, z[3]]; o['zone'] = fr(zb)
        D = P.inz(P.dot, zb, 4); na = len(e['a']); ims = [b for b in P.inz(P.im, zb) if b[2] - b[0] > 26 and b[3] - b[1] > 20]; ims = e.get('images', ims); At, Bt = [], []
        if e.get('texte'):
            for nm, _ in e['a']: At.append(P.find(nm, zb, used))
        for s in e['b']:
            if e.get('texte') and e.get('img'): Bt.append(None)
            else: Bt.append(P.find(s.replace(' à l’école.', ' à l’') if P.n == 38 else re.sub(r' (ballon|cartable)( rose| bleu)?\.$', '', s) if e.get('img') else s, zb, used))
        if e.get('img') and not e.get('texte'):
            for j, b in enumerate(Bt):
                if b: r = [q for q in ims if q[0] >= b[2] - 12 and abs((q[1] + q[3]) / 2 - (b[1] + b[3]) / 2) < 30]; Bt[j] = uni([b] + r)
        if e.get('texte') and e.get('img'):
            r = [b for b in ims if all(not a or not (a[0] - 5 < (b[0] + b[2]) / 2 < a[2] + 5 and abs((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2) < 12) for a in At)]
            grp = [[b for b in r if (b[0] < 320) == (s == 0)] for s in (0, 1)] if e.get('colonnes') else [r]; m = []
            for g in grp:
                rr = []
                for b in sorted(g, key=lambda b: (b[1] + b[3]) / 2):
                    if rr and min(rr[-1][3], b[3]) - max(rr[-1][1], b[1]) > .45 * min(b[3] - b[1], rr[-1][3] - rr[-1][1]): rr[-1] = uni([rr[-1], b])
                    else: rr.append(b)
                m += rr
            if not fit_cols(m, len(e['b']), tag + ' images'): return o
            Bt = m
        if not e.get('texte'):
            r = [b for b in ims if all(not q or not (min(b[2], q[2]) - max(b[0], q[0]) > 20 and min(b[3], q[3]) - max(b[1], q[1]) > 6) for q in Bt)]
            bx = [q for q in Bt if q]; lx = min(q[0] for q in bx) if bx else 300; rx = max(q[2] for q in bx) if bx else 300
            lf, rg = [b for b in r if (b[0] + b[2]) / 2 < lx], [b for b in r if (b[0] + b[2]) / 2 > rx]
            if na == 1 or (lf and rg and na == 2): At = [uni(g) for g in (lf, rg) if g][:na]
            else:
                g = sorted(lf or rg, key=lambda b: b[1]); k = max(range(1, len(g)), key=lambda k: min(b[1] for b in g[k:]) - max(b[3] for b in g[:k])) if len(g) > 1 else 1
                At = [uni(g[:k]), uni(g[k:])] if len(g) > 1 else []
            if not fit_cols(At, na, tag + ' images à gauche'): return o
        if any(q is None for q in At + Bt): return o
        zc = [zb[0] + 1, zb[1] + 1, zb[2] - 1, zb[3] - 1]; clip = lambda b: [max(b[0], zc[0]), max(b[1], zc[1]), min(b[2], zc[2]), min(b[3], zc[3])]
        At, Bt = [clip(grow(b, 3, 2)) for b in At], [clip(grow(b, 3, 2)) for b in Bt]; aD = lambda b: [d for d in D if d[3] > b[1] - 5 and d[1] < b[3] + 5]
        free = list(D)
        def near(b, side, lim=175):
            """point imprimé d'un élément : le plus proche de son bord, chacun ne sert qu'une fois"""
            gap = lambda d: d[0] - b[2] if side == 'r' else b[0] - d[2]; cy = (b[1] + b[3]) / 2; c = [d for d in aD(b) if d in free and -16 < gap(d) < lim]
            if not c: return None
            d = min(c, key=lambda d: abs(gap(d)) + .6 * abs((d[1] + d[3]) / 2 - cy)); free.remove(d); return d
        ctr = lambda d: [round((d[0] + d[2]) / 2 / K, 1), round((d[1] + d[3]) / 2 / K, 1)]; two = not e.get('texte') and any(a[0] > 300 for a in At)
        Bd = [(near(b, 'l'), near(b, 'r') if two else None) for b in Bt]
        for (nm, to), b in zip(e['a'], At):
            left = b[0] < 200 or e.get('texte') ; d = near(b, 'r' if left else 'l'); q = ctr(d) if d else [round((b[2] + 4 if left else b[0] - 4) / K, 1), round((b[1] + b[3]) / 2 / K, 1)]
            it.append(item('A', b, nm, d=q, to=[na + j - 1 for j in to]))
        for s, b, (l, r) in zip(e['b'], Bt, Bd):
            mid = round((b[1] + b[3]) / 2 / K, 1); ds = [ctr(l) if l else [round((b[0] - 3) / K, 1), mid]]
            if two: ds.append(ctr(r) if r else [round((b[2] + 3) / K, 1), mid])
            it.append(item('B', b, s, d=ds[0], **({'d2': ds[1]} if len(ds) > 1 else {})))
        return o
    if t == 'coche':
        api = e.get('api', e['son']); o.update(c=f'Je coche quand j’entends le son [{api}].', v=f'Je coche quand j’entends le son {e["son"]}, comme dans {e["comme"]}.', kind='cross', n=3)
        B = [b for b in P.inz(P.box, z) if 28 < b[2] - b[0] < 50 and 18 < b[3] - b[1] < 34]; B = [b for j, b in enumerate(B) if not any(abs(b[0] - q[0]) < 4 and abs(b[1] - q[1]) < 4 for q in B[:j])]
        if not fit_cols(B, 6, tag + ' cases'): return o
        R2 = rowsort(B, 26); o['tiles'] = []; y = z[1] - 2
        if [len(r) for r in R2] != [3, 3]: err.append(tag + ' rangées'); return o
        n = 0
        for r in R2:
            ims = P.inz(P.im, [62, y, 578, r[0][1] + 4]); cx = [(b[0] + b[2]) / 2 for b in r]; low = max(b[3] for b in r)
            tp = max(y, min([q[1] for q in ims if q[3] - q[1] > 18] or [y]) - 2)
            for j, b in enumerate(r):
                nm, ok = tok(e['w'][n]); n += 1; h = [max(63, cx[j] - 72), tp, min(576, cx[j] + 72), low + 4]
                it.append(item('tap', h, nm, ok, [b[0] + 7, b[1] + 3, b[2] - 7, b[3] - 3])); o['tiles'].append(fr(h))
            y = low + 2
        o['zone'] = fr([64, uni(R2[0])[1] - 105 if 0 else z[1], 574, y + 3]); return o
    def groups(C, gap=10):
        """cases voisines d'une même rangée = un mot"""
        out = []
        for r in rowsort(C, gap):
            g = [[r[0]]]
            for a, b in zip(r, r[1:]):
                if b[0] - a[2] < 3.5: g[-1].append(b)
                else: g.append([b])
            out.append(g)
        return out
    def cells(ls, pat, name, extra=None):
        for q, b in enumerate(ls):
            w = min(b[2] - b[0], b[3] - b[1]) - 5; cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            it.append(item('tap', b, '', OK2[pat[q]], extra and grow(b, -1.5) or [cx - w / 1.7, cy - w / 2, cx + w / 1.7, cy + w / 2], name=f'{name}, case {q + 1}', **(extra or {})))
    OK2 = {'0': 0, '1': 1, '?': 2}
    if t == 'syl':
        api = e.get('api', e['son']); o.update(c=f'Je coche là où j’entends le son [{api}].', v=f'Je coche là où j’entends le son {e["son"]}.', kind='cross', n=2, tiles=[])
        G = groups(P.inz(P.cell, z)); G = max(G, key=len) if G else []
        if not fit_cols(G, len(e['w']), tag + ' mots'): return o
        ce = [(g[0][0] + g[-1][2]) / 2 for g in G]; ed = [62] + [(a[-1][2] + b[0][0]) / 2 for a, b in zip(G, G[1:])] + [576]; ims = P.inz(P.im, z)
        for j, (g, w) in enumerate(zip(G, e['w'])):
            nm, pat = w.replace('_', ' ').split(':')
            if len(pat) != len(g): err.append(f'{tag} {nm}: {len(g)} cases'); continue
            top0 = max(z[1], min([q[1] for q in ims if q[3] - q[1] > 18 and ed[j] < (q[0] + q[2]) / 2 < ed[j + 1]] or [z[1]]) - 2)
            it.append(item('talk', [ed[j] + 1, top0, ed[j + 1] - 1, g[0][1] - 2], nm)); cells(g, pat, nm); o['tiles'].append(fr([ed[j], top0, ed[j + 1], g[0][3] + 3]))
        o['zone'] = fr([64, z[1], 576, G[0][0][3] + 4]); return o
    if t == 'mots':
        if 'vois' in e: o['c'] = f'J’entoure quand je vois ({e["vois"]}).'; o['v'] = 'J’entoure quand je vois : ' + e['vois'].replace('z, s = z', 's ou z').replace('j = j, g = j', 'g ou j') + '.'
        o['kind'] = e.get('mode', 'ring'); rows = [r.split() for r in e['w'].split('/')]; big = [b for b in P.box if b[2] - b[0] > 440 and z[1] - 12 < (b[1] + b[3]) / 2 < z[3] + 3 and 20 < b[3] - b[1] < 160]
        zb = grow(big[0], -2.5) if big else [63, z[1], 576, z[3]]; dash = e.get('tirets')
        if not big: ls = [q for q in P.lines(zb)]; zb = [63, ls[0][0] - 13, 576, ls[-1][0] + 14] if ls else zb
        cnt = [2 * len(r) - 1 if dash else len(r) for r in rows]; T = P.tokens(zb, cnt, tag, None if dash else [[tok(w)[0] for w in r] for r in rows])
        if not T: return o
        if dash: T = [q for r in range(len(rows)) for q in [x for x in T if x[4] == r][::2]]
        mg = 0
        for q, w in zip(T, [x for r in rows for x in r]):
            nm, ok = tok(w); b = grow(q[:4], 4, 2.5); it.append(item('tap', b, nm, ok, b, **({'g': q[4] + 1} if e.get('un') else {})))
            tx = ''.join(norm(c[0]) for c in P.ch if q[0] - 2 < (c[1] + c[3]) / 2 < q[2] + 2 and q[1] - 4 < (c[2] + c[4]) / 2 < q[3] + 4)
            if tx and tx != norm(nm): err.append(f'{tag} mot « {nm} » lu « {tx} »')
        o['zone'] = fr(grow(zb, 1)); o['words'] = fr(zb); return o
    if t == 'lettres':
        o.update(c='J’entends et je colorie.', kind='color', plain=1, rows=[]); B = [b for b in P.inz(P.box, z) if 30 < b[2] - b[0] < 50 and 20 < b[3] - b[1] < 34]; G = rowsort(B, 10)
        if [len(r) for r in G] != [6] * len(e['w']): err.append(f'{tag} lettres {[len(r) for r in G]}'); return o
        for r, w in zip(G, e['w']):
            nm, l = w.split(':'); lab = [62, r[0][1] - 1, r[0][0] - 3, r[0][3] + 3]; it.append(item('talk', lab, nm)); o['rows'].append([fr(lab)] + [fr(grow(b, 3)) for b in r])
            for j, (b, x) in enumerate(zip(r, l.split())): it.append(item('tap', b, '', 0 if x[-1] == '0' else 2 if x[-1] == '?' else 1, grow(b, -1), c=TINT[j], name=x.rstrip('0?')))
        o['zone'] = fr([63, G[0][0][1] - 3, 576, G[-1][0][3] + 3]); return o
    if t == 'grille':
        g = e['g'].split(); L = [(y, cs) for y, cs in P.lines([63, z[1] + 30, 576, 741]) if len(cs) == 8 and max(c[3] for c in cs) - min(c[1] for c in cs) > 300]
        if len(L) != len(g): err.append(f'{tag} grille {len(L)}'); return o
        cx = [np.mean([(cs[j][1] + cs[j][3]) / 2 for _, cs in L]) for j in range(8)]; w = (cx[7] - cx[0]) / 7; h = (L[-1][0] - L[0][0]) / (len(g) - 1); b = [cx[0] - w / 2, L[0][0] - h / 2, cx[7] + w / 2, L[-1][0] + h / 2]
        o.update(c='J’entoure les mots cachés.', v='J’entoure les mots cachés.', kind='find', zone=fr(b), R=fr(b), cols=8, rowsTxt=g, find=e['w'].split()); return o
    if t == 'tableau':
        l = e['l'].split(); col = e['mode'] == 'colorie'; o.update(c='Je dis et je colorie.' if col else 'Je dis et je coche.', kind='color' if col else 'cross', mtx=[])
        B = [b for b in P.inz(P.box, z) if 28 < b[2] - b[0] < 50 and 18 < b[3] - b[1] < 34] if col else P.inz(P.cell, z); B = [b for j, b in enumerate(B) if not any(abs(b[0] - q[0]) < 4 and abs(b[1] - q[1]) < 4 for q in B[:j])]
        hm = max((b[3] - b[1] for b in B), default=0); B = [b for b in B if b[3] - b[1] > .75 * hm]   # l'espace entre deux rangées n'est pas une case
        G = groups(B, 17)
        if len(G) != len(l):   # cases décalées d'une image à l'autre : on regroupe d'abord par image
            cs = []
            for b in sorted(B, key=lambda b: b[0]):
                if cs and b[0] - max(q[2] for q in cs[-1]) < 3.5: cs[-1].append(b)
                else: cs.append([b])
            cs = [groups(c, 17) for c in cs]
            if len(cs) == len(e['w']) and all(len(c) == len(l) for c in cs): G = [[c[r][0] for c in cs] for r in range(len(l))]
            else: err.append(f'{tag} colonnes {[len(c) for c in cs]}')
        if len(G) != len(l) or any(len(r) != len(e['w']) for r in G): err.append(f'{tag} tableau {[len(r) for r in G]}'); return o
        ims = [q for q in P.inz(P.im, z, 10) if q[3] - q[1] > 18 and q[2] - q[0] > 18 and q[0] > 75]; ed = [82] + [(a[-1][2] + b[0][0]) / 2 for a, b in zip(G[0], G[0][1:])] + [576]
        for j, w in enumerate(e['w']):
            nm, pp = w.split(':'); pp = pp.split(','); g0 = G[0][j]; ed0, ed1 = ed[j], ed[j + 1]; tp = max(z[1] - 6, min([q[1] for q in ims if ed0 < (q[0] + q[2]) / 2 < ed1 and q[3] < g0[0][1] + 14] or [z[1]]) - 1); pc = [ed0, tp, ed1, g0[0][1] - 2]
            it.append(item('talk', pc, nm)); tl = dict(pic=fr(pc), rows=[])
            for r, (x, pt) in enumerate(zip(l, pp)):
                g = G[r][j]
                if len(pt) != len(g): err.append(f'{tag} {nm} {x}: {len(g)} cases'); continue
                cells(g, pt, f'{nm}, {x}', dict(c=TINT[(j + 1) % 6]) if col else None); tl['rows'].append([x, fr(grow(uni(g), 3))])
            o['mtx'].append(tl)
        o['zone'] = fr([63, z[1] - 2, 576, G[-1][0][0][3] + 3]); return o
    if t == 'losange':
        o.update(c='Je dis et je colorie.', kind='color', n=2, tiles=[]); B = [b for b in P.inz(P.box, z, 8) if 30 < b[2] - b[0] < 60 and 20 < b[3] - b[1] < 36]; big = [b for b in P.box if 140 < b[2] - b[0] < 215 and 60 < b[3] - b[1] < 130 and z[1] - 5 < (b[1] + b[3]) / 2 < z[3] + 5]; R2 = [b for r in rowsort(big, 40) for b in r]
        if not fit_cols(R2, len(e['w']), tag + ' cadres'): return o
        for g, w in zip(R2, e['w']):
            nm, l = w.split(':'); cx, cy = (g[0] + g[2]) / 2, (g[1] + g[3]) / 2; pts = [(cx, g[1]), (g[0], cy), (g[2], cy), (cx, g[3])]; bs = []
            for x, y in pts: q = [b for b in B if b[0] - 6 < x < b[2] + 6 and b[1] - 8 < y < b[3] + 8]; bs.append(q[0] if q else None)
            if None in bs: err.append(f'{tag} {nm}: boîtes {bs}'); continue
            it.append(item('talk', [bs[1][2] + 2, bs[0][3] + 1, bs[2][0] - 2, bs[3][1] - 1], nm)); o['tiles'].append(fr(grow(uni(bs), 3)))
            for j, (b, x) in enumerate(zip(bs, l.split())): it.append(item('tap', grow(b, 3), '', 0 if x[-1] == '0' else 1, grow(b, -1), c=TINT[j], name=x.rstrip('0')))
        o['zone'] = fr([63, min(g[1] for g in R2) - 16, 576, max(g[3] for g in R2) + 16]); return o
    if t == 'mots-cases':
        o.update(kind='cross', n=4, tiles=[], heads=[]); rows = [r.split() for r in e['w'].split('/')]; G = groups(P.inz(P.cell, z)); hd = [h.split() for h in e['l'].split('/')]
        if [len(r) for r in G] != [len(r) for r in rows]: err.append(f'{tag} cases {[len(r) for r in G]}'); return o
        o['n'] = len(rows[0])
        for r, (gs, ws) in enumerate(zip(G, rows)):
            for j, (g, w) in enumerate(zip(gs, ws)):
                nm, pt = w.split(':')
                if len(pt) != len(g): err.append(f'{tag} {nm}: {len(g)} cases'); continue
                b = P.find(nm, z, used)
                if not b: continue
                it.append(item('talk', grow(b, 4, 2), nm)); cells(g, pt, nm); u = uni([b, uni(g)]); cx = (u[0] + u[2]) / 2; hw = max(56, (u[2] - u[0]) / 2 + 5); o['tiles'].append(fr([max(cx - hw, 60), u[1] - 3, cx + hw, u[3] + 4])); o['heads'].append(hd[r if len(hd) > 1 else 0][j])
        o['zone'] = fr([63, z[1], 576, z[3] if bot < 740 else G[-1][0][0][3] + 5]); return o
    if t in ('choix', 'boites'):
        mode = e.get('mode', 'color'); o['kind'] = {'cross': 'cross', 'ring': 'ring'}.get(mode, 'color'); allb = [b for b in P.inz(P.box, z, 5) if 12 < b[3] - b[1] < 50 and 12 < b[2] - b[0] < 270]
        if t == 'choix':
            o.update(n=len(e['w']), tiles=[]); g = 0; cols = []
            for w in e['w']:
                nm, l = w.split(':'); g += 1; hs = []
                for x in l.split():
                    x, ok = tok(x); b = P.find(x, z, used)
                    if not b: continue
                    h = next((q for q in sorted(allb, key=lambda q: q[2] - q[0]) if q[0] < (b[0] + b[2]) / 2 < q[2] and q[1] < (b[1] + b[3]) / 2 < q[3]), None) or (grow(b, 7, 3) if mode == 'ring' else [(b[0] + b[2]) / 2 - 66, (b[1] + b[3]) / 2 - 22, (b[0] + b[2]) / 2 + 66, (b[1] + b[3]) / 2 + 35]); hs.append(h)
                    it.append(item('tap', h, x, ok, grow(h, -1) if mode == 'color' else h, g=g, **({'c': TINT[(g + 2) % 6]} if mode == 'color' else {})))
                if hs: cols.append((nm, uni(hs)))
            xs = [(q[0] + q[2]) / 2 for _, q in cols]; ims = P.inz(P.im, z, 8)
            for j, (nm, u) in enumerate(cols):
                side = P.n == 112; r = [q for q in ims if q[3] - q[1] > 20 and (q[2] < u[0] + 12 and q[2] > u[0] - 90 if side else abs((q[0] + q[2]) / 2 - xs[j]) < 55 and q[3] < u[1] + 25)]
                if not r: err.append(f'{tag} image de {nm}'); continue
                pc = uni(r); it.append(item('talk', pc if side else [pc[0], pc[1], pc[2], min(pc[3], u[1] - 1)], nm)); v = grow(uni([pc, u]), 4); v[1] = max(v[1], z[1] - 4); o['tiles'].append(fr(v))
        else:
            o['qs'] = []; g = 0; pics = P.inz(P.im, z)
            for q, l in e['q']:
                g += 1; qb = P.find(q, z, used) if q else None; r = []
                if qb: it.append(item('talk', grow(qb, 4, 2), q)); 
                for x in l:
                    x, ok = tok(x); b = P.find(x, z, used)
                    if not b: continue
                    if mode == 'cross':
                        k = min((c for c in allb if 14 < c[2] - c[0] < 30 and c[2] <= b[0] + 2), key=lambda c: abs((c[1] + c[3]) / 2 - (b[1] + b[3]) / 2), default=None)
                        if not k: err.append(f'{tag} case de {x}'); continue
                        h = grow(uni([k, b]), 3); m = grow(k, -2)
                    else:
                        h = next((c for c in sorted(allb, key=lambda c: c[2] - c[0]) if c[3] - c[1] < 44 and c[0] < (b[0] + b[2]) / 2 < c[2] and c[1] < (b[1] + b[3]) / 2 < c[3]), None) if P.n != 80 or x in ('Vrai', 'Faux') else None
                        h = h or grow(b, 5, 2); m = h
                    it.append(item('tap', h, x, ok, m, g=g, **({'c': TINT[3]} if mode == 'color' else {}))); r.append(fr(grow(h, 3) if mode != 'ring' else grow(h, 5)))
                o['qs'].append([fr(grow(qb, 5, 3)) if qb else None, r])
            if e.get('pic') and pics: o['pic'] = fr(uni(pics))
        b = [q['h'] for q in it]; o['zone'] = [min(q[0] for q in b) - 6, min(q[1] for q in b) - 6, 0, 0] if b else None
        if b: o['zone'][2] = round(max(q[0] + q[2] for q in b) + 6 - o['zone'][0], 1); o['zone'][3] = round(max(q[1] + q[3] for q in b) + 6 - o['zone'][1], 1)
        return o
    if t == 'ecrire':
        o.update(c=o['c'] or 'J’écris la réponse.', kind='write'); o['zone'] = fr([64, z[1], 574, z[3]]); D = sorted(P.inz(P.dash, z, 4), key=lambda d: d[1]); m = []
        for d in D:
            if m and d[1] - m[-1][1] < 4: m[-1] = uni([m[-1], d])
            else: m.append(list(d))
        for q in e['q']:
            q, _, st = q.partition('|'); b = P.find(q, [z[0], z[1] - 2, z[2], z[3]], used); it.append(dict(k='ask', s=q, **({'st': st} if st else {}), h=fr(b) if b else [0, 0, 1, 1]))
        if e.get('lignes'): m = [[x, y, x + w, y] for k in range(e['haut']) for x, y, w in [(e['lignes'][0][0], e['lignes'][0][1] + 24 * k, e['lignes'][0][2])]]
        bs = [a['h'] for a in it]
        for j, (a, h) in enumerate(zip(it, bs)):
            nx = bs[j + 1][1] + 6 if j + 1 < len(bs) else 9999
            a['l'] = [U([d[0], (d[1] + d[3]) / 2, d[2]]) for d in m if h[1] + h[3] * .5 < (d[1] + d[3]) / 2 / K < nx]
            if not a['l']: err.append(f"{tag} pas de ligne pour « {a['s']} »")
        return o
    if t == 'classe':
        hd = e['cols'].split(); ws = [w.split(':') for w in e['w'].split()]; o.update(c='Je classe les mots dans le tableau.', kind='sort', cols=hd)
        for w, k in ws:
            b = P.find(w, z, used)
            if b: it.append(item('word', b, w, to=[hd.index(x) for x in k.split('|')]))
        x, (y0, y1, y2) = e['tab']; o['T'] = [U([p, y1, q - p, y2 - y1]) for p, q in zip(x, x[1:])]; o['H'] = [U([p, y0, q - p, y1 - y0]) for p, q in zip(x, x[1:])]
        o['zone'] = fr([63, z[1], 576, z[3]]); return o
    if t == 'lire':
        o.update(c='Je lis.', kind='read'); L = [(y, cs) for y, cs in P.lines(z) if len(cs) > 3]
        for y, cs in L:
            sg = [[cs[0]]]
            for a, b in zip(cs, cs[1:]):
                if b[1] - a[3] > 15 and P.n == 23: sg.append([])
                sg[-1].append(b)
            for g in sg:
                s = ''
                for a, b in zip(g, g[1:] + [None]): s += a[0] + (' ' if b and b[1] - a[3] > 2 else '')
                s = re.sub(r'\s*[-–]\s*', ' - ', s).strip(' -'); b = grow(uni([c[1:5] for c in g]), 4, 1.5); it.append(item('line', b, s)); 
        o['zone'] = fr(grow(uni([[c[1], c[2], c[3], c[4]] for _, cs in L for c in cs]), 6)); return o
    raise SystemExit('type inconnu ' + t)

PICS = {}
def titre(P, prev):
    """titre imprimé en haut de la page ; les pages de droite sans titre gardent celui de la page de gauche"""
    h = ''.join(c[0] for c in sorted((c for c in P.ch if c[2] < 105), key=lambda c: (round(c[2] / 12), c[1])))
    for k, t in (('Projet', 'Projet de classe'), ('Consolidation', 'Consolidation'), ('valuationetsoutien', 'Évaluation et soutien'), ('Etudeducode', 'Étude du code'), ('Compr', 'Compréhension')):
        if k in h: return t
    return prev
out = []; only = {int(a) for a in sys.argv[3:] if a.isdigit()}; ti = ''
for n in sorted(C.P):
    if only and n not in only: continue
    P = Page(n); ex = C.P[n]; sec = P.sec
    if len(sec) != len(ex): err.append(f'p{n}: {len(sec)} consignes pour {len(ex)} exercices'); continue
    pg = dict(n=n, t='', ex=[build(P, i, e, sec[i], sec[i + 1] if i + 1 < len(sec) else 741) for i, e in enumerate(ex)])
    ti = pg['t'] = titre(P, ti)
    d = [c for c in P.ch if c[2] < 76 and c[0] == ':' and c[1] > 380]
    if d: pg['date'] = [round((d[0][3] + 5) / K, 1), round((d[0][4] - 3) / K, 1)]
    if ex[0]['t'] == 'coche': pg['s'] = f"le son [{ex[0].get('api', ex[0]['son'])}]"
    for e in pg['ex'][:2] if ex[0]['t'] == 'coche' else []:   # dessins réutilisables comme autocollants
        for it in e['items']:
            if it.get('s'):
                x, y, w, h = [v * K for v in it['h']]; q = [b for b in P.im if x - 4 < (b[0] + b[2]) / 2 < x + w + 4 and y - 4 < (b[1] + b[3]) / 2 < y + h and b[3] - b[1] > 18 and b[2] - b[0] > 14]
                if q: PICS.setdefault(it['s'], [n, U(wh(uni(q))), it['s']])
    out.append(pg)
for a, b in zip(out, out[1:]):
    if a['t'] == 'Compréhension' and b.get('s'): a['s'] = b['s']
print(len(err), 'problèmes'); print('\n'.join(err))
if not only and not err:
    st = []
    for l in C.AUTOCOLLANTS:
        for w in l:
            if isinstance(w, str) and w not in PICS: print('autocollant inconnu', w, list(PICS)); sys.exit(1)
        st.append([PICS[w] if isinstance(w, str) else [w[1], w[2], w[0]] for w in l])
    voix = f'{R}/media/{lv}/cahier/voix/liste.json'
    d = dict(nom=C.NOM, unites=[dict(zip(('n', 't', 'de', 'a'), u)) for u in C.UNITES], autocollants=st, voix=json.load(open(voix)) if os.path.exists(voix) else {}, pages=out)
    os.makedirs(R + '/data/cahiers', exist_ok=True); json.dump(d, open(f'{R}/data/cahiers/{lv}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('data/cahiers/' + lv + '.json', len(out), 'pages', sum(len(p['ex']) for p in out), 'exercices')
if '--pages' in sys.argv:
    from concurrent.futures import ThreadPoolExecutor
    def image(n):
        o = f'{R}/media/{lv}/cahier/p{n:03d}.webp'; q = subprocess.run(['pdftocairo', '-png', '-singlefile', '-r', '200', '-f', str(n), '-l', str(n), '-x', '58', '-y', '58', '-W', '1654', '-H', '2126', pdf, '-'], capture_output=True).stdout
        Image.open(io.BytesIO(q)).convert('RGB').save(o, quality=82, method=6)
    os.makedirs(f'{R}/media/{lv}/cahier', exist_ok=True)
    with ThreadPoolExecutor(4) as t: list(t.map(image, [p['n'] for p in out]))
