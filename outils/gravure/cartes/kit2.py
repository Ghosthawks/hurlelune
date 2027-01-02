# Pièces ajoutées pour les cartes redessinées : poils, tresses, plumes, pattes, cartes à jouer, fougères, nuages.
from kit import *
def suivre(c,pas):
    """des points à pas régulier le long d'une ligne"""
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; n=max(2,int(round(s[-1]/pas))); t=np.linspace(0,s[-1],n+1); return np.c_[np.interp(t,s,c[:,0]),np.interp(t,s,c[:,1])]
def herisse(p,pas=13,h=7,pen=.75,droit=0):
    """contour fermé hérissé de touffes ; les points doublés restent lisses jusqu'au suivant"""
    c=np.asarray(p,float) if droit else L(p); c=np.vstack([c,c[:1]]); aire=np.sum(c[:-1,0]*c[1:,1]-c[1:,0]*c[:-1,1]); x=suivre(c,pas); o=[]
    for i,(a,b) in enumerate(zip(x[:-1],x[1:])):
        d=b-a; n=np.array([d[1],-d[0]])/max(np.hypot(*d),1e-6)*(1 if aire>0 else -1); k=h*(.8+.35*((i*37)%7)/6); q=a+d*pen+n*k; o+=[a,a+d*.42*pen+n*k*.62,q,q]
    return L(o,5)
def bord(p,pas=13,h=7,pen=.75,sens=1):
    """la même chose sur une ligne ouverte : renvoie les points, à glisser dans un contour"""
    x=suivre(courbe(p),pas); o=[]
    for i,(a,b) in enumerate(zip(x[:-1],x[1:])):
        d=b-a; n=np.array([d[1],-d[0]])/max(np.hypot(*d),1e-6)*sens; k=h*(.8+.35*((i*37)%7)/6); q=a+d*pen+n*k; o+=[tuple(a),tuple(a+d*.42*pen+n*k*.62),tuple(q),tuple(q)]
    return o+[tuple(x[-1])]
def tresse(F,p,e0=15,e1=9,ton='.5',pas=9,ruban=None,bout=16):
    """une natte : des mèches qui se croisent le long d'une ligne"""
    x=suivre(courbe(p),pas); n=len(x)-1
    d=x[-1]-x[-2]; d/=np.hypot(*d); q=np.array([-d[1],d[0]]); z=x[-1]
    F.f(L([z-q*e1*.42,z+q*e1*.42,z+q*e1*.6+d*bout*.6,z+d*bout,z+d*bout,z-q*e1*.6+d*bout*.6]),ton,f'x*{q[0]:.2f}+y*{q[1]:.2f}',2.1,b=.9,h=1.3)
    for i in range(n-1,-1,-1):
        a,b=x[i],x[i+1]; d=(b-a)/np.hypot(*(b-a)); q=np.array([-d[1],d[0]]); e=e0+(e1-e0)*i/n; s=1 if i%2 else -1; m=(a+b)/2
        F.f(L([m-d*pas*.95-q*s*e*.05,m-d*pas*.35+q*s*e*.52,m+d*pas*.5+q*s*e*.46,m+d*pas*1.05-q*s*e*.1,m+d*pas*.35-q*s*e*.34]),ton,f'(x*{(q[0]*.8+d[0]*s*.6):.2f}+y*{(q[1]*.8+d[1]*s*.6):.2f})',2.1,b=.9,h=1.2)
    if ruban: z=x[-1]; F.f(E(z[0],z[1],e1*.56,3.4,math.degrees(math.atan2(d[1],d[0]))+90),.97,'x',2.2,b=.9,h=1.3) if ruban==1 else F.rouge(E(z[0],z[1],e1*.6,3.6),h=1.3)
def ecailles(F,zone,x0,x1,y0,y1,l=15,h=13,ton='.62-.5*v',dec=0,**k):
    """des plumes en écailles, du bas vers le haut"""
    n=int((y1-y0)/h)+1
    for j in range(n,-1,-1):
        for i in range(int((x1-x0)/l)+2): x,y=x0+i*l+(j%2)*l/2,y0+j*h; F.f(L([(x-l*.5,y-h*.5),(x-l*.48,y+h*.25),(x,y+h*.95),(x+l*.48,y+h*.25),(x+l*.5,y-h*.5)]),ton,k.get('champ','abs(x-%g)*.9+y*.75'%x),2.2,b=.9,h=.7,dans=zone)
