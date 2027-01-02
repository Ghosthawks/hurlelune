# Repère les têtes et les yeux de chaque personnage, et grave ses paupières fermées : de quoi le faire vivre en boucle.
import sys,json,os,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit, numpy as np
from PIL import Image
K=kit.K; JOURNAL=[]; ETAT={'ferme':0}
_o,_t=kit.oeil,kit.tete
def g(F,x,y): M=F.pile[-1]; return (M@np.array([x,y,1.])).tolist()
def ech(F): return math.sqrt(abs(np.linalg.det(F.pile[-1][:,:2])))
def rot(F): M=F.pile[-1]; return math.degrees(math.atan2(M[1,0],M[0,0])) if np.linalg.det(M[:,:2])>0 else math.degrees(math.atan2(-M[1,0],-M[0,0]))
def oeil(F,x,y=-6,l=10,o=1.,p=0,dx=0,dy=0,pu=.3,genre='vif',cerne=0):
    e=ech(F); JOURNAL.append(('oeil',F,*g(F,x+dx,y+dy),l*e,genre if pu else 'vide',l*pu*e,(l*pu*1.15 if genre!='fente' else l*.62)*e,rot(F)))
    if ETAT['ferme']==3:   # des yeux cousus en croix, comme une poupée de chiffon
        with F.au(x,y): croix(F,l,sombre(F,l))
        return
    if ETAT["ferme"]==1 and genre not in("ferme","ravi"):
        with F.au(x,y): noire=sombre(F,l)
        if noire:
            with F.au(x,y): lisere(F,l,1)
            return
        return _o(F,x,y,l,o,p,dx,dy,pu,"ferme",cerne)
    return _o(F,x,y,l,o,p,dx,dy,0 if ETAT['ferme']==2 else pu,genre,cerne)
def sombre(F,l):
    a,b=g(F,0,0); a,b=int((a-F.ox+F.l/2)*K),int((b-F.oy+F.h/2)*K); m=int(l*ech(F)*K*.7); z=F.I[max(0,b-m):b+m,max(0,a-m):a+m]; return z.size and z.mean()<.42
def croix(F,l,clair=0):
    q=l*.72; w=max(1.5,l*.24); d=F.blanc if clair else F.noir
    for a,b in((1,1),(1,-1)):
        for p_,e in(([(-q*a,-q*b*.86),(0,0),(q*a,q*b*.86)],w),([(-q*a-1.6,-q*b*.86+1.6),(-q*a+1.6,-q*b*.86-1.6)],1),([(q*a-1.6,q*b*.86-1.6),(q*a+1.6,q*b*.86+1.6)],1)): d(kit.T(p_,e,e))
def lisere(F,l,clair=0): (F.blanc if clair else F.noir)(kit.T([(-l,0),(0,l*.42),(l,0)],1.3,1.9))
# ---- les bêtes, dont les yeux sont dessinés à part : [plan, dessin(F,état), pupilles, langue]
def bete(yeux,peau=.9,champ='y',clair=0,langue=None,dans=None,clos=None,vue=1):
    def d(F,k):
        if k==2 and not vue: return
        for x,y,rx,ry,*_ in (clos if clos and k!=2 else yeux):
            z=kit.E(x,y,rx,ry); kw={'dans':dans(x)} if dans else {}
            if k==2: F.blanc(z,**kw); continue
            (F.noir(kit.E(x,y,rx*1.06,ry*1.06)) if clair else F.f(kit.E(x,y,rx*1.02,ry*1.02),peau,champ,2.4,b=0,h=0,**kw))
            with F.au(x,y): (croix(F,min(rx,ry*1.5)*.95,clair) if k==3 else lisere(F,rx*.9,clair))
        if k==3 and langue: mort(F,langue[1],langue[2],langue[0])
    d.zones=[] if vue else (clos or yeux)
    return d
