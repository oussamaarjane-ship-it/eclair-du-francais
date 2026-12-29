#!/usr/bin/env python3
"""Fabrique data/cahiers/<cahier>.json (CE1 à CE6) à partir du PDF et du corrigé outils/cahier/<cahier>.txt.
Usage : python3 outils/cahier/texte.py ce1-1 cahier.pdf [page ...] [--pages]     (--pages refait aussi les images)
Corrigé, page par page (les numéros sont ceux des rangées affichées par lire.py) :
  =18 [titre]            page
  7 genre réponses       exercice qui commence à la rangée 7 et va jusqu'au suivant ; plusieurs genres séparés par ' # '
  7+2 ...                la consigne tient sur 2 rangées ;  « 9 . »  : rangées ignorées à partir de 9 ;  c"..." : consigne réécrite
  w a ; b/c ; _ ; ~x ; &a/b    champs dans l'ordre : b ou c acceptés, _ libre, ~x libre avec exemple, & liste sans ordre ; 12=a : champ 12
  k 1 4   cases justes (k? : au choix)        x 3 5   cellules à cocher justes
  te mots | mots         toucher : e entoure, s souligne, b barre, r encadre, c colorie ; unité : mots, P morceaux, L phrases (numéros de rangées), ( entre parenthèses
  l 2 1 3                relier : numéro à droite pour chaque élément de gauche ;  | pour une 3e colonne
  s mots | mots          classer dans les colonnes      d  dessiner      o  réponses posées sur l'image de la page
  q  une réponse libre sous chaque question ; v  texte à lire, phrase par phrase ; f mots  mots cachés ; z  recopier dans l'espace blanc ; j  ignorer les formes dessinées
  lc  relier, dessins à droite ;  + LxH x,y x,y  cellules ajoutées ;  B : morceaux dans un petit cadre
  O : propositions a- b- c- (numéros dans l'ordre) ;  L et S : !12 rangée qu'on ne touche pas ;  x 3? : cellule au choix
  champs : !! enlevé sans trace ;  ^verbe : phrase du dessus, parenthèse remplacée ;  *Texte : majuscules exigées ;  §d §i §e §p types de phrases
  N : une case à écrire devant chaque rangée ;  E : un champ au bout de chaque rangée ;  X x0 x1 : une colonne de la page ;  §1 §2 §3 : 1er, 2e, 3e groupe ;  !mot : mot qu'on ne touche pas
  @a-b                   rangées où l'on touche ;  n : sans images ;  ! 12 faux => juste : texte mal lu (faux = * : toute la rangée ; + : rangée jointe à celle du dessus ; | : rangée refaite en colonnes égales)"""
import io, json, os, re, subprocess, sys
import pdfplumber
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lire
from lire import Page, col, deco, mid
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); K = .80752
U = lambda r: [round(v / K, 1) for v in r]
wh = lambda b: [b[0], b[1], b[2] - b[0], b[3] - b[1]]
fr = lambda b: U(wh(b))
uni = lambda l: [min(b[0] for b in l), min(b[1] for b in l), max(b[2] for b in l), max(b[3] for b in l)]
grow = lambda b, x, y=None: [b[0] - x, b[1] - (x if y is None else y), b[2] + x, b[3] + (x if y is None else y)]
MARK = dict(e='ring', s='line', b='bar', r='box', c='color')
NUM = re.compile(r'^((\d+|[a-z])\s*[-.)°]+\s*|[•►☑■▪–-]\s*|o\s+|\d\s+(?=[A-ZÀ-Ý]))+')
norm = lambda s: re.sub(r'[\s.,;:!?«»"“”()]+', ' ', s.lower().replace('’', "'").replace('œ', 'oe')).strip(' -')
err = []

def box(t): return t[2] if t[0] in 'mc' else t[1] if t[0] == 'o' else [t[1]['l'][0][0], t[1]['l'][0][1] - 12, t[1]['l'][0][2], t[1]['l'][0][1] + 2] if t[1]['k'] == 'd' else t[1]['l'][0]
def cut(rows):
    """mots séparés aux parenthèses et aux barres"""
    for r in rows:
        o = []
        for t in r:
            if o and t[0] == 'm' and re.match(r'[-–](?!(t-)?(ils?|elles?|on|je|tu|nous|vous|ce|là|moi|toi|le|la|les|lui|leur|y|en)\b)[a-zà-ÿA-ZÀ-Ý]{2}', t[1]): b = t[2]; x = b[0] + (b[2] - b[0]) / len(t[1]); o.append(('m', t[1][0], [b[0], b[1], x, b[3]], *t[3:])); t = ('m', t[1][1:], [x, *b[1:]], *t[3:])
            if t[0] == 'm' and re.search(r'[(/)|]', t[1]) and len(t[1]) > 1 and not re.search(r'\d/\d', t[1]):
                p = [x for x in re.split(r'([(/)|])', t[1]) if x]; n = len(t[1]); b = t[2]; k = 0
                for i, x in enumerate(p):
                    o.append(('m', x, [b[0] + (b[2] - b[0]) * k / n, b[1], b[0] + (b[2] - b[0]) * (k + len(x)) / n, b[3]], t[3], t[4], t[5], i > 0)); k += len(x)
            else: o.append(t)
        r[:] = o
def join(l):
    """texte d'une suite de mots"""
    s = ''
    for t in l: s += ('' if not s or len(t) > 6 and t[6] else ' ') + t[1]
    return s
def stretch(r): bs = [box(t) for t in r]; return uni(bs)

class Row(list):
    """rangée qui garde son numéro"""
    def __init__(s, l, n, puce=0): super().__init__(l); s.n = n; s.puce = puce
