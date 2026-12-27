#!/usr/bin/env python3
"""Les parties qui parlent des manuels dont le PDF contient le texte (CM1, CM2, CE6) : écrit data/<niveau>-parties.json.

    pip install pdfplumber
    python3 outils/parties_manuels.py <dossier avec cm1.pdf, cm2.pdf, ce6.pdf> [niveau…]

Même format que data/cp-parties.json (outils/parties.py) : n = nom de la partie, p = place du bouton, z = titre,
e = éléments (b = cadre de 0 à 1, r = un cadre par ligne pour une phrase qui commence ou finit au milieu d’une ligne, t = texte, s = ce que dit la voix, c = la lecture continue : 1 presque sans pause, 2 petite pause).
 1. page() lit les caractères du PDF, avec leur police et leur couleur, et les réunit en morceaux de ligne ;
 2. titre() reconnaît les titres (« Je retiens », « Avant la lecture »…), entete() écarte bandeaux, unités, semaines et numéros ;
 3. chaque morceau va au titre qui le précède, puis les lignes redeviennent des phrases, des mots ou des cases de tableau.
Les pages de dialogue, de chant et de poésie gardent leur propre lecteur. Corrections à la main : CORRECTIONS, en bas.
"""
import json, multiprocessing as mp, os, re, sys, unicodedata
import pdfplumber
ICI = os.path.dirname(os.path.abspath(__file__))

def col(c):
    c=c['non_stroking_color']
    if c is None: return ''
    if not isinstance(c,(tuple,list)): c=(c,)
    try: return ','.join(f'{v:.1f}' for v in c)
    except Exception: return str(c)
def lire(a):
    f,n=a
    with pdfplumber.open(f) as pdf:
        p=pdf.pages[n]; x0,y0,x1,y1=p.trimbox; H=y1-y0;W=x1-x0
        top0=float(p.height)-y1 if p.mediabox[1]==0 else 0
        out=[];cur=None;prev=None;seen=set()
        for c in p.chars:
            t=c['text']
            k=(t,round(c['x0']),round(c['top']))
            if t.strip():
                if k in seen: continue
                seen.add(k)
            if not c.get('upright',True): continue
            if t in '\t\r\n': cur=None;continue
            sz=c['size']
            new=cur is None
            if not new:
                dy=abs((c['bottom']+c['top'])/2-(prev['bottom']+prev['top'])/2); dx=c['x0']-prev['x1']
                new=dy>max(sz,prev['size'])*.45 or dx>sz*.7 or dx<-sz*1.0
            if new:
                if not t.strip(): continue
                cur=dict(t='',w=[],x0=c['x0'],y0=c['top'],x1=c['x1'],y1=c['bottom'],r=[]);out.append(cur)
            st=(c['fontname'].split('+')[-1],round(sz),col(c))
            if t.strip():
                cur['x0']=min(cur['x0'],c['x0']);cur['x1']=max(cur['x1'],c['x1']);cur['y0']=min(cur['y0'],c['top']);cur['y1']=max(cur['y1'],c['bottom'])
                if not cur['r'] or tuple(cur['r'][-1][:3])!=st: cur['r'].append([*st,0])
                cur['r'][-1][3]+=1
                if not cur['w'] or cur['t'][-1:].isspace(): cur['w'].append([len(cur['t']),c['x0'],c['x1']])
                cur['w'][-1][2]=c['x1']
            cur['t']+=t; prev=c
        o=[]
        for s in out:
            if not s['t'].strip():continue
            T='';ws=[]
            for i,(k,a,z) in enumerate(s['w']):
                e=s['w'][i+1][0] if i+1<len(s['w']) else len(s['t']); raw=s['t'][k:e]; wd=raw.strip()
                if i and (a-s['w'][i-1][2])/W>.03: T+='… '
                ws.append([len(T),round((a-x0)/W,4),round((z-x0)/W,4)]); T+=wd+' '
            s['t']=T.strip()
            b=[(s['x0']-x0)/W,(s['y0']-top0)/H,(s['x1']-s['x0'])/W,(s['y1']-s['y0'])/H]
            if b[0]+b[2]<0 or b[0]>1 or b[1]<0 or b[1]>1: continue
            m=max(s['r'],key=lambda r:r[3])
            o.append(dict(t=s['t'],w=ws,b=[round(v,4) for v in b],f=m[0],s=m[1],c=m[2],f0=s['r'][0][:3]))
        im=[[round((i['x0']-x0)/W,3),round((i['top']-top0)/H,3),round((i['x1']-i['x0'])/W,3),round((i['bottom']-i['top'])/H,3)] for i in p.images]
        return n+1,dict(s=o,im=im)
