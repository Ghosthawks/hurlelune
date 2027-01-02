# Visages, mains et tenues : des morceaux communs, assemblés différemment pour chaque rôle. La tête est centrée en (0,0), l'œil à y=-6.
from moteur import *
import functools
def chair(v):
    """en papier découpé, la peau est une feuille claire éclairée par derrière"""
    def deco(fn):
        @functools.wraps(fn)
        def g(F,*a,**k):
            if not getattr(F,'vectoriel',0): return fn(F,*a,**k)
            x,F.peau=F.peau,v
            try: return fn(F,*a,**k)
            finally: F.peau=x
        return g
    return deco
FORMES=dict(
 ovale=[(-.94,-.72),(-1,-.15),(-.87,.38),(-.52,.82),(0,1)], carre=[(-.95,-.75),(-1,0),(-.97,.5),(-.72,.9),(0,1.01)], rond=[(-.86,-.72),(-1.07,-.15),(-1.05,.38),(-.66,.86),(0,1)],
 long=[(-.86,-.8),(-.92,-.1),(-.8,.45),(-.45,.95),(0,1.12)], pointu=[(-.95,-.72),(-1,-.12),(-.74,.38),(-.27,.88),(0,1.08)], poire=[(-.7,-.8),(-.84,-.2),(-1.06,.32),(-.84,.84),(0,1.02)], coeur=[(-.98,-.7),(-1.04,-.2),(-.8,.35),(-.34,.86),(0,1.02)])
@chair(1)
def tete(F,forme='ovale',l=40,h=54,om=.3,c=.01,ore=1,cl=1.,boucle=0,crane=0):
    x0=FORMES[forme][0][0]; cr=[(0,-1.2),(x0*.5,-1.15),(x0*.88,-1.0)] if crane else []
    if ore:
        for s in(-1,1):
            F.f(L([(s*(l-3),-8),(s*(l+9),-11),(s*(l+12),2),(s*(l+5),17),(s*(l-3),14)]),.62 if s<0 else .36,'x*.5+y',2.5); F.noir(T([(s*(l+1),-3),(s*(l+7),0),(s*(l+3),9)],2.2,1))
            if boucle: F.f(E(s*(l+6),21,4.2),1,h=1,b=0); F.noir(E(s*(l+6),21,1.8))
    F.f(L(sym(np.array(cr+FORMES[forme])*(l,h))),f'{cl}*clip({om}+{1-om}*clip((v+.72)/.75,0,1),0,1)*clip(1.14-.85*clip(u-.02,0,1),.26,1)',f'y-{c}*x*x',2.6)
    if getattr(F,'vectoriel',0): q=L(sym(np.array(cr+FORMES[forme])*(l,h))); F.ombre(q,L([(l*.34,-h*1.3),(l*.5,-h*.4),(l*.42,h*.3),(l*.2,h*.75),(-l*.1,h*1.25),(l*1.4,h*1.25),(l*1.4,-h*1.3)])); F.brut(f'<path d="{chemin(F,q)}" fill="none" stroke="#1a0e0b" stroke-width="2.4" stroke-linejoin="round"/>')
def chemin(F,q): return 'M'+'L'.join(f'{a:.1f} {b:.1f}' for a,b in F._g(q)[0])+'Z'
def oeil(F,x,y=-6,l=10,o=1.,p=0,dx=0,dy=0,pu=.3,genre='vif',cerne=0):
    s=1 if x>0 else -1
    with F.au(x,y,1,-p*s,mir=s<0):   # p > 0 : regard dur, p < 0 : regard doux
        if cerne: F.noir(T([(-l*.9,l*.75),(0,l*1.05),(l*.95,l*.6)],1.5,.5)); 
        if genre=='ferme':
            F.noir(T([(-l,0),(0,l*.42),(l*1.05,-l*.1)],1.4,2.6)); [F.noir(T([(k*l*.42,l*(.38-.22*(k-.1)**2*.5)),(k*l*.58,l*.86)],1.3,.4)) for k in(-1.2,-.3,.6,1.6)]; return
        if genre=='ravi': F.noir(T([(-l,l*.25),(0,-l*.45),(l,l*.2)],2,2.6)); return
        F.noir(L([(-l*1.1,l*.16),(-l*.4,-l*.72*o),(l*.45,-l*.74*o),(l*1.2,-l*.08),(l*.45,l*.56*o),(-l*.4,l*.56*o)])); F.blanc(L([(-l*.86,l*.13),(-l*.34,-l*.44*o),(l*.38,-l*.46*o),(l*.9,-l*.04),(l*.36,l*.4*o),(-l*.34,l*.4*o)]))
    if not pu: return
    F.noir(E(x+dx,y+dy,l*pu,l*pu*1.15 if genre!='fente' else l*.62)); F.blanc(E(x+dx-l*.1,y+dy-l*.14,l*.1))
