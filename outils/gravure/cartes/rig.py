# Les fils de la marionnette : pour chaque rôle, où pivotent la tête, les bras et les objets, où sont les yeux et la bouche.
import json,re,numpy as np,os
from PIL import Image
A='/home/claude/hurlelune-v3/'; V=json.load(open(A+'atelier/vivant.json')); S=json.load(open(A+'cartes58/scenes-g.json')); ORDRE=json.load(open(A+'atelier/ordre.json')); IMG=A+'jeu4/img/'
CADRE=['c-g-cadre',240,340,0,0,0,1,[2,.9,0],0]
S['loup']=[['c-g-loup0',384,484,0,0,125,1,[0,0,-66],1],['c-g-loup1',350,230,0,96,78,.7,[2,0,0],1],['tete',240,248,0,4,30,.3,[1,0,14],1],['k-village',304,164,0,104,8,.6,[2,.5,0],1],['c-g-loup2',312,132,0,124,-10,.45,[2,1.1,0],0]]
S['sorciere']=[['c-g-sorciere0',384,484,0,0,118,1,[0,0,-26],1],['c-g-sorciere1',290,390,0,-4,52,.36,[2,.1,0],1],['c-g-sorciere2',110,150,-54,80,24,.7,[2,0,0],1],['c-g-sorciere3',110,150,56,74,14,.7,[2,0,0],1],['c-g-sorciere4',330,110,0,166,12,.5,[2,0,0],1],['c-g-sorciere5',60,150,72,-128,-12,.5,[2,1.57,0],0]]
V['loup']={'ordre':['d','d','tete','d',0],'tetes':[],'yeux':[],'bouches':[],'bras':[],'mains':[],'paupieres':[]}; V['sorciere']['ordre']=['d',0,1,2,3,4]
# [plan, zone, pivot x, pivot y, degrés, allure, seuil]   zone : 0 tout, -1 la gauche, 1 la droite ; pivot ('r',u,v) : relatif à la feuille
# allures : m marionnette (pose, pause, pose), s houle, c pendule, b petits coups, k maillet, t tremble, v battement d'aile
R=lambda u,v:('r',u,v)
G=dict(
 medecin=[(1,0,116,214,1.8,'m'),(2,0,-110,206,1.6,'m')],voyante=[(3,-1,-120,150,2.2,'m'),(3,1,120,150,2.2,'m')],chasseur=[(1,0,-62,176,1.2,'m')],aubergiste=[(1,-1,-117,174,2.2,'m'),(1,1,117,174,2.2,'m')],villageois=[(1,0,54,174,1.7,'m')],petite=[(1,-1,-230,20,.5,'m')],
 renard=[(0,0,*R(0,1)[1:],3.4,'s','r'),(2,0,*R(0,0)[1:],2.4,'c','r')],ours=[(1,0,-61,178,1.4,'m')],veilleur=[(2,0,144,64,1.7,'c')],medium=[(1,0,*R(-.6,1)[1:],2.4,'s','r')],confesseur=[(2,0,123,86,1.8,'c')],
 boulanger=[(1,-1,-110,178,1.7,'m',-20),(1,1,110,160,1.5,'m',-20)],protecteur=[(1,0,0,210,.9,'m')],ancien=[(1,0,49,178,1.3,'m')],chaperon=[(2,0,102,162,1.6,'c')],rebouteux=[(1,0,20,210,1,'b'),(2,-1,*R(-.6,-1)[1:],2.2,'c','r'),(2,1,*R(.6,-1)[1:],2.2,'c','r')],
 colosse=[(1,-1,-130,194,1.6,'m',-14),(1,1,134,180,1.7,'b',-14)],barbier=[(2,0,-97,192,1.9,'m')],exorciste=[(1,-1,-89,166,2.4,'b'),(1,1,81,170,1.1,'m')],pyromane=[(2,-1,-79,170,1.7,'m'),(2,1,97,172,1.5,'m')],fossoyeur=[(2,0,*R(0,1)[1:],2.6,'m','r')],
 idiot=[(1,0,-73,184,2.8,'c')],bouc=[(1,-1,-175,-10,1.4,'b'),(1,1,175,-10,1.4,'b')],sonneur=[(1,0,*R(0,-1)[1:],3.2,'c','r')],chatelain=[(1,-1,-107,176,1,'m'),(1,1,82,172,2.2,'m')],juge=[(1,-1,-106,124,1.5,'c'),(1,1,80,154,5,'k')],
 institutrice=[(1,-1,-95,172,2.2,'m'),(1,1,90,188,1.3,'m')],dictateur=[(1,0,-96,168,2.1,'b')],garde=[(1,-1,-107,82,2.6,'b',-30),(1,1,107,82,2.6,'b',30)],enfant=[(1,-1,-90,206,1.8,'m'),(1,1,90,206,1.8,'m'),(2,-1,*R(-.8,1)[1:],2.4,'s','r'),(2,1,*R(.8,1)[1:],2.4,'s','r')],
 voleur=[(0,0,*R(0,1)[1:],.8,'s','r'),(2,0,-75,204,1.5,'m')],servante=[(1,0,0,260,.9,'m')],comedien=[(1,0,*R(0,0)[1:],1.6,'m','r'),(2,0,-73,184,2.5,'m')],heritier=[(2,-1,-87,170,1.7,'m'),(2,1,110,180,1.3,'m')],maudit=[(1,-1,-88,196,1.2,'m'),(1,1,88,196,2.2,'t')],
 vorace=[(0,-1,-100,200,1.9,'m'),(0,1,100,200,1.9,'m'),(1,-1,*R(-.6,1)[1:],1.2,'t','r'),(1,1,*R(.6,1)[1:],1.2,'t','r')],enrage=[(1,-1,*R(-1,-1)[1:],2.6,'c','r'),(1,1,*R(1,-1)[1:],2.6,'c','r')],chienloup=[],louveteau=[(1,0,0,180,1.3,'m'),(2,0,0,180,1.3,'m')],
 devin=[(2,-1,-125,230,2,'m'),(2,1,125,230,2,'m')],louve=[],traitre=[(2,-1,-74,185,1.1,'m',26),(2,1,96,182,1.8,'m',26)],solitaire=[],flute=[(2,0,0,240,1,'m'),(3,-1,*R(-.85,1)[1:],4,'c','r'),(3,1,*R(.85,1)[1:],4,'c','r')],
 ange=[(0,-1,*R(-.12,.9)[1:],2.6,'s','r'),(0,1,*R(.12,.9)[1:],2.6,'s','r'),(2,-1,-98,170,1.1,'m'),(2,1,86,198,1.6,'m')],assassin=[(1,0,0,215,1.1,'m')],sectaire=[(1,0,-83,180,2.3,'c')],mercenaire=[(0,0,*R(0,-1)[1:],1,'c','r'),(2,0,0,215,.9,'m')],
 cupidon=[(1,-1,*R(-.1,.5)[1:],4,'v','r'),(1,1,*R(.1,.5)[1:],4,'v','r'),(3,0,20,170,1,'m')],soeur=[(2,0,-46,194,2.4,'s')],frere=[],innocent=[(2,0,0,270,.9,'m')],detective=[(2,0,99,190,1.7,'m')],fouine=[(1,0,0,250,1,'m')],
 marionnettiste=[(1,0,*R(0,-1)[1:],3.4,'c','r'),(2,-1,-102,36,2.2,'m'),(2,1,102,36,2.2,'m')],chevalier=[(0,0,*R(.5,.8)[1:],1.8,'s','r'),(2,0,-86,191,1.1,'m')],corbeau=[],loup=[],sorciere=[(1,0,*R(0,.8)[1:],1.7,'m','r'),(2,0,*R(0,.8)[1:],1.7,'m','r'),(4,0,*R(0,-1)[1:],2,'c','r')])
