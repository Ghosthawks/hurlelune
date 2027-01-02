# Les petits portraits ronds des listes : mêmes dessins, traits plus larges pour rester nets en tout petit. Une planche pour les vivants, une pour les morts.
import vivre, moteur, json, sys, os, numpy as np
from PIL import Image
from vivre import faire, ETAT, CARTES
S='/home/claude/hurlelune-v3/jeu4/img/'; V=json.load(open('/home/claude/hurlelune-v3/atelier/vivant.json')); C=168; COL=8
# centre x, centre y, demi-côté, plans à garder (numéros du dessin) ; le reste se déduit de la tête
M=dict(medecin=(8,-10,90,[0]),renard=(-4,-8,92,[1]),ours=(0,-36,88,[0]),bouc=(0,-14,92,[0]),vorace=(0,2,92,['tete']),chienloup=(0,-16,88,[0]),enrage=(0,8,92,['tete',0]),devin=(0,-44,84,['tete',0]),louveteau=(0,-44,92,[0]),louve=(18,-44,82,[0]),solitaire=(0,4,98,['tete',1,2]),fouine=(0,-48,78,[0]),chevalier=(0,-26,84,[1]),corbeau=(-18,-48,82,[0]),assassin=(0,-22,78,[0]),soeur=(0,-28,88,[0,1]),frere=(0,-28,92,[0,1,2,3]),sorciere=(0,-36,88,None),loup=(0,4,92,None),chaperon=(0,-18,76,[1]),petite=(6,-4,76,[0]),cupidon=(2,-38,80,[2]),medium=(-10,-6,78,[0]),sectaire=(4,-16,80,[0]),flute=(0,-26,84,[0]),chasseur=(0,-26,82,[0]),villageois=(0,-26,82,[0]),idiot=(0,-22,88,[0]),boulanger=(0,-14,84,[0]),dictateur=(6,-28,86,[0]),heritier=(14,-20,80,[1]),enfant=(0,-22,84,[0]),colosse=(0,-76,72,[0]),sonneur=(-16,30,76,[0]))
M2=dict(vorace=(0,7,107,['tete',0]))   # en tout petit, sa fourchette et son couteau le distinguent des autres loups
def tete3d(mort):
    d='/home/claude/hurlelune-v3/demo/img/'; c=Image.new('RGBA',(775,800)); [c.alpha_composite(Image.open(d+n+'06.webp').convert('RGBA'),(0,y)) for n,y in(('tete',0),('oeil',275)) if not(mort and n=='oeil')]; return c
def croix3d(c):
    from PIL import ImageDraw
    D=ImageDraw.Draw(c)
    for s in(-1,1):
        x,y=387+s*CROIX[0],CROIX[1]; pass
        for a in(-1,1): D.line((x-40*a,y-34,x+40*a,y+34),fill=(232,226,210,255),width=17)
    return c
CROIX=(124,400)
def portrait(id,mort):
    z=V.get(id)
    if id in M: cx,cy,d,gard=M2.get(id,M[id])
    else: t=z['tetes'][0]; cx,cy,d,gard=t[1],t[2]-8,t[4]*1.42,[t[0]]
    A=Image.new('RGBA',(int(d*6),int(d*6))); pose=lambda im,x,y: A.alpha_composite(im,(0,0),(0,0)) 
    def coller(im,x0,y0):   # x0,y0 : coin haut gauche, en unités de carte
        L_=Image.new('RGBA',A.size); L_.paste(im,(round((x0-cx+d)*3),round((y0-cy+d)*3))); A.alpha_composite(L_)
    if id in('loup','sorciere'):
        if id=='loup': im=tete3d(mort); im=croix3d(im) if mort else im; im=im.resize((720,744),Image.LANCZOS); coller(im,-120,4-124)
        else:
            im=Image.open('/home/claude/hurlelune-v3/demo/img/c-g-sorciere1.webp').convert('RGBA')
            if mort:
                P=Image.open('/home/claude/hurlelune-v3/atelier/paupieres/sorciere.webp').convert('RGBA'); W_,H_=P.size
                for p in z['paupieres']: _,q,w,h,x,y,(u,v,du,dv)=p; n=2 if q=='yeux' else 0; r=P.crop((round(u*W_),round((v+dv*n)*H_),round((u+du)*W_),round((v+dv*(n+1))*H_))); im.paste(r,(round((x-w/2+145)*3),round((y-h/2+4+195)*3)))
            coller(im,-145,-4-195)
    else:
        ETAT['ferme']=3 if mort else 0; c=faire(id); ETAT['ferme']=0; P=[F for F in c.plans if F.nom!='tete']; t3=[F for F in c.plans if F.nom=='tete']; l=sorted([(-(t3[0].z if g=='tete' else P[g].z),str(g),g) for g in gard])
        for _,_,g in l:
            if g=='tete': F=t3[0]; im=tete3d(mort); im=croix3d(im) if mort else im; im=im.resize((F.W,F.H),Image.LANCZOS)
            else: F=P[g]; im=Image.fromarray(F.image())
            coller(im,F.ox-F.l/2,F.oy-F.h/2)
    return A.resize((C,C),Image.LANCZOS)
if __name__=='__main__':
    moteur.PAS=1.75; moteur.GRAS=1.5; ids=json.load(open('/home/claude/hurlelune-v3/atelier/ordre.json')); L_=-(-len(ids)//COL); q=sys.argv[1:]
    for nom,mort in(('medaillons',0),('medaillons-morts',1)):
        W=Image.new('RGBA',(C*COL,C*L_))
        for k,id in enumerate(ids):
            try: W.paste(portrait(id,mort),(k%COL*C,k//COL*C))
            except Exception as e: print('!!',id,type(e).__name__,e)
        import export; W=export.reduire(np.asarray(W)); W.save(f'{S}{nom}.webp',lossless=True,quality=100,method=6); print(nom,W.size,os.path.getsize(f'{S}{nom}.webp')//1024,'Ko')
        F=Image.new('RGBA',W.size,(13,13,15,255)); F.alpha_composite(W); F.convert('RGB').save(f'/tmp/{nom}.png')
