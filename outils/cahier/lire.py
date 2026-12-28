#!/usr/bin/env python3
"""Lit une page de cahier CE1 à CE6 : rangées de mots, pointillés, cases à cocher, points à relier, cellules vides.
Usage : python3 outils/cahier/lire.py cahier.pdf [page ...]   (affiche les rangées numérotées, pour écrire le corrigé)
Un pointillé ou une cellule vide = un champ {n} ; une case = [n] ; un point à relier = o ; ¦ = grand blanc ; * = consigne en couleur."""
import re, sys, unicodedata
import pdfplumber
mid = lambda b: (b[1] + b[3]) / 2
def uniq(L, d=2.5):
    out = []
    for b in L:
        if not any(all(abs(p - q) < d for p, q in zip(b, o)) for o in out): out.append(b)
    return out
couleur = lambda c: tuple(c) if isinstance(c, (list, tuple)) else () if c is None else (c,)
TAB = {'\uf0d8': '►', '\uf0a7': '•', '\uf0b7': '•', '\uf0fe': '☑', 'Ø': '►', '\uf075': '►', '\uf077': '►'}
class Page:
    def __init__(s, doc, n):
        p = doc.pages[n - 1]; s.n = n; s.w = 637.3
        s.im = [(i['x0'], i['top'], i['x1'], i['bottom']) for i in p.images if i['x1'] > 21 and i['x0'] < 616 and i['x1'] - i['x0'] > 12]
        L = [(l['x0'], l['top'], l['x1'], l['bottom'], l.get('dash')) for l in p.lines]
        dot = [l[:4] for l in L if l[4] and l[4][0] and l[4][0][0] == 0 and len(l[4][0]) > 1 and l[4][0][1] < 6 and abs(l[1] - l[3]) < 1.5 and l[2] - l[0] > .8 and l[1] > 78 and l[1] < 745]
        dot += [(c['x0'], (c['top'] + c['bottom']) / 2, c['x1'], (c['top'] + c['bottom']) / 2) for c in p.curves if c.get('dash') and c['dash'][0] and c['dash'][0][0] == 0 and len(c['dash'][0]) > 1 and c['bottom'] - c['top'] < 1.5 and c['x1'] - c['x0'] > 7 and 78 < c['top'] < 745]
        s.sol = [l[:4] for l in L if not (l[4] and l[4][0]) and abs(l[1] - l[3]) < 1.5 and l[2] - l[0] > 5]
        s.sol += [(r['x0'], mid((0, r['top'], 0, r['bottom'])), r['x1'], r['bottom']) for r in p.rects if r['bottom'] - r['top'] < 1.6 and r['x1'] - r['x0'] > 5]
        s.ver = [l[:4] for l in L if abs(l[0] - l[2]) < 1.5 and l[3] - l[1] > 5]
        cs = [c for c in p.chars if 78 < c['top'] < 744 and 21 < c['x0'] < 616 and c.get('upright', True)]
        ch = []
        for c in sorted(cs, key=lambda c: ((c['top'] + c['bottom']) / 2, c['x0'])):
            t = TAB.get(c['text'], c['text'])
            if t.strip(): ch.append((t, c['x0'], c['top'], c['x1'], c['bottom'], 'Bold' in c['fontname'], couleur(c['non_stroking_color']), c['fontname'], c['size']))
        """ombres : la même lettre imprimée deux fois"""
        k = []
        for c in ch:
            if not any(o[0] == c[0] and abs(o[1] - c[1]) < 1.3 and abs(o[2] - c[2]) < 1.3 for o in k[-60:]): k.append(c)
        s.ch = k; rows = []
        for c in sorted(k, key=lambda c: c[4] - .25 * c[8]):
            y = c[4] - .25 * c[8]
            if rows and abs(rows[-1][0] - y) < 4.5: rows[-1][1].append(c)
            else: rows.append([y, [c]])
        toks = []   # (genre, texte, cadre, gras, couleur)
        for y, r in rows:
            r.sort(key=lambda c: c[1]); w = []
            def fl():
                if w: b = [min(c[1] for c in w), min(c[2] for c in w), max(c[3] for c in w), max(c[4] for c in w)]; toks.append(['m', unicodedata.normalize('NFC', ''.join(c[0] for c in w)), b, w[0][5], w[0][6], w[0][8], y]); w.clear()
            for c in r:
                if w and (c[1] - w[-1][3] > max(1.6, .13 * c[8]) or c[0] in '►•☑' or w[-1][0] in '►•☑' or c[6] != w[-1][6] and c[1] - w[-1][3] > .5): fl()
                w.append(c)
            fl()
        """suite de points tapés au clavier = pointillé"""
        T = []; dots = []
        for t in toks:
            m = re.fullmatch(r'(.*?[^.…]|)([.…]{4,}|…+|[.…]*…[.…]+|\.{3}(?=[a-zà-ÿ]))(.*)', t[1])
            if m and not (m[1][-1:] == '[' and m[3][:1] == ']' or any(abs(u[6] - t[6]) < 3 and u[1][-1:] == '[' and 0 <= t[2][0] - u[2][2] < 5 for u in toks) and any(abs(u[6] - t[6]) < 3 and u[1][:1] == ']' and 0 <= u[2][0] - t[2][2] < 5 for u in toks)) and (len(m[2]) > 3 or '…' in m[2] and not (m[2] == '…' and t[1].endswith('…') and not (t[1] == '…' and any(u[1][0] == '-' and abs(u[6] - t[6]) < 3 and 0 < u[2][0] - t[2][2] < 9 for u in toks))) or m[2] == '...' and m[3][:1].isalpha()):
                b = t[2]; n0 = len(t[1]); k1 = b[0] + (b[2] - b[0]) * len(m[1]) / n0; k2 = b[0] + (b[2] - b[0]) * (len(m[1]) + len(m[2])) / n0
                if m[1]: T.append(['m', m[1], [b[0], b[1], k1, b[3]], *t[3:]])
                dots.append((k1, t[6] + 1, k2, t[6] + 1))
                if m[3]: T.append(['m', m[3], [k2, b[1], b[2], b[3]], *t[3:]])
            else: T.append(t)
        """rangées de pointillés : morceaux collés = un seul"""
        D = []
        for d in sorted(uniq(dot + dots, 1.5), key=lambda d: (round(d[1] / 2), d[0])):
            q = next((o for o in D if abs(o[1] - d[1]) < 3 and d[0] - o[2] < 4 and o[0] - d[2] < 4), None)
            if q and not any(t[2][0] < d[0] + 1 and t[2][2] > q[2] - 1 and abs(t[6] - d[1]) < 5 and t[2][2] - t[2][0] > 2 and d[0] - q[2] > 2 for t in T): q[0] = min(q[0], d[0]); q[2] = max(q[2], d[2])
            else: D.append(list(d))
        g = [(r['x0'], r['top'], r['x1'], r['bottom'], r.get('stroke'), r.get('fill'), couleur(r.get('non_stroking_color'))) for k in ('rects', 'curves') for r in getattr(p, k) if 78 < r['bottom'] and r['top'] < 742 and r['x1'] > 21 and r['x0'] < 616]
        wd = lambda b: b[2] - b[0]; ht = lambda b: b[3] - b[1]; vide = lambda b, m=2: not any(b[0] - 1 < (t[2][0] + t[2][2]) / 2 < b[2] + 1 and b[1] - 1 < mid(t[2]) < b[3] + 1 for t in T)
        s.box = uniq([b[:4] for b in g if b[4] and wd(b) > 8 and ht(b) > 8])
        teinte = lambda c: len(c) == 4 and sum(c) > .3 or len(c) == 3 and min(c) < .85
        s.pave = uniq([b[:4] for b in g if b[5] and not b[4] and 13 < wd(b) < 32 and abs(wd(b) - ht(b)) < 5 and b[1] > 88 and teinte(b[6]) and vide(b)])
        hz = [l for l in s.sol if 16 < wd(l) < 200]; s.petit = s.box + [(a[0], a[1], a[2], b[1]) for a in hz for b in hz if abs(a[0] - b[0]) < 2.5 and abs(a[2] - b[2]) < 2.5 and 12 < b[1] - a[1] < 42]
        s.cases = s.pave + [b for b in s.box if b[3] > 88 and 8 < wd(b) < 46 and 8 < ht(b) < 30 and wd(b) < 2.2 * ht(b) and vide(b) and not any(b[0] < d[2] and b[2] > d[0] and b[1] < d[1] < b[3] + 2 for d in D)]
        s.pts = uniq([b[:4] for b in g if b[5] and 3 < wd(b) < 9 and 3 < ht(b) < 9 and abs(wd(b) - ht(b)) < 1.2 and b[1] > 90], 3)
        """cellules vides d'un tableau (cadres dessinés) sans pointillé dedans"""
        s.cel = [b for b in s.box if wd(b) >= 34 and 13 < ht(b) < 400 and not b in s.cases and vide(b) and not any(b[0] - 1 < (d[0] + d[2]) / 2 < b[2] + 1 and b[1] < d[1] < b[3] + 3 for d in D) and not any(b[0] - 3 < (i[0] + i[2]) / 2 < b[2] + 3 and b[1] - 3 < mid(i) < b[3] + 3 for i in s.im)]
        s.cel = [b for b in s.cel if not any(o is not b and b[0] - 2 <= o[0] and o[2] <= b[2] + 2 and b[1] - 2 <= o[1] and o[3] <= b[3] + 2 for o in s.cel + s.cases + s.box if o != b)]
        """grille de tableau faite de traits"""
        xs = lambda y0, y1: sorted({round(v[0]) for v in s.ver if v[1] < y0 + 3 and v[3] > y1 - 3})
        hy = sorted({round(l[1]) for l in s.sol if wd(l) > 30})
        for a, b in zip(hy, hy[1:]):
            if 13 < b - a < 200:
                X = [x for i, x in enumerate(xs(a, b)) if i == 0 or x - xs(a, b)[i - 1] > 3]
                for u, v in zip(X, X[1:]):
                    q = (u, a, v, b)
                    if v - u > 24 and vide(q) and any(l[0] < u + 4 and l[2] > v - 4 and abs(l[1] - a) < 2 for l in s.sol + [(x[0], x[1], x[2], x[1]) for x in s.box]) and not any(o[0] - 3 < (u + v) / 2 < o[2] + 3 and o[1] - 3 < (a + b) / 2 < o[3] + 3 for o in s.cel + s.cases) and not any(u - 1 < (d[0] + d[2]) / 2 < v + 1 and a < d[1] < b + 3 for d in D) and not any(u < (i[0] + i[2]) / 2 < v and a < mid(i) < b for i in s.im): s.cel.append(q)
        """carreaux d'écriture (CE1) : seulement une zone"""
        s.car = []
        if len(s.cel) > 60: s.cel = []
        el = [[t[6], t[2][0], 'm', t] for t in T] + [[d[1] - 2, d[0], 'd', d] for d in D] + [[mid(b) + 3, b[0], 'c', b] for b in s.cases] + [[mid(b) + 3, b[0], 'o', b] for b in s.pts if vide(b)] + [[mid(b) + 3, b[0], 'v', b] for b in s.cel]
        R = []
        for e in sorted(el, key=lambda e: (e[0], e[1])):
            q = next((r for r in R[-3:] if abs(r[0] - e[0]) < (5.5 if e[2] in 'md' else 8)), None)
            if q: q[1].append(e)
            else: R.append([e[0], [e]])
        for r in R: r[1].sort(key=lambda e: e[1])
        """lignes de pointillés seules : suite du champ précédent"""
        s.rows = []; s.f = []; s.k = []; last = None
        for y, r in R:
            row = []
            only = len(r) == 1 and r[0][2] == 'd'
            for _, x, k, e in r:
                if k == 'd':
                    if only and last and last['k'] == 'd' and e[2] - e[0] > 150 and (last['l'][-1][2] > 480 or e[2] - e[0] > .8 * (last['l'][-1][2] - last['l'][-1][0])) and 8 < e[1] - last['l'][-1][1] < 40 and last.get('fin') and abs(last['l'][-1][2] - e[2]) < 60: last['l'].append(e); row = None; break
                    f = dict(k='d', l=[e], i=len(s.f)); s.f.append(f); row.append(('f', f)); last = f; f['fin'] = True
                elif k == 'v': f = dict(k='v', l=[e], i=len(s.f)); s.f.append(f); row.append(('f', f)); last = None
                elif k == 'c': s.k.append(e); row.append(('c', len(s.k) - 1, e))
                elif k == 'o': row.append(('o', e))
                else:
                    if last: last['fin'] = False
                    row.append(('m', e[1], e[2], e[3], e[4], e[5]))
            if row: s.rows.append(row)
