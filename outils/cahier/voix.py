#!/usr/bin/env python3
"""Voix de synthèse du cahier (consignes, mots, phrases), vérifiées par reconnaissance vocale.
Usage : VOIX=dossier/de/gen.py MODELES=dossier/des/modèles python3 outils/cahier/voix.py cp [--part i/n] [--refaire texte ...]
        python3 outils/cahier/voix.py cp --liste      (écrit liste.json ; relancer ensuite construire.py)
        « ce1-ce6 » au lieu de cp : toutes les consignes des cahiers CE1 à CE6, et les mots et phrases du CE1, dans media/ui/cahier-voix (relancer ensuite texte.py)
Un même texte garde le même fichier (empreinte du texte dit). Modèles : Supertonic 3 et Whisper small, par sherpa-onnx."""
import difflib, hashlib, importlib, json, os, re, subprocess, sys, unicodedata
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, 'outils/cahier'))
lv = sys.argv[1]; GR = lv == 'ce1-ce6'; OUT = f'{R}/media/' + ('ui/cahier-voix' if GR else f'{lv}/cahier/voix'); os.makedirs(OUT, exist_ok=True)
lit = lambda x: json.load(open(f'{R}/data/cahiers/{x}.json'))
if not GR: D = lit(lv); C = importlib.import_module(lv)
FIXES = ['Bravo ! Le courant passe !', 'Presque ! Regarde encore.', 'Il en manque encore.', 'Choisis d’abord ta réponse.', 'Bravo ! Ta page est toute allumée !', 'Voici le film de ton travail.', 'Touche une ligne pour l’écouter.', 'C’est écrit ! Fais lire ta réponse à ton professeur.']
LIBRES = ['Écris d’abord ta réponse.']
SON = dict(m='meu', l='leu', p='peu', n='neu', t='teu', r='reu', b='beu', s='seu', ch='cheu', d='deu', v='veu', f='feu', k='queue', z='zeu', j='jeu', g='gueu', gn='gneu', ill='yeu', ien='yin', e='eu', ui='uie', oin='ouin')
NOM = dict(a='a', b='bé', c='cé', d='dé', e='euh', f='effe', g='gé', h='ache', i='i', j='ji', k='ka', l='elle', m='ème', n='ène', o='o', p='pé', q='ku', r='erre', s='esse', t='té', u='u', v='vé', w='double vé', x='ixe', y='i grec', z='zède', è='è', é='é', ê='è', sc='esse, cé', ng='ène, gé', gn='gé, ène', ch='cé, ache', ss='deux esses', qu='ku, u', oi='oi', ien='ien', ph='pé, ache')
LET = dict(COD='cé o dé', COI='cé o i', CC='cé cé', CCL='cé cé elle', CCT='cé cé té', CCM='cé cé ème', GN='gé ène', GNS='gé ène esse', GV='gé vé', NC='ène cé', NP='ène pé', CN='cé ène', DR='dé erre', SP='esse pé', SF='esse effe')
def dit_gr(t):
    """la même chose pour les cahiers CE1 à CE6"""
    if t.lower() in NOM: return NOM[t.lower()].capitalize() + '.'
    if re.match(r'[bcdfgptv][rl]$', t.lower()): return t.lower() + 'eu'
    if t.startswith('J’écris ce que j’entends :'): return 'J’écris ce que j’entends.'
    t = re.sub(r'\[ ?(\.\.\.|…) ?\]', ' ', t); t = re.sub(r'\[(\w+) ?\]', lambda m: {'s': 'seu', 'k': 'queue', 'z': 'zeu', 'g': 'gueu', 'e': 'é', 'te': 'té', 'tje': 'tié', 'j': 'yeu'}.get(m[1], m[1]), t)
    t = re.sub(r'\bM\. (?=[A-Z])', 'Monsieur ', t); t = re.sub(r'\b1er\b', 'premier', t); t = re.sub(r'\b1ère\b', 'première', t); t = re.sub(r'\b(\d)e\b', lambda m: {'2': 'deuxième', '3': 'troisième', '4': 'quatrième', '5': 'cinquième'}.get(m[1], m[1]), t)
    t = re.sub(r'\b[A-Z]{2,4}\b', lambda m: LET.get(m[0], m[0]), t); t = re.sub(r'\b[A-ZÀ-Ý]{3,}\b', lambda m: m[0].lower(), t)
    t = re.sub(r'^\s*(\d+\s*[-/.)]+|[a-zA-Z]\s*[-.)]+(?=\s)|[•►:.-])\s*', '', t); t = re.sub(r'[«»“”"►•()‘]|’’', ' ', t); t = re.sub(r'\s+[-–/→]\s+|(?<=\w)[-–]\s+|\s+[-–](?=\w)|(?<=\w)/(?=\w)|\s*[→/]\s*', ', ', t)
    t = re.sub(r'\bCM(?=\d)', 'cé ème ', t); t = re.sub(r'\bCE(?=\d)', 'cé euh ', t); t = re.sub(r'([.!?])\s*,', r'\1', t)
    t = t.replace('=', ' égale ').replace('…', ', '); t = re.sub(r'\s+', ' ', t); t = re.sub(r'\s*[:;,]\s*$', '.', re.sub(r'\s+([,.])', r'\1', re.sub(r'(,\s*)+', ', ', t))).strip(' ,')
    if ' ' not in t: t = t if t[:1].isupper() and t.lower() != t and len(t) > 9 else t.lower()
    return t
