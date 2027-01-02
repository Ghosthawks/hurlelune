# Les écrans d'un invité, tirés d'une vraie partie jouée par le moteur, sans réseau.
# python3 invite.py sortie largeur hauteur theme nj 'compo json' 'k|filtre(s,H)|qui(s,H)|action js|T900,2600' …    « ! » devant k : recommence la partie ; k = js : code seul
import sys,json; from outils import *
out,w,h,theme,nj,compo,*l=sys.argv[1:]; w,h,nj=int(w),int(h),int(nj); CALME=theme.endswith('+calme'); theme=theme.split('+')[0]; PORT=servir('/home/claude/hurlelune-v3/jeu',0).server_address[1]
NOMS=['Inès','Tom','Zoé','Karim','Lucas','Chloé','Hugo','Jade','Nora','Yanis','Léa','Malo','Élise','Théo','Sacha','Lina','Adam','Rose','Noé','Lou'][:nj]
S={'hurlelune:reglages':json.dumps({"theme":theme,"rythme":"normal"}),'hurlelune:bulle':'1',**({'hurlelune:calme':'true'} if CALME else {})}
PREP="""async([noms,compo,opts])=>{ const a=hurlelune,C=await import('/js/chacun.js'),c=await import('/js/cerveau.js');
 const places=noms.map((nom,i)=>({id:'p'+i,nom,vu:Date.now(),ici:true})), salon={places,canal:null,present:()=>true,liee:false,code:'ABCD2345',adresse:'http://x/#r=ABCD2345',diffuser(){},montrer(){},battre(){},jeu:null};
 window.neuf=g=>{ const H=new C.JeuHote(a,{noms,compo,opts:{nuit:'chacun',delai:20,debat:120,indices:'toujours',fantomes:true,...opts},graine:g,defis:null},[],salon); H.moi=-1; H.sauver=()=>{}; H.diffuser=()=>{}; H.rejouer([]); Object.assign(H,{avisDits:[],phase:0,depart:0,scoresDefi:{},essai:null}); window.H=H; return H};
 const I=new C.JeuInvite(a,{repondre(){},dire(){},partir(){},pause:false}); window.I=I; neuf(7); I.v={moi:0,noms,table:[],fiche:null,s:{k:'salon',id:'salon',nuit:0,moment:'soir'},hote:'Manon'}; a.jeu=I; a.entrerEnJeu();
 const qui=(s,x)=>{try{return c.decider(H,x,s)}catch(e){return s.k==='choix'?s.choix[0].v:s.k==='cible'?[s.de[0]]:1}};
 window.pas=()=>{ const s=H.etape.value; let x=1;
  if(s.k==='vague'){ const i=+Object.keys(s.scenes)[0],p=s.scenes[i]; if(p.commun){ const t=window.proie&&window.proie.v===s.vague+'/'+s.nuit?window.proie.r:qui(p,i); window.proie={v:s.vague+'/'+s.nuit,r:t}; x={j:i,id:p.id,r:t} } else x={j:i,id:p.id,r:qui(p,i)} }
  else if(s.k==='scrutin'){ x={}; for(const i of s.votants){ const q=s.de.filter(z=>s.soi||z!==i); x[i]=[q[(s.nuit*3+(i%4?0:1))%q.length]] } }
  else if(s.k==='leve') x='non'; else if(s.k==='defi') x={n:s.besoin||1}; else if(s.k==='cible') x=s.acteur!==undefined?qui(s,s.acteur):[s.de[0]];
  H.noter(x); return !H.etape.done };
 window.va=(k,f,w)=>{ if(k[0]==='!'){k=k.slice(1);neuf(1+Math.floor(Math.random()*9999))} const t=f?new Function('s','H','return '+f):()=>1, q=w?new Function('s','H','return '+w):()=>0; for(let e=0;e<40;e++){ for(let n=0;n<700;n++){ const s=H.etape.value; if(!H.etape.done&&s.k===k&&t(s,H)){ const i=q(s,H); if(i>=0&&i!==undefined&&i!==null){ const v=JSON.parse(JSON.stringify({...H.vueDe(i,places[i]),hote:'Manon'})); I.v=null; I.recevoir(v); return [noms[i],v.s.k,v.s.titre||'',v.s.nuit,!!v.tout].join(' ')} } if(H.etape.done||s.k==='fin'&&k!=='fin'||!pas()) break } neuf(1+e*17) } return 'rien trouvé' } }"""
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/index.html',w,h,1.6,S); g.wait_for_timeout(1300); z=json.loads(compo) if compo!='-' else {'loup':2,'voyante':1,'sorciere':1,'chasseur':1,'petite':1,'villageois':nj-6}; o=z.pop('opts',{}); g.evaluate(PREP,[NOMS,z,{'defis':True,'capitaine':True,**o}]); im=[]
    for e in l:
        k,f,q,a,t=(e.split('|')+['']*4)[:5]; temps=[int(x) for x in t[1:].split(',')] if t else [1000]
        r=g.evaluate(a) if k=='js' else g.evaluate('([k,f,q])=>va(k,f,q)',[k,f,q]); print(e[:70],'→',r if k!='js' else 'js')
        if a and k!='js': g.wait_for_timeout(500); g.evaluate(a)
        av=0
        for x in temps: g.wait_for_timeout(max(0,x-av)); av=x; im.append((k,g.screenshot()))
    planche(out,im,col=8,w=262); print('erreurs :',[x for x in g.err if 'GPU stall' not in x][:8]); b.close()
