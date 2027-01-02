import sys; from outils import *
# python3 vie.py "ids=...&t=0,2&l=200" sortie largeur
q=sys.argv[1]; out=sys.argv[2] if len(sys.argv)>2 else '/tmp/vie.png'; w=int(sys.argv[3]) if len(sys.argv)>3 else 1700
import shutil; shutil.copy('/home/claude/hurlelune-v3/essais/vie.html','/home/claude/hurlelune-v3/jeu/vie-essai.html')
PORT=servir('/home/claude/hurlelune-v3/jeu',0).server_address[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); c,g=page(b,f'http://127.0.0.1:{PORT}/vie-essai.html?'+q,w,900,tactile=False)
    try: g.wait_for_function('document.title.startsWith("ok")',timeout=170000)
    except Exception as e: print('délai',str(e)[:100])
    print(g.title(),g.evaluate('window.fait'),g.err[:4]); g.screenshot(path=out,full_page=True); b.close()
import os; os.remove('/home/claude/hurlelune-v3/jeu/vie-essai.html')