MANUEL=dict(
 bouc=(0,bete([(-28,-35,9.4,6.6),(28,-35,9.4,6.6)],.93,langue=(3,48,17)),[(-28,-35,10,'large',6,2),(28,-35,10,'large',6,2)]),
 louveteau=(0,bete([(-30,-45.6,18.8,21.2),(30,-45.6,18.8,21.2)],.8,'x*.4+y',langue=(0,8,15)),[(-27.6,-43.2,19,'iris',8.9,11.3,15,16.8),(27.6,-43.2,19,'iris',8.9,11.3,15,16.8)]),
 fouine=(0,bete([(-36,-64,8.4,8.4),(27,-64,8.4,8.4)],clair=1,langue=(-2,-13,12),clos=[(-32,-61,23,10.5),(32,-61,23,10.5)]),[(-36,-64,15,'rond',7,7.4),(27,-64,15,'rond',7,7.4)]),
 chevalier=(1,bete([(-20,-28,5.4,4.2),(20,-28,5.4,4.2)],clair=1),[(-20,-28,6,'rond',2,2.2),(20,-28,6,'rond',2,2.2)]),
 corbeau=(0,bete([(-4,-71,11.2,11.2)],.97,dans=lambda x:kit.R(-30,-78.2,30,-50)),[(-6,-72,13,'rond',6.3,6.6)]),
 louve=(0,bete([(35,-39,15,9)],.92,vue=0),[]), sonneur=(0,bete([(-40,37,12,6.5),(0,32,12,6.5)],.88,vue=0),[]), renard=(1,bete([],langue=(-6,57,13)),[]),
 ours=(0,bete([(-13,-62.5,6.4,6.4),(54.5,-62.5,6.4,6.4)],.9,clos=[(-13,-62.5,9,9),(54.5,-62.5,9,9)]),[(-13,-62,8.5,'rond',3,3.2),(54.5,-62,8.5,'rond',3,3.2)]),
 maudit=(0,bete([(25,-22,17.5,10)],.85,vue=0),[]),chienloup=(0,bete([(30,-27,19,11)],.85,vue=0),[]),sectaire=(0,bete([(25,-18,14.5,8.5)],clair=1,vue=0),[]))
_f=faire=None
_b,_br,_po,_do,_in,_pa=kit.bouche,kit.bras,kit.poing,kit.doigts,kit.index,kit.paume
def bouche(F,g_='plate',y=40,l=15,x=0): JOURNAL.append(('bouche',F,*g(F,x,y),l*ech(F),g_,rot(F))); return _b(F,g_,y,l,x) if ETAT['ferme']!=3 else mort(F,y,l,x)
def mort(F,y,l,x):   # la bouche molle, la langue qui pend au coin
    with F.au(x,y):
        F.noir(kit.T([(-l*.85,2),(-l*.2,-1.4),(l*.5,0),(l*.95,3.4)],1.8,1.8)); F.rouge(kit.L([(l*.02,-.4),(l*.62,.6),(l*.8,l*.7),(l*.52,l*1.12),(l*.2,l*1.02),(l*.06,l*.55)]),h=1.3); F.noir(kit.T([(l*.34,2),(l*.45,l*.74)],1,.5))
def bras(F,x,y,dx,dy,*a,**k): JOURNAL.append(('bras',F,*g(F,x,y),*g(F,x+dx,y+dy))); return _br(F,x,y,dx,dy,*a,**k)
def main(nom,fn):
    def h(F,x,y,e=1,*a,**k): JOURNAL.append(('main',F,*g(F,x,y),e*ech(F),nom)); return fn(F,x,y,e,*a,**k)
    return h
def tete(F,forme='ovale',l=40,h=54,*a,**k): JOURNAL.append(('tete',F,*g(F,0,0),l*ech(F),h*ech(F),rot(F))); return _t(F,forme,l,h,*a,**k)
kit.oeil,kit.tete,kit.bouche,kit.bras=oeil,tete,bouche,bras
for n_,f_ in(('poing',_po),('doigts',_do),('index',_in),('paume',_pa)): setattr(kit,n_,main(n_,f_))
import kit2; kit2.patte=main('patte',kit2.patte)
import base
import village1,village2,village3,village4,village5,village6,village7,village8,loups,solos,refonte
from base import CARTES,faire as _faire
def faire(id):
    c=_faire(id); k=ETAT['ferme']
    if k and id in MANUEL: P=[F for F in c.plans if F.nom!='tete']; MANUEL[id][1](P[MANUEL[id][0]],k)
    return c