def sourcil(F,x,y=-20,l=13,e=4.5,p=0,arc=.25,blanc=0):
    s=1 if x>0 else -1
    with F.au(x,y,1,-p*s,mir=s<0):
        q=T([(-l*.75,0),(0,-l*arc),(l*.9,l*.1)],e,1.2)
        if blanc: F.f(q,.95,'x*.8+y',2.2,b=.8,h=1.1)
        else: F.noir(q)
NEZ=dict(long=[(-3,-6),(5,-4),(9,14),(17,29),(8,35),(-4,31),(-7,24),(-3,10)],rond=[(-4,-4),(4,-4),(6,7),(12,15),(12,24),(4,28),(-4,28),(-12,24),(-12,15),(-6,7)],droit=[(-3,-8),(4,-8),(6,8),(10,21),(5,27),(-4,27),(-8,21),(-4,8)],petit=[(-3,8),(3,8),(7,17),(3,22),(-3,22),(-7,17)],
 busque=[(-3,-8),(4,-9),(12,3),(15,16),(9,30),(1,28),(-6,22),(-3,8)],patate=[(-5,-2),(5,-2),(9,7),(17,15),(16,27),(6,32),(-6,32),(-16,27),(-17,15),(-9,7)],pointu=[(-3,-6),(4,-6),(7,10),(13,24),(0,27),(-7,23),(-4,8)])
@chair(1)
def nez(F,g='droit',e=1,x=0,y=0,ton='clip(1.05-.45*(u+1),.22,1)'):
    with F.au(x,y,e):
        F.f(L(NEZ[g]),ton,'y-.5*x',2.5,b=1)
        for a,b in dict(long=[(13,26)],rond=[(-5,25),(5,25)],droit=[(-3.5,25),(4.5,25)],busque=[(9,25)],patate=[(-7,28),(7,28)],pointu=[(4,24)],petit=[(-2.5,20.5),(2.5,20.5)])[g]: F.noir(E(a,b,2.4 if g!='petit' else 1.2,1.7 if g!='petit' else .9))
def bouche(F,g='plate',y=40,l=15,x=0):
    with F.au(x,y):
        if g=='plate': F.noir(T([(-l,0),(0,-1),(l,0)],1.2,1.2)); F.noir(L([(-l*.6,-.5),(0,-2),(l*.6,-.5),(0,1.5)]))
        elif g=='sourire': F.noir(L([(-l*1.15,-4),(-l*1.15,-4),(-l*.4,1),(l*.4,1),(l*1.2,-5),(l*1.2,-5),(l*.55,6),(-l*.35,7)]))
        elif g=='coin': F.noir(T([(-l*.7,1),(l*.2,1),(l*1.1,-5)],1.6,3.2))
        elif g=='triste': F.noir(T([(-l,4),(0,-2),(l,4)],1.6,1.6))
        elif g=='o': F.noir(E(0,1,l*.42,l*.5)); 
        elif g=='moue': F.noir(T([(-l*.55,0),(0,1.4),(l*.55,0)],1.8,1.8)); F.noir(T([(-l*.25,6),(l*.25,6)],1,1))
        elif g in('dents','rire','langue'):
            q=L([(-l*1.25,-5),(-l*1.25,-5),(0,-2),(l*1.25,-5),(l*1.25,-5),(l*.8,9),(0,13 if g!='dents' else 9),(-l*.8,9)]); F.noir(q); F.blanc(L([(-l*1.02,-2.6),(0,0),(l*1.02,-2.6),(l*.85,2.6),(0,4.6),(-l*.85,2.6)]),dans=q); [F.noir(T([(k*l*.3,-4),(k*l*.28,6)],1,1),dans=q) for k in range(-3,4)]
            if g=='langue': F.rouge(L([(-l*.45,8),(l*.35,7),(l*.55,20),(l*.1,27),(-l*.35,21)]),h=1.3); F.noir(T([(0,11),(l*.1,21)],1,.5))
            elif g=='rire': F.rouge(L([(-l*.5,9),(0,7),(l*.5,9),(0,13)]),dans=q)
