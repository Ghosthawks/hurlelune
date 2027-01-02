# L'icône de l'appli : la tête de loup gravée devant la lune. Dessinée en grand, réduite ensuite.
import sys,math; import numpy as np; from PIL import Image, ImageDraw, ImageFilter, ImageChops
J='/home/claude/hurlelune-v3/jeu/'; N=2048; NOIR=(13,13,15); OS=(232,226,210); ROUGE=(214,52,38)
def charge(f): return Image.open(J+'img/'+f+'.webp').convert('RGBA')
def teinte(i,a,b):   # remplace l'encre claire par une autre
    z=np.asarray(i).astype(np.float32); t=((z[...,0]-13)/219).clip(0,1)[...,None]; c=np.array(a)*(1-t)+np.array(b)*t; return Image.fromarray(np.dstack([c,z[...,3]]).clip(0,255).astype(np.uint8),'RGBA')
def icone(lune='creme',zoom=1.,anneaux=6,cy=.43,rl=.33,tl=.80,ty=.70):
    """zoom : 1 pour l'icône pleine, plus petit pour la version masquable"""
    im=Image.new('RGB',(N,N),NOIR); d=ImageDraw.Draw(im); C=N/2; Y=C+(cy-.5)*N*zoom; R=rl*N*zoom; rng=np.random.default_rng(3)
    coul=OS if lune=='creme' else ROUGE
    for k in range(anneaux):
        r=R*(1.10+.105*k); e=R*.030*math.exp(-k/4.2); a=np.linspace(0,2*np.pi,361); f=[rng.uniform(0,6.3) for _ in range(3)]
        q=r+R*.006*(np.sin(3*a+f[0])+.6*np.sin(7*a+f[1])); ep=e*(1+.35*np.sin(5*a+f[2]))
        d.polygon([(C+math.cos(x)*(u+v),Y+math.sin(x)*(u+v)) for x,u,v in zip(a,q,ep)],fill=coul); d.polygon([(C+math.cos(x)*(u-v),Y+math.sin(x)*(u-v)) for x,u,v in zip(a,q,ep)],fill=NOIR)
    # les anneaux se dessinent du plus grand au plus petit : on recommence dans l'ordre
    im=Image.new('RGB',(N,N),NOIR); d=ImageDraw.Draw(im); rng=np.random.default_rng(3)
    for k in reversed(range(anneaux)):
        r=R*(1.10+.105*k); e=R*.030*math.exp(-k/4.2); a=np.linspace(0,2*np.pi,361); f=rng.uniform(0,6.3,3); q=r+R*.006*(np.sin(3*a+f[0])+.6*np.sin(7*a+f[1])); ep=e*(1+.35*np.sin(5*a+f[2]))
        d.polygon([(C+math.cos(x)*(u+v),Y+math.sin(x)*(u+v)) for x,u,v in zip(a,q,ep)],fill=coul); d.polygon([(C+math.cos(x)*(u-v),Y+math.sin(x)*(u-v)) for x,u,v in zip(a,q,ep)],fill=NOIR)
    L=charge('lune'); L=L if lune=='creme' else teinte(L,NOIR,ROUGE); t=round(2*R*900/843); L=L.resize((t,t),Image.LANCZOS); im.paste(L,(round(C-t/2),round(Y-t/2)),L)
    T=charge('tete06'); O=charge('oeil06'); e=tl*N*zoom/617; w=(round(775*e),round(800*e)); ox,oy=round(C-(79+617/2)*e),round(C+(ty-.5)*N*zoom-(74+695/2)*e)
    T=T.resize(w,Image.LANCZOS); a=T.getchannel('A').point(lambda v:255 if v>90 else 0); b=Image.new('L',(N,N)); b.paste(a,(ox,oy)); ep=round(N*.0135*zoom)
    for _ in range(ep//8+1): b=b.filter(ImageFilter.MaxFilter(17))
    b=b.filter(ImageFilter.GaussianBlur(3)); im.paste(Image.new('RGB',(N,N),NOIR),(0,0),b); im.paste(T,(ox,oy),T)
    O=O.resize((w[0],round(250*e)),Image.LANCZOS); im.paste(O,(ox,oy+round(275*e)),O)   # les yeux
    return im,(ox,oy,e)
if __name__=='__main__':
    plein=icone('rouge',cy=.42,rl=.345,tl=.80,ty=.705)[0]; masque=icone('rouge',cy=.42,rl=.345,tl=.80,ty=.705,zoom=.80,anneaux=9)[0]
    if len(sys.argv)>1:   # python3 icone.py poser : remplace les icônes du jeu
        for f,i,n in(('icone-180',plein,180),('icone-192',plein,192),('icone-512',plein,512),('icone-masque',masque,512)): i.resize((n,n),Image.LANCZOS).quantize(64,method=Image.MEDIANCUT,dither=Image.NONE).save(J+'icones/'+f+'.png',optimize=True); print(f,n)
    o=Image.new('RGB',(4*420,420+120),'#777'); rond=Image.new('L',(400,400)); ImageDraw.Draw(rond).ellipse((0,0,399,399),fill=255); car=Image.new('L',(400,400)); ImageDraw.Draw(car).rounded_rectangle((0,0,399,399),90,fill=255)
    for k,(i,m) in enumerate(((plein,None),(plein,car),(masque,None),(masque.crop((N//10,N//10,N-N//10,N-N//10)),rond))):
        x=10+k*420; o.paste(i.resize((400,400),Image.LANCZOS),(x,10),m)
        for s in (96,64,48,32): o.paste(i.resize((s,s),Image.LANCZOS),(x,425),m.resize((s,s)) if m else None); x+=s+12
    o.save('/tmp/icone.png')
