# Le théâtre d'ombres : les mêmes dessins, découpés dans du papier noir, avec un trait de lumière et des fenêtres de papier clair.
import numpy as np, cv2, math, base64
import moteur
from moteur import ENV,E,T,L,R
from shapely.geometry import Polygon,MultiPolygon
from shapely.ops import unary_union
def union(g):
    l=[]
    for a in g:
        p=Polygon(a) if len(a)>2 else None
        if p is not None: p=p if p.is_valid else p.buffer(0); l.append(p)
    return unary_union(l)
def morceaux(p):
    """les contours, trous compris"""
    q=[x for x in (p.geoms if hasattr(p,'geoms') else [p]) if x.geom_type=='Polygon' and x.area>.3]; return [np.array(r.coords)[:-1] for x in q for r in [x.exterior,*x.interiors]],[np.array(x.exterior.coords)[:-1] for x in q]
N='#1a0e0b'; O='#ffc65c'; CR='#fff0cf'; RG='#c8281c'; AM='#ffcf78'; MI='#b9581f'; PEAU='#ffdc9a'; OMB='#e79a45'
def d(p): return 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in p)+'Z'
class Papier:
    """même vocabulaire que Feuille, mais produit un dessin vectoriel"""
    vectoriel=True
    def __init__(s,l,h,ox=0,oy=0): s.l,s.h,s.ox,s.oy=l,h,ox,oy; s.pile=[np.array([[1.,0,0],[0,1,0]])]; s.o=[]; s.defs=[]; s.fond=np.zeros((int(h)+80,int(l)+80),np.uint8); s.k=0; s.trait=1.5; s.peau=0
    au=moteur.Feuille.au
    def __enter__(s): return s
    def __exit__(s,*a): s.pile.pop()
    def _g(s,p):
        q=p if isinstance(p,(list,tuple)) and len(p) and np.ndim(p[0])==2 else [p]; M=s.pile[-1]; return [np.asarray(a,float)@M[:,:2].T+M[:,2] for a in q]
    def _px(s,a): return np.round(np.c_[a[:,0]-s.ox+s.l/2+40,a[:,1]-s.oy+s.h/2+40]).astype(np.int32)
    def sous(s,g):
        m=np.zeros_like(s.fond); [cv2.fillPoly(m,[s._px(a)],1) for a in g]; n=m.sum(); return (s.fond[m>0].mean() if n else s.fond[tuple(np.clip(s._px(g[0])[0][::-1],0,np.array(s.fond.shape)-1))]),n
    def peindre(s,g,c): [cv2.fillPoly(s.fond,[s._px(a)],c) for a in g]
    def f(s,p,ton=.5,champ='y',p_=2.7,b=1.1,h=1.5,r=0,dans=None,sauf=None,br=1.,creux=0,o=None):
        g=s._g(p); q=np.vstack(p if isinstance(p,(list,tuple)) and np.ndim(p[0])==2 else [p]).astype(float); ech=math.sqrt(abs(np.linalg.det(s.pile[-1][:,:2])))
        if isinstance(ton,str):
            a0,a1,b0,b1=q[:,0].min(),q[:,0].max(),q[:,1].min(),q[:,1].max(); u,v=np.meshgrid(np.linspace(-.7,.5,7),np.linspace(-.6,.6,7)); x,y=(a0+a1)/2+u*(a1-a0)/2,(b0+b1)/2+v*(b1-b0)/2; t=float(np.mean(np.clip(eval(ton,{**ENV,'x':x,'y':y,'u':u,'v':v,'d':5.,'n':0.,'X':x,'Y':y}),0,1)))
        else: t=float(ton)
        if creux: return
        if dans is not None or sauf is not None or len(g)>1:
            z=union(g); z=z.intersection(union(s._g(dans))) if dans is not None else z; z=z.difference(union(s._g(sauf))) if sauf is not None else z; c_,g=morceaux(z)
            if not g: return
            ch=''.join(d(a) for a in c_)
        else: ch=''.join(d(a) for a in g)
        clair,n=s.sous(g)
        if o: c=dict(C=CR,A=AM,M=MI,N=N,P=PEAU)[o]; tr=O if o=='N' else N
        elif s.peau and not r and t>.2: c,tr=PEAU,N
        elif r: c,tr=RG,N if h>0 else None
        elif t>=.88: c,tr=(CR if n<900 else AM),N if h>0 else None
        elif not b and h<=0 and t>.16: c,tr=(OMB if clair>=.5 else N),None
        elif t>=.6 and b: c,tr=MI,N
        elif t<=.04 and not b: c,tr=((O if n<260*ech*ech else N) if clair<.5 else N),None
        else: c,tr=N,(O if b and n>26 else None)
        st=f' stroke="{tr}" stroke-width="{s.trait if tr==O else 2*min(h,1.6)}" stroke-linejoin="round"'+(' paint-order="stroke"' if tr==N else '') if tr else ''
        if tr==O: s.o.append(f'<path d="{ch}" fill="{N}" stroke="{N}" stroke-width="{2*h+s.trait}" fill-rule="evenodd" stroke-linejoin="round"/>')
        s.o.append(f'<path d="{ch}" fill="{c}" fill-rule="evenodd"{st}/>'); s.peindre(g,1 if c!=N else 0)
    noir=lambda s,p,**k: s.f(p,0,b=0,h=0,**k)
    def blanc(s,p,h=0,**k): s.f(p,1,b=0,h=h,**k)
    def rouge(s,p,h=0,**k): s.f(p,1,b=0,h=h,r=1,**k)
    def texte(s,x,y,t,h=12,rot=0,ton=1,police='',rouge=0):
        M=s.pile[-1]; ech=math.sqrt(abs(np.linalg.det(M[:,:2]))); g=M@np.array([x,y,1.]); a=rot+math.degrees(math.atan2(M[1,0],M[0,0])); s.o.append(f'<text transform="translate({g[0]:.1f} {g[1]:.1f}) rotate({a:.1f})" font-family="Londrina" font-size="{h*ech*.92:.1f}" text-anchor="middle" dominant-baseline="central" fill="{O if ton>.5 else N}">{t}</text>')
    def brut(s,x): s.o.append(x)
    def ombre(s,p,q):
        """le côté du visage que la bougie n'éclaire pas"""
        s.k+=1; s.defs.append(f'<clipPath id="c{s.k}"><path d="{"".join(d(a) for a in s._g(p))}"/></clipPath>'); s.o.append(f'<path d="{"".join(d(a) for a in s._g(q))}" fill="{OMB}" clip-path="url(#c{s.k})"/>')
    def svg(s): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.l}" height="{s.h}" viewBox="{s.ox-s.l/2} {s.oy-s.h/2} {s.l} {s.h}" style="display:block"><defs>{"".join(s.defs)}</defs>{"".join(s.o)}</svg>'
POLICE=base64.b64encode(open('/home/claude/hurlelune-v3/demo/polices/londrina-solid-latin-900-normal.woff2','rb').read()).decode()
class Rendu:
    def __enter__(s):
        from playwright.sync_api import sync_playwright
        s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); s.g=s.b.new_page(device_scale_factor=3); s.g.set_content(f'<style>@font-face{{font-family:Londrina;src:url(data:font/woff2;base64,{POLICE})}}body{{margin:0}}</style><div id="z"></div><p style="font-family:Londrina">x</p>'); s.g.evaluate("()=>document.fonts.ready"); return s
    def __exit__(s,*a): s.b.close(); s.p.stop()
    def image(s,F):
        import io; from PIL import Image
        s.g.set_viewport_size({'width':int(F.l),'height':int(F.h)}); s.g.evaluate("x=>{document.querySelector('#z').innerHTML=x}",F.svg()); return np.asarray(Image.open(io.BytesIO(s.g.screenshot(omit_background=True,clip={'x':0,'y':0,'width':int(F.l),'height':int(F.h)}))).convert('RGBA'))