def moustache(F,g='guidon',y=32,e=1,ton='clip(.8-.25*u,.25,1)'):
    P=dict(guidon=[(0,-3),(-9,-5),(-20,0),(-30,3),(-38,-4),(-41,-14),(-45,-3),(-38,10),(-22,11),(-8,7),(0,4)],gauloise=[(0,-4),(-10,-5),(-21,2),(-29,18),(-34,38),(-25,31),(-15,15),(-6,8),(0,6)],brosse=[(0,-4),(-8,-5),(-18,-1),(-24,8),(-14,10),(-5,8),(0,7)],fine=[(0,-1),(-8,-4),(-18,-2),(-28,-9),(-20,3),(-9,3),(0,2)],grosse=[(0,-5),(-13,-8),(-27,-1),(-37,14),(-30,17),(-20,15),(-8,13),(0,9)])[g]
    with F.au(0,y,e): F.f(L(sym(P)),ton,'y*.9+abs(x)*.45' if g!='gauloise' else 'x*.9-y*.2',2.2,b=1)
def barbe(F,g='longue',ton='.72-.3*u+.14*sin(x/3.1)',l=40,bas=150):
    P=dict(longue=[(-l-1,2),(-l-2,34),(-l+2,80),(-22,bas-22),(-4,bas),(-2,bas)],ronde=[(-l-1,2),(-l-4,34),(-l+4,68),(-18,90),(0,96)],bouc=[(-11,46),(-13,58),(-6,82),(0,92)],collier=[(-l-1,-4),(-l-3,30),(-l+10,62),(-12,78),(0,80)],hirsute=[(-l-2,0),(-l-13,22),(-l-4,34),(-l-12,56),(-l+4,62),(-l+2,84),(-18,82),(-12,100),(0,90)])[g]
    i=dict(longue=[(-l+5,12),(-21,26),(-13,33),(0,31)],ronde=[(-l+5,10),(-22,26),(-14,33),(0,31)],collier=[(-l+6,10),(-l+12,38),(-16,56),(0,58)],hirsute=[(-l+6,10),(-22,26),(-14,33),(0,31)]).get(g)
    F.f(L(sym(P)),ton,'x*(1-y/520)+3*sin(y/13)',2.5,sauf=L(sym(i+[(i[-1][0],-90)] if 0 else [(-l+6,-60)]+i)) if i else None)
def cheveux(F,p,ton='.5+.3*sin(x/4)',a=5,per=19,pas=2.5,**k): F.f(L(p),ton,f'x+{a}*sin(y/{per})',pas,**k)
def buste(F,ep=88,col=52,bas=215,ton='.4-.2*u+.16*sin(x/7+1.6*sin(y/31))',champ='x+4*sin(y/27)',pas=2.9,cou=1,chute=.62):
    if cou: F.f(L([(-17,30),(-17,30),(17,30),(17,30),(21,80),(-21,80)]),'.5-.35*u','y+.02*x*x',2.5)
    F.f(L(sym([(0,col+18),(-14,col+10),(-22,col+6),(-ep*chute,col+20),(-ep,col+46),(-ep-9,col+100),(-ep-11,bas),(-ep-11,bas)])),ton,champ,pas)
@chair(0)
def bras(F,x,y,dx,dy,e0=27,e1=42,ton='.45-.28*v',mc=1):
    """une manche qui part du poignet (x,y) vers (dx,dy)"""
    lg=math.hypot(dx,dy)
    if not mc: F.peau=1   # un bras nu
    with F.au(x,y,1,math.degrees(math.atan2(dy,dx))):
        F.f(L([(8,-e0/2),(8,-e0/2),(lg*.5,-e1*.5),(lg,-e1/2),(lg,-e1/2),(lg,e1/2),(lg,e1/2),(lg*.5,e1*.48),(8,e0/2),(8,e0/2)] if mc else [(4,-e0/2),(lg*.5,-e1*.5),(lg,-e1*.5),(lg+e1*.42,-e1*.24),(lg+e1*.5,0),(lg+e1*.42,e1*.24),(lg,e1*.5),(lg*.5,e1*.48),(4,e0/2)]),ton,'x-.03*y*y+2*sin(y/6)',2.7)
        if mc: F.f(L([(5,-e0/2-2),(15,-e0/2-3),(15,e0/2+3),(5,e0/2+2)]),.95,'x',2.4,b=1)
@chair(1)
def poing(F,x,y,e=1,r=0,mir=False,vers=None,ton='.95-.4*v',**k):
    if vers: bras(F,x+(-9 if mir else 9)*e*math.cos(math.radians(r)),y+6,*vers,**k)
    with F.au(x,y,e,r,mir):
        F.f(L([(-4,-17),(9,-18),(15,0),(11,18),(-3,19)]),'.75-.3*u','y',2.4)
        for k_ in range(4): F.f(R(-15+abs(k_-1.2)*1.3,-18+k_*9.2,6,-9.4+k_*9.2,4.2),ton,'y+.06*x*x',2.3,b=.9,h=1.)
        F.f(L([(-9,-25),(2,-27),(9,-19),(5,-13),(-7,-16)]),.95,'y',2.4,b=.9,h=1.1)