CONNUS=re.compile(r"^(J[’'](observe|écoute|entends|apprends|écris|enrichis|évalue|utilise|articule)|Je (me rappelle|réfléchis|vérifie|retiens|découvre|réalise|comprends|lis|dis|récite|produis|présente|construis|prépare|recherche)|Je m[’'](entra[iî]ne|exerce|évalue)|Avant (la|l[’'])|Pendant\b.*(la|l[’'])|Après (la|l[’'])|Observer pour|[EÉ]couter pour|Se préparer|Exploitation|Autour du)",re.I)
FIN=re.compile(r"[.?!:;»…][\s»”\"')]*$")
def cy(b): return b[1]+b[3]/2
def uni(l):
    x,y=min(b[0] for b in l),min(b[1] for b in l)
    return [round(v,4) for v in (x,y,max(b[0]+b[2] for b in l)-x,max(b[1]+b[3] for b in l)-y)]
def blanc(s): return s['c'].strip('0.,')=='' and s['c'].count(',')==3
def titre(s):
    if 'h' in s: return s['h']                     # CE1, CE2 : outils/parties_images.py a déjà repéré les titres
    f=s['f']
    if re.match(r'^J.enrichis mon lexique|^Réinvestissement ?:?$',s['t']): return True
    if 'ArialRounded' in f and 13<=s['s']<=17: return True
    if blanc(s) and s['s']>=13 and len(s['t'])<45: return True
    return False
def entete(s):
    t,b=s['t'],s['b']
    if re.match(r"^\W?(Unité|Projet) ?\d( |$)|^Unités?$|^Semaines? ?(…)? ?\d|^\d+$|^Date\b",t) and (b[1]<.12 or b[1]>.92 or b[0]>.9): return True
    if s['s']>=23 and b[1]<.1: return True
    if b[1]<.13 and re.match(r'^(Unité \d )?\s*(Projet de classe|Grammaire|Conjugaison|Orthographe|Vocabulaire|Production( écrite)?|Activité (de lecture|orale)|Compréhension|Communication.*)$',t): return True
    return b[1]>.95 and len(t)<16 and bool(re.search(r"\d",t) or t.startswith('Semaine'))
def lignes(segs):
    """réunit les morceaux d'une même ligne : phrase à trous, mots en gras"""
    out=[]
    i=0
    while i<len(segs):
        g=[segs[i]];j=i+1
        while j<len(segs):
            a,b=g[-1],segs[j];gap=b['b'][0]-a['b'][0]-a['b'][2]
            if abs(cy(a['b'])-cy(b['b']))>.005 or gap<-.004 or gap>.42: break
            g.append(b);j+=1
        k=0
        while k<len(g):
            cur=dict(g[k],w=list(g[k]['w']));k+=1
            while k<len(g):
                n=g[k];gap=n['b'][0]-cur['b'][0]-cur['b'][2];reste=' '.join(x['t'] for x in g[k:])
                if LOIN and re.fullmatch(r"(\d{1,2}|[a-h]) ?[-.)]?",cur['t']) and gap<.05 and len(n['t'])>4: sep=' '     # « 1.   Qui a écrit… »
                elif gap<.012: sep=' ' if gap>.002 else ''
                elif n['t'][0]==':' and gap<.3 and ':' not in cur['t']: sep=' '            # lexique : « colo   : colonie »
                elif gap<.25 and re.match(r"[a-zà-ÿœ,(’]",n['t']) and re.match(r"\W*([a-h1-9][-).] ?)?[A-ZÀ-Ý]",cur['t']) and not FIN.search(cur['t']) and len(n['t'].split())>=5: sep=' … '
                elif re.match(r"[a-zà-ÿœ,.;:?!»(]",n['t']) and not FIN.search(cur['t']) and re.search(r"[.?!]",reste) : sep=' … '
                else: break
                if sep==' … ' and TROU and not TROU(cur,n): break
                off=len(cur['t'])+len(sep)
                cur['w']+=[[a+off,x,y] for a,x,y in n['w']];cur['t']+=sep+n['t'];cur['b']=uni([cur['b'],n['b']]);k+=1
            cur['t']=cur['t'][:2]+re.sub(r'(?<=\s)[•●▪■►▶➤\uf000-\uf0ff](?=\s)','-',cur['t'][2:])
            out.append(cur)
        i=j
    return out
