from kit import *
CARTES={}
class Carte:
    def __init__(s,id,fond,milieu=()): s.id,s.fond,s.milieu,s.plans=id,fond,[milieu] if isinstance(milieu,str) else list(milieu),[]
    def plan(s,z,f=.5,g=(2,0,0),t=(290,390,0,0),fen=1,nom=None):
        F=Feuille(*t); F.z,F.foil,F.g,F.fen,F.nom=z,f,g,fen,nom; s.plans.append(F); return F
class Tete3D(Feuille):
    """la tête de loup en volume, rendue dans Blender : elle tourne avec la carte"""
    def image(s,plein=False):
        from PIL import Image
        d='/home/claude/hurlelune-v3/demo/img/'; c=Image.new('RGBA',(775,800)); [c.alpha_composite(Image.open(d+n+'06.webp').convert('RGBA'),(0,y)) for n,y in(('tete',0),('oeil',275))]; return np.asarray(c.resize((s.W,s.H),Image.LANCZOS))
def carte(id,fond,milieu=()):
    def d(fn): CARTES[id]=(fn,fond,milieu); return fn
    return d
def loup2d(F):
    """la tête de loup du théâtre d'ombres : mêmes proportions que celle en volume"""
    for s in(-1,1):
        F.f(L([(s*14,-60),(s*30,-88),(s*52,-116),(s*52,-116),(s*66,-84),(s*66,-40)]),.3); F.f(L([(s*28,-64),(s*40,-84),(s*51,-102),(s*51,-102),(s*57,-78),(s*54,-50)]),.75)
    F.f(L(sym([(0,-62),(-12,-58),(-34,-62),(-62,-48),(-74,-20),(-82,4),(-82,4),(-76,8),(-90,34),(-90,34),(-76,36),(-82,60),(-82,60),(-60,58),(-56,80),(-56,80),(-38,74),(-20,90),(0,96)])),.3)
    for s in(-1,1): F.f(L([(s*6,2),(s*20,8),(s*44,2),(s*74,12),(s*82,34),(s*82,34),(s*66,36),(s*72,55),(s*72,55),(s*52,52),(s*36,34),(s*20,30),(s*10,20)]),.75,h=.6)
    F.f(L(sym([(0,-50),(-8,-30),(-14,0),(-24,18),(-20,30),(0,34)])),.75,h=.6); F.noir(L(sym([(0,8),(-15,9),(-17,18),(-8,27),(0,29)]))); F.blanc(E(-6,13,4,2.2))
    q=L(sym([(0,40),(-26,38),(-52,30),(-52,30),(-44,58),(-20,74),(0,78)])); F.f(q,.03,b=1.1); [F.blanc(L([(x-6,35-abs(x)*.05),(x-6,35-abs(x)*.05),(x+6,35-abs(x)*.05),(x+6,35-abs(x)*.05),(x,l_)]),dans=q) for x,l_ in((-36,52),(-24,58),(-11,50),(0,48),(11,50),(24,58),(36,52))]; [F.blanc(L([(x-5,79-abs(x)*.3),(x-5,79-abs(x)*.3),(x+5,79-abs(x)*.3),(x+5,79-abs(x)*.3),(x,l_)]),dans=q) for x,l_ in((-29,58),(-17,62),(-6,64),(6,64),(17,62),(29,58))]
    for s in(-1,1): F.noir(L([(s*12,-10),(s*28,-32),(s*62,-40),(s*52,-14),(s*30,-4)])); F.rouge(L([(s*18,-12),(s*31,-26),(s*55,-33),(s*47,-16),(s*31,-9)]),h=1); F.noir(E(s*38,-20,2.8,7.6)); F.f(L([(s*8,-18),(s*26,-40),(s*68,-50),(s*30,-33)]),.75,h=.8)
def tete3d(c,z=30,f=.3,g=(1,0,14),y=4,e=1.):
    if getattr(Feuille,'vectoriel',0):
        F=c.plan(z,f,g); F.au(0,y,e); loup2d(F); F.pile.pop(); return F
    F=Tete3D(240*e,248*e,0,y); F.z,F.foil,F.g,F.fen,F.nom=z,f,g,1,'tete'; c.plans.append(F); return F
def faire(id):
    import moteur,zlib; moteur._r=np.random.default_rng(zlib.crc32(id.encode()))
    fn,fond,mil=CARTES[id]; c=Carte(id,fond,mil); fn(c); return c
