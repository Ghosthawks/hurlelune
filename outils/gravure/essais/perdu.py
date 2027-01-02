# Le téléphone coupe la 3D (écran éteint, mémoire pleine), puis la rend : les cartes doivent rester dessinées tout du long.
from outils import *
J='/home/claude/hurlelune-v3/jeu'; s=servir(J,0); port=s.server_address[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); g=page(b,f'http://127.0.0.1:{port}/'); g=g[1] if hasattr(g[0],'new_page') else g[0]; c=g.context
    c.add_init_script("const o=HTMLCanvasElement.prototype.getContext;window.__gl=[];HTMLCanvasElement.prototype.getContext=function(t,...a){const r=o.call(this,t,...a);if(t==='webgl2'&&r&&!window.__gl.includes(r))window.__gl.push(r);return r}")
    g.reload(); g.wait_for_timeout(900); g.evaluate("()=>{document.body.insertAdjacentHTML('beforeend','<div id=ess style=\"position:fixed;inset:0;z-index:999;background:#0d0d0f;display:grid;place-items:center\"><h-carte data-carte=voyante style=\"width:230px\"></h-carte></div>')}"); g.wait_for_timeout(1500)
    somme="()=>{const c=document.querySelector('#ess .hc-recto'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=40)n+=d[i]>200;return n}"
    l=[]; t=[]
    l.append(('avant',g.screenshot())); t.append(g.evaluate(somme)); print('contextes',g.evaluate("()=>window.__gl.length"))
    g.evaluate("()=>{window.__x=window.__gl[0].getExtension('WEBGL_lose_context');window.__x.loseContext()}"); g.wait_for_timeout(900); l.append(('perdu',g.screenshot())); t.append(g.evaluate(somme))
    g.evaluate("()=>{const c=document.querySelector('#ess');c.innerHTML='<h-carte data-carte=pyromane style=\"width:230px\"></h-carte>'}"); g.wait_for_timeout(1200); l.append(('autre carte, toujours perdu',g.screenshot())); t.append(g.evaluate(somme))
    g.evaluate("()=>window.__x.restoreContext()"); g.wait_for_timeout(1500); l.append(('rendu',g.screenshot())); t.append(g.evaluate(somme))
    planche('/tmp/perdu.png',l,4); print('points dessinés',t,'erreurs',g.err); b.close()