def ordre(segs):
    """morceaux du flux remis dans l'ordre de lecture"""
    runs=[]
    for s in segs:
        if runs and s['b'][1]>=runs[-1][-1]['b'][1]-.022 and s['b'][1]-runs[-1][-1]['b'][1]<.12: runs[-1].append(s)
        else: runs.append([s])
    R=[(uni([s['b'] for s in r]),r) for r in runs]; out=[]
    while R:
        # le premier : aucun autre n'est au-dessus de lui, ni à sa gauche à la même hauteur
        def avant(a,b):
            ov=min(a[1]+a[3],b[1]+b[3])-max(a[1],b[1])
            if ov>.5*min(a[3],b[3]) and min(a[0]+a[2],b[0]+b[2])-max(a[0],b[0])<.02: return a[0]<b[0]
            return a[1]<b[1]
        k=next((i for i,(a,_) in enumerate(R) if not any(j!=i and avant(b,a) for j,(b,_) in enumerate(R))),min(range(len(R)),key=lambda i:R[i][0][1]))
        out+=R.pop(k)[1]
    return out
PUCE=re.compile(r"^\s*([•●▪■►▶➤\uf000-\uf0ff*]|[-–] ?(?=[A-ZÀ-Ýa-z«])|\d{1,2} ?[-).°/] ?|[a-h] ?[-).] ?(?=\S{2}))\s*")
ARTI=re.compile(r"(un|une|des|le|la|les|l[’']|du|de|je|j[’']|tu|il|elle|on|nous|vous|ils|elles|être|avoir)\b",re.I)
TROU = None     # pages lues sur l'image : dit si des points de suspension sont imprimés entre deux morceaux
LOIN = False    # pages lues sur l'image : la suite d'une case peut venir après ses voisines
def blocs(L):
    out=[]
    for s in L:
        if LOIN and re.match(r"[a-zà-ÿœ]",s['t']):
            q=next((q for q in out[:-1][-8:] if 0<cy(s['b'])-cy(q[-1]['b'])<.021 and not FIN.search(q[-1]['t']) and len(q[-1]['t'].split())>1 and (abs(s['b'][0]-q[-1]['b'][0])<.012 or abs(s['b'][0]+s['b'][2]/2-q[-1]['b'][0]-q[-1]['b'][2]/2)<.012)),None)
            if q: q.append(s);continue
        if out:
            p=out[-1][-1];a,b=p['b'],s['b'];h=max(a[3],b[3])
            droite=max(q['b'][0]+q['b'][2] for q in L if q['b'][0]<a[0]+a[2] and q['b'][0]+q['b'][2]>a[0])
            sous=0<cy(b)-cy(a)<h*(2.4 if re.match(r'[a-zà-ÿ]',s['t']) and len(p['t'])>45 else 1.75) and b[0]<a[0]+a[2] and b[0]+b[2]>a[0] and abs(p['s']-s['s'])<=1
            plein=a[0]+a[2]>droite-.06
            just=abs(a[0]+a[2]-droite)<.006 and a[2]>.3 and sum(abs(q['b'][0]+q['b'][2]-droite)<.004 for q in L)>=2
            bas=re.match(r"[a-zà-ÿœ(,;:»?!]",s['t']) and not re.match(r"[a-h] ?[-)] ",s['t'])
            m1,m2=p['t'].split(),s['t'].split()
            petits=len(m1)<=3 and len(m2)<=3 and (len(m1)==len(m2)==1 or bool(ARTI.match(p['t']) and ARTI.match(s['t']))) and not p['t'].endswith((',','-'))
            liste=len(re.findall(r" ?[-–] ",p['t']))>=2
            lien=re.search(r"(,|\b(le|la|les|un|une|des|de|du|et|ou|à|au|aux|en|par|pour|dans|sur|avec|que|qui|son|sa|ses|M\.|Mme|ton|ta|tes))$",p['t'])
            fini=re.search(r"[.?!:;][»”\s\)]*$",p['t'])
            puce=PUCE.match(s['t'])
            memeligne=len({round(cy(q['b']),3) for q in L if abs(cy(q['b'])-cy(a))<.004 and q is not p})
            seul=len(s['t'])<26 and len(p['t'])>45 and any(abs(cy(q['b'])-cy(b))<.004 and q is not s and q['b'][0]>b[0] for q in L)   # rangée de mots sous une consigne
            if sous and not petits and not seul and not (':' in p['t'][:28] and ':' in s['t'][:28]) and not (liste and not p['t'].rstrip().endswith('-') and not bas):
                if not fini and (bas and not (liste and not plein) or not puce and (just or lien)): out[-1].append(s);continue
                if fini and just and not puce and abs(a[0]-b[0])<.05 and p['f'][:12]==s['f'][:12] and a[2]>.5: out[-1].append(s);continue
        out.append([s])
    return out
