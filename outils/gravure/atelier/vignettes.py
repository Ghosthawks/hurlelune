# Les vignettes de l'accueil : un petit objet gravé par bouton, toujours avec une seule touche de rouge.
import sys,math; sys.path.insert(0,'/home/claude/hurlelune-v3/cartes58'); import moteur as M; from moteur import *
from PIL import Image
J='/home/claude/hurlelune-v3/jeu/img/'; C=76; M.PAS=1.25; M.GRAS=1.5; LISTE={}
def vignette(f): LISTE[f.__name__]=f; return f
def tete(s,e=1,x=0,y=0,r=0):   # le loup de la maison, réduit à sa silhouette
    with s.au(x,y,e,r):
        s.noir(np.array(sym([(0,16.5),(-3.4,15.2),(-4.9,8.6),(-8.2,10.2),(-8.4,6),(-12,5.6),(-11,1.2),(-13.4,-1.6),(-11.2,-6),(-12.6,-18),(-4.6,-10.2),(0,-8.6)])))
        for k in(-1,1): s.rouge(np.array([(k*2.5,1.1),(k*8.6,-3.4),(k*8.2,.6),(k*5.4,2.5)]))
        s.blanc(np.array([(-1.9,10.4),(1.9,10.4),(0,13)]))
@vignette
def cartes(s):
    for a,x in((-19,-11.5),(19,11.5)):
        with s.au(x,2.5,1,a): s.f(R(-14,-23,14,23,3.4),.34 if a<0 else .2,'hypot(x,y+30)',p_=3.1,b=1.9,h=1.7); 
    with s.au(0,-1): s.f(R(-15.5,-25.5,15.5,25.5,3.6),.97,b=0,h=2.2); s.f(R(-12.6,-22.6,12.6,22.6,2),'.93-.5*maximum(0,v)**2*(u>-.2)','y',p_=3.2,b=0,h=.9); s.f(R(-12.2,-22.2,12.2,22.2,1.6),'.96-.62*maximum(0,(u+v)/2)**1.6','x*.5+y',p_=3.,b=0,h=0); tete(s,.93,0,1)
@vignette
def livre(s):
    s.f(np.array([(-33,-15),(33,-15),(34,22),(4,22),(0,25),(-4,22),(-34,22)]),.16,'x',p_=3.2,b=1.9,h=1.7)
    for k in(-1,1):
        page=np.vstack([courbe([(0,-15),(k*9,-21),(k*20,-20.5),(k*30,-18)]),courbe([(k*30,18),(k*20,15.5),(k*9,15),(0,21)])]); s.f(page,f'.99-.8*exp(-abs(x)/{6.2 if k>0 else 4.2})','x',p_=2.9,b=1.2,h=1.3)
        for i in range(5):
            y=-11+i*6; l=.95 if i<4 else .55; a=6.5 if k<0 else 6.5; z=a+18.5*l; s.noir(T([(k*a,y-1.6),(k*(a+z)/2,y-3.3),(k*z,y-2)],2.1))
    s.noir(T([(0,-15),(0,21)],1.3)); s.rouge(np.array([(17,-20),(23,-19.5),(23,2),(20,-2),(17,1.5)]),h=1.1)
@vignette
def coupe(s):
    for k in(-1,1): s.f([T([(k*17,-20),(k*30,-19),(k*28,-5),(k*12,2)],5.2,4)],.85 if k<0 else .5,'x+y',p_=3.,b=1.2,h=1.5)
    s.f(R(-5,8,5,22),'.9-.8*maximum(0,u)','x',p_=2.9,b=1.2,h=1.4); s.f(L([(-16,22),(-16,22),(16,22),(16,22),(19,31),(19,31),(-19,31),(-19,31)]),'.92-.7*maximum(0,u)','x',p_=3.,b=1.5,h=1.6); s.f(E(0,13,7.5,2.6),'.95-.6*(u>0)','x',p_=2.8,b=.9,h=1.2)
    bol=np.vstack([[(-20,-27),(20,-27)],courbe([(19.4,-17),(16.5,-5),(9,5),(0,8.4)]),courbe([(0,8.4),(-9,5),(-16.5,-5),(-19.4,-17)])]); s.f(bol,'.98-.95*maximum(0,u-.05)**.9-.45*maximum(0,-u-.72)*3','x-.2*y*u',p_=3.,b=1.5,h=1.7)
    s.f(R(-22.5,-31,22.5,-26,1.6),'.98-.6*maximum(0,u)','x',p_=3.,b=1.3,h=1.4); s.rouge(etoile(-.5,-11.5,10.2,5,.42),h=1.5)
@vignette
def rouage(s):
    n=8; p=[]
    for i in range(n):
        for a,r in((-.30,23.5),(-.215,32),(.215,32),(.30,23.5)): t=(i+a*1.02)*2*math.pi/n; p.append((r*math.sin(t),-r*math.cos(t)))
    s.f(np.array(p),'.97-.78*clip((x+y)/46+.12,0,1)','hypot(x,y)',p_=3.3,b=1.8,h=1.8); s.f(E(0,0,17.2),'.3+.5*clip(-(x+y)/30,0,1)','x-y',p_=3.1,b=1.5,h=1.5)
    s.f(E(0,0,9.4),.03,b=1.4,h=1.2); s.rouge(E(0,0,5.4))