def dit(t):
    """ce que la voix prononce pour ce texte"""
    if t in getattr(C, 'DIT', {}): return C.DIT[t]
    if t.lower() in NOM: return NOM[t.lower()].capitalize() + '.'
    m = re.match(r'(Je coche (?:quand|là où) j’entends le son )(.+?)(, comme dans .*|)\.$', t)
    if m: return m[1] + ' ou '.join(SON.get(x, x) for x in m[2].split(' ou ')) + m[3] + '.'
    m = re.match(r'(.*?(?:quand je vois :|J’entoure :|qui contiennent) )(.+)\.$', t)
    if m:
        l = re.split(r', | ou ', m[2]); return 'J’entoure les mots où je vois ces lettres.' if len(l) > 7 or 'ille' in l else m[1] + ', '.join(NOM.get(x, x) for x in l) + '.'
    if t.startswith('Je lis et j’entoure :'): return 'Je lis et j’entoure les mots qui ont une de ces lettres.'
    t = t.replace(' - ', ', ')
    if t.isupper() or ' ' not in t: t = t if t in ('Imam', 'Mila', 'Lulu') else t.lower()
    return t
def textes():
    T = {}
    if GR:
        for x in ('ce1-1', 'ce1-2', 'ce2-1', 'ce2-2', 'cm1-1', 'cm1-2', 'cm2-1', 'cm2-2', 'ce6-1', 'ce6-2'):
            for p in lit(x)['pages']:
                for e in p['ex']:
                    for t in [e['c']] + [i['s'] for i in e['items'] if i.get('s') and x[:3] == 'ce1' and '…' not in i['s'] and '...' not in i['s']]:
                        if re.search(r'[^\W\d_]', t) and dit_gr(t): T.setdefault(t, dit_gr(t))
        for t in FIXES + LIBRES: T[t] = t
        return T
    for p in D['pages']:
        for e in p['ex']:
            for t in [e.get('v') or e['c']] + [i['s'] for i in e['items'] if i.get('s')] + [w.lower() for w in e.get('find', [])]: T.setdefault(t, dit(t))
    for l in D['autocollants']:
        for s in l: T.setdefault(s[2], dit(s[2]))
    for t in FIXES: T[t] = t
    return T
