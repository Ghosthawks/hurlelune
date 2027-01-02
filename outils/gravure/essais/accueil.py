# L'accueil sous toutes ses formes : python3 accueil.py sortie.png w h theme[,theme] [reprise] [nofete] [grand]
import sys; from outils import *
sortie,w,h,themes=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4].split(','); opts=sys.argv[5:]
J='/home/claude/hurlelune-v3/jeu'; s=servir(J,0); port=s.server_address[1]
PARTIE=json_partie=None
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); l=[]
    for th in themes:
        for cas in (['simple','reprise'] if 'reprise' in opts else ['simple']):
            r={'theme':th}; 
            if 'nofete' in opts: r['fete']=''
            stock={'hurlelune:reglages':__import__('json').dumps(r)}
            c,g=page(b,f'http://127.0.0.1:{port}/',w,h,dpr=2 if 'net' in opts else 1,stock=stock); 
            if cas=='reprise':
                g.evaluate("()=>import('/js/app.js')"); g.evaluate("()=>{const a=hurlelune; a.demarrer(['Inès','Tom','Zoé','Karim','Lucas','Chloé'],{loup:1,voyante:1,sorciere:1,villageois:3})}"); g.wait_for_timeout(1500); g.evaluate("()=>{const a=hurlelune;a.jeu&&a.jeu.quitter?a.jeu.quitter():0}"); g.reload(); 
            if 'grand' in opts: g.add_style_tag(content='html{font-size:130%!important}'); g.evaluate("()=>dispatchEvent(new Event('resize'))")
            g.wait_for_timeout(3600); l.append((f'{th} {cas}',g.screenshot())); print(th,cas,'déborde',g.evaluate("()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]"),g.err); c.close()
    planche(sortie,l,6,int(w*(2 if 'net' in opts else .8))); b.close()
