# L'anneau sous les volets : on le tient pour regarder sa carte, et le doigt ne cache plus rien.
import sys; sys.path.insert(0,'/home/claude/hurlelune-v3/atelier'); import vignettes as V; from vignettes import *
V.LISTE.clear()
@vignette
def anneau(s):
    bord=[((12.6+1.5*math.cos(8*t))*math.sin(t),-23.4-(12.6+1.5*math.cos(8*t))*math.cos(t)) for t in np.linspace(0,2*np.pi,120,endpoint=False)]
    s.f(np.array(bord),'.98-.7*clip((u+v)*.62+.05,0,1)','x+y',p_=2.9,b=1.6,h=2.1); s.f(E(0,-23.4,6.4),'.99-.8*clip((u+v)*.6+.1,0,1)','hypot(x+2,y+25)',p_=2.7,b=1.5,h=0)
    a=np.linspace(0,2*np.pi,90); o=np.c_[25.5*np.sin(a),9.4-25.8*np.cos(a)]; i=np.c_[16.2*np.sin(a),8.6-16.4*np.cos(a)][::-1]
    s.f(np.vstack([o,i]),'clip(.99-.95*clip((x+y-9)/46+.12,0,1)+.35*clip(.25-abs(hypot(x,y-9)-22.6)/3,0,1),0,1)','arctan2(y-9,x)*21',p_=3.1,b=1.9,h=2.2)
    s.f(R(-4.6,-20.4,4.6,-9.6,3.4),.97,b=1.5,h=1.2)
if __name__=='__main__':
    i=rendre('anneau'); print(i.size, i.getbbox())
    if 'poser' in sys.argv: a=np.asarray(i).copy(); a[a[...,3]==0]=0; Image.fromarray(a,'RGBA').save('/home/claude/hurlelune-v3/jeu/img/anneau.webp',lossless=True,quality=100,method=6)
    o=Image.new('RGB',(480,240),(13,13,15)); o.paste((232,226,210),(240,0,480,240)); o.paste(i,(6,6),i); o.paste(i,(246,6),i); o.resize((960,480)).save('/tmp/anneau.png')