T = textes(); nom = lambda d: hashlib.sha1(d.encode()).hexdigest()[:8]
if '--liste' in sys.argv:
    L = {t: nom(d) for t, d in T.items() if os.path.exists(f'{OUT}/{nom(d)}.mp3')}; json.dump({**L, **({'*': FIXES + LIBRES} if GR else {})}, open(OUT + '/liste.json', 'w'), ensure_ascii=False, indent=0); have = set(L.values())
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f[:-4] not in have: os.remove(f'{OUT}/{f}')
    print(len(L), 'textes,', len(have), 'fichiers,', len(T) - len(L), 'sans voix', [t for t in T if t not in L][:20]); sys.exit()
sys.path.insert(0, os.environ.get('VOIX', '/tmp/w')); M = os.environ.get('MODELES', '/tmp/m')
import gen, librosa, numpy as np, sherpa_onnx as so, soundfile as sf
W = M + '/sherpa-onnx-whisper-small/small-'
asr = so.OfflineRecognizer.from_whisper(encoder=W + 'encoder.int8.onnx', decoder=W + 'decoder.int8.onnx', tokens=W + 'tokens.txt', language='fr', num_threads=1); tts = gen.tts(1)
def phon(s):
    """écriture approchée des sons : « tante » et « tente » se valent"""
    s = s.lower().replace('œ', 'oe').replace('imame', 'imam').replace('mamie', 'mamy').replace('’', "'"); s = re.sub(r'[éèêë]|er\b|ez\b|ai(?!n)|ei(?!n|l)', 'é', s); s = ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))
    for a, b in ((r'\b(\w{3,}?)[esxtdp]+\b', r'\1'), ('ph', 'f'), ('eau|au', 'o'), ('ain|ein|aim|un\\b|um\\b|ym|im(?=[bp])|in(?![aeiouyn])', 'I'), ('en(?![aeiouyn])|an(?![aeiouyn])|em(?=[bp])|am(?=[bp])', 'A'), ('on(?![aeiouyn])|om(?=[bp])', 'O'), ('qu|k|c(?=[aouIAOlrt]|\\b)', 'q'), ('c|ss', 's'), ('y', 'i'), ('h', '')): s = re.sub(a, b, s)
    return re.sub(r'(.)\1+', r'\1', re.sub(r'[^a-zA-Z0-9]+', '', s))
def entend(x, sr):
    y = librosa.resample(x, orig_sr=sr, target_sr=16000).astype(np.float32); y = np.concatenate([np.zeros(4800, np.float32), y, np.zeros(8000, np.float32)]); s = asr.create_stream(); s.accept_waveform(16000, y); asr.decode_stream(s); return s.result.text
i, n = map(int, (sys.argv[sys.argv.index('--part') + 1] if '--part' in sys.argv else '0/1').split('/')); redo = sys.argv[sys.argv.index('--refaire') + 1:] if '--refaire' in sys.argv else []
for d in sorted(set(T[t] for t in redo) if redo else set(T.values()), key=nom)[i::n]:
    o = f'{OUT}/{nom(d)}.mp3'
    if os.path.exists(o) and not redo: continue
    best = None; court = len(d) < 14
    for tr in range(10 if redo else 5 if court and not GR else 3):
        y = re.sub(r'Imam\b', ['Imame', 'Imam', 'Imâm'][tr % 3], d)
        if ' ' not in d: y = [y.capitalize().rstrip('.') + '.', y.rstrip('.') + '.', y.rstrip('.') + ' !'][tr % 3]
        x, sr = gen.say(tts, 'maitresse', y, 10 if GR else 16, [.95, .88, 1][tr % 3] if GR else [.88, .8, .95][tr % 3]); h = entend(x, sr); q = difflib.SequenceMatcher(None, phon(d), phon(h)).ratio()
        if best is None or q > best[0]: best = (q, h, x, sr)
        if q >= (.9 if GR else .97): break
    q, h, x, sr = best; w = f'/tmp/cahier-{os.getpid()}.wav'; sf.write(w, x * .9 / np.abs(x).max(), sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-ac', '1', '-ar', '24000', '-b:a', '24k' if GR else '32k', o], check=True); print(f'{q:.2f}\t{d}\t{h}', flush=True)