def dire(t):
    s=re.sub(r"[•●▪■►▶➤\uf000-\uf0ff*]"," ",t);s=re.sub(r"^\s*(\d{1,2} ?[-)]|\d{1,2} ?[.°] (?=\w)|[a-h] ?\)) ?","",s);s=re.sub(r"^[\s«]*[-–]\s*","",s)
    s=re.sub(r"[.…]{4,}|…( ?…)+"," … ",s);s=s.replace("(^)"," ").replace("©"," ").replace("[...]",",").replace("[…]",",").replace("[, ]",",").replace("≠"," contraire de ").replace("×"," fois ");s=re.sub(r"\s*(-+|-)?[>˃](\s|$)",", ",s);s=re.sub(r"\s*…\s*(?=\S)",", ",s).lstrip(", ")
    s=re.sub(r"\s[-–]+\s|(?<=\w)[-–]\s|\s[-–](?=\w)",", ",s)
    s=re.sub(r"\s*(→|➔|⇒)\s*",", ",s).replace("N. B","Note bien").replace("[..]","").replace("= "," égale ").replace("_"," ")
    s=re.sub(r"\((e|s|es|x|ne|le|nt|trice)\)(?=\W|$)",lambda m:"" if re.search(r"\w ?\("+m[1]+r"\)",t) and m[1]!='nt' and len(m[1])<3 and not re.search(r"(un|le|l’accent|\)) \("+m[1],t,re.I) else m[1],s) if re.search(r"\w\((e|s|es|x|ne|le)\)|invité \(e\)",t) else s
    return re.sub(r"\s+([,.])",r"\1",re.sub(r"(, ?)+",", ",re.sub(r"\s{2,}"," ",s))).strip(" ,–-")
def part_box(l,a,z):
    """cadre des caractères a..z d'une ligne"""
    ws=[w for i,w in enumerate(l['w']) if w[0]<z and (l['w'][i+1][0] if i+1<len(l['w']) else 1e9)>a]
    if not ws: return None
    return [ws[0][1],l['b'][1],round(ws[-1][2]-ws[0][1],4),l['b'][3]]
def element(t,bs,c=0):
    s=dire(t)
    if not re.search(r"[A-Za-zÀ-ÿœ0-9]",s) or re.match(r'(https?:|www\.)',s): return None
    t=re.sub(r"[•●▪■►▶➤\uf000-\uf0ff*]","",t).strip()
    o=dict(b=uni(bs),t=t)
    if s!=t:o['s']=s
    if c:o['c']=c
    if len(bs)>1:o['_l']=[list(x) for x in bs]
    return o