import export
def une(id):
    JOURNAL.clear(); ETAT['ferme']=0; c=faire(id); j=list(JOURNAL); n=len(c.fond and [c.fond]+c.milieu); P=[F for F in c.plans if F.nom!='tete']
    im=[F.image() for F in P]; r={'plans':[[F.nom,F.z,round(F.l),round(F.h),F.ox,F.oy,F.fen] for F in c.plans],'tetes':[[P.index(e[1]),*[round(v,2) for v in e[2:]]] for e in j if e[0]=='tete' and e[1] in P],'yeux':[[P.index(e[1]),round(e[2],2),round(e[3],2),round(e[4],2),e[5],*[round(v,2) for v in e[6:]]] for e in j if e[0]=='oeil' and e[1] in P],'bouches':[[P.index(e[1]),*[round(v,2) if not isinstance(v,str) else v for v in e[2:]]] for e in j if e[0]=='bouche' and e[1] in P],'bras':[[P.index(e[1]),*[round(v,2) for v in e[2:]]] for e in j if e[0]=='bras' and e[1] in P],'mains':[[P.index(e[1]),*[round(v,2) if not isinstance(v,str) else v for v in e[2:]]] for e in j if e[0]=='main' and e[1] in P],'paupieres':[]}
    if id in MANUEL:
        for e in MANUEL[id][2]: r['yeux'].append([MANUEL[id][0],e[0],e[1],e[2],e[3],*e[4:6],0.,*e[6:]])
    def refaire(k): JOURNAL.clear(); ETAT['ferme']=k; c_=faire(id); ETAT['ferme']=0; return [F for F in c_.plans if F.nom!='tete']
    if r['yeux'] or r['bouches'] or id in MANUEL:
        P1,P2_,P3=refaire(1),refaire(2),refaire(3); pats=[]
        def region(k,x0,y0,x1,y1,quoi,versions):
            F=P[k]; a,b=max(0,int((x0-F.ox+F.l/2)*K)),max(0,int((y0-F.oy+F.h/2)*K)); d,f_=min(F.W,int((x1-F.ox+F.l/2)*K)),min(F.H,int((y1-F.oy+F.h/2)*K)); o=im[k][b:f_,a:d]; v=[V[k].image()[b:f_,a:d] for V in versions]
            dif=sum((np.abs(o.astype(int)-z.astype(int)).sum(2)>40) for z in v)>0
            if not dif.any(): return
            ly,lx=np.where(dif); y_,Y_,x_,X_=max(0,ly.min()-3),ly.max()+4,max(0,lx.min()-3),lx.max()+4; h,w=Y_-y_,X_-x_
            pats.append((k,quoi,Image.fromarray(np.vstack([z[y_:Y_,x_:X_] for z in v])),[round(w/K,2),round(h/K,2),round(F.ox-F.l/2+(a+x_+w/2)/K,2),round(F.oy-F.h/2+(b+y_+h/2)/K,2)],len(v)))
        gr=[]
        for e in r['yeux']:
            for q in gr:
                if q[0][0]==e[0] and math.hypot(q[0][1]-e[1],q[0][2]-e[2])<4.6*max(q[0][3],e[3]): q.append(e); break
            else: gr.append([e])
        for q in gr:
            m=max(e[3] for e in q)*1.75; region(q[0][0],min(e[1] for e in q)-m,min(e[2] for e in q)-m,max(e[1] for e in q)+m,max(e[2] for e in q)+m,'yeux',(P1,P2_,P3))
        for x_,y_,a_,b_,*_ in (MANUEL[id][1].zones if id in MANUEL else []): region(MANUEL[id][0],x_-a_*1.35,y_-b_*1.5,x_+a_*1.35,y_+b_*1.5,'yeux',(P1,P2_,P3))
        if id in('bouc','louveteau','fouine','renard'): x_,y_=dict(bouc=(3,48),louveteau=(0,8),fouine=(-2,-13),renard=(-6,57))[id]; region(MANUEL[id][0],x_-26,y_-9,x_+26,y_+30,'bouche',(P3,))
        for e in r['bouches']: l=e[3]; region(e[0],e[1]-l*1.7,e[2]-l*.75,e[1]+l*1.7,e[2]+l*2.1,'bouche',(P3,))
        if pats:
            A,pos=export.ranger([export.reduire(np.asarray(p[2].convert('RGBA'))) for p in pats],6); f=f'/home/claude/hurlelune-v3/atelier/paupieres/{id}.webp'; A.save(f,lossless=True,quality=100,method=6)
            for i,p in enumerate(pats): x,y=pos[i]; w,h=p[2].size; r['paupieres'].append([p[0],p[1],*p[3],[round(v,5) for v in(x/A.width,y/A.height,w/A.width,h/p[4]/A.height)]])
    D={**export.ANCIENS,**json.load(open(export.SC.replace('scenes','decors')))}; z=[(D[n][5],'d') for n in [c.fond]+c.milieu]+[(F.z,i) for i,F in enumerate(P)]+[(F.z,'tete') for F in c.plans if F.nom=='tete']; r['ordre']=[q[1] for q in sorted(z,key=lambda q:-q[0])]
    vign=[]
    for F,i in zip(P,im):
        q=Image.fromarray(i); bb=q.getchannel('A').getbbox(); vign.append(q.crop(bb) if bb else q)
    os.makedirs('/tmp/plans',exist_ok=True); [v.resize((max(1,int(v.width*.42)),max(1,int(v.height*.42))),Image.LANCZOS).save(f'/tmp/plans/{id}-{k}.png') for k,v in enumerate(vign)]
    return r