@chair(1)
def doigts(F,x,y,e=1,r=0,mir=False,n=4,lg=24,ec=9.5):
    with F.au(x,y,e,r,mir):
        for k in range(n): F.f(R(-ec*.47+k*ec,-lg+abs(k-1.3)*3,ec*.47+k*ec,8,4.3),'.95-.35*v','y+.1*x*x*0',2.3,b=.9,h=1.1); F.noir(T([(k*ec-2.4,-lg+abs(k-1.3)*3+6.5),(k*ec+2.4,-lg+abs(k-1.3)*3+6.5)],.9,.9))
@chair(1)
def index(F,x,y,e=1,r=0,mir=False,vers=None,**k):
    """une main qui montre du doigt (vers la gauche)"""
    with F.au(x,y,e,r,mir):
        if vers: bras(F,16,6,*vers,**k)
        F.f(L([(-4,-11),(15,-13),(22,4),(18,22),(-2,23)]),'.8-.35*u','y',2.4)
        for j in range(3): F.f(R(-13+j*1.2,1+j*7.6,9,8.8+j*7.6,3.8),'.95-.4*v','y',2.3,b=.9,h=1)
        F.f(R(-42,-10,8,-.5,4.6),'.95-.4*v','y+.02*x',2.3,b=1,h=1.2); F.noir(T([(-38,-7.6),(-33,-7.6)],1,1)); F.f(L([(-14,-13),(-2,-19),(10,-14),(8,-6),(-8,-7)]),.95,'y',2.3,b=.9,h=1.1)
@chair(1)
def paume(F,x,y,e=1,r=0,mir=False,vers=(0,120),**k):
    """main levée, paume ouverte"""
    if vers: bras(F,x,y+14,*vers,**k)
    with F.au(x,y,e,r,mir):
        for a,lg,dx in((-24,27,-11),(-8,33,-4),(6,32,4),(20,26,11)):
            with F.au(dx,-2,1,a*.75): F.f(R(-4.4,-lg,4.4,6,4.3),'.95-.35*u','y',2.3,b=.9,h=1)
        with F.au(-13,10,1,-58): F.f(R(-4.8,-24,4.8,8,4.6),.92,'y',2.3,b=.9,h=1)
        F.f(L([(-15,-4),(0,-8),(15,-4),(17,12),(11,26),(-11,26),(-16,12)]),'.95-.3*u','y+.02*x*x',2.4,b=1); F.noir(T([(-9,8),(0,4),(10,6)],1,.6)); F.noir(T([(-8,15),(2,11),(9,13)],1,.6))
def rayons(F,x,y,r0,r1,n=40,force=.7):
    """un halo de rayons autour d'une lumière"""
    if getattr(F,'vectoriel',0):
        M=F.pile[-1]; g=M@np.array([x,y,1.]); m=max(14,n//3)
        for k in range(m): a=2*math.pi*k/m; r_=r1*(.8 if k%2 else .98); F.brut(f'<path d="M{g[0]+r0*1.25*math.cos(a):.1f} {g[1]+r0*1.25*math.sin(a):.1f}L{g[0]+r_*math.cos(a):.1f} {g[1]+r_*math.sin(a):.1f}" stroke="#ffe9bd" stroke-width="{2.6 if k%2 else 3.6}" stroke-linecap="round" opacity=".8"/>')
        return
    F.f(E(x,y,r1),f'{force}*clip(1-hypot(u,v),0,1)**.8*(hypot(u,v)>{r0/r1})',f'arctan2(v,u)*{n}/6.2832',1,b=0,h=0,br=.3,creux=1)
def pelage(F,p,ton='.5',ox=0,oy=0,n=26,pas=1,**k):
    """poils qui partent d'un centre"""
    ton=f'max({ton},clip(1.35-hypot(x-({ox}),y-({oy}))/8,0,1))'   # au centre, les poils se rejoignent : une tache claire
    F.f(L(p) if not isinstance(p,np.ndarray) else p,ton,f'arctan2(x-({ox}),-(y-({oy})))*{n}+.3*sin(hypot(x-({ox}),y-({oy}))*.17)',pas,**k)
def rides(F,y=-30,n=3,l=20):
    for k in range(n): F.noir(T([(-l+k*2,y-k*5),(0,y-2.5-k*5),(l-k*2,y-k*5)],1.1,.7))
def bande(F,p,ton=.95,champ='y',pas=2.5,**k): F.f(L(p),ton,champ,pas,**k)
