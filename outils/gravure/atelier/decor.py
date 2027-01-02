# Le décor du vrai jeu, gravé deux fois : papier noir et encre crème (soir), papier crème et encre noire (jour).
import numpy as np, math, sys, os
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt
K=4; OS=np.array((232,226,210)); NOIR=np.array((13,13,15)); ROUGE=np.array((214,52,38)); PAPIER=np.array((232,226,210))
SORTIE='/home/claude/hurlelune-v3/jeu/img/'
np.seterr(all='ignore')
class Plaque:
    """x0..x1, y0..y1 en points d'écran ; jour : on grave en noir sur papier crème"""
    def __init__(s,x0,y0,x1,y1,jour=False,graine=7):
        s.b=(x0,y0,x1,y1); s.W,s.H=x1-x0,y1-y0; s.jour=jour; rng=np.random.default_rng(graine)
        Y,X=np.mgrid[0:s.H*K,0:s.W*K].astype(np.float32); s.X=X/K+x0; s.Y=Y/K+y0
        def bruit(t):
            n=rng.standard_normal((s.H*K//8+2,s.W*K//8+2)); n=gaussian_filter(n,t*K/8); n/=n.std(); return np.asarray(Image.fromarray(n.astype(np.float32)).resize((s.W*K,s.H*K),Image.BICUBIC))
        s.BR=bruit(14); s.FIN=bruit(2.2); s.T=np.full(s.X.shape,1. if jour else 0.); s.V=s.Y/4.2; s.R=np.zeros(s.X.shape,bool); s.M=np.zeros(s.X.shape,bool)
    def masque(s,pts,rond=None):
        i=Image.new('L',(s.W*K,s.H*K)); ImageDraw.Draw(i).polygon([((x-s.b[0])*K,(y-s.b[1])*K) for x,y in pts],fill=255); return np.asarray(i)>127
    def ell(s,x,y,a,b=None): b=b or a; return ((s.X-x)/a)**2+((s.Y-y)/b)**2<1
    def p(s,m,ton,champ=None,bord=0,halo=1.6):
        """ton : clarté de 0 (encre pleine la nuit, noir le jour) à 1"""
        m=np.broadcast_to(m,s.X.shape); t=np.broadcast_to(ton,s.X.shape); s.T=np.where(m,t,s.T); s.R&=~m
        if champ is not None: s.V=np.where(m,champ,s.V)
        if bord:
            d=distance_transform_edt(m)/K; dd=distance_transform_edt(~m)/K; trait,vide=(0.,1.) if s.jour else (1.,0.)
            s.T=np.where(m&(d<bord),trait,s.T); s.T=np.where((~m)&(dd<halo),vide,s.T); s.M|=dd<halo
        else: s.M|=m
    def rouge(s,m): s.R|=m; s.T=np.where(m,1,s.T); s.M|=m
    def sortir(s,nom,q=82,e=3,plein=False,gamma=1.):
        v=s.V+s.BR*.16; t=np.clip(s.T+s.FIN*.05*(s.T>.03)*(s.T<.97),0,1); t=np.where(t<.07,0,np.where(t>.93,1,t)); c=np.abs((v%1)-.5)
        on=(c<t*.5) if not s.jour else ~(c<(1-t)*.5); on=np.where(t>=1,True,np.where(t<=0,False,on))
        im=np.where(on[...,None],OS,NOIR); im=np.where((s.R&on)[...,None],ROUGE,im); a=np.full(s.X.shape,255) if plein else s.M*255
        i=Image.fromarray(np.dstack([im,a]).astype(np.uint8),'RGBA').resize((round(s.W*e),round(s.H*e)),Image.LANCZOS)
        # peu de tons, aucune perte : les traits restent nets et le fichier est deux fois plus léger
        z=np.asarray(i).astype(np.float32); r=(z[...,0]-z[...,1])>38; t=np.where(r,(z[...,0]-13)/201,(z[...,0]-13)/219).clip(0,1); n=5; t=np.round(t*n)/n; c=NOIR+(np.where(r[...,None],ROUGE,OS)-NOIR)*t[...,None]; al=np.round(z[...,3:]/63.75)*63.75
        o=np.dstack([np.round(c),al]); o[al[...,0]<1]=0; i=Image.fromarray(o.clip(0,255).astype(np.uint8)); i=i.convert('RGB') if plein else i
        f=SORTIE+nom+'.webp'; i.save(f,lossless=True,quality=100,method=6); print(nom,i.size,os.path.getsize(f)//1024,'Ko'); return i
def maison(P,x,b,l,h,ft,fen=(),ton=.3,chem=None):
    X,Y,j=P.X,P.Y,P.jour
    if chem:
        cx,ch=chem; P.p(P.masque([(cx-3.4,b-h-ft*.35),(cx-3.4,b-h-ch),(cx+3.4,b-h-ch),(cx+3.4,b-h-ft*.35)]),np.where(X<cx,.95,.55) if j else np.where(X<cx,.6,.2),Y/2.8,1)
    m=P.masque([(x,b),(x,b-h),(x+l,b-h),(x+l,b)]); P.p(m,np.clip(1.06-(X-x)/l*.42,.5,1) if j else ton*np.clip(1.5-(X-x)/l,.35,1.5),X/3.4,1)
    r=P.masque([(x-6,b-h+3),(x+l/2,b-h-ft),(x+l+6,b-h+3)]); P.p(r,np.where(X<x+l/2,.72,.36) if j else np.where(X<x+l/2,.62,.28),(Y+np.abs(X-x-l/2)*.15)/3.6,1.1)
    for fx,fy,fl,fh in fen:
        c=P.masque([(fx-2,fy-2),(fx+fl+2,fy-2),(fx+fl+2,fy+fh+2),(fx-2,fy+fh+2)]); g=P.masque([(fx,fy),(fx+fl,fy),(fx+fl,fy+fh),(fx,fy+fh)]); k=(np.abs(X-fx-fl/2)<.7)&(Y>fy)&(Y<fy+fh)
        if j: P.p(c,1); P.p(g,.0); P.p(k,1)
        else: P.p(c,0); P.p(g,1); P.p(k,0)
def clocher(P,jx=193):
    X,Y,j=P.X,P.Y,P.jour
    P.p(P.masque([(jx-15,760),(jx-15,706),(jx+15,706),(jx+15,760)]),np.clip(1.02-(X-jx+15)/30*.4,.5,1) if j else .3,X/3.4,1); P.p(P.masque([(jx-21,708),(jx,650),(jx+21,708)]),np.where(X<jx,.7,.32) if j else np.where(X<jx,.65,.25),Y/3.4,1)
    P.p(P.masque([(jx-1,652),(jx-1,636),(jx+1,636),(jx+1,652)]),0 if j else 1); P.p(P.masque([(jx-5,640),(jx-5,642),(jx+5,642),(jx+5,640)]),0 if j else 1)
    if j: P.p(P.ell(jx,724,6.6),0); P.p(P.ell(jx,724,5),1); P.p((np.abs(X-jx)<.7)&(Y>720)&(Y<724.6),0); P.p((np.abs(Y-724)<.7)&(X>jx-.6)&(X<jx+3.4),0)
    else: P.p(P.ell(jx,724,5),1)
def sapin(P,x,b,h):
    X,Y,j=P.X,P.Y,P.jour
    for i in range(6):
        y=b-h+h*i/6.4; l=h*.06*(i+1.6); P.p(P.masque([(x,y-h*.08),(x+l,y+h*.2),(x+l*.3,y+h*.17),(x-l*.3,y+h*.17),(x-l,y+h*.2)]),np.where(X<x,.62,.24) if j else np.where(X<x,.5,.14),(Y+np.abs(X-x)*-.7)/3)
def village(jour):
    P=Plaque(-50,620,440,800,jour); X,Y=P.X,P.Y
    for x,b,h in[(-38,700,80),(-16,712,60),(8,704,84),(376,700,90),(404,706,74),(428,696,92)]: sapin(P,x,b,h)
    maison(P,30,752,52,42,40,[(44,724,8,11),(62,724,8,11)],chem=(70,38)); maison(P,118,758,38,30,30,[(132,738,9,10)],.4)
    maison(P,234,758,46,34,34,[(244,734,8,11),(262,734,8,11)],.35,chem=(268,32)); maison(P,312,752,54,40,40,[(324,724,9,11),(344,724,9,11)])
    maison(P,-34,756,40,32,32,[(-18,734,9,11)],.36); maison(P,392,758,44,34,32,[(408,736,9,11)],.34); clocher(P)
    s=750+3*np.sin(X/40); P.p(Y>s,np.clip(.78+(Y-750)/60,0,1) if jour else np.clip(.36-(Y-750)/110,0,.36),(Y-3*np.sin(X/40))/4.4)
    return P
def avant(jour):
    P=Plaque(-50,470,440,800,jour)
    for x,bb,h in[(-44,812,200),(436,812,180),(-12,806,290),(30,812,150),(402,806,262),(364,812,130)]: sapin(P,x,bb,h)
    return P
def colline(jour):
    P=Plaque(-50,520,440,800,jour); X,Y=P.X,P.Y; c=545+18*np.sin(X/60)+6*np.sin(X/21)
    P.p(Y>c,np.clip(.62+(Y-c)/200,.5,1) if jour else np.clip(.5-(Y-545)/330,.08,.5),(Y-18*np.sin(X/60))/4.2,1); return P
def foret(jour):
    """une frise de sapins qui se répète, pour les écrans larges"""
    P=Plaque(0,620,400,800,jour,3); X,Y=P.X,P.Y; r=np.random.default_rng(5); l=[(x,730+r.uniform(-14,20),r.uniform(62,112)) for x in np.arange(4,400,17)]
    for x,b,h in sorted(l,key=lambda q:q[1]):
        for dx in(-400,0,400): sapin(P,x+dx,b,h)
    s=742+4*np.sin(X/400*2*np.pi*3); P.p(Y>s,np.clip(.78+(Y-742)/60,0,1) if jour else np.clip(.34-(Y-742)/110,0,.34),(Y-4*np.sin(X/400*2*np.pi*3))/4.4); return P
def lune():
    P=Plaque(-150,-150,150,150); X,Y=P.X,P.Y; R=140; r=np.hypot(X,Y); m=r<R; o=np.clip((X*.7+Y*.7)/R,-1,1); P.p(m,np.clip(1.15-np.clip(o,0,1)**1.6*.95*(r/R)**2,.15,1),(Y+(X/R)**2*14)/3.8,0)
    for a,b,c in[(-52,-92,19),(36,-108,11),(74,-76,15),(6,-84,6),(-104,44,13),(-70,82,9),(112,34,10),(-96,-34,8),(28,64,17),(66,92,8),(-24,108,7),(88,-10,6),(-34,24,11)]:
        q=np.hypot(X-a,(Y-b)*1.15); P.p((q<c)&m,np.clip(.35+.6*(X-a+c)/(2*c),.3,1),q/2.6)
    d=R-r; P.T=np.where((d>0)&(d<1.3),1,P.T); P.M=r<R+.3; return P
if __name__=='__main__':
    q=sys.argv[1:] or ['tout']; t='tout' in q
    for j,s in((False,'n'),(True,'j')):
        for n,f in(('village',village),('avant',avant),('colline',colline),('foret',foret)):
            if t or n in q: f(j).sortir(f'{n}-{s}',e={'foret':2.25,'colline':2.5,'avant':2.5}.get(n,3))
    if t or 'lune' in q: lune().sortir('lune',80)
