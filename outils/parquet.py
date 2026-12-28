# Prolonge le parquet du décor : même perspective, couleurs prélevées sur l’image d’origine.
import numpy as np
from pathlib import Path
from PIL import Image
# back : bas du mur ; H : horizon ; slope, span : pente et largeur d’une lame au bord ; ov : raccord ; ext : hauteur ajoutée
def sol(src,back,H,slope,span,xc,ov,ext,out,seed=4,n=5):
    im=Image.open(src).convert('RGB');W,Hh=im.size;a=np.asarray(im).astype(np.float32)
    d0=Hh-H;S=2;y=(np.arange((ov+ext)*S)+.5)/S+Hh-ov;x=(np.arange(W*S)+.5)/S
    Y,X=np.meshgrid(y,x,indexing='ij');d=(Y-H)
    u=(X-xc)/d; v=-(d0/slope)/d                       # plan du sol (hauteur 1)
    w=(span/d0)*np.sqrt(2)/n                            # largeur d’une lame
    p=(u+v)/np.sqrt(2)/w;q=(u-v)/np.sqrt(2)/w
    i=np.floor(p).astype(int);j=np.floor(q).astype(int);k=(i-j)%(2*n);hz=k<n;k2=(j-i-1)%(2*n)
    fi,fj=p-i,q-j
    al=np.where(hz,k+fi,k2+fj);ac=np.where(hz,fj,fi)      # le long, en travers
    A=np.where(hz,i-k,i);B=np.where(hz,j,j-k2)
    h=((A*73856093)^(B*19349663)^(hz*83492791)^seed)&0xffffff
    r=lambda s:((h*(2654435761+s*2)>>7)&0xffff)/65535.
    r1,r2,r3=r(1),r(9),r(23)
    f=a[Hh-26:Hh-3,int(W*.35):int(W*.8)].reshape(-1,3);m=f.mean(0);lum=f.mean(1);sd=lum.std()
    dark,bright=f[lum<np.percentile(lum,30)].mean(0),f[lum>np.percentile(lum,70)].mean(0)
    # veines : bruit étiré le long de la lame
    rng=np.random.default_rng(seed);N=rng.normal(size=(512,1024)).astype(np.float32)
    ker=np.ones(41)/41;N=np.apply_along_axis(lambda t:np.convolve(np.r_[t[-20:],t,t[:20]],ker,'valid'),1,N);N=(N+np.roll(N,1,0)*.6);N/=N.std()
    gx=al*46+r1*900;gy=ac*34+r2*480+np.sin(al*1.3+r3*6)*1.2
    x0=np.floor(gx).astype(int);y0=np.floor(gy).astype(int);tx=gx-x0;ty=gy-y0;g=lambda a_,b_:N[b_%512,a_%1024]
    gr=(g(x0,y0)*(1-tx)+g(x0+1,y0)*tx)*(1-ty)+(g(x0,y0+1)*(1-tx)+g(x0+1,y0+1)*tx)*ty
    t=np.clip(.5+(r1-.5)*1.25+gr*.10,-.2,1.2)[...,None]
    c=dark*(1-t)+bright*t
    c*=(1+(r2-.5)*.05)[...,None]
    px=1/(w*d)                                           # un pixel, en largeur de lame
    e=np.minimum(np.minimum(ac,1-ac),np.minimum(al,n-al));gap=np.clip(1.15-e/(px*.9+.012),0,1);c*=(1-.34*gap)[...,None]
    c*=(1+.05*np.clip(1-abs(ac-.12)/.06,0,1))[...,None]
    # lumière : la dernière rangée d’origine, floutée, puis un ton uni
    row=a[Hh-22:Hh-2].mean(0);kk=121;row=np.stack([np.convolve(np.pad(row[:,z],kk//2,'edge'),np.ones(kk)/kk,'valid') for z in range(3)],1)/m
    row=row.mean(1,keepdims=True)*[1.01,1,.97];row=np.repeat(row,S,0);far=np.clip((Y-Hh)/(ext*.55),0,1)[...,None];c*=np.clip(row,.86,1.2)[None]*(1-far)+far
    c*=(1-.10*np.clip((Y-Hh)/ext,0,1))[...,None]
    o=Image.fromarray(np.clip(c,0,255).astype(np.uint8)).resize((W,ov+ext),Image.LANCZOS)
    al_=np.clip((np.arange(ov+ext)+.5)/ov,0,1);al_=al_*al_*(3-2*al_);o.putalpha(Image.fromarray(np.repeat((al_*255).astype(np.uint8)[:,None],W,1)))
    o.save(out,quality=80,method=6)
U = str(Path(__file__).resolve().parent.parent / "media/ui") + "/"
sol(U+'bibliotheque.webp',835,500,.19,78,900,34,900,U+'bibliotheque-sol.webp')
sol(U+'bibliotheque-mobile.webp',1581,900,.16,137,470,44,1950,U+'bibliotheque-sol-mobile.webp')
