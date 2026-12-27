#!/usr/bin/env python3
"""Manuels CE1 et CE2 : les PDF n’ont pas de texte, on le lit sur les images des pages.

  python3 outils/parties_images.py DOSSIER-DE-TRAVAIL          (tesseract + tesseract-ocr-fra)

1. lecture de chaque page (tesseract), gardée dans le dossier de travail ;
2. titres blancs sur pastille de couleur ;
3. fautes de lecture corrigées : soigner() pour les fautes qui reviennent, puis
   outils/parties/ce1-ce2.txt, page par page (c’est là qu’on corrige un mot) ;
4. découpage en parties par parties_manuels.py, écrit data/ce1-parties.json et data/ce2-parties.json.
"""
import csv, json, multiprocessing as mp, os, re, subprocess, sys, unicodedata
import cv2, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import parties_manuels as M
R = f"{ICI}/../pages/"; TRAVAIL = sys.argv[1] if len(sys.argv) > 1 else "."
PILL = {}
PAGES = [(l, n) for l in ("ce1", "ce2") for n in range(8, 241)]

def lire(a):
    lv, n = a; k = f"{TRAVAIL}/ocr/{lv}-{n:03d}.11"
    if not os.path.exists(k + ".tsv"):
        c = cv2.imencode(".png", cv2.imread(f"{R}{lv}/hd/p{n:03d}.webp"))[1].tobytes()
        subprocess.run(["tesseract", "-", k, "-l", "fra", "--psm", "11", "--dpi", "240", "tsv"], input=c, capture_output=True, env={**os.environ, "OMP_THREAD_LIMIT": "1"})