# ce qui flotte : [plan, x, y, tours par boucle]
F=dict(petite=[(1,1.1,0,1)],renard=[(2,0,1.8,2)],medium=[(1,1.2,2.6,2)],protecteur=[(1,0,1.1,2)],sonneur=[(2,0,2.4,2)],comedien=[(1,0,1.8,1)],flute=[(1,1,2.8,2)],ange=[(3,2,5,1),(1,0,1.2,2)],cupidon=[(4,2.6,0,1),(2,0,1.4,4),(3,0,1.4,4),(1,0,1.4,4),(0,0,2,2)],detective=[(1,0,2.2,1)],marionnettiste=[(1,0,1.4,2)],solitaire=[(4,2,5,1)],sorciere=[(4,0,4,1)],heritier=[(0,0,0,1)],voyante=[(2,0,1,2)],chaperon=[])
# ce qui ondule : [plan, ampleur, longueur, sens (0 : le haut bouge, 1 : le bas, 2 : tout)]
O=dict(renard=[(0,1.6,90,0)],medium=[(1,2,70,1)],detective=[(1,1.3,46,0)],chienloup=[(1,2.2,80,2)],solitaire=[(3,1.1,70,2)],chevalier=[(0,1.2,80,0)],louve=[(1,1.1,34,0)],enrage=[(0,.9,40,1)],ange=[(1,.5,80,1)])
PULSE=dict(voyante=(2,.05),cupidon=(0,.06),traitre=(0,.014),veilleur=(0,.012),pyromane=(0,.014)); LUEUR=dict(veilleur=0,pyromane=0,chaperon=0)
FEU=dict(veilleur=2,pyromane=2,servante=1,medium=2,louve=1)
# tête : plan, pivot x, pivot y, zone (2 tout ce qui est au-dessus, 3 un disque, 4 droite, 5 gauche), a, b, largeur
T=dict(medecin=[(0,0,66,2,0,66,26)],ours=[(0,0,40,2,0,40,26)],renard=[(1,-4,62,2,0,62,24)],bouc=[(0,0,62,2,0,62,24)],chienloup=[(0,0,54,2,0,54,24)],louveteau=[(0,0,40,2,0,40,16)],louve=[(0,58,60,2,0,58,34)],fouine=[(0,0,4,2,0,2,16)],chevalier=[(1,0,54,2,0,54,16)],corbeau=[(0,12,-22,2,0,-24,26)],assassin=[(0,0,66,2,0,64,26)],
 soeur=[(0,41,34,2,0,36,14),(1,-41,34,2,0,36,14)],frere=[(1,-64,8,2,0,10,14),(2,62,20,2,0,22,14),(3,-2,56,2,0,56,12)],sonneur=[(0,-10,96,2,0,92,26)],sorciere=[(0,0,44,2,0,46,26)])
