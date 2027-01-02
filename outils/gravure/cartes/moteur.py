# Le burin : chaque forme est gravée de traits dont l'épaisseur suit la lumière. Unités de carte (cadre 230 x 330, centre 0,0), 3 points par unité.
import numpy as np, cv2, math, json, os, sys
from scipy.ndimage import gaussian_filter
PAS=1.; GRAS=1.; K=3; SS=2; OS=np.array((232,226,210),np.float32); NOIR=np.array((13,13,15),np.float32); ROUGE=np.array((214,52,38),np.float32)
_r=np.random.default_rng(11)
def _bruit(t,n=1700):
    a=_r.standard_normal((n//8,n//8)); a=gaussian_filter(a,t*K/8); a/=a.std(); return cv2.resize(a.astype(np.float32),(n,n),interpolation=cv2.INTER_CUBIC)
BR=_bruit(14); FIN=_bruit(2.6)
ENV={k:getattr(np,k) for k in('sin','cos','tan','exp','hypot','arctan2','abs','sqrt','maximum','minimum','where','sign','floor')}; ENV.update(clip=np.clip,pi=math.pi,max=np.maximum,min=np.minimum)
def L(p,n=9):
    """contour fermé adouci ; un point doublé fait un angle"""
    p=np.array(p,float); N=len(p); t=np.linspace(0,1,n,endpoint=False)[:,None]; o=[]
    for i in range(N):
        a,b,c,d=p[i-1],p[i],p[(i+1)%N],p[(i+2)%N]
        if (b==c).all(): o.append(b[None]); continue
        o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack(o)
def sym(p): return list(p)+[(-x,y) for x,y in list(p)[::-1]]
def E(x,y,a,b=None,r=0,n=48):
    b=b or a; t=np.linspace(0,2*np.pi,n,endpoint=False); c,s=np.cos(np.radians(r)),np.sin(np.radians(r)); u,v=a*np.cos(t),b*np.sin(t); return np.c_[x+u*c-v*s,y+u*s+v*c]
def R(x0,y0,x1,y1,r=0):
    if not r: return np.array([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],float)
    o=[]
    for cx,cy,a in((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)): t=np.radians(np.linspace(a,a+90,7)); o.append(np.c_[cx+r*np.cos(t),cy+r*np.sin(t)])
    return np.vstack(o)
def courbe(p,n=10):
    p=np.array(p,float); q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); t=np.linspace(0,1,n,endpoint=False)[:,None]; o=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1],q[i],q[i+1],q[i+2]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack(o+[p[-1:]])
def T(p,e,f=None,droit=False):
    """ruban le long d'une ligne, d'épaisseur e au début et f à la fin"""
    c=np.array(p,float) if droit else courbe(p); f=e if f is None else f; d=np.gradient(c,axis=0); d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]; w=np.linspace(e,f,len(c))[:,None]/2; n=np.c_[-d[:,1],d[:,0]]; return np.vstack([c+n*w,(c-n*w)[::-1]])