def elements(bl):
    if len(bl)==1 or True:
        T='';lim=[]
        for l in bl:
            if T and T.endswith('-') and not T.endswith(' -') and re.match('[a-zà-ÿ]',l['t']) and not re.search(r"[a-z]{3,}-$",T): pass
            elif T: 
                if re.search(r"[a-zà-ÿ]{2}-$",T) and re.match('[a-zà-ÿ]',l['t']) and ' - ' not in T: T=T[:-1] if not re.search(r"\b(grands?|cache|arrière|demi|petits?|rendez|peut)-$",T) and not re.search(r"(il|elle|on|tu|nous|vous|ce|là|je|les|le|la|toi|moi)$",l['t'].split()[0].strip('.,?!')) else T
                else: T+=' '
            lim.append(len(T));T+=l['t']
        def box(a,z):
            out=[]
            for l,k in zip(bl,lim):
                if k<z and k+len(l['t'])>a:
                    b=part_box(l,max(0,a-k),z-k)
                    if b: out.append(b)
            return out
        # liste de mots
        body=PUCE.sub('',T) if not re.match(r"\s*[-–]",T) else T
        ws=re.split(r"\s+[-–]+\s*|\s*[-–]+\s+",body.rstrip(' .-'))
        ws=[w for w in ws if w.strip()]
        if len(ws)>=3 and max(len(w.split()) for w in ws)<=4 and not re.search(r"[?!]",T):
            out=[];k=0
            for w in ws:
                m=re.match(r"^(.{3,60}?) ?: ?(.+)$",w)
                for q in ([m[1]+' :',m[2]] if m else [w]):
                    q=q.strip()
                    key=q.rstrip(' :');a=T.find(key,k)
                    if a<0: continue
                    k=a+len(key);b=box(a,k)
                    coupe=next((m for l,m in zip(bl,lim) if a<m<k),None)   # deux mots de part et d'autre d'un retour à la ligne
                    if coupe and not re.search(r"\b(le|la|les|un|une|des|de|du|à|au|aux|en|et)$|-$",T[a:coupe].strip()):
                        out+=[e for e in (element(T[a:coupe].strip(),box(a,coupe-1)),element(T[coupe:k],box(coupe,k))) if e];continue
                    e=element(q,b) if b else None
                    if e:
                        if len(b)>1: e['r']=b
                        out.append(e)
            return out
        # phrases
        if len(bl)>=2 and len(T)>90:
            out=[];a=0
            cuts=[m.end() for m in re.finditer(r"(?<![A-Z])(?<!\bM)(?<!\bMme)[.?!…]+[»”\"]?\s+(?=[«\"“–-]?\s*[A-ZÀ-Ý])",T)]+[len(T)]
            P=[]
            for z in cuts:
                if P and (z-P[-1][0]<70 or z-a<25): P[-1][1]=z
                else: P.append([a,z])
                a=z
            Q=[]
            def couper(a,z):
                if z-a>250:
                    m=(a+z)/2;k=[x.end() for x in re.finditer(r"[;:,]\s",T[a:z]) if 50<x.end()<z-a-50]
                    if k:
                        k=min(k,key=lambda x:abs(a+x-m)-(30 if T[a+x-2] in ';:' else 0));couper(a,a+k);couper(a+k,z);return
                Q.append([a,z])
            for a,z in P: couper(a,z)
            P=Q
            for i,(a,z) in enumerate(P):
                bs=box(a,z-1);e=element(T[a:z].strip(),bs,0 if i==len(P)-1 else 1 if T[a:z].rstrip()[-1] in ',;:' else 2)
                if e and len(bs)>1 and (len(P)>1): e['r']=bs
                if e: out.append(e)
            return out
        e=element(T,[l['b'] for l in bl]);return [e] if e else []
