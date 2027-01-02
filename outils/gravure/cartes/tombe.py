# Le cimetière et la tombe : ce qui entoure un personnage quand il meurt.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *; from kit2 import *; import moteur; from PIL import Image; import export
S='/home/claude/hurlelune-v3/jeu/img/'
def croix_(F,x,y,e=1,r=0,ton='.9-.5*u'):
    with F.au(x,y,e,r): F.f(L([(-3.4,0),(-3.4,0),(-3.4,-26),(-3.4,-26),(-12,-26),(-12,-26),(-12,-33),(-12,-33),(-3.4,-33),(-3.4,-33),(-3.4,-46),(-3.4,-46),(3.4,-46),(3.4,-46),(3.4,-33),(3.4,-33),(12,-33),(12,-33),(12,-26),(12,-26),(3.4,-26),(3.4,-26),(3.4,0),(3.4,0)],2),ton,'y',2.4,b=1,h=1.8)
def stele(F,x,y,e=1,r=0,ton='.88-.45*clip(u+.15,0,1)'):
    with F.au(x,y,e,r): F.f(L([(-15,0),(-15,0),(-15,-28),(-9,-40),(0,-43),(9,-40),(15,-28),(15,0),(15,0)]),ton,'y+.02*x*x',2.4,b=1.1,h=1.8); F.noir(T([(-7,-27),(7,-27)],1.1,1.1)); F.noir(T([(-7,-21),(5,-21)],1,1)); F.noir(T([(-7,-15),(7,-15)],1,1))
