#!/usr/bin/env python3
"""Voix de synthèse du cahier (consignes, mots, phrases), vérifiées par reconnaissance vocale.
Usage : VOIX=dossier/de/gen.py MODELES=dossier/des/modèles python3 outils/cahier/voix.py cp [--part i/n] [--refaire texte ...]
        python3 outils/cahier/voix.py cp --liste      (écrit liste.json ; relancer ensuite construire.py)
Un même texte garde le même fichier (empreinte du texte dit). Modèles : Supertonic 3 et Whisper small, par sherpa-onnx."""
import difflib, hashlib, importlib, json, os, re, subprocess, sys, unicodedata
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, 'outils/cahier'))
lv = sys.argv[1]; OUT = f'{R}/media/{lv}/cahier/voix'; os.makedirs(OUT, exist_ok=True); D = json.load(open(f'{R}/data/cahiers/{lv}.json')); C = importlib.import_module(lv)
FIXES = ['Bravo ! Le courant passe !', 'Presque ! Regarde encore.', 'Il en manque encore.', 'Choisis d’abord ta réponse.', 'Bravo ! Ta page est toute allumée !', 'Voici le film de ton travail.', 'Touche une ligne pour l’écouter.', 'C’est écrit ! Fais lire ta réponse à ton professeur.']
SON = dict(m='meu', l='leu', p='peu', n='neu', t='teu', r='reu', b='beu', s='seu', ch='cheu', d='deu', v='veu', f='feu', k='queue', z='zeu', j='jeu', g='gueu', gn='gneu', ill='yeu', ien='yin', e='eu', ui='uie', oin='ouin')
NOM = dict(a='a', b='bé', c='cé', d='dé', e='euh', f='effe', g='gé', h='ache', i='i', j='ji', k='ka', l='elle', m='ème', n='ène', o='o', p='pé', q='ku', r='erre', s='esse', t='té', u='u', v='vé', w='double vé', x='ixe', y='i grec', z='zède', è='è', é='é', ê='è', sc='esse, cé', ng='ène, gé', gn='gé, ène', ch='cé, ache', ss='deux esses', qu='ku, u', oi='oi', ien='ien', ph='pé, ache')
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
    for p in D['pages']:
        for e in p['ex']:
            for t in [e.get('v') or e['c']] + [i['s'] for i in e['items'] if i.get('s')] + [w.lower() for w in e.get('find', [])]: T.setdefault(t, dit(t))
    for l in D['autocollants']:
        for s in l: T.setdefault(s[2], dit(s[2]))
    for t in FIXES: T[t] = t
    return T
T = textes(); nom = lambda d: hashlib.sha1(d.encode()).hexdigest()[:8]
if '--liste' in sys.argv:
    L = {t: nom(d) for t, d in T.items() if os.path.exists(f'{OUT}/{nom(d)}.mp3')}; json.dump(L, open(OUT + '/liste.json', 'w'), ensure_ascii=False, indent=0); have = set(L.values())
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
    for tr in range(10 if redo else 5 if court else 3):
        y = re.sub(r'Imam\b', ['Imame', 'Imam', 'Imâm'][tr % 3], d)
        if ' ' not in d: y = [y.capitalize().rstrip('.') + '.', y.rstrip('.') + '.', y.rstrip('.') + ' !'][tr % 3]
        x, sr = gen.say(tts, 'maitresse', y, 16, [.88, .8, .95][tr % 3]); h = entend(x, sr); q = difflib.SequenceMatcher(None, phon(d), phon(h)).ratio()
        if best is None or q > best[0]: best = (q, h, x, sr)
        if q >= .97: break
    q, h, x, sr = best; w = f'/tmp/cahier-{os.getpid()}.wav'; sf.write(w, x * .9 / np.abs(x).max(), sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-ac', '1', '-ar', '24000', '-b:a', '32k', o], check=True); print(f'{q:.2f}\t{d}\t{h}', flush=True)
