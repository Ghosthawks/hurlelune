# Découpe chaque carte, range ses plans sur une seule image et note leur place et leur profondeur.
import sys,json,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import village1,village2,village3,village4,village5,village6,village7,village8,loups,solos,refonte
from base import *; from decors import DECORS; from PIL import Image
DEMO=os.environ.get('SORTIE','/home/claude/hurlelune-v3/demo/'); SC=os.path.join(os.path.dirname(os.path.abspath(__file__)),'scenes-g.json')
ANCIENS=dict(nuit=['c-g-loup0',384,484,0,0,125,1,[0,0,-66],1],etoiles=['c-g-voyante0',384,484,0,-14,110,1,[0,0,77],1],collines=['c-g-loup1',350,230,0,96,78,.7,[2,0,0],1])
def reduire(a):
    """peu de tons, mais toujours la bonne encre : l'image reste nette et pèse deux fois moins"""
    a=a.astype(np.float32); rouge=(a[...,0]-a[...,1])>38; i=np.where(rouge,(a[...,0]-13)/201,(a[...,0]-13)/219).clip(0,1); i=np.round(i*6)/6; c=NOIR+(np.where(rouge[...,None],ROUGE,OS)-NOIR)*i[...,None]
    al=np.round(a[...,3:]/63.75)*63.75; o=np.dstack([np.round(c),al]); o[al[...,0]<1]=0; return Image.fromarray(o.clip(0,255).astype(np.uint8))
def ranger(ims,pad=8):
    """étagères : les plus hauts d'abord"""
    o=sorted(range(len(ims)),key=lambda i:-ims[i].height); L_=max(max(i.width for i in ims),int((sum(i.width*i.height for i in ims))**.5*1.15)); x=y=hl=W=0; pos={}
    for i in o:
        w,h=ims[i].size
        if x and x+w>L_: x=0; y+=hl+pad; hl=0
        pos[i]=(x,y); x+=w+pad; hl=max(hl,h); W=max(W,x-pad)
    A=Image.new('RGBA',(W,y+hl)); [A.paste(ims[i],pos[i]) for i in pos]; return A,pos
def rogner(F,plein=False):
    a=F.image(plein); im=Image.fromarray(a); bb=im.getchannel('A').getbbox(); im=im.crop(bb); return im,[round(im.width/K,2),round(im.height/K,2),round(F.ox-F.l/2+(bb[0]+bb[2])/2/K,2),round(F.oy-F.h/2+(bb[1]+bb[3])/2/K,2)]
def decors():
    d={}
    for n,fn in DECORS.items():
        F=fn(); plein=F.l==384 and F.h==484
        if plein: im=Image.fromarray(F.image(True)); g=[F.l,F.h,F.ox,F.oy]; im=im.resize((int(im.width*.74),int(im.height*.74)),Image.LANCZOS)
        else: im,g=rogner(F)
        im=reduire(np.asarray(im)); im=im.convert('RGB') if plein else im; im.save(f'{DEMO}img/d-g-{n}.webp',lossless=True,quality=100,method=6); d[n]=[f'd-g-{n}',*g,F.z,F.foil,list(F.g),1]; print(n,os.path.getsize(f'{DEMO}img/d-g-{n}.webp')//1024,end=' | ')
    json.dump(d,open(SC.replace('scenes','decors'),'w')); print()
def carte_(id):
    D={**ANCIENS,**json.load(open(SC.replace('scenes','decors')))}; c=faire(id); pl=[D[n] for n in [c.fond]+c.milieu]; P=[F for F in c.plans if F.nom!='tete']; R_=[rogner(F) for F in P]; A,pos=ranger([reduire(np.asarray(r[0])) for r in R_]); f=f'{DEMO}img/k-g-{id}.webp'; A.save(f,lossless=True,quality=100,method=6)
    for i,F in enumerate(P): x,y=pos[i]; w,h=R_[i][0].size; pl.append([f'k-g-{id}',*R_[i][1],F.z,F.foil,[round(v,3) for v in F.g],F.fen,[round(v,5) for v in(x/A.width,y/A.height,w/A.width,h/A.height)]])
    for F in c.plans:
        if F.nom=='tete': pl.append(['tete',round(F.l,1),round(F.h,1),F.ox,F.oy,F.z,F.foil,list(F.g),1])
    return sorted(pl,key=lambda q:-q[5]),os.path.getsize(f)//1024,A.size
if __name__=='__main__':
    q=sys.argv[1:] or ['decors','tous']
    if 'decors' in q: decors()
    S=json.load(open(SC)) if os.path.exists(SC) else {}; t=0
    for id in(list(CARTES) if 'tous' in q else [x for x in q if x in CARTES]): S[id],ko,taille=carte_(id); t+=ko; print(id,ko,taille,len(S[id])+1,end=' | ',flush=True)
    json.dump(S,open(SC,'w')); print('\ntotal',t,'Ko',len(S),'cartes, au plus',max(len(v)+1 for v in S.values()),'plans')