def deco(P, t):
    """mot souligné (u), barré (s) ou en gras (b)"""
    b = t[2]; w = b[2] - b[0]
    for l in P.sol:
        if l[0] < b[0] + 4 and l[2] > b[2] - 4 or min(l[2], b[2]) - max(l[0], b[0]) > .75 * w:
            if l[2] - l[0] < 420 and w > 3 and not any(abs(l[1] - q[1]) < 1.5 or abs(l[1] - q[3]) < 1.5 for q in P.box if q[0] < b[2] and q[2] > b[0]) and sum(abs(v[0] - l[0]) < 2 and v[1] < l[1] + 2 and v[3] > l[1] - 2 for v in P.ver) == 0:
                if b[3] - 4.6 < l[1] < b[3] + 1.5: return 'u'
                if b[1] + 5 < l[1] < b[3] - 4.7: return 's'
    return 'b' if t[3] and not col(t[4]) else ''
def col(c):
    """vrai si l'encre n'est ni noire ni grise"""
    return len(c) == 4 and max(c[:3]) > .35 or len(c) == 3 and max(c) - min(c) > .25
def text(P):
    out = []
    for i, r in enumerate(P.rows):
        s = ''; x = None; cc = 0; n = 0
        for t in r:
            b = t[2] if t[0] in 'mc' else t[1] if t[0] == 'o' else t[1]['l'][0]
            if x is not None and b[0] - x > 26: s += ' ¦'
            if t[0] == 'm': g = deco(P, t); s += ('' if not s else ' ') + dict(u='_%s_', s='~%s~', b='^%s^').get(g, '%s') % t[1]; n += 1; cc += t[3] and col(t[4])
            elif t[0] == 'f': s += ' {%d%s%s}' % (t[1]['i'], '' if t[1]['k'] == 'd' else 'v', 'x%d' % len(t[1]['l']) if len(t[1]['l']) > 1 else '')
            elif t[0] == 'c': s += ' [%d]' % t[1]
            else: s += ' o'
            x = b[2]
        out.append(f"{i}{'*' if n and cc > n * .5 else ''} {s.strip()}")
    return out
if __name__ == '__main__':
    d = pdfplumber.open(sys.argv[1])
    for n in map(int, sys.argv[2:]) if len(sys.argv) > 2 else range(8, len(d.pages) + 1):
        P = Page(d, n); print(f'=== {n}' + (f' im{len(P.im)}' if P.im else '')); print('\n'.join(text(P)))