QUEUE=dict(louveteau=[(0,3,66,146,5,'s',108,84,46)],fouine=[(0,-1,-58,140,3,'s',-52)])
MORT=dict(medecin=-14,loup=-44,vorace=-44,enrage=-44,solitaire=-40,devin=-6,sonneur=-46,frere=-16,enfant=-6,ours=0,cupidon=8,colosse=26,voyante=14,marionnettiste=20,chevalier=0,corbeau=10,louve=-8,louveteau=-4,fouine=10,bouc=-18,renard=-26,chienloup=-20)
ENSEMBLE=dict(soeur=[1],frere=[2,3])   # ceux qui respirent et tombent avec le premier
SUIT=dict(solitaire=[1,2],devin=[0],enrage=[0])
EFFACE=dict(confesseur=[1],veilleur=[0],pyromane=[0],chaperon=[0],heritier=[0],mercenaire=[0],innocent=[0],traitre=[0],cupidon=[0],solitaire=[0],flute=[1],detective=[1],medium=[1],comedien=[1],voyante=[2],sonneur=[1],chienloup=[1],barbier=[0],fossoyeur=[0])
R2=lambda v:round(float(v),3)
ECHELLE=dict(enfant=(2,.89),cupidon=(4,.95))   # ce qui déborde du cadre tient en entier dans l'image
def rouge(q):
    im=Image.open(IMG+q[0]+'.webp').convert('RGBA'); W,H=im.size; u,v,du,dv=q[9] if len(q)>9 else (0,0,1,1); a=np.asarray(im.crop((round(u*W),round(v*H),round((u+du)*W),round((v+dv)*H)))).astype(int); m=(a[...,0]-a[...,1]>60)&(a[...,3]>120); ys,xs=np.where(m)
    if not len(xs): return
    f=lambda p,n,l,c: c-l/2+p/n*l; x0,x1,y0,y1=[f(p,n,l,c) for p,n,l,c in((xs.min(),m.shape[1],q[1],q[3]),(xs.max(),m.shape[1],q[1],q[3]),(ys.min(),m.shape[0],q[2],q[4]),(ys.max(),m.shape[0],q[2],q[4]))]; return [R2((x0+x1)/2),R2(y1),R2((x1-x0)/2),R2(y1-y0)]
