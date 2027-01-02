# La lumière de la fenêtre ouverte, pour chaque rôle : python3 lumiere.py mesurer|verifier [largeur hauteur]
import sys,json; from outils import *; import numpy as np
mode=sys.argv[1]; w,h=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (390,844); PORT=servir('/home/claude/hurlelune-v3/jeu',0).server_address[1]; F='/home/claude/hurlelune-v3/atelier/lumiere.json'
def lum(b):
    im=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32)/255; l=np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4); return float((l@np.array([.2126,.7152,.0722],np.float32)).mean())*100
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/index.html',w,h,1,{'hurlelune:bulle':'1','hurlelune:calme':'true','hurlelune:reglages':'{"fete":"non"}'}); g.wait_for_timeout(1200)
    ids=g.evaluate("""async()=>{const a=hurlelune,{Jeu}=await import('/js/jeu.js'),c=await import('/js/cartes.js'); window.V=c.VISAGES; const j=new Jeu(a,{noms:['Alexandre','Tom','Zoé','Karim'],compo:{loup:1,villageois:3},opts:{nuit:'chacun'},graine:7}); a.jeu=j; a.entrerEnJeu(); j.rejouer([]); j.sauver=()=>{}; j.dire=async()=>new Promise(()=>{}); window.R=async(id,g)=>{ if(g!==null)V[id][3]=g; j.jeton++; j.s_carte({k:'carte',p:0,role:id,main:0,moment:'soir',nuit:0,loup:0,connus:[],cible:null,modele:null,choix:null,surnom:null},j.jeton); const f=document.querySelector('.fenetre'); f.style.transition='none'; f.classList.add('ouverte'); const e=f.querySelector('h-portrait'); for(let k=0;k<300&&(!e.pret||e.sale!==false);k++) await new Promise(r=>setTimeout(r,40)); document.getAnimations().forEach(a=>{try{a.finish()}catch{}}); await new Promise(r=>setTimeout(r,60)); return [e.pret,e.sale] }; return Object.keys(c.VISAGES)}""")
    D={}
    mes=lambda i,x: (g.evaluate('([i,x])=>R(i,x)',[i,x]),lum(g.screenshot()))[1]
    if mode=='mesurer':
        plein={i:mes(i,0) for i in ids}; T=min(plein.values())*1.006; print('à pleine lumière : de %.2f à %.2f ; visée %.2f'%(min(plein.values()),max(plein.values()),T)); res={}
        for i in ids:
            if plein[i]<=T*1.01: res[i]=0; continue
            lo,hi=.35,3.2
            for _ in range(7):
                m=(lo+hi)/2; v=mes(i,m)
                if abs(v/T-1)<.006: break
                if v>T: hi=m
                else: lo=m
            res[i]=round(m,3); D[i]=v
        json.dump(res,open(F,'w')); print('rayons',min(x for x in res.values() if x),max(res.values())); print(' '.join(f'{k}:{v}' for k,v in res.items()))
    else:
        for i in ids: D[i]=mes(i,None)
        t=np.array(list(D.values())); print(w,h,'de %.2f à %.2f, écart type %.1f %%'%(t.min(),t.max(),t.std()/t.mean()*100)); o=sorted(D.items(),key=lambda q:q[1]); print(' '.join(f'{k}:{v:.2f}' for k,v in o[:5]+o[-5:]))
    print(g.err[:3]); b.close()