class Ex:
    def __init__(s, P, a, z, c0, spec, tag):
        s.P, s.tag, s.items, s.o = P, tag, [], {}; rows = [Row(r, a + i) for i, r in enumerate(P.rows[a:z]) if r]; s.a = a; s.z = z
        ov = {}; m = re.search(r'c"([^"]*)"', spec); c = m and m[1]; spec = re.sub(r'c"[^"]*"', '', spec)
        for g in filter(None, (q.strip() for q in re.split(r'(?:^|\s)#(?:\s|$)', spec))):
            m = re.match(r'(w|k\?|k|x\?|x|t[esbrc]+[PLSBO(]?|lc|l|s|d|o|n|i|g|j|z|q|v|f|F|N|E|b|C|Q|X|\+|@)(?=\s|\d|$)\s*(.*)$', g)
            if not m: err.append(f'{tag} : « {g} » ?'); continue
            ov[m[1]] = m[2]
        s.ov = ov; n = c0
        if 'X' in ov: x0, x1 = map(float, ov['X'].split()); rows = [q for q in (Row([t for t in r if x0 < (box(t)[0] + box(t)[2]) / 2 < x1], r.n) for r in rows) if q]
        if n is None:
            n = 1
            while n < len(rows) and s.star(rows[n]) and not any(t[0] != 'm' for t in rows[n - 1] + rows[n]) and stretch(rows[n - 1])[2] > 455 and not re.match(r'^([•►]|\d+\s*[-.)]|[a-z]\s*[-.)]|-)', rows[n][0][1] + ' ') and rows[n][0][2][1] - rows[n - 1][0][2][1] < 30: n += 1
        if 'l' not in ov and 'lc' not in ov: rows = [Row([t for t in r if t[0] in ('mf' if 'j' in ov or 'z' in ov else 'mfc')], r.n, r[0][0] == 'o') for r in rows]
        else:
            for r in rows[:n]:
                if r[0][0] == 'o' and len(r) > 1 and r[1][0] == 'm' and r[0][1][0] < 72: r.pop(0)
        head = rows[:n]; s.body = rows[n:]; s.first = a + n
        if 'q' in ov and not s.body: s.body = head; s.first = a
        s.body = list(s.body)
        if any(t[0] != 'm' for r in head for t in r) and n: s.body = rows[n - 1:]; s.first = a + n - 1; head = rows[:n]
        s.c = c or NUM.sub('', ' '.join(join([t for t in r if t[0] == 'm']) for r in head)).strip()
        s.c = re.sub(r'\s+([,.])', r'\1', s.c)
        top = min([box(t)[1] for r in rows for t in r]) - 4; bs = [box(t) for r in rows for t in r] + [grow(l, 0) for r in rows for t in r if t[0] == 'f' for l in t[1]['l']]
        s.top = top; s.bot = max(b[3] for b in bs) + 4
        nx = P.rows[z] if z < len(P.rows) else None; s.lim = (min(box(t)[1] for t in nx) - 2) if nx else 744
        if 'z' in ov: y = max([box(t)[3] for r in P.rows[a:z] for t in r]) + 6; s.body = [[('f', dict(k='v', l=[(64, y, 572, s.lim - 22 if s.lim < 740 else 738)], i=900))]]; s.zi = [62, top + 22, 576, y - 2]; s.bot = s.lim - 20
        s.im = [i for i in P.im if top - 4 < mid(i) < s.lim + 4 and i[3] - i[1] > 14] if 'n' not in ov else []
        s.im = s.merge(s.im); 
        if s.im: s.bot = max([s.bot] + [min(i[3] + 3, s.lim) for i in s.im if i[3] < s.lim + 30])
        s.o['zone'] = fr([60, top, 577, min(s.bot, s.lim + 6)]); s.fields = [t[1] for r in s.body for t in r if t[0] == 'f']; s.fi = {}
        s.build()
        if 'z' in ov: s.o['B'].insert(0, ['i', fr(s.zi)])
    star = staticmethod(lambda r: sum(bool(t[0] == 'm' and t[3] and col(t[4])) for t in r) > .5 * sum(t[0] == 'm' for t in r) and any(t[0] == 'm' for t in r))
    def merge(s, L):
        L = [list(b) for b in L]; go = True
        while go:
            go = False
            for i in range(len(L)):
                for j in range(i):
                    a, b = L[i], L[j]
                    if min(a[2], b[2]) - max(a[0], b[0]) > 2 and min(a[3], b[3]) - max(a[1], b[1]) > 2: L[j] = uni([a, b]); L.pop(i); go = True; break
                if go: break
        return [b for b in L if b[2] - b[0] > 14 and b[3] - b[1] > 14 and b[2] - b[0] < 560]
    def nums(s):
        o = []
        for r in s.body: o.append((getattr(r, 'n', o[-1][0] if o else s.a), r))
        return o
    def add(s, it): s.items.append(it); return len(s.items) - 1
    def field(s, f):
        if f['i'] in s.fi: return s.fi[f['i']]
        if f['k'] == 'q': s.fi[f['i']] = s.add(dict(k='in', h=fr(f['l'][0]), l=[])); return s.fi[f['i']]
        if f['k'] == 'd': L = [[l[0], l[1], l[2]] for l in f['l']]; h = uni([[l[0], l[1] - 14, l[2], l[1] + 2] for l in L])
        else:
            b = f['l'][0]; n = max(1, int((b[3] - b[1] - 3) // 21)); h = [b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1]; st = 21 if n > 1 else 0
            L = [[b[0] + 2, (b[1] + 18 + st * i) if n > 1 else (b[1] + b[3]) / 2 + 6, b[2] - 2] for i in range(n)]
        s.fi[f['i']] = s.add(dict(k='in', h=fr(h), l=[U(l) for l in L])); return s.fi[f['i']]
    def build(s):
        ov, o = s.ov, s.o
        s.body = [r for r in s.body if r]
        if 'Q' in ov:
            o['kind'] = 'mix'; o['B'] = []
            for q in ov['Q'].split('|'):
                q, _, a = q.partition('='); q = q.strip(); a = a.strip(); ok = [x.strip() for x in a.split('/')]; court = a and a[0] != '~' and max(map(len, ok)) < 10
                n = s.add(dict(k='in', h=fr([64, s.top, 64 + 90, s.top + 18] if court else [64, s.top, 572, s.bot]), l=[], s=q, **(dict(e=a[1:].strip()) if a[:1] == '~' else dict(ok=ok) if a else {})))
                o['B'] += [['p', [q, n]]] if court else [['p', [q]], ['p', [n]]]
            return
        if 'f' in ov: return s.find(ov['f'])
        if 'v' in ov:
            o.update(kind='read')
            for n, l in s.paras(s.nums()):
                l = [t for t in l if t[0] == 'm'] 
                if l and re.search(r'\w', join(l)): s.add(dict(k='line', h=fr(grow(uni([t[2] for t in l]), 3, 1)), s=re.sub(r'\s+', ' ', join(l)).strip()))
            if s.im: o['pic'] = fr(uni(s.im))
            return
        if 'd' in ov:
            s.map = {}; o['kind'] = 'draw'; s.im = []; s.blocks(); s.colle()
            if ov['d']: o['zone'] = fr([float(x) for x in ov['d'].split()])
            return
        if 'b' in ov: s.body = [Row([('f', dict(k='v', l=[t[2]], i=600 + t[1])) if t[0] == 'c' else t for t in r], r.n) for r in s.body]; s.fields = [t[1] for r in s.body for t in r if t[0] == 'f']
        if 'C' in ov: o['tc'] = [dict(bleu='#8ec5ff', jaune='#ffd84d', rouge='#ff9a9a', vert='#8fe3a8', rose='#ffb3d9', orange='#ffbf7a', violet='#cbb2ff', gris='#c9ced6', marron='#d9b18c', noir='#9aa3b2')[c] for c in ov['C'].split()]
        if 'F' in ov:
            nb = []; al = s.P.rows
            for n in map(int, ov['F'].split()):
                y0 = max(box(t)[3] for t in al[n]) + 3; y1 = min([box(t)[1] for t in al[n + 1]] if n + 1 < len(al) else [738]) - 3; q = [('f', dict(k='v', l=[(64, y0, 572, max(y1, y0 + 20))], i=700 + n))]; nb.append((max([i for i, (m, _) in enumerate(s.nums()) if m <= n] or [-1]), q))
            for k, q in sorted(nb, reverse=True): s.body.insert(max(0, k + 1), q)
            s.bot = max([s.bot] + [q[0][1]['l'][0][3] + 3 for _, q in nb]); o['zone'] = fr([60, s.top, 577, s.bot]); s.fields = [t[1] for r in s.body for t in r if t[0] == 'f']
        if 'q' in ov:
            nb = []; rs = s.nums()
            for k, (n, l) in enumerate(s.paras(rs)):
                if s.star(l) and len(rs) > 1 and not re.search(r'\?', join([t for t in l if t[0] == 'm'])) or not any(t[0] == 'm' for t in l): nb.append(l); continue
                b = uni([box(t) for t in l]); nx = [stretch([t for t in r if t[0] == 'm'] or r)[1] for _, r in rs if stretch(r)[1] > b[3] - 2] + ([stretch(s.P.rows[s.z])[1]] if s.z < len(s.P.rows) else [738]); y1 = min(nx) - 3; nb.append(l); nb.append([('f', dict(k='v', l=[(64, b[3] + 3, 572, y1)], i=700 + k) if y1 - b[3] > 26 else dict(k='q', l=[b], i=700 + k))])
            s.body = nb; s.fields = [t[1] for r in nb for t in r if t[0] == 'f']
        if '+' in ov:
            sz, *xy = ov['+'].split(); w, h = map(float, sz.split('x')); nw = [('f', dict(k='v', l=[(float(p.split(',')[0]), float(p.split(',')[1]), float(p.split(',')[0]) + w, float(p.split(',')[1]) + h)], i=800 + k)) for k, p in enumerate(xy)]; s.body[-1] = s.body[-1] + nw if 'o' in ov and not ov['o'] else s.body[-1]
            if ov.get('o'): next(r for n, r in s.nums() if n == int(ov['o'].split('-')[1])).extend(nw)
            s.fields = [t[1] for r in s.body for t in r if t[0] == 'f']
        if 'N' in ov or 'E' in ov:
            for k, q in enumerate(x for x in s.body if any(t[0] == 'm' for t in x)): b = stretch(q); q.insert(0 if 'N' in ov else len(q), ('f', dict(k='v' if 'N' in ov else 'd', l=[(b[2] + 6, b[1] - 3, b[2] + 34, b[3] + 3) if 'N' in ov else (b[2] + 6, b[3] - 2, max(b[2] + 40, 300), b[3] - 2)], i=850 + k, fin=1)))
            s.fields = [t[1] for r in s.body for t in r if t[0] == 'f']
        if 'l' in ov or 'lc' in ov: return s.link(ov.get('l') or ov['lc'])
        if 's' in ov: return s.sort(ov['s'])
        o['kind'] = 'mix'; s.map = {}   # id(token) -> index d'item
        """cellules à cocher"""
        if 'x' in ov or 'x?' in ov:
            mou = {int(a[:-1]) for a in (ov.get('x') or '').split() if a[-1] == '?'}; good = {int(a) for a in (ov.get('x') or '').split() if a[-1] != '?'}; s.cellx = {}; dv = 'd' if not any(f['k'] == 'v' for f in s.fields) else 'v'
            for r in s.body:
                for t in r:
                    if t[0] == 'f' and t[1]['k'] == dv:
                        b = t[1]['l'][0] if dv == 'v' else box(t); q = min(b[2] - b[0], b[3] - b[1]) - 5; cx, cy = (b[0] + b[2]) / 2, mid(b)
                        s.fi[t[1]['i']] = s.add(dict(k='tap', h=fr(b), m=fr([cx - q / 1.6, cy - q / 2, cx + q / 1.6, cy + q / 2]), s='', v=-1 if 'x?' in ov or t[1]['i'] in mou else int(t[1]['i'] in good), x=1))
            for g in good:
                if g not in s.fi: err.append(f'{s.tag} : pas de cellule {g}')
        """cases à cocher"""
        good = set(map(int, (ov.get('k') or '').split())); cs = {}
        prev = None
        for r in s.body:
            ks = [i for i, t in enumerate(r) if t[0] == 'c']
            if ks:
                w = [t[0] for t in r]; after = w[-1] == 'm' or w[0] == 'c' and 'm' in w; head = 'm' not in w[ks[0]:] and prev and len(ks) > 1
                for q, i in enumerate(ks):
                    b = r[i][2]; lab = []
                    if head and not (w[ks[0] - 1] == 'm' and len(ks) > 1 and any(w[a + 1:b2].count('m') for a, b2 in zip(ks, ks[1:]))): lab = [min((t for t in prev if t[0] == 'm'), key=lambda t: abs((t[2][0] + t[2][2]) / 2 - (b[0] + b[2]) / 2))]; use = 0
                    elif after:
                        for t in r[i + 1:ks[q + 1] if q + 1 < len(ks) else None]:
                            if t[0] != 'm' or lab and t[2][0] - lab[-1][2][2] > 26: break
                            lab.append(t)
                        use = 1
                    else:
                        for t in reversed(r[ks[q - 1] + 1 if q else 0:i]):
                            if t[0] != 'm' or lab and lab[0][2][0] - t[2][2] > 26 or t[1] in '•►☑': break
                            lab.insert(0, t)
                        use = 1
                    ix = s.add(dict(k='tap', h=fr(grow(uni([b] + ([t[2] for t in lab] if use else [])), 2)), m=fr(grow(b, -1)), s=join(lab), v=-1 if 'k?' in ov else int(r[i][1] in good), x=1)); cs[r[i][1]] = ix; s.map[id(r[i])] = ix
                    if use:
                        for t in lab: s.map[id(t)] = -1
            elif any(t[0] == 'm' for t in r): prev = r
        for g in good:
            if g not in cs: err.append(f'{s.tag} : pas de case {g}')
        """mots à toucher"""
        T = next((k for k in ov if k[0] == 't'), None)
        if T: s.taps(T, ov[T])

        s.blocks()
        """réponses des champs"""
        A = [a.strip() for a in ov.get('w', '').split(';')] if ov.get('w', '').strip() else []; F = [f for f in s.fields if s.items[s.fi[f['i']]]['k'] == 'in'] if s.fields else []
        p = 0
        for a in A:
            m = re.match(r'(\d+)=(.*)$', a)
            if m:
                q = [i for i, f in enumerate(F) if f['i'] == int(m[1])]
                if not q: err.append(f'{s.tag} : pas de champ {m[1]}'); continue
                p = q[0]; a = m[2]
            if p >= len(F): err.append(f'{s.tag} : trop de réponses ({len(A)} pour {len(F)} champs)'); break
            it = s.items[s.fi[F[p]['i']]]; p += 1
            if a in ('!', '!!'): it['k'] = 'no'; it.update({'q': 1} if a == '!!' else {}); continue
            if a in ('_', ''): continue
            if a[0] == '~': it['e'] = a[1:].strip()
            elif a[0] == '^': it['ok'] = [s.phrase(F[p - 1], a[1:].strip()), a[1:].strip()]
            elif a[0] == '*': it['ok'] = [a[1:].strip()]; it['cs'] = 1
            else:
                if a[0] == '&': it['u'] = 1; a = a[1:]
                it['ok'] = [x.strip() for x in re.split(r'(?<!\d)/|/(?!\d)', a)]
        if A != ['_'] and A and not re.match(r'\d+=', A[0]) and p < len(F) and not any('=' in a for a in A): err.append(f'{s.tag} : {p} réponses pour {len(F)} champs')
        if not s.items: err.append(f'{s.tag} : rien à faire')
    def phrase(s, f, v):
        """phrase du dessus, le verbe entre parenthèses remplacé par v"""
        i = next(i for i, r in enumerate(s.body) if any(t[0] == 'f' and t[1] is f for t in r)); w = [t for t in s.body[i][:next(j for j, t in enumerate(s.body[i]) if t[0] == 'f' and t[1] is f)] if t[0] == 'm']
        while i and '(' not in join(w): i -= 1; w = [t for t in s.body[i] if t[0] == 'm'] + w
        t = re.sub(r'^([•►o-]|[a-z0-9]+\s*[-.)]+)\s*', '', join(w)); u = re.sub(r'\s*\([^)]*\)\s*', f' {v} ', t).strip()
        if '(' not in t: err.append(f'{s.tag} : pas de verbe entre parenthèses pour « {v} »')
        u = re.sub(r"'\s+", "'", re.sub(r'\s+([.,-])', r'\1', u)); return u[0].upper() + u[1:]
    def taps(s, T, spec):
        """mots, morceaux ou phrases à toucher"""
        modes = [MARK[c] for c in re.sub('[PLSBO(]', '', T[1:])]; unit = T[-1] if T[-1] in 'PLSBO(' else 'M'; s.o['m'] = modes
        spec = spec.strip(); rg = None; m = re.match(r'@(\d+)-(\d+)\s*(.*)$', spec)
        if m: rg = (int(m[1]), int(m[2])); spec = m[3]
        good = [[g.strip() for g in q.split(';') if g.strip()] for q in spec.split('|')]; free = spec == '?'; cache = [norm(g[1:].replace('_', ' ')) for q in good for g in q if g[0] == '!']; good = [[g for g in q if g[0] != '!'] for q in good]
        rows = [(n, r) for n, r in s.nums() if (rg[0] <= n <= rg[1] if rg else 1)]; found = set(); seen = {}
        for _, r in rows:
            for t in r:
                if t[0] == 'm' and cache and norm(t[1]) in cache: s.map[id(t)] = -1
        if unit == '(':
            for _, r in rows:
                o = []
                for t in r:
                    p = [x for x in re.split(r'(-)', t[1]) if x] if t[0] == 'm' and len(t[1]) > 1 else []; k = 0
                    if len(p) < 2: o.append(t); continue
                    for x in p: n = len(t[1]); b = t[2]; o.append(('m', x, [b[0] + (b[2] - b[0]) * k / n, b[1], b[0] + (b[2] - b[0]) * (k + len(x)) / n, b[3]], *t[3:6], k > 0)); k += len(x)
                r[:] = o
        def mk(l, v, txt=None):
            bs = {}
            for t in l: bs.setdefault(round((t[2][1] + t[2][3]) / 14), []).append(t[2])
            rs = []
            for b in sorted((t[2] for t in l), key=lambda b: (b[3], b[0])):
                if rs and abs(rs[-1][3] - b[3]) < 6: rs[-1] = uni([rs[-1], b])
                else: rs.append(list(b))
            u = uni(rs); ix = s.add(dict(k='tap', h=fr(grow(u, 3, 1)), s=txt or join(l), v=-1 if free else v, **(dict(r=[fr(grow(b, 3, 1)) for b in rs]) if len(rs) > 1 else {}), m=fr(grow(u, 3, 1))))
            for i, t in enumerate(l): s.map[id(t)] = ix if i == 0 else -1
        def cls(txt):
            hit = 0
            for c, g in enumerate(good):
                for x in g:
                    y, _, q = x.partition('#')
                    if norm(y.replace('_', ' ')) == norm(txt):
                        k = norm(txt); seen[k] = seen.get(k, 0) + (not hit)
                        if q and seen[k] != int(q): hit = hit or -1; continue
                        found.add(x); return c + 1
            return 0
        if unit == 'O':
            k = 0; G = {int(y) for g in good for x in g for y in x.split()}
            for _, l in s.paras(rows):
                p = []
                for t in l:
                    if t[0] == 'm' and re.match(r'^[a-h]\s?[-–).]', t[1]): p.append([t])
                    elif p and t[0] == 'm': p[-1].append(t)
                for q in p:
                    k += 1; q = q[1:] if re.fullmatch(r'[a-h]\s?[-–).]+', q[0][1]) else q
                    if q: mk(q, int(k in G))
            if G and max(G) > k: err.append(f'{s.tag} : {k} propositions seulement')
            return
        if unit in 'LS':
            G = {x: c + 1 for c, g in enumerate(good) for y in g for x in y.split() if x[0] != '!'} if not free else {}; non = {x[1:] for x in spec.split() if x[0] == '!'}; ps = []
            for n0, l in s.paras(rows):
                p = [[]]
                for i, t in enumerate(l):
                    if p[-1] and (s.wide([p[-1][-1], t]) or unit == 'S' and re.search(r'[.!?]$', p[-1][-1][1] if p[-1][-1][0] == 'm' else '') and not re.fullmatch(r'[.!?»)]+', str(t[1]))): p.append([])
                    p[-1].append(t)
                ps += [(str(n0) + 'abcdefghijkl'[i].replace('a', ''), q) for i, q in enumerate(p)]
            for n0, l in ps:
                l = [t for t in l if t[0] == 'm' and id(t) not in s.map]
                while l and re.fullmatch(r'[•►☑■o-]|(\d+|[a-zA-Z])\s*[-.)°]+|[-.)°]', l[0][1]): l = l[1:]
                if l and re.search(r'\w', join(l)) and n0 not in non: mk(l, G.get(n0, 0))
            for g in G:
                if g not in [n for n, _ in ps]: err.append(f'{s.tag} : pas de phrase {g} parmi {" ".join(n for n, _ in ps)}')
            return
        if unit in 'PB(':
            sb = [b for b in s.P.petit if b[2] - b[0] < 190 and b[3] - b[1] < 42] if unit == 'B' else []; dans = lambda t: any(b[0] - 1 < (t[2][0] + t[2][2]) / 2 < b[2] + 1 and b[1] < mid(t[2]) < b[3] for b in sb)
            for n0, l in s.paras(rows):
                cur = []; ins = unit in 'PB'
                def fl():
                    while cur and re.fullmatch(r'(\d+|[a-zA-Z])\s*[-.)°]+', cur[0][1]): cur.pop(0)
                    if cur: mk(list(cur), cls(join(cur)))
                    cur.clear()
                px = None
                for t in l:
                    if t[0] != 'm' or id(t) in s.map: fl(); px = None; continue
                    if px and (t[2][0] - px[2] > 26): fl()
                    px = t[2]
                    if t[1] == '(' and unit == '(': fl(); ins = True; continue
                    if t[1] == ')' and unit == '(': fl(); ins = False; continue
                    if unit == 'B' and not dans(t): fl(); continue
                    if re.fullmatch(r'[-–/;,•►|()■o]|\W', t[1]): fl(); continue
                    if ins:
                        cur.append(t)
                        if t[1][-1] in ',;': fl()
                fl()
        else:
            toks = [t for _, r in rows for t in r if t[0] == 'm' and id(t) not in s.map]; W = [norm(t[1]) for t in toks]; i = 0
            G = [(x, c + 1, norm(x.replace('_', ' ').split('#')[0]).split(), int(x.split('#')[1]) if '#' in x else 0) for c, g in enumerate(good) for x in g]; G.sort(key=lambda g: -len(g[2])); cnt = {}
            while i < len(toks):
                hit = None
                for x, c, w, n in G:
                    j = i; k = 0
                    while j < len(toks) and k < len(w):
                        q = W[j].split()
                        if not q:
                            if k: j += 1; continue
                            break
                        if q != w[k:k + len(q)]: break
                        k += len(q); j += 1
                    if k == len(w) and W[i]:
                        cnt.setdefault(tuple(w), set()).add(i)
                        if n and len(cnt[tuple(w)]) != n: continue
                        hit = (x, c, j); break
                if hit: found.add(hit[0]); mk(toks[i:hit[2]], hit[1]); i = hit[2]; continue
                if re.search(r'\w', toks[i][1]) and not re.fullmatch(r'(\d+|[a-zA-Z])[-.)°]+|o', toks[i][1]): mk([toks[i]], 0)
                i += 1
        if not free:
            for g in good:
                for x in g:
                    if x not in found: err.append(f'{s.tag} : « {x} » introuvable')
    def paras(s, rows):
        """rangées regroupées en phrases : (première rangée, éléments)"""
        out = []; px = None
        for n, r in rows:
            b = stretch(r); w0 = r[0][1] + (r[1][1] if len(r) > 1 and r[1][0] == 'm' and (len(r[1]) > 6 and r[1][6] or re.fullmatch(r'\d+|[a-zA-Z]', r[0][1]) and re.fullmatch(r'[-.)°]+', r[1][1])) else '') if r[0][0] == 'm' else ''; new = True
            if out and px and px[2] > 520 and not getattr(r, 'puce', 0) and r[0][0] in 'mf' and b[1] - px[1] < 27 and not re.match(r'^([•►☑■–-]$|[•►☑■]|\d+\s*[-.)°]|[a-zA-Z]\s*[-.)]|o$|-)', w0) and s.star(r) == s.star(out[-1][1]) and not s.wide(r) and not s.wide(out[-1][1]) and b[0] < 130: new = False
            if new and out and w0[:1] == '-' and join([t for t in out[-1][1] if t[0] == 'm']).count('(') > join([t for t in out[-1][1] if t[0] == 'm']).count(')'): new = False
            if new: out.append([n, list(r)])
            else: out[-1][1] += r
            px = b
        return out
    def wide(s, r):
        """rangée en colonnes"""
        bs = [box(t) for t in r]; return any(b[0] - a[2] > 26 for a, b in zip(bs, bs[1:]) if b[1] < a[3] and b[3] > a[1])
    def toks(s, l):
        """suite de mots et d'items pour l'écran"""
        out = []; 
        def put(x):
            if isinstance(x, str) and out and isinstance(out[-1], str): out[-1] += x
            else: out.append(x)
        while l and l[0][0] == 'm' and l[0][1] in '•►o■▪': l = l[1:]
        m = [t for t in l if t[0] == 'm' and re.search(r'\w', t[1])]; gras = s.star(l) or all(t[3] for t in m) and len(m) != 1
        for i, t in enumerate(l):
            sp = '' if not out or len(t) > 6 and t[6] else ' '
            if t[0] == 'o': continue
            if t[0] == 'f': put(sp) if sp and out else 0; put(s.field(t[1])); continue
            ix = s.map.get(id(t))
            if ix == -1: continue
            if ix is not None: put(sp) if sp else 0; put(ix); continue
            g = deco(s.P, t); g = '' if g == 'b' and gras else g
            put(sp + ('\2\3\4'['bus'.index(g)] + t[1] + '\5' if g else t[1]))
        return [re.sub('\5( ?)\2', r'\1', re.sub('\5( ?)\3', r'\1', re.sub('\5( ?)\4', r'\1', x))) if isinstance(x, str) else x for x in out if x != '']
    def segs(s, r):
        out = [[]]
        for t in r:
            if out[-1] and box(t)[0] - max(box(q)[2] for q in out[-1]) > 26: out.append([])
            out[-1].append(t)
        return out
    def colle(s):
        """phrases coupées en fin de rangée"""
        B = []
        for b in s.o['B']:
            t = b[1][0] if b[0] == 'p' and len(b[1]) == 1 and isinstance(b[1][0], str) else None
            if t and B and B[-1][0] == 'p' and re.match(r'[a-zà-ÿ]', t): B[-1] = ['p', [B[-1][1][0].rstrip() + ' ' + t]]
            else: B.append(b)
        s.o['B'] = B
    def blocks(s):
        B = []; rows = s.nums(); s.o['B'] = B; im = list(s.im); ov = s.ov
        if 'o' in ov:
            """réponses posées sur l'image"""
            r0 = ov['o'].split('-') if ov['o'] else None; inn = [(n, r) for n, r in rows if not r0 or int(r0[0]) <= n <= int(r0[1])]; fs = [t[1] for _, r in inn for t in r if t[0] == 'f']; tp = [t for _, r in inn for t in r if id(t) in s.map]
            ix = [s.field(f) for f in fs] + [s.map[id(t)] for t in tp if s.map[id(t)] >= 0]; nx = [r for n, r in rows if n > inn[-1][0]]
            y0 = min(stretch(r)[1] for _, r in inn) - 5; y1 = max([stretch(r)[3] for _, r in inn] + [i[3] for i in im if not nx or mid(i) < stretch(nx[0])[1]]) + 5; q = [i for i in im if y0 - 60 < mid(i) < y1]; y0 = min([y0] + [i[1] - 2 for i in q]); im = [i for i in im if i not in q]
            xb = uni([stretch(r) for _, r in inn] + q); rows = [x for x in rows if x not in inn]; B0 = ['o', fr([max(60, xb[0] - 12), y0 - 6, min(577, xb[2] + 12), y1 + 4]), ix]; s.after = inn[-1][0]
        else: B0 = None; s.after = 0
        """rangées d'images avec leur réponse dessous"""
        tiles = {}
        used = set()
        if im and 'i' not in ov:
            ys = []
            for b in sorted(im, key=lambda b: mid(b)):
                if ys and min(b[3], max(q[3] for q in ys[-1])) - max(b[1], min(q[1] for q in ys[-1])) > .35 * min(b[3] - b[1], ys[-1][0][3] - ys[-1][0][1]): ys[-1].append(b)
                else: ys.append([b])
            for g in ys:
                g.sort(key=lambda b: b[0])
                if len(g) < 2: continue
                y1 = max(b[3] for b in g); y0 = min(b[1] for b in g); nb = [n for n, r in rows if y1 - 14 < mid(stretch(r)) < y1 + 48 and n not in used and not s.star(r)]
                lim = min([min(b[1] for b in h) for h in ys if min(b[1] for b in h) > y1 - 10] or [9e9]); nb = [n for n in nb if mid(stretch(dict(rows)[n])) < lim]
                if not nb: continue
                cx = [(b[0] + b[2]) / 2 for b in g]; tl = [[] for _ in g]
                for n in nb:
                    for sg in s.segs(dict(rows)[n]):
                        x = (stretch(sg)[0] + stretch(sg)[2]) / 2; tl[min(range(len(g)), key=lambda i: abs(cx[i] - x))].append(sg)
                if sum(bool(t) for t in tl) < 2 or max(len(t) for t in tl) > 3: continue
                used |= set(nb); tiles[nb[0]] = (g, tl); im = [b for b in im if b not in g]
        """tableaux : rangées avec au moins deux cellules vides"""
        cells = lambda r: [t for t in r if t[0] == 'f' and t[1]['k'] == 'v']; tab = {}; i = 0; rl = [x for x in rows if x[0] not in used]
        while i < len(rl):
            if len(cells(rl[i][1])) >= 1 and (len(cells(rl[i][1])) > 1 or len(s.segs(rl[i][1])) > 1 or i + 1 < len(rl) and cells(rl[i + 1][1])):
                j = i
                while j + 1 < len(rl) and (cells(rl[j + 1][1]) or j + 2 < len(rl) and cells(rl[j + 2][1]) and not s.star(rl[j + 1][1]) and stretch(rl[j + 1][1])[1] - stretch(rl[j][1])[3] < 25): j += 1
                xs = []
                for _, r in rl[i:j + 1]:
                    for t in cells(r):
                        x = t[1]['l'][0][0]
                        if not any(abs(x - y) < 8 for y in xs): xs.append(x)
                xs.sort(); h = i
                while h > 0 and (len(s.segs(rl[h - 1][1])) > 1 or len(rl[h - 1][1]) < 4 and i - h < 2 and stretch(rl[h - 1][1])[0] > 100) and not cells(rl[h - 1][1]) and stretch(rl[h][1])[1] - stretch(rl[h - 1][1])[3] < 26 and i - h < 3 and not any(t[0] != 'm' for t in rl[h - 1][1]): h -= 1
                left = min(stretch(r)[0] for _, r in rl[h:j + 1]); 
                if left < xs[0] - 12: xs.insert(0, left - 1)
                rs = []; hd = []
                for q in range(h, j + 1):
                    cl = [[] for _ in xs]
                    for t in rl[q][1]:
                        b = box(t); x = b[0] + 3 if t[0] == 'f' else (b[0] + b[2]) / 2; cl[max([k for k, y in enumerate(xs) if y <= x + 2] or [0])].append(t)
                    if q < i:
                        if hd: hd = [a + b for a, b in zip(hd, cl)]
                        else: hd = cl
                    elif not cells(rl[q][1]) and rs: rs[-1] = [a + b for a, b in zip(rs[-1], cl)]
                    else: rs.append(cl)
                if 'x' in ov or 'x?' in ov:
                    for r in rs:
                        for k, c in enumerate(r):
                            for t in c:
                                if t[0] == 'f' and hd and s.items[s.fi[t[1]['i']]]['k'] == 'tap': s.items[s.fi[t[1]['i']]]['s'] = join([q for q in hd[k] if q[0] == 'm'])
                tab[rl[h][0]] = ['t', [s.toks(c) for c in hd] if hd else 0, [[s.toks(c) for c in r] for r in rs]]
                for q in range(h, j + 1): used.add(rl[q][0])
                i = j + 1
            else: i += 1
        pl = []; run = []
        def fl():
            for n, l in s.paras(run): pl.append((n, l))
            run.clear()
        for n, r in rows:
            if n in used: fl(); 
            if n in tiles or n in tab: pl.append((n, None))
            if n not in used: run.append((n, r))
        fl(); where = []
        for n, l in pl:
            if B0 and n > s.after: B.append(B0); where.append(None); B0 = None
            if n in tiles:
                g, tl = tiles[n]; B.append(['g', [[fr(grow(b, 1)), [s.toks(q) for q in t]] for b, t in zip(g, tl)]]); where.append(None); continue
            if n in tab: B.append(tab[n]); where.append(None); continue
            y = [stretch([t]) for t in l]; y = (min(b[1] for b in y), max(b[3] for b in y)); st = s.star(l)
            if s.wide(l) and len(l) < 60:
                sg = [s.toks(q) for q in s.segs(l)]; sg = [q for q in sg if q]
                for k in range(len(sg) - 1, 0, -1):   # « Ville      : ….. » : les deux points restent avec le mot
                    if isinstance(sg[k][0], str) and sg[k][0].startswith(':') and isinstance(sg[k - 1][-1], str): sg[k - 1:k + 1] = [sg[k - 1][:-1] + [sg[k - 1][-1].rstrip() + ' ' + sg[k][0]] + sg[k][1:]]
                if len(sg) > 1: B.append(['r', sg]); where.append(y); continue
            q = s.toks(l)
            if q: B.append(['h' if st else 'p', q]); where.append(y)
        if B0: B.append(B0); where.append(None)
        """images seules : près de la phrase voisine"""
        for b in sorted(im, key=mid):
            c = [(max(0, y[0] - mid(b), mid(b) - y[1]), i) for i, y in enumerate(where) if y]; d = min(c, default=(99, 0))
            if d[0] < 40 and b[2] - b[0] < 300 and B[d[1]][0] in 'pr': B[d[1]] = ['s', fr(grow(b, 1)), B[d[1]]]
            elif d[0] < 40 and B[d[1]][0] == 's' and b[2] - b[0] < 300: B[d[1]] = ['s', fr(grow(b, 1)), B[d[1]]]
            else: k = min([i for i, y in enumerate(where) if y and y[0] > mid(b)] or [len(B)]); B.insert(k, ['i', fr(grow(b, 1))]); where.insert(k, None)
        """texte à côté d'un champ, pour les lecteurs d'écran et le film"""
        def walk(b):
            for q in b if isinstance(b, list) else []:
                if isinstance(q, list):
                    if q and any(isinstance(x, str) for x in q) or any(type(x) is int for x in q):
                        t = re.sub('[\2-\5]', '', ''.join(x if isinstance(x, str) else '…' for x in q if not isinstance(x, list)))
                        for x in q:
                            if type(x) is int and 0 <= x < len(s.items) and s.items[x]['k'] == 'in' and re.search(r'\w', t): s.items[x]['s'] = t[:120]
                    walk(q)
        walk(B)
    def link(s, spec):
        z = [60, s.top, 577, s.lim]; body = [t for r in s.body for t in r if t[0] == 'm']; x0, x1 = map(float, s.ov['X'].split()) if 'X' in s.ov else (0, 999); D = [b for b in s.P.pts if 'j' not in s.ov and s.top + 6 < mid(b) < s.lim + 4 and x0 < b[0] < x1]; xs = []
        for d in sorted(D, key=lambda d: d[0]):
            if xs and d[0] - xs[-1][-1][0] < 14: xs[-1].append(d)
            else: xs.append([d])
        parts = [p.split() for p in spec.split('|')]; na = len(parts[0]); xs = [x for x in xs if len(x) > 1]; nc = len(parts) + 1
        bul = len(xs) > 2 * (nc - 1) and len(xs) % 2
        if bul: xs = xs[1:]
        if len(xs) < 2 * (nc - 1):
            """pas de points imprimés : deux colonnes de texte"""
            nu = [[t for t in r if not re.fullmatch('[•►■▪]', str(t[1]))] for r in s.body]; sg = [q for r in nu if r for q in s.segs(r)]; x0 = [stretch(q)[0] for q in sg]; cl = []
            for q in sorted(sg, key=lambda q: stretch(q)[0]):
                if cl and stretch(q)[0] - min(stretch(p)[0] for p in cl[-1]) < 40: cl[-1].append(q)
                else: cl.append([q])
            if len(cl) != nc: err.append(f'{s.tag} : {len(cl)} colonnes à relier, {len(xs)} rangs de points'); return
            C = [[(stretch(q), join(q)) for q in sorted(c, key=lambda q: stretch(q)[1])] for c in cl]
        else:
            xs = xs[:2 * (nc - 1)]; C = []
            for k in range(nc):
                l, r = (xs[2 * k - 1] if k else None), (xs[2 * k] if k < nc - 1 else None); ref = sorted(l or r, key=mid); a = max(q[2] for q in l) if l else 60; b = min(q[0] for q in r) if r else 577; c = [[] for _ in ref]; ys = [mid(q) for q in ref]
                for t in body:
                    if a - 1 < (t[2][0] + t[2][2]) / 2 < b + 1 and not re.fullmatch('[•►■]', t[1]): c[min(range(len(ys)), key=lambda i: abs(ys[i] - mid(t[2])))].append(t)
                out = []
                for i, q in enumerate(c):
                    q.sort(key=lambda t: (round(t[2][3] / 7), t[2][0])); pic = [b2 for b2 in s.im if a - 6 < (b2[0] + b2[2]) / 2 < b + 6 and min(range(len(ys)), key=lambda j: abs(ys[j] - mid(b2))) == i]
                    if not q and not pic: err.append(f'{s.tag} : rien à côté du point {i + 1}, colonne {k + 1}'); q = []; out.append(([a, ys[i] - 8, a + 9, ys[i] + 8], '?')); continue
                    out.append((uni([t[2] for t in q] + pic), join(q), bool(pic)))
                C.append(out)
        res = []
        for k, p in enumerate(parts):
            A, Bb = C[k], C[k + 1]; it = []
            if len(p) != len(A): err.append(f'{s.tag} : {len(A)} éléments à gauche, {len(p)} réponses')
            n = len(A)
            for i, q in enumerate(A[:len(p)]):
                b = q[0]; to = [n + int(x) - 1 for x in p[i].split(',') if x != '0']
                if any(x >= n + len(Bb) for x in to): err.append(f'{s.tag} : réponse trop grande')
                it.append(dict(k='A', h=fr(grow(b, 3, 2)), s=re.sub(r'^[.,;]\s+', '', NUM.sub('', q[1])) or q[1] or 'dessin', d=U([b[2] + 6, mid(b)]) if len(xs) < 2 * k + 2 or len(xs[2 * k]) != len(A) else U([(sorted(xs[2 * k], key=mid)[i][0] + sorted(xs[2 * k], key=mid)[i][2]) / 2, mid(sorted(xs[2 * k], key=mid)[i])]), to=to, **({} if len(q) > 2 and q[2] else dict(tx=1))))
            for i, q in enumerate(Bb):
                b = q[0]; it.append(dict(k='B', h=fr(grow(b, 3, 2)), s=re.sub(r'^[.,;]\s+', '', NUM.sub('', q[1])) or q[1] or 'dessin', d=U([b[0] - 6, mid(b)]) if len(xs) < 2 * k + 2 or len(xs[2 * k + 1]) != len(Bb) else U([(sorted(xs[2 * k + 1], key=mid)[i][0] + sorted(xs[2 * k + 1], key=mid)[i][2]) / 2, mid(sorted(xs[2 * k + 1], key=mid)[i])]), **({} if len(q) > 2 and q[2] or 'lc' in s.ov else dict(tx=1))))
            al = [x for q in it for x in q.get('to', [])]; res.append(dict(c=s.c, kind='link', cols=1, zone=s.o['zone'], items=it, **({'multi': 1} if len(al) > len(set(al)) else {})))
        s.more = res
    def find(s, spec):
        rs = [r for r in ([t for t in r if t[0] == 'm' and len(t[1]) == 1] for r in s.body) if len(r) > 4]; L = [len(r) for r in rs]; n = max(L, key=L.count); rs = [r for r in rs if len(r) == n]
        if len({len(r) for r in rs}) > 1: err.append(f'{s.tag} : grille')
        c = [sum((r[j][2][0] + r[j][2][2]) / 2 for r in rs) / len(rs) for j in range(n)]; w = (c[-1] - c[0]) / (n - 1); y = [mid(r[0][2]) for r in rs]; h = (y[-1] - y[0]) / (len(rs) - 1); T = [''.join(t[1] for t in r) for r in rs]; ws = [x.strip() for x in spec.split(';')]
        for x in ws:
            if not any(x.lower() in t.lower() for t in T): err.append(f'{s.tag} : « {x} » absent de la grille')
        b = fr([c[0] - w / 2, y[0] - h / 2, c[-1] + w / 2, y[-1] + h / 2]); s.o.update(kind='find', R=b, zone=b, cols=n, rowsTxt=T, find=ws)
    def sort(s, spec):
        cs = [t[1]['l'][0] for r in s.body for t in r if t[0] == 'f' and t[1]['k'] == 'v'] or [[l[0], l[1] - 14, l[2], l[1] + 2] for f in s.fields for l in f['l']]; X = []
        for b in sorted(cs, key=lambda b: b[0]):
            if X and abs(X[-1][0][0] - b[0]) < 12: X[-1].append(b)
            else: X.append([b])
        G = [[w.strip() for w in p.split(';') if w.strip()] for p in spec.split('|')]
        if len(X) != len(G): err.append(f'{s.tag} : {len(X)} colonnes, {len(G)} listes'); return
        T = [uni(x) for x in X]; y = min(t[1] for t in T); hd = [t for r in s.body for t in r if t[0] == 'm' and y - 46 < mid(t[2]) < y + 2]; its = {}; toks = [t for r in s.body for t in r if t[0] == 'm' and mid(t[2]) < y or 0] + [t for r in s.body for t in r if t[0] == 'm' and mid(t[2]) > max(q[3] for q in T)]
        W = [norm(t[1]) for t in toks]
        H = [join([t for t in hd if x[0] - 4 < (t[2][0] + t[2][2]) / 2 < x[2] + 4]) for x in T]; hm = s.ov.get('g')
        for c, g in enumerate(G):
            for w in g:
                q = norm(w).split(); f = None
                if w not in its:
                    for i in range(len(toks)):
                        j = i; k = 0
                        while j < len(toks) and k < len(q):
                            a = W[j].split()
                            if not a:
                                if k: j += 1; continue
                                break
                            if a != q[k:k + len(a)]: break
                            k += len(a); j += 1
                        if k == len(q): f = toks[i:j]; break
                    if not f: err.append(f'{s.tag} : « {w} » introuvable'); continue
                    its[w] = dict(k='word', h=fr(grow(uni([t[2] for t in f]), 2, 1)), s=w, to=[], o=(f[0][2][3] // 6, f[0][2][0]))
                its[w]['to'].append(c)
        it = sorted(its.values(), key=lambda i: i.pop('o')); s.items = it
        s.o.update(kind='sort', cols=[h.strip() or f'Colonne {i + 1}' for i, h in enumerate(H if not hm else hm.split(';'))], T=[fr(t) for t in T])
    def out(s):
        if hasattr(s, 'more'): return s.more
        return [dict(c=s.c, **s.o, items=s.items)]

def corrige(lv):
    h, P = {}, {}; cur = None
    for l in open(f'{R}/outils/cahier/{lv}.txt', encoding='utf8'):
        l = l.rstrip('\n').replace('§F', 'figuré/sens figuré/au sens figuré/SF').replace('§P', 'propre/sens propre/au sens propre/SP').replace('§T', 'CC de temps/temps/CCT').replace('§L', 'CC de lieu/lieu/CCL').replace('§M', 'CC de manière/manière/CCM').replace('§d', 'déclarative/phrase déclarative/déclaratif').replace('§i', 'interrogative/phrase interrogative/interrogatif').replace('§e', 'exclamative/phrase exclamative/exclamatif').replace('§p', 'impérative/phrase impérative/injonctive/phrase injonctive/impératif/injonctif').replace('§1', '1er/1er groupe/1').replace('§2', '2e/2ème/2nd/2e groupe/2ème groupe/2').replace('§3', '3e/3ème/3e groupe/3ème groupe/3')
        if not l.strip() or l.startswith('//'): continue
        if l[0] == '=': m = re.match(r'=(\d+)\s*(.*)', l); cur = P.setdefault(int(m[1]), dict(t=m[2], ex=[], fix=[])); continue
        if cur is None: k, v = l.split('=', 1); h[k.strip()] = v.strip(); continue
        if l[0] == '!': m = re.match(r'!\s*(\d+)\s+(.*?)\s*=>\s*(.*)', l); cur['fix'].append((int(m[1]), m[2], m[3])); continue
        m = re.match(r'(\d+)(?:\+(\d+))?\s+(.*)', l)
        if not m: sys.exit(f'{lv} : ligne « {l} » ?')
        cur['ex'].append((int(m[1]), m[2] and int(m[2]), m[3]))
    return h, P
def mots(t, b, z):
    """texte corrigé remis dans la page, mot par mot"""
    o = []; k = 0
    for w in t.split(' ') if t.strip() else []: o.append(('m', w, [b[0] + (b[2] - b[0]) * k / len(t), b[1], b[0] + (b[2] - b[0]) * (k + len(w)) / len(t), b[3]], *z)); k += len(w) + 1
    return o
def titre(doc, n):
    c = [c for c in doc.pages[n - 1].chars if 44 < c['top'] < 80 and 150 < c['x0'] < 357]; c.sort(key=lambda c: c['x0']); return re.sub(r'\s+', ' ', ''.join(c['text'] for c in c)).strip()
if __name__ == '__main__':
    lv, pdf = sys.argv[1:3]; only = {int(a) for a in sys.argv[3:] if a.isdigit()}; doc = pdfplumber.open(pdf); h, C = corrige(lv); out = []; ti = ''
    for n in sorted(C):
        t = titre(doc, n); t = re.sub(r'^Unité\s*\d\s*', '', t).strip(' :'); ti = C[n]['t'] or (t if 4 < len(t) < 40 and re.search('[a-z]{3}', t) else ti)
        if only and n not in only: continue
        P = Page(doc, n)
        for r in P.rows:   # « maî tre » : mot coupé après î
            for i in range(len(r) - 1, 0, -1):
                a, b = r[i - 1], r[i]
                if a[0] == b[0] == 'm' and re.search('[îï]$', a[1]) and re.match('[a-zà-ÿ]', b[1]) and b[2][0] - a[2][2] < 9: r[i - 1:i + 1] = [('m', a[1] + b[1], uni([a[2], b[2]]), *a[3:])]
        for r, a, b in C[n]['fix']:
            ok = 0
            if a == '+': P.rows[r - 1] = sorted(P.rows[r - 1] + P.rows[r], key=lambda t: box(t)[0]); P.rows[r] = []; continue
            if a == '|': q = [t for t in P.rows[r] if t[0] == 'm']; u = uni([t[2] for t in q]); c = b.split('|'); L = (577 - 60) / len(c); P.rows[r] = [m for i, x in enumerate(c) for m in mots(x.strip(), [64 + L * i, u[1], min(64 + L * i + 5 * len(x.strip()), 34 + L * (i + 1)), u[3]], q[-1][3:])]; continue
            if a == '*': q = [t for t in P.rows[r] if t[0] == 'm']; P.rows[r] = sorted(mots(b, uni([t[2] for t in q]), q[-1][3:]) + [t for t in P.rows[r] if t[0] != 'm'], key=lambda t: box(t)[0]); continue
            for i, x in enumerate(P.rows[r]):
                if x[0] == 'm' and a in x[1]: P.rows[r][i:i + 1] = mots(x[1].replace(a, b), x[2], x[3:]); ok = 1; break
            if not ok: err.append(f'p{n} : correction « {a} » introuvable')
        cut(P.rows); ex = C[n]['ex']; pg = dict(n=n, t=ti, ex=[])
        for i, (a, c0, sp) in enumerate(ex):
            if sp.strip() == '.': continue
            z = next((x[0] for x in ex[i + 1:] if x[0] > a), len(P.rows)); e = None
            if a >= len(P.rows) or z <= a: err.append(f'p{n} : rangée {a} ?'); continue
            pg['ex'] += Ex(P, a, z, c0, sp, f'p{n} r{a}').out()
        d = [c for c in doc.pages[n - 1].chars if c['top'] < 76 and c['text'] == ':' and c['x0'] > 380]
        if d: pg['date'] = [round((d[0]['x1'] + 5) / K, 1), round((d[0]['bottom'] - 3) / K, 1)]
        out.append(pg)
    print(lv, len(err), 'problèmes'); print('\n'.join(err))
    us = [re.match(r'(\d) (.*?) (\d+)-(\d+)$', u.strip()) for u in h['unites'].split(' ; ')]; vx = f'{R}/media/ui/cahier-voix/liste.json'; vx = json.load(open(vx)) if os.path.exists(vx) else {}
    for g in out:
        for e in g['ex']:
            B = e.get('B') or []; e['c'] = re.sub(r'\b(\d+) (er|ère)\b', r'\1\2', re.sub(r'\b(\d+) ème\b', r'\1e', e['c'])).strip()
            e['c'] = re.sub(r'(?<=[a-z])- (?=(le|la|les|moi|toi|en|y)\b)', '-', e['c'])
            m = re.match(r'(\d)\w* jet$', e['c'])
            if m: e['c'] = ['J’écris mon premier jet.', 'J’écris mon deuxième jet : je corrige et je recopie au propre.'][m[1] == '2']
            if re.match(r'Consigne :?$', e['c'] + ' ') or e['c'] == 'Consigne :':
                if B and B[0][0] == 'p' and isinstance(B[0][1][0], str): e['c'] = B[0][1].pop(0).replace('ali- ments', 'aliments').strip(); B[:1] = [B[0]] if B[0][1] else []
            B[:] = [b for b in B if not (b[0] == 'p' and [str(x).strip(' .') for x in b[1]] == ['Je m’évalue'])]
            while len(B) > 1 and B[-1][0] in 'ph' and len(B[-1][1]) == 1 and isinstance(B[-1][1][0], str) and re.match(r'(Exercice \d|Dans ma tête|Dans le texte|Je m’applique)\W*$', B[-1][1][0].strip()): B.pop()
            for b in B:
                if b[0] == 'p' and len(b[1]) > 1 and isinstance(b[1][0], str) and b[1][0].strip() == 'Vrai Faux': b[1].pop(0)
            for i, b in enumerate(e.get('B') or []):
                im = []; c = b
                while c[0] == 's': im.append(c[1]); c = c[2]
                if len(im) > 1: e['B'][i:i + 1] = [['g', [[r, []] for r in sorted(im, key=lambda r: (round(r[1] / 60), r[0]))]], c]
    tx = {e['c'] for p in out for e in p['ex']} | {i['s'] for p in out for e in p['ex'] for i in e['items'] if i.get('s')} | set(vx.get('*', []))
    d = dict(nom=h['nom'], dv='ui/cahier-voix/', unites=[dict(n=int(u[1]), t=u[2], de=int(u[3]), a=int(u[4])) for u in us], autocollants=[], voix={t: v for t, v in vx.items() if t in tx}, pages=out)
    f = f'{R}/data/cahiers/{lv}.json' if not only else '/tmp/a/essai.json'; json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); print(f, len(out), 'pages', sum(len(p['ex']) for p in out), 'exercices', os.path.getsize(f) // 1000, 'Ko')
    if '--pages' in sys.argv:
        from PIL import Image
        from concurrent.futures import ThreadPoolExecutor
        m = f'{R}/media/{lv[:-2]}/cahier-{lv[-1]}'; os.makedirs(m, exist_ok=True)
        d = 180 if lv[:3] == 'ce1' else 150; r = lambda v: str(round(v * d / 180))   # CE1 : images découpées et agrandies, donc plus fines
        def image(n):
            q = subprocess.run(['pdftocairo', '-png', '-singlefile', '-r', str(d), '-f', str(n), '-l', str(n), '-x', r(52), '-y', r(52), '-W', r(1489), '-H', r(1913), pdf, '-'], capture_output=True).stdout
            Image.open(io.BytesIO(q)).convert('RGB').save(f'{m}/p{n:03d}.webp', quality=70, method=6)
        with ThreadPoolExecutor(4) as t: list(t.map(image, [p['n'] for p in out]))
