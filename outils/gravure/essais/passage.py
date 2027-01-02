# Une appli V2 déjà installée passe en V3, puis joue sans internet. Le serveur imite GitHub Pages (cache de dix minutes).
import sys,os,json,shutil,time,threading,functools,http.server,subprocess; sys.path.insert(0,'/home/claude/hurlelune-v3/essais'); from outils import *
R='/tmp/passage'; V2='/home/claude/publier'; V3='/home/claude/hurlelune-v3/jeu'; os.makedirs(R,exist_ok=True); L=R+'/hurlelune'
def poser(src):
    if os.path.islink(L): os.unlink(L)
    os.symlink(src,L)
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Cache-Control','max-age=600'); super().end_headers()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(S,directory=R)); threading.Thread(target=srv.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{srv.server_address[1]}/hurlelune/'
ETAT="""async()=>{const c=await caches.keys(),r={}; for(const k of c) r[k]=(await (await caches.open(k)).keys()).length; return {titre:document.title,papier:document.body.dataset.papier||null,police:getComputedStyle(document.body).fontFamily.slice(0,24),caches:r,regl:JSON.parse(localStorage.getItem('hurlelune:reglages')||'{}').theme,joueurs:JSON.parse(localStorage.getItem('hurlelune:joueurs')||'[]').length,palm:JSON.parse(localStorage.getItem('hurlelune:palmares')||'[]').length,partie:!!localStorage.getItem('hurlelune:partie'),sw:!!navigator.serviceWorker.controller}}"""
SW='sans' not in sys.argv; REG="()=>navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>1)"   # en vrai, le jeu le fait tout seul sur https
with sync_playwright() as p:
    poser(V2); b=p.chromium.launch(args=ARGS); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True); g=c.new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e)[:300])); g.on('console',lambda m:m.type=='error' and err.append(m.text[:200]))
    g.goto(U); g.wait_for_timeout(1500); g.evaluate(REG) if SW else 0; g.wait_for_timeout(2500); g.evaluate("()=>{hurlelune.regler('theme','clair'); hurlelune.joueurs=['Ana','Bob','Zoé','Karim','Léa','Tom','Max']; hurlelune.garder(); localStorage.setItem('hurlelune:palmares',JSON.stringify([{d:1798700000000,g:'loups',j:[{n:'Ana',r:'loup',v:1,l:1}]}]))}"); g.reload(); g.wait_for_timeout(2500); print('V2   ',g.evaluate(ETAT))
    # une partie V2 laissée en plan
    g.evaluate("()=>{hurlelune.accorder(true); hurlelune.demarrer(hurlelune.joueurs,hurlelune.compo)}"); g.wait_for_timeout(9000); print('partie V2 en cours',g.evaluate("()=>[!!localStorage.getItem('hurlelune:partie'),hurlelune.ou]"))
    poser(V3); g.goto('about:blank'); g.goto(U); g.wait_for_timeout(3500); print('1re fois',g.evaluate(ETAT)); g.screenshot(path='/tmp/pa1.png'); g.wait_for_timeout(5000); g.reload(); g.wait_for_timeout(4000); print('2e fois ',g.evaluate(ETAT)); g.screenshot(path='/tmp/pa2.png')
    g.evaluate("()=>document.querySelector('[data-a=reprise]')?.click()"); g.wait_for_timeout(6000); print('partie V2 reprise en V3 :',g.evaluate("()=>[hurlelune.ou,document.querySelector('#vue').innerText.slice(0,80)]")); g.screenshot(path='/tmp/pa3.png'); print('erreurs',err[:5]); err.clear()
    g.evaluate("()=>{const j=hurlelune.jeu; if(j)j.quitter(); hurlelune.aller('accueil')}"); g.wait_for_timeout(1000)
    # tout télécharger, puis couper internet
    t=time.time(); g.evaluate("()=>hurlelune.aller('reglages')"); g.wait_for_timeout(800); g.evaluate("()=>{const e=document.querySelector('[data-a=hors]'); e&&e.click()}")
    for _ in range(300):
        g.wait_for_timeout(500); x=g.evaluate("()=>document.querySelector('[data-hors]')?.textContent")
        if x and ('sans internet' in x or 'prêt' in x.lower() or 'impossible' in x.lower() or 'raté' in x.lower()) and g.evaluate("()=>document.querySelector('.charge')?.hidden!==false"): break
    print('téléchargement :',x,round(time.time()-t),'s',g.evaluate(ETAT)['caches']); srv.shutdown(); srv.server_close(); c.set_offline(True); err.clear()
    g.goto('about:blank'); 
    try: g.goto(U); g.wait_for_timeout(5500)
    except Exception as e: print('!! hors ligne :',str(e)[:200])
    print('hors ligne',g.evaluate(ETAT)); g.screenshot(path='/tmp/pa4.png'); g.evaluate("()=>hurlelune.aller('guide')"); g.wait_for_timeout(900); g.mouse.click(195,420); g.wait_for_timeout(1800); g.screenshot(path='/tmp/pa5.png')
    g.evaluate("()=>{hurlelune.aller('accueil')}"); g.wait_for_timeout(700); g.evaluate("()=>{hurlelune.accorder(true); localStorage.removeItem('hurlelune:partie'); hurlelune.demarrer(hurlelune.joueurs,hurlelune.compo)}"); g.wait_for_timeout(8000); print('partie hors ligne :',g.evaluate("()=>[hurlelune.ou,document.querySelector('#vue').innerText.slice(0,60),hurlelune.son.ctx&&hurlelune.son.ctx.state,Object.keys(hurlelune.son.pistes)]")); g.screenshot(path='/tmp/pa6.png'); print('erreurs hors ligne',[e for e in err if 'ERR_INTERNET' not in e and 'ERR_CONNECTION' not in e][:5],len(err)); b.close()
im=[(str(k),open(f'/tmp/pa{k}.png','rb').read()) for k in range(1,7)]; planche('/tmp/passage.png',im,col=6,w=300)