def etoile(x,y,r,k=5,c=.4,rot=0): return np.array([(x+(r if i%2==0 else r*c)*math.sin(i*math.pi/k+rot),y-(r if i%2==0 else r*c)*math.cos(i*math.pi/k+rot)) for i in range(2*k)])
class Feuille:
    def __init__(s,l,h,ox=0,oy=0):
        s.l,s.h,s.ox,s.oy=l,h,ox,oy; s.W,s.H=int(l*K),int(h*K); z=np.zeros((s.H,s.W),np.float32); s.I,s.Rg,s.A=z,z.copy(),z.copy(); s.pile=[np.array([[1.,0,0],[0,1,0]])]
        s.ny,s.nx=int(_r.integers(0,1700-s.H)),int(_r.integers(0,1700-s.W))
    def au(s,x=0,y=0,e=1,r=0,mir=False):
        c,q=math.cos(math.radians(r))*e,math.sin(math.radians(r))*e; m=-1 if mir else 1; a=np.array([[c*m,-q,x],[q*m,c,y],[0,0,1]]); s.pile.append((np.vstack([s.pile[-1],[0,0,1]])@a)[:2]); return s
    def __enter__(s): return s
    def __exit__(s,*a): s.pile.pop()
    def sdf(s,polys,x0,y0,w,h):
        M=s.pile[-1]; k=K*SS; m=np.zeros((h*SS,w*SS),np.uint8)
        for p in polys:
            g=np.asarray(p)@M[:,:2].T+M[:,2]; q=np.c_[(g[:,0]-s.ox+s.l/2)*k-x0*SS,(g[:,1]-s.oy+s.h/2)*k-y0*SS]-.5; cv2.fillPoly(m,[np.round(q*16).astype(np.int32)],255,shift=4)
        i=cv2.distanceTransform(m,cv2.DIST_L2,5); o=cv2.distanceTransform(255-m,cv2.DIST_L2,5); return cv2.resize((i-o)/k,(w,h),interpolation=cv2.INTER_AREA)
    def f(s,p,ton=.5,champ='y',p_=2.7,b=1.1,h=1.5,r=0,dans=None,sauf=None,br=1.,creux=0,o=None):
        p_,b,h=p_*PAS,b*GRAS,h*GRAS
        polys=p if isinstance(p,(list,tuple)) and len(p) and np.ndim(p[0])==2 else [p]; polys=[np.asarray(q,float) for q in polys]; M=s.pile[-1]; ech=math.sqrt(abs(np.linalg.det(M[:,:2]))); g=np.vstack(polys)@M[:,:2].T+M[:,2]; mg=max(h,0)+2
        x0=max(0,int((g[:,0].min()-mg-s.ox+s.l/2)*K)); x1=min(s.W,int((g[:,0].max()+mg-s.ox+s.l/2)*K)+1); y0=max(0,int((g[:,1].min()-mg-s.oy+s.h/2)*K)); y1=min(s.H,int((g[:,1].max()+mg-s.oy+s.h/2)*K)+1)
        if x1-x0<2 or y1-y0<2: return
        w,hh=x1-x0,y1-y0; d=s.sdf(polys,x0,y0,w,hh)
        if dans is not None: d=np.minimum(d,s.sdf(dans if isinstance(dans,list) and np.ndim(dans[0])==2 else [dans],x0,y0,w,hh))
        if sauf is not None: d=np.minimum(d,-s.sdf(sauf if isinstance(sauf,list) and np.ndim(sauf[0])==2 else [sauf],x0,y0,w,hh))
        gy,gx=np.mgrid[y0:y1,x0:x1].astype(np.float32); gx=(gx+.5)/K+s.ox-s.l/2; gy=(gy+.5)/K+s.oy-s.h/2; N=np.linalg.inv(np.vstack([M,[0,0,1]])); x=N[0,0]*gx+N[0,1]*gy+N[0,2]; y=N[1,0]*gx+N[1,1]*gy+N[1,2]
        q=np.vstack(polys); a0,a1,b0,b1=q[:,0].min(),q[:,0].max(),q[:,1].min(),q[:,1].max(); e={**ENV,'x':x,'y':y,'u':(x-(a0+a1)/2)/max((a1-a0)/2,1e-3),'v':(y-(b0+b1)/2)/max((b1-b0)/2,1e-3),'d':d,'X':gx,'Y':gy}
        n1=BR[s.ny+y0:s.ny+y1,s.nx+x0:s.nx+x1]; n2=FIN[s.ny+y0:s.ny+y1,s.nx+x0:s.nx+x1]; e['n']=n1
        t=np.broadcast_to(np.asarray(eval(ton,e) if isinstance(ton,str) else ton,np.float32),d.shape); t=np.clip(t+n2*.05*(t>.03)*(t<.97),0,1); I=s.I[y0:y1,x0:x1]; A=s.A[y0:y1,x0:x1]; Rg=s.Rg[y0:y1,x0:x1]
        if t.min()>=.97: c=np.ones_like(d)
        elif t.max()<=.03: c=np.zeros_like(d)
        else:
            ph=(eval(champ,e) if isinstance(champ,str) else champ)*ech/p_+n1*.16*br; gv=np.gradient(ph); g=np.hypot(*gv); saut=g>1.2; g=np.where(saut,1/(p_*K),np.maximum(g,1e-4)); hw=t*.5/g; dp=np.abs(ph%1-.5)/g; c=np.minimum(np.clip(hw+.5-dp,0,1),np.clip(2*hw,0,1)); c=np.where(t>=.97,1,np.where(t<.07,0,c))
        if b: c=np.maximum(c,np.clip((b-d)*K+.5,0,1))
        if h>0: o=np.clip((h+d)*K+.5,0,1); I*=1-o; Rg*=1-o; np.maximum(A,o,out=A)
        a=np.clip(d*K+.5,0,1)*(c if creux else 1); c=np.ones_like(c) if creux else c; I[:]=I*(1-a)+c*a; np.maximum(A,a,out=A); Rg[:]=Rg*(1-a)+(a if r else 0)
    def texte(s,x,y,t,h=12,rot=0,ton=1,police='im-fell-double-pica-latin-400-italic',rouge=0):
        from PIL import Image,ImageDraw,ImageFont
        M=s.pile[-1]; ech=math.sqrt(abs(np.linalg.det(M[:,:2]))); f=ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)),police+'.ttf'),int(h*ech*K*2)); w=int(f.getlength(t))+20; i=Image.new('L',(w,w)); ImageDraw.Draw(i).text((w//2,w//2),t,fill=255,font=f,anchor='mm'); i=i.rotate(-rot-math.degrees(math.atan2(M[1,0],M[0,0])),Image.BICUBIC).resize((w//2,w//2),Image.LANCZOS)
        g=M@np.array([x,y,1.]); m=np.zeros_like(s.I); a=np.asarray(i,np.float32)/255; cx,cy=int((g[0]-s.ox+s.l/2)*K),int((g[1]-s.oy+s.h/2)*K); n=a.shape[0]; x0,y0=cx-n//2,cy-n//2; X0,Y0,X1,Y1=max(0,x0),max(0,y0),min(s.W,x0+n),min(s.H,y0+n); m[Y0:Y1,X0:X1]=a[Y0-y0:Y1-y0,X0-x0:X1-x0]
        s.I[:]=s.I*(1-m)+ton*m; np.maximum(s.A,m,out=s.A); s.Rg[:]=s.Rg*(1-m)+(m if rouge else 0)
    # raccourcis
    def noir(s,p,**k): s.f(p,0,b=0,h=0,**k)
    def blanc(s,p,h=0,**k): s.f(p,1,b=0,h=h,**k)
    def rouge(s,p,h=0,**k): s.f(p,1,b=0,h=h,r=1,**k)
    def image(s,plein=False):
        c=NOIR+(np.where(s.Rg[...,None]>.5,ROUGE,OS)-NOIR)*s.I[...,None]; a=np.ones_like(s.A) if plein else s.A; return np.dstack([c,a[...,None]*255]).clip(0,255).astype(np.uint8)
