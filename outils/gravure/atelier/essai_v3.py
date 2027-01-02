# Prépare la version d'essai de la V3, à côté du jeu en ligne : python3 essai_v3.py <copie du dépôt> <dossier v3 à créer>
# Elle garde sa propre mémoire, et prend les voix du jeu en ligne : rien à retélécharger.
import sys,os,shutil,json,re
src,but=sys.argv[1:3]; shutil.rmtree(but,ignore_errors=True)
shutil.copytree(src,but,ignore=shutil.ignore_patterns('.git','audio','outils','README.md','CREDITS.md','package.json','v2','v3'))
def change(f,*l):
    p=os.path.join(but,f); s=open(p).read()
    for a,b in l: assert a in s,(f,a); s=s.replace(a,b)
    open(p,'w').write(s)
change('js/stockage.js',("const PREFIXE = 'hurlelune:', ESSAIS = ['hurlelune2:', 'hurlelune3:'];","const PREFIXE = 'hurlelune3:', ESSAIS = [], LIGNE = 'hurlelune:';\n// Version d'essai : au premier lancement, on part des réglages, des prénoms et des scores du jeu en ligne. Ensuite, chacun sa mémoire.\ntry { if (!Object.keys(localStorage).some(k => k.startsWith(PREFIXE))) for (const k of ['reglages', 'joueurs', 'prenoms', 'palmares', 'compo', 'style', 'recalage', 'bulle']) { const v = localStorage.getItem(LIGNE + k); if (v !== null) localStorage.setItem(PREFIXE + k, v); } } catch { /* mémoire refusée */ }"))
change('index.html',("localStorage.getItem('hurlelune3:reglages') || localStorage.getItem('hurlelune2:reglages') || localStorage.getItem('hurlelune:reglages')","localStorage.getItem('hurlelune3:reglages') || localStorage.getItem('hurlelune:reglages')"),('<title>Hurlelune, le loup-garou raconté à voix haute</title>','<title>Hurlelune V3, version d’essai</title>\n<meta name="robots" content="noindex">'),('content="Hurlelune">\n<meta property="og:title" content="Hurlelune">','content="Hurlelune V3">\n<meta property="og:title" content="Hurlelune V3, version d’essai">'))
change('js/son.js',("`audio/","`../audio/"),("'audio/sons.json'","'../audio/sons.json'"))
change('sw.js',("const SOCLE = 'hurlelune-socle-","const SOCLE = 'hurlelune3-socle-"),("GRAVURES = 'hurlelune-gravures-","GRAVURES = 'hurlelune3-gravures-"),("'audio/sons.json'","'../audio/sons.json'"))
p=os.path.join(but,'sw.js'); s=open(p).read(); a=s.index('async function ranger() {'); b=s.index('\nasync function audio(req)'); s=s[:a]+"async function ranger() { const noms = await caches.keys(); await Promise.all(noms.filter(k => /^hurlelune3-/.test(k) && k !== SOCLE && k !== GRAVURES).map(k => caches.delete(k))); }   // le jeu en ligne garde la sienne\n"+s[b:]; open(p,'w').write(s)
m=json.load(open(os.path.join(but,'manifest.webmanifest'))); m.update({'id':'/hurlelune/v3/','name':'Hurlelune V3, version d’essai','short_name':'Hurlelune V3'}); m['related_applications'][0]['url']=m['related_applications'][0]['url'].replace('/hurlelune/','/hurlelune/v3/'); json.dump(m,open(os.path.join(but,'manifest.webmanifest'),'w'),ensure_ascii=False,indent=2)
reste=[(f,l.strip()[:120]) for d,_,fs in os.walk(but) for f in fs if f.endswith(('.js','.html','.css')) for l in open(os.path.join(d,f)) if re.search(r"(?<!\.\./)audio/[a-z$]",l) and 'fabriquer' not in l]
print('reste audio :',reste); print(sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(but) for f in fs)//1024,'Ko')