def sorciere():
    from moteur import Feuille; import moteur,zlib; moteur._r=np.random.default_rng(3); D='/home/claude/hurlelune-v3/demo/img/c-g-sorciere1.webp'; base_=np.asarray(Image.open(D).convert('RGBA')); ox,oy=0,-4; r={'plans':[],'tetes':[[0,0,-4,30,46,0]],'bouches':[[0,1,40,15,'coin',0]],'bras':[],'mains':[],'yeux':[[0,-17.6,-7.6,9.5,'fente',2.3,4.6,0.],[0,17.6,-7.6,9.5,'fente',2.3,4.6,0.]],'paupieres':[]}; v=[]
    for k in(1,2,3):
        F=Feuille(290,390,ox,oy); ETAT['ferme']=k
        for s_ in(-1,1):
            x,y=s_*17.6,-7.6
            if k==2: F.blanc(kit.L([(x-8.6,y+1),(x-3.4,y-4.2),(x+3.8,y-4.4),(x+9,y-.4),(x+3.6,y+4),(x-3.4,y+4)]) if s_>0 else kit.L([(x+8.6,y+1),(x+3.4,y-4.2),(x-3.8,y-4.4),(x-9,y-.4),(x-3.6,y+4),(x+3.4,y+4)])); continue
            F.f(kit.E(x,y,11.6,8),.62,'y+.01*x*x',2.9,b=0,h=0); kit.T; 
            with F.au(x,y): (croix(F,10) if k==3 else lisere(F,9))
        if k==3: F.f(kit.R(-17,30,19,50,6),.9,'y',2.9,b=0,h=0); mort(F,40,15,1)
        o=F.image().astype(np.float32); a=o[...,3:]/255; b=base_.astype(np.float32); z=b.copy(); z[...,:3]=b[...,:3]*(1-a)+o[...,:3]*a; v.append(z.astype(np.uint8))
    ETAT['ferme']=0; A=Image.fromarray(np.vstack([z[int((-20-oy+195)*3):int((6-oy+195)*3),int((-32+145)*3):int((32+145)*3)] for z in v])); B=Image.fromarray(v[2][int((26-oy+195)*3):int((58-oy+195)*3),int((-20+145)*3):int((22+145)*3)]); S_=Image.new('RGBA',(A.width+6+B.width,A.height)); S_.paste(A,(0,0)); S_.paste(B,(A.width+6,0)); S_=export.reduire(np.asarray(S_)); S_.save('/home/claude/hurlelune-v3/atelier/paupieres/sorciere.webp',lossless=True,quality=100,method=6); W_,H_=S_.size
    r['paupieres']=[[0,'yeux',64,26,0,-7,[0,0,A.width/W_,1/3]],[0,'bouche',42,32,1,42,[(A.width+6)/W_,0,B.width/W_,B.height/H_]]]; r['ordre']=['d',0,'t',1,2,3]; return r
if __name__=='__main__':
    os.makedirs('/home/claude/hurlelune-v3/atelier/paupieres',exist_ok=True); J='/home/claude/hurlelune-v3/atelier/vivant.json'; S=json.load(open(J)) if os.path.exists(J) else {}
    for id in(sys.argv[1:] or [*CARTES,'sorciere']):
        try: S[id]=sorciere() if id=='sorciere' else une(id); print(id,len(S[id]['plans']),'plans',len(S[id]['tetes']),'têtes',len(S[id]['yeux']),'yeux',len(S[id]['paupieres']),'paupières',flush=True)
        except Exception as e: print('!!',id,type(e).__name__,e,flush=True)
        json.dump(S,open(J,'w'))
