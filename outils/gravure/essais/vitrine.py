# Les quatre images montrées quand on installe l'appli (780 × 1688).
import sys,json; from outils import *
J='/home/claude/hurlelune-v3/jeu/'; PORT=servir(J,0).server_address[1]; NOMS=['Inès','Tom','Zoé','Karim','Lucas','Chloé','Hugo','Jade','Nora']
S={'hurlelune:reglages':json.dumps({"theme":"jeu","fete":"non","debat":120,"indices":"toujours","defis":False}),'hurlelune:joueurs':json.dumps(NOMS),'hurlelune:bulle':'1'}
JS=open('/home/claude/hurlelune-v3/essais/scenes.py').read(); JS=JS[JS.index('JS="""')+6:]; JS=JS[:JS.index('"""')]
def garder(g,nom): i=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); assert i.size==(780,1688); i.quantize(255 if nom=='carte' else 96,method=Image.MEDIANCUT if nom!='carte' else Image.FASTOCTREE,dither=Image.NONE).save(J+'icones/ecran-%s.png'%nom,optimize=True); return (nom,open(J+'icones/ecran-%s.png'%nom,'rb').read())
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/index.html',390,844,2,S); g.wait_for_timeout(2600); im=[garder(g,'accueil')]
    g.evaluate("async()=>{const m=await import('/js/jeu.js'),o=m.Jeu.prototype.lancer; m.Jeu.prototype.lancer=function(){window.J=this; return o.call(this)}}")
    for q in ('.jouer','[data-a=seul]','.bas [data-a=cartes]','.bas [data-a=partir]'): g.evaluate('q=>document.querySelector(q).click()',q); g.wait_for_timeout(700)
    g.wait_for_timeout(1500)
    g.evaluate("""async()=>{ J.jeton++; J.s_carte({k:'carte',p:0,role:'loup',main:0,moment:'soir',nuit:0,loup:1,connus:[3,5],cible:null,modele:null,choix:null,surnom:null},J.jeton); await new Promise(r=>setTimeout(r,900)); const f=document.querySelector('.fenetre'); f.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,isPrimary:true})) }"""); g.wait_for_timeout(1700); im.append(garder(g,'carte'))
    print(g.evaluate(JS,['debat',''])); g.wait_for_timeout(1200); im.append(garder(g,'debat'))
    for n in range(40):
        r=g.evaluate("async([js,n])=>{J.cfg.graine=n*7919+3; return await (0,eval)('('+js+')')(['!fin',\"s.gagnant==='village'&&s.vainqueurs.length>=5&&J.lien.journal().length>14\"])}",[JS,n])
        if isinstance(r,dict): print(n,r); break
    g.wait_for_timeout(3600); im.append(garder(g,'badges')); planche('/tmp/vitrine.png',im,col=4,w=390); print(g.err[:4]); b.close()
