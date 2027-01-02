# Va droit à une scène : python3 scenes.py sortie largeur hauteur theme joueurs 'compo json' scene1 scene2…   scene : k[:filtre js sur s][@action js]
import sys,json; from outils import *
out,w,h,theme,nj,compo,*l=sys.argv[1:]; w,h,nj=int(w),int(h),int(nj); CALME=theme.endswith('+calme'); theme=theme.split('+')[0]; PORT=servir('/home/claude/hurlelune-v3/jeu',0).server_address[1]
NOMS=['Inès','Tom','Zoé','Karim','Lucas','Chloé','Hugo','Jade','Nora','Yanis','Léa','Malo','Élise','Théo','Sacha','Lina','Adam','Rose','Noé','Lou'][:nj]
S={'hurlelune:reglages':json.dumps({"theme":theme,"rythme":"normal","temps":8,"debat":120,"nuit":"appels"}),'hurlelune:joueurs':json.dumps(NOMS),'hurlelune:bulle':'1',**({'hurlelune:calme':'true'} if CALME else {})}
if compo!='-': S['hurlelune:compo']=compo; S['hurlelune:style']='"perso"'
JS="""async([k,f])=>{const J=window.J,c=await import('/js/cerveau.js'); const t=f?new Function('s','J','return '+f):()=>1; let n=0; J.jeton++; J.fini=false; if(k[0]==='!'){ k=k.slice(1); J.rejouer([]); }
 while(!J.etape.done&&n++<900){const s=J.etape.value; if(s.k===k&&t(s,J)&&n>1) {J.montrer(); return {k:s.k,t:s.titre,n:s.nuit}} let x=1; const i=J.quiJoue(s)??(s.qui&&s.qui[0])??s.p??0; try{ x=s.k==='vote'?c.voter(J,s.de.find(q=>1),{...s}): s.k==='bulletin'?c.voter(J,s.p,s): ['cible','choix'].includes(s.k)?c.decider(J,i,s): s.k==='defi'?{n:s.besoin||1}:1 }catch(e){ x=s.k==='cible'?[s.de[0]]:s.k==='choix'?s.choix[0].v:1 } if(s.k==='vote'&&(!x||!x.length)) x=[s.de[s.nuit%s.de.length]]; J.noter(x);} return 'rien trouvé, '+(J.etape.done?'fini':n)}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/index.html',w,h,1.6,S); g.wait_for_timeout(1300)
    g.evaluate("async()=>{const m=await import('/js/jeu.js'),o=m.Jeu.prototype.lancer; m.Jeu.prototype.lancer=function(){window.J=this; return o.call(this)}}")
    for q in ('.jouer','[data-a=seul]','.bas [data-a=cartes]','.bas [data-a=partir]'): g.evaluate('q=>document.querySelector(q).click()',q); g.wait_for_timeout(700)
    g.wait_for_timeout(1500); im=[]
    for e in l:
        k,_,a=e.partition('@'); k,_,f=k.partition(':'); temps=[900]
        if k=='js': g.evaluate(a); a=''; temps=[1000]; r='js'
        else:
            r=g.evaluate(JS,[k,f])
            for n in range(25):   # une autre donne, tant que la scène ne vient pas
                if isinstance(r,dict): break
                g.evaluate('n=>{J.cfg.graine=n*7919+11}',n); r=g.evaluate(JS,['!'+k.lstrip('!'),f])
        print(e[:50],'→',r)
        if a.startswith('T'): temps=[int(x) for x in a[1:].split(',')]; a=''
        av=0
        for t in temps: g.wait_for_timeout(t-av); av=t; im.append((k,g.screenshot()))
        if a: g.evaluate(a); g.wait_for_timeout(900); im.append((k+'+',g.screenshot()))
    planche(out,im,col=8,w=262); print('erreurs :',g.err[:8]); b.close()
