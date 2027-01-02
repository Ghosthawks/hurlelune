# On touche le loup de l'accueil : il hurle, et les anneaux bougent
from outils import *
s=servir('/home/claude/hurlelune-v3/jeu',0); port=s.server_address[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{port}/',412,915); g.wait_for_timeout(2500); im=[('avant',g.screenshot())]
    r=g.evaluate("()=>{const r=document.querySelector('[data-loup]').getBoundingClientRect();return [r.x,r.y,r.width,r.height]}"); print('zone du loup',[round(x) for x in r]); g.touchscreen.tap(r[0]+r[2]/2,r[1]+r[3]/2); n=[]
    for i in range(14): g.wait_for_timeout(180); n.append(round(g.evaluate("()=>hurlelune.son.niveau()"),3)); i==5 and im.append(('pendant',g.screenshot()))
    print('niveaux',n,'écran',g.evaluate("()=>hurlelune.ou"),'erreurs',g.err)
    for q,ou in (('.jouer','mode'),('[data-a=rejoindre]','rejoindre'),('[data-a=guide]','guide'),('[data-a=regles]','regles'),('[data-a=palmares]','palmares'),('[data-a=reglages]','reglages'),('[data-a=installer]','installer')):
        g.evaluate("()=>hurlelune.aller('accueil')"); g.wait_for_timeout(700); g.tap(q); g.wait_for_timeout(700); print(q,'→',g.evaluate("()=>hurlelune.ou"),'OK' if g.evaluate("()=>hurlelune.ou")==ou else 'RATÉ')
    planche('/tmp/hurle.png',im,2,400); b.close()