def pastilles(a):
    lv,n=a;im=cv2.imread(f'{R}{lv}/hd/p{n:03d}.webp');H,W=im.shape[:2]
    mn=im.min(2);mx=im.max(2);out=[]
    for SE in (70,38):
     col=((mx.astype(int)-mn)>SE).astype('uint8')
     # pastille = couleur unie ; le texte blanc est comblé
     k=cv2.morphologyEx(col,cv2.MORPH_CLOSE,np.ones((9,25),'uint8'))
     k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((31,121),'uint8'))
     c,lab,st,_=cv2.connectedComponentsWithStats(k)
     for x,y,w,h,s in st[1:]:
         if any(abs(x/W-o['p'][0])<.03 and abs(y/H-o['p'][1])<.01 for o in out): continue
         if not(38<=h<=120 and 170<=w<=900 and s>.6*w*h) or y<.05*0: continue
         cr=mn[y:y+h,x:x+w];g=255-cr;g=cv2.copyMakeBorder(g,20,20,20,20,cv2.BORDER_CONSTANT,value=int(np.median(g)))
         r=subprocess.run(['tesseract','-','-','-l','fra','--psm','7','--dpi','240','tsv'],input=cv2.imencode('.png',g)[1].tobytes(),capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.decode()
         ws=[l.split('\t') for l in r.splitlines()[1:]];ws=[z for z in ws if z[0]=='5' and z[11].strip() and float(z[10])>30]
         if ws:
             t=' '.join(z[11] for z in ws);X=min(int(z[6]) for z in ws)-20+x;X2=max(int(z[6])+int(z[8]) for z in ws)-20+x
             out.append(dict(t=t,b=[X/W,(y+h*.2)/H,(X2-X)/W,h*.6/H],p=[x/W,y/H,w/W,h/H]))
    # pastilles pâles : texte noir sur vert, bleu clair
    pale=((mn>185)&(mn<246)&(mx>225)).astype('uint8');k=cv2.morphologyEx(pale,cv2.MORPH_CLOSE,np.ones((9,41),'uint8'));k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((35,121),'uint8'))
    for x,y,w,h,s in cv2.connectedComponentsWithStats(k)[2][1:]:
        if not(45<=h<=135 and 150<=w<=800): continue
        cr=cv2.cvtColor(im[y:y+h,x:x+w],cv2.COLOR_BGR2GRAY);cr=cv2.copyMakeBorder(cr,20,20,20,20,cv2.BORDER_CONSTANT,value=int(np.median(cr)))
        z=[l.split('\t') for l in subprocess.run(['tesseract','-','-','-l','fra','--psm','7','--dpi','240','tsv'],input=cv2.imencode('.png',cr)[1].tobytes(),capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.decode().splitlines()[1:]]
        z=[q for q in z if q[0]=='5' and q[11].strip() and float(q[10])>30]
        if z: X=min(int(q[6]) for q in z)-20+x;X2=max(int(q[6])+int(q[8]) for q in z)-20+x;out.append(dict(t=' '.join(q[11] for q in z),b=[X/W,(y+h*.28)/H,(X2-X)/W,h*.44/H],p=[x/W,y/H,w/W,h/H],pale=1))
    return f'{lv}-{n:03d}',out
CAN=["Je me rappelle","J’observe et je découvre","Je réfléchis et je manipule","Je vérifie pour valider","Je retiens","Je m’entraîne","Je m’exerce à la maison","Avant la lecture","Pendant la lecture","Après la lecture","Avant l’écoute","Pendant l’écoute","Après l’écoute","J’écris","Guide pour écrire et relire"]
CLE=[("rappelle",0),("couvre",1),("manipule|réfl",2),("vérif|valider",3),("retiens",4),("entra",5),("exerce|maison",6),("Avant la l",7),("ndant la l",8),("pr.s la l",9),("Avant l.éc",10),("ndant l.éc",11),("pr.s l.éc",12),("^\\W*7?\\W*J.écris\\W*$",13),("Guide",14)]
ap=lambda t:unicodedata.normalize('NFC',t).replace("'","’").replace("‘","’")
def segments(a):
    lv,n=a;k=f'{lv}-{n:03d}';im=cv2.imread(f'{R}{lv}/hd/p{n:03d}.webp');H,W=im.shape[:2];out=[];L={}
    for r in csv.DictReader(open(f'{TRAVAIL}/ocr/{k}.11.tsv'),delimiter='\t',quoting=3):
        if r['level']=='5' and r['text'].strip(): L.setdefault((r['block_num'],r['par_num'],r['line_num']),[]).append((ap(r['text']),float(r['conf']),*[int(r[x]) for x in('left','top','width','height')]))
    pil=[]
    for z in PILL.get(k,[]):
        if z.get('pale'):
            m=TIT.search(re.sub(r'^.{0,8}?(?=Je |J’|Expl|Obs|[ÉE]c)','',ap(z['t'])))
            if m: pil.append(z);x1=z['b'][0]+z['b'][2];out.append(dict(t=re.sub(r'\W+$','',m[0]),b=[round(v,4) for v in z['b']],w=[[0,z['b'][0],x1]],f='T',s=16,c='k',conf=99))
            continue
        c=next((i for p,i in CLE if re.search(p,z['t'])),None)
        if c is None: continue
        pil.append(z);out.append(dict(t=CAN[c],b=[round(v,4) for v in z['b']],w=[[0,z['b'][0],z['b'][0]+z['b'][2]]],f='H',s=16,c='',conf=99,h=1))
    for ws in L.values():
        while ws and len(ws[0][0])<=2 and ws[0][1]<72 and not re.match(r"[ÀAÔYO]$|\d|[-–«:]|[a-h]\)|(Il|Je|Tu|On|Le|La|Un|En|Au|Où|Et|De)$",ws[0][0]): ws=ws[1:]
        while ws and ws[-1][1]<25 and len(ws[-1][0])<=2: ws=ws[:-1]
        ws=[w for w in ws if w[4]>4 and w[5]<.08*H]
        if not ws: continue
        # morceaux
        em=np.median([w[5] for w in ws]);g=[[ws[0]]]
        for w in ws[1:]:
            q=g[-1][-1]
            if w[2]-q[2]-q[4]>max(em*1.1,34): g.append([w])
            else: g[-1].append(w)
        for q in g:
            for z in range(min(4,len(q)-1),0,-1):
                if TIT.match(' '.join(w[0] for w in q[z:])) and sum(len(w[0]) for w in q[:z])<14 and not re.match('Je|J’',q[0][0]): q=q[z:];break
            t=' '.join(w[0] for w in q);cf=sum(w[1]*len(w[0]) for w in q)/sum(len(w[0]) for w in q)
            al=len(re.findall(r'\w',t))
            if not al or cf<45 or (cf<62 and al<4) or (cf<75 and al<3 and not re.match(r'\w+$',t)): continue
            x,y=min(w[2] for w in q),min(w[3] for w in q);x2,y2=max(w[2]+w[4] for w in q),max(w[3]+w[5] for w in q)
            if any(p['p'][0]*W-5<(x+x2)/2<(p['p'][0]+p['p'][2])*W+5 and p['p'][1]*H-5<(y+y2)/2<(p['p'][1]+p['p'][3])*H+5 for p in pil): continue
            h=y2-y;desc=bool(re.search('[gjpqyç,;Q]',t));asc=bool(re.search('[A-ZÀ-Ýbdfhklt0-9éèêàâîôûï!?]',t));s=h/3.363/(.5+.23*asc+.21*desc)
            if al<14:
                e=7;Y0,Y1,X0,X1=max(0,y-e),min(H,y2+e),max(0,x-e),min(W,x2+e);bd=np.concatenate([im[Y0,X0:X1],im[Y1-1,X0:X1],im[Y0:Y1,X0],im[Y0:Y1,X1-1]]).astype(int)
                if (abs(bd-np.median(bd,0)).sum(1)>60).mean()>(.3 if al>3 else .22): continue
            if al<=2 and s>26: continue
            cr=im[y:y2,x:x2].reshape(-1,3).astype(int);d=abs(cr-np.median(cr,0)).sum(1);ink=np.median(cr[d>=np.percentile(d,88)],0);b_,g_,r_=ink
            rouge=r_>170 and g_<95 and b_<100
            if h<.0145*H: m=.0145*H-h;y-=m/2;h=.0145*H
            ww=[];T=''
            for w in q: ww.append([len(T),round(w[2]/W,4),round((w[2]+w[4])/W,4)]);T+=w[0]+' '
            out.append(dict(t=T.strip(),b=[round(v,4) for v in (x/W,y/H,(x2-x)/W,h/H)],w=ww,f='T',s=int(round(s)),c='0.0,1.0,1.0,0.0' if rouge else 'k',conf=round(cf)))
    out+=oublis(im,out,H,W)
    out=[net(s) for s in out];SM=lambda o:len(re.findall(r'\w',o['t']))
    CO=set('je tu il on le la un en au où et de du ne se ce si sa ma ta ou à y a les des une par sur'.split())
    def garder(o):
        if o['h'] or SM(o)>2 or o['t'].lower().strip(' .,') in CO or re.match(r'(\d{1,2}|[a-h]) ?[-.)]',o['t']): return True
        return sum(abs(q['b'][1]+q['b'][3]/2-o['b'][1]-o['b'][3]/2)<.007 and SM(q)<=5 and q is not o for q in out)>=2
    return k,[o for o in out if garder(o)]
def oublis(im,out,H,W):
    """mots imprimés que la première lecture a sautés (cases de tableau, syllabes)"""
    gr=im.min(2).astype(int);bg=cv2.medianBlur(cv2.resize(im.min(2),(W//4,H//4)),31);bg=cv2.resize(bg,(W,H)).astype(int)
    ink=((bg-gr)>70).astype('uint8');ink[:int(.055*H)]=0;ink[int(.945*H):]=0
    k=cv2.dilate(ink,np.ones((3,23),'uint8'));_,_,st,_=cv2.connectedComponentsWithStats(k);add=[]
    P=[o['b'] for o in out]
    for x,y,w,h,a in st[1:]:
        x+=9;w-=18
        if not(20<=h<=60 and 14<=w<=420): continue
        cx,cy=(x+w/2)/W,(y+h/2)/H
        if any(b[0]-.01<cx<b[0]+b[2]+.01 and b[1]-.004<cy<b[1]+b[3]+.004 for b in P): continue
        e=5;Y0,Y1,X0,X1=max(0,y-e),min(H,y+h+e),max(0,x-e),min(W,x+w+e);bd=np.concatenate([im[Y0,X0:X1],im[Y1-1,X0:X1],im[Y0:Y1,X0],im[Y0:Y1,X1-1]]).astype(int)
        if (abs(bd-np.median(bd,0)).sum(1)>50).mean()>.12: continue
        c=im[y-3:y+h+3,x-3:x+w+3];c=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY);c=cv2.copyMakeBorder(c,24,24,24,24,cv2.BORDER_CONSTANT,value=int(np.median(bd)))
        o=subprocess.run(['tesseract','-','-','-l','fra','--psm','7','--dpi','240','tsv'],input=cv2.imencode('.png',c)[1].tobytes(),capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.decode()
        ws=[l.split('\t') for l in o.splitlines()[1:]];ws=[z for z in ws if z[0]=='5' and re.search(r'\w',z[11])]
        if not ws or min(float(z[10]) for z in ws)<55: continue
        t=ap(' '.join(z[11] for z in ws));m=max(0,.0145*H-h)
        add.append(dict(t=t,b=[round(x/W,4),round((y-m/2)/H,4),round(w/W,4),round((h+m)/H,4)],w=[[0,round(x/W,4),round((x+w)/W,4)]],f='T',s=14,c='k',conf=int(float(ws[0][10])),o=1))
    return add
TIT=re.compile(r"^(Je reconnais|Je lis (des|les) (syllabes|mots|phrases)|Je produis|J’observe et je (produis|réagis)|Exploitation|J’écoute pour comprendre|(J’observe|Observer|Écouter|Ecouter) pour comprendre|Se préparer pour s’exprimer|Prendre la parole.*|Je prends la parole pour m’exprimer|Je me prépare pour m’exprimer|Je découvre et je comprends|(Je )?découvre mon projet|(Je )?réalise mon projet|(Je )?partage mon projet|J’améliore mon projet|Je vérifie si|J’ai bien|Sac ?- ?secours|Réinvestissement|J’enrichis mon lexique|"+"|".join(CAN)+r")\W*$")
PU=re.compile(r"^([e=|“”*°»>+©®æm~’‘•_.-]|a(?= [A-ZÀ-Ý])|\d(?= J[e’]))\s+(?=[A-ZÀ-Ý«a-zà-ÿ(\[])")
def net(s):
    if s.get('h'): return s
    m=PU.match(s['t'])
    if m and not (m[1]=='-' ):
        k=m.end();s['t']=s['t'][k:];s['w']=[[a-k,x,y] for a,x,y in s['w'] if a>=k] or s['w'];x=s['w'][0][1];s['b'][2]=round(s['b'][0]+s['b'][2]-x,4);s['b'][0]=x
        s['p']=1
    s['t']=re.sub(r"^[|“=]+(?=\w)","",s['t']) if not s['t'].endswith('”') else s['t']
    m=TIT.match(s['t'])
    if m and s['c']=='k' or re.match('J’enrichis mon lex',s['t']):
        s['t']=re.sub(r"[\W]+$","",s['t']);s['t']=re.sub("^(découvre|réalise|partage)",r"Je \1",s['t']);s['h']=1;s['s']=16
    else: s['h']=0
    return s

LETTRE = "[A-Za-zÀ-ÿœ]"
def soigner(t):
    """fautes de lecture qui reviennent d’une page à l’autre"""
    t = re.sub(r"\b1\s?[°’'\"*%?]+(e|er|\")*\s?[°’'\"]*\s*(?=(phrase|personne|pers|partie|scène|ligne))", "1re ", t)
    t = re.sub(r"\b1\s?[°’'\"*%?]+(e|er|\")*\s?[°’'\"]*\s*(?=(groupe|jour|rang|et|,|mot|paragraphe|texte))", "1er ", t)
    t = re.sub(r"\b([2-9])\s?([°\"*%?][°’'\"*%?e]*|’[°\"]+)[-\s]*(?=(groupe|jour|rang|et|,|mot|phrase|pers|partie|scène|ligne|paragraphe|texte|\Z))", r"\1e ", t)
    t = t.replace("XXI°", "XXIe").replace("XX°", "XXe")
    t = re.sub(r"([{\[|] ?|/ ?)([gszkSʃ]|3|£|[JfI]) ?([\]|}/][|]?)", lambda m: m[0] if m[0][0] == "/" and m[2] not in "3£" else "[" + {"3": "ʒ", "£": "ɛ", "J": "ʃ", "f": "ʃ", "I": "ʃ", "S": "ʃ"}.get(m[2], m[2]) + "]", t)
    t = re.sub(r"\s*(—+[+>]|—+\s?>|-+>)\s*", " → ", t)
    t = re.sub(rf"(?<={LETTRE})(\s?)\|!?(?=\s*([»”)/]|$))", " !", t)
    t = re.sub(rf"(?<={LETTRE}) [£#] (?={LETTRE})", " ≠ ", t)
    if t.startswith("Exemple"): t = re.sub(r" (\+|—) (?=(des|les|une) )", " → ", t)
    t = re.sub(r"^\s*([#@&°€<:’;_\\]+>?|:>)\s*(?=[A-ZÀ-Ý«\d(-])", "", t)
    t = re.sub(r"(?<= )1l(?= [a-z])", "il", t); t = re.sub(r"^1l(?= [a-z])", "Il", t); t = re.sub(r"\bl1l?\b", "Il", t)
    t = re.sub(r"^\W?[aem](?=(Je|J’|Il|Tu|Les|La|Le|Exi)\b|Je[nm]|Exi)", "", t)
    t = re.sub(r"\bO0\b|\b0O\b", "O", t).replace("’’", "’").replace("”’", "’")
    t = re.sub(r"[.…·]*\.[….·]*…[.…·]*|\.{4,}|…\.+", "…", t)
    t = re.sub(r"\s[<°>●■]\s(?=[A-ZÀ-Ýa-zà-ÿ])", " - ", t) if len(re.findall(r"\s[<°>●■]\s", t)) >= 1 else t
    return t

def corrections():
    """{(niveau, page): [(lu, juste)]} et les tableaux recopiés à la main"""
    C, G, cle = {}, {}, None
    for l in open(f"{ICI}/parties/ce1-ce2.txt", encoding="utf-8"):
        l = l.rstrip("\n")
        if not l.strip() or l.startswith("#"): continue
        if l.startswith("@"): cle = tuple(l[1:].split()); cle = (cle[0], cle[1]); continue
        if l.startswith("T "):                      # T x0 y0 x1 y1 : titre que la lecture a manqué
            z, m = l[2:].split(":", 1); G.setdefault(cle, []).append(([int(v) / 1000 for v in z.split()], m.strip())); continue
        if l.startswith("~"):                       # ~ x0 y0 x1 y1 : mots imprimés collés, à séparer
            z, m = l[1:].split(":", 1); G.setdefault(cle, []).append(([int(v) / 1000 for v in z.split()], tuple(m.split()))); continue
        if l.startswith("+"):                       # + x0 y0 x1 y1 : mots d’une rangée | rangée suivante
            z, m = l[1:].split(":", 1); G.setdefault(cle, []).append(([int(v) / 1000 for v in z.split()], [r.split(" ; ") if " ; " in r else r.split() for r in m.strip().split("|")]))
        else:
            a, b = l.split(" => ") if " => " in l else (l.split(" =>")[0], ""); C.setdefault(cle, []).append((a, b))
    return C, G

def recoudre(S):
    """texte justifié dans une colonne étroite : les blancs larges d’une même ligne ne sont pas des colonnes.
    On recolle quand la ligne entière a la largeur de la ligne de texte d’au-dessus ou d’au-dessous."""
    C = sorted((s for s in S if not s.get("h") and s["c"] == "k"), key=lambda s: s["b"][0]); pris = set(); d = {}
    droite = lambda b: b[0] + b[2]
    for s in C:
        if id(s) in pris: continue
        voisins = [t["b"] for t in C if .006 < abs(M.cy(t["b"]) - M.cy(s["b"])) < .036 and abs(t["b"][0] - s["b"][0]) < .02 and t["b"][2] > .2 and len(t["t"].split()) >= 4 and not re.search(r" [-–]|[/|]", t["t"])]
        g = [s]; fin = None
        for t in C:
            q = g[-1]; e = t["b"][0] - droite(q["b"])
            if id(t) != id(s) and id(t) not in pris and 0 < e < .06 and abs(M.cy(t["b"]) - M.cy(s["b"])) < .006 and re.search(r"\w", t["t"]):
                g.append(t)
                if any(abs(droite(t["b"]) - droite(v)) < .012 for v in voisins): fin = len(g)
        if not fin: continue
        g = g[:fin]
        if sum(len(x["t"].split()) for x in g) > 2.2 * len(g): continue
        if re.search(r"[|/…*→_]|\.\.| [-–]|[-–] ", " ".join(x["t"] for x in g)): continue
        pris |= {id(x) for x in g}; m = dict(s, t="", w=[], b=M.uni([x["b"] for x in g]))
        for x in g:
            k = len(m["t"]) + (1 if m["t"] else 0); m["w"] += [[a + k, y, z] for a, y, z in x["w"]]; m["t"] += (" " if m["t"] else "") + x["t"]
        d[id(s)] = m
    return [d.get(id(s), s) for s in S if id(s) in d or id(s) not in pris]

def corriger(k, S, C, G, vus):
    for s in S:
        if s.get("h"): continue
        a = s["t"]; s["t"] = soigner(a)
        if s["c"] == "k" and (len(a) > 12 or a[0].islower()): s["s"] = min(s["s"], 16)
    S = recoudre(S)
    for i, (a, b) in enumerate(C.get(k, [])):
        for s in list(S):
            if a == s["t"] and not b: S.remove(s); vus.add((k, i))
            elif a in s["t"] and b and not (s.get("h") and a != s["t"]):
                p = s["t"].index(a); d = len(b) - len(a); s["t"] = s["t"].replace(a, b, 1).strip(); vus.add((k, i))
                s["w"] = [[w[0] + (d if w[0] > p + len(a) else 0), *w[1:]] for w in s["w"]]
    for (x0, y0, x1, y1), rangs in G.get(k, []):
        if isinstance(rangs, str):
            S[:] = [s for s in S if not (s["b"][0] < x1 and s["b"][0] + s["b"][2] > x0 and y0 - .008 < s["b"][1] + s["b"][3] / 2 < y1 + .008)]
            S.append(dict(t=rangs, b=[x0, y0, round(x1 - x0, 4), round(y1 - y0, 4)], w=[[0, x0, x1]], f="H", s=16, c="", h=1)); continue
        S[:] = [s for s in S if s.get("h") or not (x0 < s["b"][0] + s["b"][2] / 2 < x1 and y0 < s["b"][1] + s["b"][3] / 2 < y1)]
        S.append(dict(t="Zzgrille.", b=[x0, y0 + .002, round(x1 - x0, 4), .014], w=[[0, x0, x1]], f="T", s=12, c="k"))   # tient la place : la partie n’est pas vide
        S.append(dict(grille=1, b=[x0, y0, x1 - x0, y1 - y0], r=rangs))
    return S

def grille(P, g):
    """cases d’un tableau recopié : chaque case devient un élément de la partie qui la contient"""
    x, y, w, h = g["b"]; n = len(g["r"]); E = []
    if isinstance(g["r"], tuple):
        T = sum(map(len, g["r"])); k = 0
        for m in g["r"]: E.append(M.element(m, [[round(x + w * k / T, 4), y, round(w * len(m) / T - .003, 4), h]])); k += len(m)
        n = 0
    for i, r in enumerate(g["r"] if n else []):
        for j, m in enumerate(r):
            m = m.strip().replace("_", " ")
            if m in ("", "."): continue
            c = w / len(r); l = min(c * .94, .0105 * len(m) + .012); X = x + c * (j + .5) - l / 2; H = min(.019, h / n * .92); Y = y + h / n * (i + .5) - H / 2
            e = M.element(m, [[round(v, 4) for v in (X, Y, l, H)]]); E += [e] if e else []
    q = max((q for q in P if (q.get("z") or q["e"][0]["b"])[1] <= y + .02), key=lambda q: (q.get("z") or q["e"][0]["b"])[1], default=P[0])
    for f in E:
        a, b = f["b"][0], f["b"][1] + f["b"][3] / 2; k = 0
        for i, e in enumerate(q["e"]):
            c = e["b"][1] + e["b"][3] / 2
            if c < b - .007 or abs(c - b) <= .007 and e["b"][0] < a: k = i + 1
        q["e"].insert(k, f)

def couper(P):
    """« bleu / pleut | très / près », « camion - casier » lus d’un seul tenant : un élément par case, par mot"""
    for q in P:
        E = []
        for e in q["e"]:
            if re.fullmatch(r"\d{1,2}\W?|[a-h]\W", e["t"]): continue
            m = [x for x in re.split(r"(\s*\|\s*|(?<=\w)\s*[-–]\s+|\s+[-–]\s*(?=\w)|^\s*[-–]\s*)", e["t"])]
            mots = m[::2]; seul = "|" in e["t"] or (q["n"].startswith(("Je lis", "Je reconnais")) and max(len(x.split()) for x in mots) <= 2)
            if len(mots) < 2 or not seul or "r" in e or e["b"][3] > .03: E.append(e); continue
            T = len(e["t"]); k = 0; b = e["b"]
            for i, x in enumerate(m):
                if i % 2 == 0 and re.search(r"\w", x):
                    f = M.element(x, [[round(b[0] + b[2] * k / T, 4), b[1], round(b[2] * len(x) / T, 4), b[3]]]); E += [f] if f else []
                k += len(x)
        q["e"] = E

def trou(k):
    """« une tro…pette » ou deux colonnes ? on cherche les points imprimés entre les deux morceaux"""
    im = []
    def f(a, b):
        if not im: im.append(cv2.imread(f"{R}{k[0]}/hd/p{int(k[1]):03d}.webp", 0))
        H, W = im[0].shape; x0, x1 = int((a["b"][0] + a["b"][2]) * W) + 6, int(b["b"][0] * W) - 6
        if x1 - x0 < 12: return True
        z = im[0][int(a["b"][1] * H):int((a["b"][1] + a["b"][3]) * H) + 6, x0:x1].astype(int); enc = (np.median(z) - z > 45).any(0)
        return sum(enc[i] and not enc[i - 1] for i in range(1, len(enc))) >= 3 or a["t"].endswith("…") or b["t"].startswith("…")
    return f

if __name__ == "__main__":
    os.makedirs(f"{TRAVAIL}/ocr", exist_ok=True)
    f = f"{TRAVAIL}/segments.json"
    if not os.path.exists(f):
        with mp.Pool(4) as p: p.map(lire, PAGES, 4); PILL.update(p.map(pastilles, PAGES, 8))
        with mp.Pool(4) as p: json.dump(dict(p.map(segments, PAGES, 8)), open(f, "w"), ensure_ascii=False)
    S = json.load(open(f)); C, G = corrections(); vus = set(); M.LOIN = True
    for lv in ("ce1", "ce2"):
        acts = json.load(open(f"{ICI}/../data/{lv}-activities.json", encoding="utf-8"))
        sauf = {a["pdfPage"] for a in acts if a["type"] in ("oral", "chant", "poesie")} | set(range(1, 8))
        d, g = {}, {}
        for n in range(8, 241):
            s = corriger((lv, str(n)), S[f"{lv}-{n:03d}"], C, G, vus)
            g[str(n)] = [x for x in s if "grille" in x]; d[str(n)] = dict(s=[x for x in s if "grille" not in x])
        def finir(P, n):
            couper(P); [grille(P, x) for x in g[str(n)]]
            for q in P: q["e"] = [e for e in q["e"] if "Zzgrille" not in e["t"]]
            P[:] = [q for q in P if q["e"]]
        o, J = {}, []
        for n in d:
            M.TROU = trou((lv, n)); a, b = M.construire({n: d[n]}, sauf, finir); o.update(a); J += b
        json.dump(o, open(f"{ICI}/../data/{lv}-parties.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(lv, len(o), "pages,", sum(map(len, o.values())), "parties,", sum(len(q["e"]) for p in o.values() for q in p), "éléments"); [print("  p.", *j) for j in J]
    for k, l in C.items():
        for i, (a, b) in enumerate(l):
            if (k, i) not in vus: print("correction sans effet :", *k, a)
