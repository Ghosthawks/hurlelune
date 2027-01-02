# Les écrans où un bouton n'était que du texte
import sys,json; from outils import *
w,h,theme=412,915,sys.argv[1]; PORT=servir('/home/claude/hurlelune-v3/jeu',0).server_address[1]
S={'hurlelune:reglages':json.dumps({"theme":theme}),'hurlelune:joueurs':'["Inès","Tom","Zoé","Karim","Lucas","Chloé","Hugo","Jade","Nora"]','hurlelune:bulle':'1','hurlelune:palmares':json.dumps([{"d":1798700000000,"g":"loups","j":[{"n":"Inès","r":"voyante","v":0,"s":1,"l":0,"b":["oeil"]},{"n":"Tom","r":"loup","v":1,"s":1,"l":1,"b":["menteur"]}]}])}
E=[('mode',''),('joueurs',''),('joueurs',"document.querySelector('.bas')?.scrollIntoView()"),('cartes',''),('veillee',"scrollTo(0,99999)"),('veillee',"document.querySelector('details')&&(document.querySelector('details').open=true);scrollTo(0,99999)"),('palmares',"scrollTo(0,99999)"),('reglages',"scrollTo(0,99999)")]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/index.html',w,h,1.6,S); g.wait_for_timeout(1500); im=[]
    for n,a in E:
        g.evaluate("v=>{hurlelune.aller(v)}",n); g.wait_for_timeout(1000)
        if a: g.evaluate('()=>{'+a+'}'); g.wait_for_timeout(600)
        im.append((n,g.screenshot()))
    planche(f'/tmp/bt-{theme}.png',im,col=4,w=500); print(g.err[:5]); b.close()
