# Dernier contrôle dans le dossier qui sera envoyé : aucun fichier absent, la salle s'ouvre, un joueur entre, la partie démarre avec la voix.
import sys; sys.path.insert(0,'/home/claude/vues'); import plusieurs as P; from plusieurs import *; plusieurs_rapide=P.RAPIDE
P.RELAIS=P.RELAIS.replace("localStorage.setItem('hurlelune:relais'","for(const k of ['hurlelune:relais','hurlelune2:relais'])localStorage.setItem(k"); P.RAPIDE="()=>{}"
with navigateur() as b:
    rates=[]; h=P.ouvrir(b,'Manon',url='http://127.0.0.1:8130/hurlelune/'+(sys.argv[1] if len(sys.argv)>1 else '')); h.on('response',lambda r: r.status>=400 and rates.append((r.status,r.url))); g=P.rejoindre(b,h,'Lucas'); g.on('response',lambda r: r.status>=400 and rates.append((r.status,r.url))); h.wait_for_timeout(1500)
    for _ in range(4): h.click('[data-a=ia]'); h.wait_for_timeout(450)
    for x in [h,g]: x.evaluate(BOT,{'debat':1500}); x.evaluate("()=>{window.lent=700}")
    h.evaluate("()=>{const s=hurlelune.son,c=s.clip.bind(s);window.manque=[];s.clip=async(p,i)=>{const r=await c(p,i);if(!r)window.manque.push(i);return r}; hurlelune.accorder(true); Object.assign(hurlelune.reglages,{debat:60,delai:10}); hurlelune.demarrer(hurlelune.salon.noms,hurlelune.compo)}"); t=time.time(); n=set()
    while time.time()-t<130 and 'fin' not in n:
        h.wait_for_timeout(300); s=scene(h); n.add((s or {}).get('k'))
        if time.time()-t>45 and not n.__contains__('vite'): n.add('vite'); manque=h.evaluate("()=>window.manque"); [x.evaluate(plusieurs_rapide) for x in [h,g]]
    
    fichiers=h.evaluate("async()=>{const t=await (await fetch('sw.js')).text(); const l=[...t.matchAll(/'((?:js|css|polices|icones|audio)\\/[^']+)'/g)].map(m=>m[1]); const r=[]; for(const f of l){const x=await fetch(f);if(!x.ok)r.push(f)} return [l.length,r]}")
    for x in [h,g]: x.erreurs=[e for e in x.erreurs if 'GPU stall' not in e]   # bavardage du navigateur d'essai, pas une erreur du jeu
    ok=not rates and not h.erreurs and not g.erreurs and not h.evaluate("()=>window.manque.length") and len(n)>4 and not fichiers[1]; print('scènes',n,'absents',rates,'voix absentes',h.evaluate("()=>window.manque"),'erreurs',h.erreurs,g.erreurs,'mémoire hors ligne',fichiers,'→','BON' if ok else 'À REVOIR'); sys.exit(0 if ok else 1)