def page(S,n,journal):
    S=[s for s in S if s['b'][2]<1.01 and s['b'][0]>-.01 and s['s']>=6 and s['b'][1]>.005]
    S=[s for s in S if not entete(s)]
    for s in S:s['_col']=0
    H=[s for s in S if titre(s) and re.search(r"[A-Za-z]{3}",s['t'])]
    # titres sur plusieurs morceaux
    T=[]
    for h in sorted(H,key=lambda h:(round(cy(h['b'])/.006),h['b'][0])):
        q=next((t for t in T if abs(cy(t['b'])-cy(h['b']))<.008 and -.01<h['b'][0]-t['b'][0]-t['b'][2]<.03 or 0<cy(h['b'])-cy(t['b'])<.024 and abs(h['b'][0]+h['b'][2]/2-t['b'][0]-t['b'][2]/2)<.05 and not CONNUS.match(h['t'])),None)
        if q: q['t']+=' '+h['t'];q['b']=uni([q['b'],h['b']])
        else: T.append(dict(h))
    ids={id(h) for h in H};C=[s for s in S if id(s) not in ids]
    # gros titre rouge au-dessous du bandeau ou titre du texte
    G=[s for s in C if s['s']>=17 and s['c'] in('0.0,1.0,1.0,0.0',) and len(s['t'])>3]
    Z=[dict(t=t['t'],b=t['b'],h=1,e=[]) for t in T]
    for g in sorted(G,key=lambda s:s['b'][1]):
        q=next((z for z in Z if not z['h'] and 0<=g['b'][1]-z['b'][1]<.1 and g['b'][1]-(z['l']['b'][1])<.045),None)
        if q: q['e'].append(g);q['l']=g;q['t']+=' '+g['t']
        else: Z.append(dict(t=g['t'],b=g['b'],h=0,e=[g],l=g))
    gi={id(g) for g in G};C=[s for s in C if id(s) not in gi]
    if not Z or min(s['b'][1] for s in C or [dict(b=[0,9])])<min(z['b'][1] for z in Z)-.012: Z.append(dict(t='',b=[0,0,.99,.001],h=2,e=[]))
    rows=[]
    for z in sorted(Z,key=lambda z:cy(z['b'])):
        if rows and cy(z['b'])-cy(rows[-1][0]['b'])<.03 and all(z['b'][0]>=r['b'][0]+r['b'][2]-.01 or z['b'][0]+z['b'][2]<=r['b'][0]+.01 for r in rows[-1]): rows[-1].append(z)
        else: rows.append([z])
    for r in rows:r.sort(key=lambda z:z['b'][0])
    lots=[[] for _ in rows]
    for s in C:
        k=[i for i,r in enumerate(rows) if min(z['b'][1] for z in r)<=s['b'][1]+.004]
        lots[k[-1] if k else 0].append(s)
    # un encadré à droite : ce qui est à sa gauche continue la partie d'avant
    for i in range(1,len(rows)):
        z=rows[i][0]
        if len(rows[i])==1 and z['h']==1 and z['b'][0]>.45 and lots[i]:
            for x in [z['b'][0]-.02*k for k in range(0,9)]:
                g=[s for s in lots[i] if s['b'][0]+s['b'][2]<=x+.004]
                if g and len(g)<len(lots[i]) and all(s['b'][0]>=x-.004 for s in lots[i] if s not in g):
                    lots[i]=[s for s in lots[i] if s not in g];lots[i-1]+=g;break
    for r,l in zip(rows,lots):
        bornes=[]
        for a,b in zip(r,r[1:]):
            lo,hi=a['b'][0]+a['b'][2]*.5,b['b'][0]+b['b'][2]*.5;best=None
            x=lo
            while x<=hi:
                n_=sum(s['b'][0]<x-.002 and s['b'][0]+s['b'][2]>x+.002 for s in l);d=min([abs(s['b'][0]-x) for s in l]+[abs(s['b'][0]+s['b'][2]-x) for s in l]+[1])
                if best is None or (n_,-min(d,.03))<best[0]: best=((n_,-min(d,.03)),x)
                x+=.004
            bornes.append(best[1])
        for s in l:
            m=s['b'][0]+min(s['b'][2]/2,.02);r[sum(m>x for x in bornes)]['e'].append(s)
    out=[]
    for r in rows:
        for z in r:
            if not z['e']: continue
            E=[]
            corps=[s for s in z['e'] if s['s']>=17 and z['h']==0 and s in z['e'][:4]]
            for part in ([corps] if corps else [])+[[s for s in z['e'] if s not in corps]]:
                L=lignes(ordre(part))
                # trous de lettres : « le caf  - pr  parer »
                bad=[s for s in L if re.match(r"^- \w{1,3}$|^\w{1,3} -$|^\w{1,4} - \S+ \w{1,3}$",s['t'])]
                ys=[cy(s['b']) for s in bad]
                if len(bad)>=4:
                    k=[s for s in L if any(abs(cy(s['b'])-y)<.005 for y in ys)];journal.append((n,'trous',' | '.join(s['t'] for s in k)[:160]));L=[s for s in L if s not in k]
                if part is corps:
                    if L: 
                        e=element(' '.join(s['t'] for s in L),[s['b'] for s in L]);E+= [e] if e else []
                    continue
                for bl in blocs(L): E+=elements(bl)
            if E: out.append(dict(n=(z['t'] or 'La page').strip(' :.') if z['h']!=0 else z['t'],h=z['h'],z=z['b'] if z['h']==1 else (E[0]['b'] if z['h']==0 else None),e=E))
    cadres(out); serrer(out)
    return out
def cadres(P):
    """une ligne par cadre (r) dès qu'un autre élément tombe dans le grand cadre"""
    E=[e for q in P for e in q['e']]
    def touche(b,c): return min(b[0]+b[2],c[0]+c[2])-max(b[0],c[0])>.004 and min(b[1]+b[3],c[1]+c[3])-max(b[1],c[1])>.35*min(b[3],c[3])
    for e in E:
        l=e.pop('_l',None)
        if l and 'r' not in e and any(touche(e['b'],c) for f in E if f is not e for c in f.get('r') or f.get('_l') or [f['b']]): e['r']=l
