# Outils d'essai communs : petit serveur, navigateur, planches d'images.
import http.server,threading,functools,io
from PIL import Image
from playwright.sync_api import sync_playwright
import os
ARGS=['--no-sandbox','--disable-3d-apis','--autoplay-policy=no-user-gesture-required'] if os.environ.get('SANSGL') else ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
def servir(dossier,port):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Q,directory=dossier)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
def planche(nom,l,col=6,w=260,fond='#888'):
    """l : [(titre, octets d'une image)] ; toutes ramenées à la largeur w"""
    im=[Image.open(io.BytesIO(x)).convert('RGB') for _,x in l]; im=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in im]; h=max(i.height for i in im); n=len(im); o=Image.new('RGB',(min(n,col)*(w+6),-(-n//col)*(h+6)),fond)
    for k,i in enumerate(im): o.paste(i,((k%col)*(w+6),(k//col)*(h+6)))
    o.save(nom); print(nom,o.size,[t for t,_ in l])
def page(b,url,w=390,h=844,dpr=1,stock=None,tactile=True,**k):
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=tactile,is_mobile=tactile,**k)
    if stock: import json; c.add_init_script("try{const s=%s;for(const k in s)if(localStorage.getItem(k)===null)localStorage.setItem(k,s[k])}catch{}"%json.dumps(stock))
    g=c.new_page(); g.err=[]; g.on('pageerror',lambda x:g.err.append('ERREUR '+str(x)[:400])); g.on('console',lambda m:m.type in('error','warning') and 'GPU stall' not in m.text and g.err.append(m.text[:300])); g.goto(url); g.evaluate("()=>import('/js/carte.js').then(m=>{if(m.allure)m.allure.fixe=true}).catch(()=>{})"); return c,g
