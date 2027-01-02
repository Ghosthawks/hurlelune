# Tous les menus : python3 menus.py sortie largeur hauteur theme [page entière 0|1]
import sys,json; from outils import *
out,w,h,theme=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; plein=len(sys.argv)>5 and sys.argv[5]=='1'; PORT=servir('/home/claude/hurlelune-v3/jeu',0).server_address[1]
PAL=[{"d":1798700000000-i*86400000,"g":["loups","village","village","amoureux","flute"][i%5],"j":[{"n":n,"r":r,"v":(i+k)%2,"s":(i+k+1)%2,"l":1 if r=="loup" else 0,"b":b} for k,(n,r,b) in enumerate([("Inès","voyante",["oeil"]),("Tom","loup",["menteur","saboteur"]),("Zoé","sorciere",["sauveur"]),("Karim","chasseur",["gachette"]),("Lucas","villageois",["premier"]),("Chloé","flute",["solo"])])]} for i in range(6)]
S={'hurlelune:reglages':json.dumps({"theme":theme}),'hurlelune:joueurs':'["Inès","Tom","Zoé","Karim","Lucas","Chloé","Hugo","Jade","Nora"]','hurlelune:bulle':'1','hurlelune:palmares':json.dumps(PAL)}
ETAPES=[('accueil',''),('mode',''),('rejoindre',''),('joueurs',''),('cartes',''),('veillee',''),('guide',''),('regles',''),('palmares',''),('badges',''),('reglages',''),('credits',''),('installer',''),
 ('accueil+soir',"document.querySelector('[data-soir]')?.click()"),('guide+fiche',"[...document.querySelectorAll('#vue li button, #vue .role, #vue [data-r]')][5]?.click()"),('palmares+joueur',"document.querySelector('#vue [data-nom], #vue .table button, #vue li button')?.click()"),('joueurs+prenoms',"document.querySelector('[data-a=prenoms]')?.click()"),('accueil+partage',"document.querySelector('[data-a=installer]')?.click()")]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/index.html',w,h,1.6,S); g.wait_for_timeout(1800); im=[]
    for n,a in ETAPES:
        g.evaluate("v=>{hurlelune.aller(v)}",n.split('+')[0]); g.wait_for_timeout(1100)
        if a: g.evaluate('()=>{'+a+'}'); g.wait_for_timeout(1100)
        o=g.evaluate("()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight]"); im.append((n,g.screenshot(full_page=plein)))
        if o[0]>0: print('  déborde en largeur :',n,o)
    planche(out,im,col=9,w=230); print('erreurs :',g.err[:6]); b.close()