def serrer(P):
    """interligne serré : le cadre d'une ligne s'arrête où commence la suivante"""
    R=[c for q in P for e in q['e'] for c in (e.get('r') or ([e['b']] if e['b'][3]<.025 else []))]
    for c in R:
        for d in R:
            if 0<d[1]-c[1]<c[3] and d[1]-c[1]>c[3]*.5 and min(c[0]+c[2],d[0]+d[2])>max(c[0],d[0]): c[3]=round(d[1]-c[1],4)
def bouton(q,P):
    """la première place libre autour du titre : le bouton (5 % de la largeur sur un téléphone, marge du doigt en plus) ne doit cacher aucun élément"""
    els=[e.get('r',[e['b']])[0] for p in P for e in p['e']]; tous=[c for p in P for e in p['e'] for c in e.get('r',[e['b']])]
    b=q['z'] or q['e'][0].get('r',[q['e'][0]['b']])[0]; y0=b[1]+b[3]/2; best=None
    for k,(x,dy) in enumerate((x,dy) for dy in (0,-.008,-.014,.01) for x in (b[0]+b[2]+.018,b[0]+b[2]+.03,b[0]-.075,b[0]-.1,.012,.935,b[0]+b[2]+.06,b[0]+b[2]+.1,b[0]+b[2]+.16,b[0]+b[2]+.22)):
        if not .005<=x<=.945: continue
        y=y0+dy
        cache=sum(all(x-.03<c[0]+c[2]*u<x+.092 and y-.042<c[1]+c[3]/2<y+.024 for u in (.2,.5,.8)) for c in els)
        dessus=sum(c[0]<x+.047 and c[0]+c[2]>x-.002 and abs(c[1]+c[3]/2-y)<.012+c[3]/2 for c in tous)
        n=(cache,dessus,k)
        if best is None or n<best[0]: best=(n,[round(x,4),round(y,4)])
    return best[1]
def propre(s):
    N=lambda t:unicodedata.normalize('NFC',t)
    s['w']=[[len(N(s['t'][:k])),a,b] for k,a,b in s['w']];s['t']=re.sub(r"(?<=\w)[‛›‘](?=\w)","’",re.sub("[΄ʹ′´`']","’",N(s['t'])))
    return s
def construire(d,sauf,finir=None):
    J=[];out={}
    for n,p in d.items():
        if int(n) in sauf: continue
        P=page([propre(s) for s in p['s']],n,J)
        if not P: J.append((n,'vide',''));continue
        if finir: finir(P,n)
        for q in P:q['p']=bouton(q,P)
        out[n]=[{k:v for k,v in (('n',q['n']),('p',q['p']),('e',q['e']),('z',q['z'] if q['h']==1 else None)) if v} for q in P]
    return out,J
# (niveau, page, texte lu, texte juste) : fautes d’extraction ; « » retire l’élément
CORRECTIONS = [
]

def corriger(lv, pages):
    for l, n, a, j in CORRECTIONS:
        if l != lv: continue
        trouve = 0
        for q in pages[str(n)]:
            for e in list(q["e"]):
                if e["t"] != a: continue
                trouve = 1; e.pop("s", None)
                if j: e["t"] = j; s = dire(j); s != j and e.update(s=s)
                else: q["e"].remove(e)
        if not trouve: raise SystemExit(f"correction sans effet : {lv} p. {n} « {a} »")

if __name__ == "__main__":
    for lv in sys.argv[2:] or ["cm1", "cm2", "ce6"]:
        f = f"{sys.argv[1]}/{lv}.pdf"
        with pdfplumber.open(f) as q: N = len(q.pages)
        with mp.Pool(4) as po: d = dict(po.imap_unordered(lire, [(f, n) for n in range(N)], 4))
        acts = json.load(open(f"{ICI}/../data/{lv}-activities.json", encoding="utf-8"))
        sauf = {a["pdfPage"] for a in acts if a["type"] in ("oral", "chant", "poesie")} | set(range(1, 8))
        o, J = construire({str(k): d[k] for k in sorted(d)}, sauf); corriger(lv, o)
        json.dump(o, open(f"{ICI}/../data/{lv}-parties.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(lv, len(o), "pages,", sum(map(len, o.values())), "parties,", sum(len(q["e"]) for p in o.values() for q in p), "éléments"); [print("  p.", *j) for j in J]