SC,VIE={},{}
for id in ORDRE:
    v=V[id]; l=[list(q) for q in S[id]]; o=list(v['ordre']); assert len(o)==len(l),(id,o,len(l)); i=next((k for k,q in enumerate(l) if q[5]<0),len(l)); l.insert(i,CADRE); o.insert(i,'c'); P=lambda k:o.index(k); rect=lambda k:l[P(k)]
    if id in ECHELLE: k,e=ECHELLE[id]; q=rect(k); q[4]+=q[2]*(1-e)/2; q[1]*=e; q[2]*=e
    d={}; main=(v['tetes'][0][0] if v['tetes'] else T[id][0][0] if id in T else None)
    if id in('heritier','ours','idiot'): main={'heritier':1,'ours':0,'idiot':0}[id]
    d['o']=[1 if q=='d' else 0 for q in o]   # les plans du décor
    if main is not None: d['c']=P(main)
    if 'tete' in o: d['w']=P('tete')
    t=[]
    for q in T.get(id,[]) or [(k,x,y+h*.93,2,0,y+h*.93,max(12,h*.3)) for k,x,y,_,h,_ in v['tetes'] if k==main and id not in('soeur','frere')]: t.append([P(q[0]),*[R2(z) for z in q[1:]]])
    if t: d['t']=t
    j=[]
    for q in G[id]+QUEUE.get(id,[]):
        k,z,px,py,a,al,*r=q; rel='r' in r; r=[x for x in r if x!='r']
        if rel: w=rect(k); px,py=w[3]+px*w[1]/2,w[4]+py*w[2]/2
        j.append([P(k),z,R2(px),R2(py),a,al,*(r or [0])])
    if j: d['j']=j
    for nom,tab,nb in(('f',F,1),('v',O,1)):
        if id in tab and tab[id]: d[nom]=[[P(q[0]),*q[1:]] for q in tab[id] if any(q[1:3])]
    if 'v' in d: d['v']=[[*q,R2(l[q[0]][4]-l[q[0]][2]/2),R2(l[q[0]][2])] for q in d['v']]
    if id in SUIT: d['s']=[P(k) for k in SUIT[id]]
    if id in ENSEMBLE: d['k']=[P(k) for k in ENSEMBLE[id]]
    if id in EFFACE: d['e']=[P(k) for k in EFFACE[id]]
    if id in PULSE: d['u']=[P(PULSE[id][0]),PULSE[id][1]]
    if id in LUEUR: d['l']=P(LUEUR[id])
    if id in FEU: r=rouge(rect(FEU[id])); d['x']=[P(FEU[id]),*r] if r else None
    if v['yeux']: d['y']=[[P(q[0]),R2(q[1]),R2(q[2]),R2(q[3]),q[5],q[6],*(q[8:10] if len(q)>9 else [])] for q in v['yeux'] if q[4] not in('ferme','ravi','vide')]
    if v['bouches']: d['b']=[[P(q[0]),R2(q[1]),R2(q[2]),R2(q[3]),{'plate':1.4,'moue':1.5,'triste':2.4,'coin':2.6,'o':4,'sourire':4,'rire':6,'dents':6,'langue':6}[q[4]]] for q in v['bouches'] if q[0]==main or q[0] in ENSEMBLE.get(id,[])]
    if v['paupieres']: d['p']=[[P(q[0]),int(q[1]=='bouche'),*q[2:6],*q[7 if len(q)>7 else 6]] for q in v['paupieres']]
    menton=max([q[2]+q[4] for q in v['tetes'] if q[0]==main] or [40]); d['m']=MORT.get(id,R2(min(6,36-menton)))
    d={k:x for k,x in d.items() if x}; SC[id]=l; VIE[id]=d
src=open('medaillons.py').read(); M=eval(src[src.index('M=dict(')+2:src.index('\nM2=dict')]); VIS={}
for id in ORDRE:
    if id in M: VIS[id]=list(M[id][:3])
    else: t=V[id]['tetes'][0]; VIS[id]=[R2(t[1]),R2(t[2]-8),R2(t[4]*1.42)]
LUM=json.load(open(A+'atelier/lumiere.json')) if os.path.exists(A+'atelier/lumiere.json') else {}
for id in ORDRE: VIS[id].append(LUM.get(id,0))   # rayon de la bougie : chaque fenêtre éclaire pareil le visage de celui qui regarde
raretes=open(A+'demo/raretes.js').read(); raretes=re.sub(r"^'use strict';\n",'',raretes).replace('const ','export const ')
js='// Les 59 cartes : leurs plans gravés, leurs encres, et les fils qui les font bouger. Fichier fabriqué par l’atelier de gravure.\n'+raretes+'\nexport const SCENES = '+json.dumps(SC,separators=(',',':'),ensure_ascii=False)+';\nexport const VIE = '+json.dumps(VIE,separators=(',',':'),ensure_ascii=False)+';\nexport const VISAGES = '+json.dumps(VIS,separators=(',',':'))+';\nexport const RANG = '+json.dumps({k:i for i,k in enumerate(ORDRE)},separators=(',',':'))+';\n'
js=js.replace('.0,',',').replace('.0]',']'); open(A+'jeu4/js/cartes.js','w').write(js); print(len(js)//1024,'Ko')