def jeu(F,x,y,e=1,r=0,motif='lune',l=46,h=66):
    """une carte du jeu : dos à la lune, crâne, ou loup"""
    with F.au(x,y,e,r):
        F.f(R(-l/2,-h/2,l/2,h/2,5),.98,'y',2.4,b=1.3,h=2)
        if motif=='lune': F.f(R(-l/2+4,-h/2+4,l/2-4,h/2-4,3),.34,'x+y',2.4,b=1,h=0); F.blanc(E(0,0,11)); F.noir(E(4,-1,9.4))
        elif motif=='crane': F.f(R(-l/2+4,-h/2+4,l/2-4,h/2-4,3),.98,'y',2.4,b=.9,h=0); F.noir(L(sym([(0,-16),(-11,-13),(-14,-2),(-9,7),(-7,16),(0,17)]))); [F.blanc(E(s*5.4,-1,3.9,4.5)) for s in(-1,1)]; F.blanc(L([(0,4),(-2,8),(2,8)])); [F.blanc(R(-.9+k*4,11,.9+k*4,17.4)) for k in(-1,0,1)]
        elif motif=='loup': F.f(R(-l/2+4,-h/2+4,l/2-4,h/2-4,3),.98,'y',2.4,b=.9,h=0); F.rouge(L(sym([(0,-5),(-7,-7),(-14,-20),(-14,-20),(-16,-2),(-9,11),(0,20)]))); [F.noir(L([(s*3,0),(s*3,0),(s*10,-4),(s*10,-4),(s*8,2),(s*8,2)])) for s in(-1,1)]
def patte(F,x,y,e=1,r=0,mir=False,ton='.6-.3*v',n=4,griffe=1,coussin=0):
    """une patte de loup, doigts vers le haut"""
    with F.au(x,y,e,r,mir):
        for k in range(n):
            a=(k-(n-1)/2); dx,dy=a*11.5,abs(a)*3.4
            if griffe: F.f(L([(dx-3.4+a,-19+dy),(dx+3.4+a,-19+dy),(dx+a*3.2,-36+dy),(dx+a*3.2,-36+dy)]),1,h=1.4)
            F.f(L([(dx-6.4,6),(dx-6.8+a*.6,-12+dy),(dx+a,-23+dy),(dx+6.8+a*.6,-12+dy),(dx+6.4,6)]),ton,'y+.05*(x-%g)**2'%dx,2.3,b=1,h=1.2)
        F.f(L([(-24,-2),(-12,-9),(0,-11),(12,-9),(24,-2),(27,14),(18,28),(0,32),(-18,28),(-27,14)]),ton,'y+.02*x*x',2.4,b=1,h=1)
        if coussin: F.f(L([(0,2),(-9,5),(-14,16),(-7,22),(0,20),(7,22),(14,16),(9,5)]),.14,'y',2.2,b=1,h=.8); [F.f(E(a*11.5,-10+abs(a)*3.6,4,5),.14,'y',2.2,b=.9,h=.8) for a in(-1.5,-.5,.5,1.5)]
def fougere(F,x,y,lg,r,ton='.75-.45*v',n=9,l=26,cour=14):
    """une feuille de fougère, courbée"""
    with F.au(x,y,1,r):
        t=np.linspace(0,1,n+1); px=lg*t; py=-cour*np.sin(t*math.pi*.5)*t*1.6
        for k in range(n,0,-1):
            w=l*math.sin(math.pi*(.16+.8*k/n))**.8; a=math.degrees(math.atan2(py[k]-py[k-1],px[k]-px[k-1]))
            for s in(-1,1):
                with F.au(px[k-1]+lg/n*.3,py[k-1],1,a+s*(62-20*k/n)): F.f(L([(0,-1),(w*.3,-4.6),(w*.7,-3.4),(w,0),(w,0),(w*.7,3.4),(w*.3,4.6),(0,1)]),ton,'x*.9+abs(y)*.9',2.2,b=.9,h=1.2)
        F.f(T(np.c_[px,py],3,1),.95,'x',2.2,b=.7,h=1)
def nuage(F,x,y,e=1,ton='.97-.5*clip(v,0,1)',mir=False):
    with F.au(x,y,e,0,mir): F.f([E(a,b,c_) for a,b,c_ in((-44,10,18),(-22,-4,24),(8,-12,28),(36,2,21),(54,14,14),(0,14,26),(-28,16,20),(30,16,20))],ton,'y+.012*x*x+2*sin(x/9)',2.7,b=1.4,h=2)