def cimetiere():
    moteur._r=np.random.default_rng(21); F=Feuille(384,484,0,0); mx,my=92,-150
    F.f(R(-192,-242,192,242),f'clip(.5*exp(-(hypot(x-{mx},y-{my})-30)/84)+.03*n,0,.6)',f'hypot(x-{mx},y-{my})',4.1,b=0,h=0)
    F.f(E(mx,my,31,n=80),'clip(1.12-.8*clip(u*.7+v*.7,0,1)**1.5,.2,1)',f'y+.02*(x-{mx})**2',2.9,b=1.1,h=2.4)
    for a,b,r in((-10,-12,4.4),(8,-16,2.6),(13,2,3.6),(-14,9,3.2),(2,13,2.4)): F.noir(T(E(mx+a,my+b,r,n=28)[6:22],1,.5))
    F.f(L([(-200,40),(-200,40),(-150,22),(-80,34),(-10,16),(60,30),(130,14),(200,30),(200,250),(200,250),(-200,250),(-200,250)]),'clip(.46-(y-20)/420,.05,.5)','y-9*sin(x/38)-.0*x',3.6,b=1.1,h=2)
    for x,y,e,r in((-118,44,1.,-7),(118,38,1.05,8),(-64,34,.72,3),(74,34,.7,-4)): croix_(F,x,y,e,r)
    for x,y,e,r in((-152,62,1.05,-5),(154,64,1.1,6),(-92,74,1.2,4),(98,78,1.25,-6)): stele(F,x,y,e,r)
    # l'arbre mort, et sa corneille
    def br(p,a,b): F.f(T(p,a,b),'.5-.45*u+.1*sin(y/5)','x*.5+y*.2',2.6,b=1,h=1.8)
    br([(-150,70),(-146,10),(-152,-50),(-138,-104),(-146,-160),(-140,-214)],23,7)
    for p,a,b in(([(-149,-44),(-120,-70),(-96,-74),(-66,-96)],9,1.5),([(-110,-72),(-96,-92),(-92,-116)],5,1),([(-141,-110),(-108,-140),(-70,-146),(-40,-166)],8,1.2),([(-92,-142),(-74,-166),(-72,-188)],4.5,1),([(-147,-70),(-172,-96),(-188,-98)],7,2),([(-144,-150),(-166,-178),(-190,-184)],6,1.5),([(-143,-176),(-124,-204),(-118,-236)],5.5,1.4)): br(p,a,b)
    with F.au(-62,-112,1.05):
        F.f(L([(-22,16),(-16,4),(-4,-6),(6,-16),(14,-18),(20,-13),(30,-11),(30,-11),(20,-7),(17,2),(8,12),(-6,15),(-26,24),(-26,24)]),.0,'y',2.4,b=1.1,h=2); F.blanc(E(14.6,-12.6,1.7)); [F.blanc(T([(-10+k*5,3+k*-1.5),(-2+k*4,9-k*1.5)],.9,.4)) for k in range(3)]
    for k in range(5): F.f(T([(-192,92+k*25),(-90,86+k*25+5*math.sin(k*2)),(10,94+k*25),(100,88+k*25-5*math.sin(k)),(192,94+k*25)],1.4+k*.7,2.2+k*.4),.9-.1*k,'x',2.4,b=0,h=1.2)   # la brume
    im=Image.fromarray(F.image(True)); im=im.resize((int(im.width*.74),int(im.height*.74)),Image.LANCZOS); export.reduire(np.asarray(im)).convert('RGB').save(S+'m-cimetiere.webp',lossless=True,quality=100,method=6); print('cimetière',im.size,os.path.getsize(S+'m-cimetiere.webp')//1024,'Ko')
def tombe():
    moteur._r=np.random.default_rng(5); F=Feuille(300,190,0,104)
    c=[(-86,172),(-86,172),(-86,82),(-70,58),(-44,54),(-32,45),(0,42),(32,45),(44,54),(70,58),(86,82),(86,172),(86,172)]
    F.f(L([(x+9,y+3) for x,y in c]),'.34-.2*u','x+y*.4',2.5,b=1.3,h=2.2)   # l'épaisseur de la pierre
    F.f(L(c),'clip(1.06-.62*clip((u-.62)*2.1,0,1)-.5*clip((v-.62)*1.8,0,1),.3,1)','y+.004*x*x',2.5,b=1.5,h=2.2)
    F.noir(T([(-77,168),(-77,85),(-64,67),(-41,63),(-28,54),(0,51),(28,54),(41,63),(64,67),(77,85),(77,168)],1,1))
    F.noir(T([(53,58),(48,66),(56,74),(51,83)],1.9,.5)); F.noir(T([(56,74),(64,79)],1.2,.5))   # elle s'arrête au-dessus de l'épitaphe; F.noir(T([(-86,128),(-76,124),(-70,131),(-62,128)],1.6,.5))
    F.texte(0,70,'Ci-gît',17,ton=0)
    for s in(-1,1): F.noir(T([(s*50,72),(s*38,69.5),(s*29,72)],1.5,.6))
    for x,h,e in [(x,7+(k*7%5)*1.7,1+(k*3%4)*.25) for k,x in enumerate(range(-140,146,6))]:   # l'herbe, devant
        for d in(-1,0,1): F.f(T([(x+d*2.6,186),(x+d*3.4,186-h*1.2),(x+d*(5+e*2),186-h*(2.1+abs(d)*-.35))],2.5,.5),.86-.2*(d+1),'y',2.2,b=.6,h=1.4)
    for s in(-1,1):   # deux bougies soufflées
        x=s*112; F.f(R(x-8,140+ (6 if s>0 else 0),x+8,186),'.97-.6*clip(u,0,1)','y+.03*x*x*0',2.5,b=1.1,h=1.8); F.noir(T([(x,140+(6 if s>0 else 0)),(x+1,133+(6 if s>0 else 0)),(x+3,130+(6 if s>0 else 0))],1.5,1.2)); F.f(T([(x-8,142+(6 if s>0 else 0)),(x-7,150),(x-8.6,158)],3.4,2.4),1,'y',2.4,b=.9,h=.8)
    im,g=export.rogner(F); im=export.reduire(np.asarray(im)); im.save(S+'m-tombe.webp',lossless=True,quality=100,method=6); print('tombe',im.size,g,os.path.getsize(S+'m-tombe.webp')//1024,'Ko')
cimetiere(); tombe()
a=Image.open(S+'m-cimetiere.webp').convert('RGBA').resize((768,968)); b=Image.open(S+'m-tombe.webp').convert('RGBA'); k=2/3; b=b.resize((int(b.width*k),int(b.height*k))); a.paste(b,(384-b.width//2+4,int(242*2+104*2-b.height/2)),b); a.crop((384-230,484-330,384+230,484+330)).save('/tmp/tombe.png')
