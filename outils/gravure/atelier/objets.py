# Chambranle de la fenêtre, porte et heurtoir du mini-jeu, gravés comme le reste.
from decor import *
def chambranle():
    P=Plaque(0,0,40,40); X,Y=P.X,P.Y; b=12
    for m,t,ch in((Y<=np.minimum(X,40-X),.86,Y/2.1),(Y>=40-np.minimum(X,40-X),.42,Y/2.1),(X<np.minimum(Y,40-Y),.72,X/2.1),(X>40-np.minimum(Y,40-Y),.3,X/2.1)):
        P.p(m,t,ch)
    dd=np.minimum.reduce([X,Y,40-X,40-Y]); P.T=np.where(dd<1.1,1,P.T); P.T=np.where((dd>=1.1)&(dd<2),0,P.T); P.T=np.where((dd>b-2.2)&(dd<b-1.2),0,P.T); P.T=np.where((dd>=b-1.2)&(dd<=b),1,P.T)
    diag=np.minimum(np.abs(X-Y),np.abs(40-X-Y))<.5; P.T=np.where(diag&(dd<b),0,P.T); P.M=dd<=b; P.BR=P.BR*.3; P.sortir('chambranle',88)
def porte():
    P=Plaque(0,0,240,320); X,Y=P.X,P.Y; R=120; dedans=((X-120)**2+(Y-120)**2<R*R)|((Y>=120)); i=((X-120)**2+(Y-120)**2<(R-15)**2)|((Y>=120)&(X>15)&(X<225)); i&=(X>15)&(X<225)
    a=np.hypot(X-120,Y-120); P.p(dedans,np.where(Y<120,.62+.3*np.sin(np.arctan2(Y-120,X-120)*9),.55+.25*np.sin(Y/5.6)),np.where(Y<120,a/3.1,X/3.1),1.6)   # les pierres
    for k in range(10): an=-np.pi+k*np.pi/9; P.p((np.abs((X-120)*np.sin(an)-(Y-120)*np.cos(an))<1)&(a>R-15)&(a<R)&(Y<121),0)
    for y in range(150,320,34): P.p((np.abs(Y-y)<1)&((X<15)|(X>225)),0)
    P.p(i,0); w=210/6
    for k in range(6):
        x0=15+k*w; m=i&(X>x0+1)&(X<x0+w-1); P.p(m,np.clip(.62-.34*(X-x0)/w+.14*np.sin(Y/23+k*1.7)*np.sin(X/2.1+Y/60),.1,.8),(X+1.6*np.sin(Y/19+k))/2.6)
    for y in(118,236):
        m=i&(np.abs(Y-y)<9); P.p(m,.9,Y/2.4,1.3)
        for k in range(6): P.p(P.ell(15+k*w+w/2,y,3.2),0); P.p(P.ell(15+k*w+w/2-.6,y-.6,1.7),1)
    P.sortir('porte',82)
def heurtoir():
    P=Plaque(0,0,46,52); X,Y=P.X,P.Y; P.p(P.ell(23,11,9.5),np.clip(1.05-np.hypot(X-19,Y-7)/16,.2,1),np.hypot(X-23,Y-11)/2.2,1.4); P.p(P.ell(23,11,2.6),0)
    r=np.hypot(X-23,Y-32); P.p((r<17)&(r>11.4)&~P.ell(23,11,10.4),np.clip(1-((X-23)*.5+(Y-32)*.6)/22,.25,1),np.arctan2(Y-32,X-23)*9,1.3); P.sortir('heurtoir',88,e=4)
chambranle(); porte(); heurtoir()