@vignette
def telephone(s):
    with s.au(0,0,1,-9):
        s.f(R(-18.5,-32,18.5,32,5),'.95-.6*maximum(0,u)','y',p_=3.1,b=1.5,h=1.8); s.f(R(-14.4,-25.5,14.4,24,1.2),0,b=0,h=0); s.noir(R(-4,-29.8,4,-28,.8)); s.noir(E(0,28,1.9))
        g=["111010111","101001101","111010111","000110010","101101101","010010110","111010011","101011001","111001101"]; c=2.86; x0=-4.5*c; y0=-.8-4.5*c
        s.blanc(R(x0-1.2,y0-1.2,-x0+1.2,y0+9*c+1.2))
        for j,l in enumerate(g):
            for i,v in enumerate(l):
                if v=='1': s.noir(R(x0+i*c-.05,y0+j*c-.05,x0+(i+1)*c+.05,y0+(j+1)*c+.05))
        for i,j in((1,1),(7,1),(1,7)): s.rouge(R(x0+i*c,y0+j*c,x0+(i+1)*c,y0+(j+1)*c))
def appareil(s,l=13,h=23,ecran='loup',ton=.95):   # un téléphone, face à nous
    s.f(R(-l,-h,l,h,4),f'{ton}-.55*maximum(0,u)','y',p_=3.,b=1.4,h=1.8); s.f(R(-l+3,-h+5,l-3,h-5,1),0,b=0,h=0); s.noir(R(-3,-h+1.7,3,-h+3,.6))
    if ecran=='loup': s.f(E(0,-2,8.6),1,b=0,h=0); tete(s,.52,0,1.6)
    elif ecran=='lune': s.f(E(0,-1,7.4),'.98-.5*maximum(0,u)','x',p_=2.9,b=.8,h=0)
    else: [s.f(E(0,-1,3.2+k*3.3),0 if k%2 else .9,b=0,h=0) for k in(2,1,0)]
@vignette
def chacun(s):
    for a,x in((-21,-19),(21,19)):
        with s.au(x,5,.92,a): appareil(s,ecran='lune',ton=.8 if a<0 else .62)
    with s.au(0,0,1.28): appareil(s)
@vignette
def seul(s):
    with s.au(0,-3,1.28,8): appareil(s)
    main=[(-31,37),(-30,20),(-25,8),(-19,3),(-15.4,6),(-16.5,13),(-15,20),(-8,24),(10,26.5),(15,22),(17,15),(21,12),(24,15),(23.5,24),(18,33),(14,38)]; s.f(L(main),'.98-.85*clip((y-22)/22+.25*(x>0),0,1)','x*.35+y',p_=3.1,b=1.4,h=1.8)   # la main qui le tend
    for x,y,a in((20.6,-9,-14),(20.8,-2.4,-9),(20.4,4.2,-4)): s.f(E(x,y,6.2,3.1,a),'.96-.5*maximum(0,v)','x',p_=2.9,b=1.2,h=1.5)
@vignette
def oeil(s):
    for k in range(13):
        a=math.radians(-90+(k-6)*13.5); r0,r1=27 if k%2 else 25.5,34 if k%2 else 37; s.f(T([(r0*math.cos(a)*1.02,4+r0*math.sin(a)),(r1*math.cos(a)*1.02,4+r1*math.sin(a))],3.6,1.2,droit=True),1,b=0,h=1)
    o=np.vstack([courbe([(-35,4),(-20,-11),(0,-17),(20,-11),(35,4)]),courbe([(35,4),(20,16.5),(0,21.5),(-20,16.5),(-35,4)])]); s.f(o,'.99-.75*clip(-v*1.15-.35,0,1)','y',p_=2.9,b=1.7,h=1.8)
    s.f(E(0,2.4,13.2),.08,b=0,h=0); s.rouge(E(0,2.4,11.4)); s.f(E(0,2.4,11.4),'.0','x',b=0,h=0) if 0 else None
    for k in range(20): a=k*math.pi/10+.1; s.noir(T([(6*math.cos(a),2.4+6*math.sin(a)),(10.6*math.cos(a),2.4+10.6*math.sin(a))],1.5,.4,droit=True))
    s.noir(E(0,2.4,5.8)); s.blanc(E(-4,-2.2,2.9))
    for k in range(-3,4): s.f(T([(k*8,21.5-abs(k)*2.6),(k*9.3,28-abs(k)*3.4)],2.4,.8,droit=True),1,b=0,h=.9)
def rendre(nom): s=Feuille(C,C); LISTE[nom](s); return Image.fromarray(s.image(),'RGBA')
if __name__=='__main__':
    im={n:rendre(n) for n in LISTE}
    if 'poser' in sys.argv:
        for n,i in im.items():
            a=np.asarray(i).copy(); a[a[...,3]==0]=0; Image.fromarray(a,'RGBA').save(J+'v-'+n+'.webp',lossless=True,quality=100,method=6,exact=False); print(n,__import__('os').path.getsize(J+'v-'+n+'.webp')//1024,'Ko')
    o=Image.new('RGB',(len(im)*240,620),(13,13,15)); o.paste((232,226,210),(0,310,o.width,620))
    for k,(n,i) in enumerate(im.items()):
        for y in(0,310): o.paste(i,(k*240+6,y+6),i); q=i.resize((120,120),Image.LANCZOS); o.paste(q,(k*240+6,y+185),q); q=i.resize((46,46),Image.LANCZOS); o.paste(q,(k*240+140,y+220),q)
    o.save('/tmp/vignettes.png'); print(o.size)
