# Change le numéro de la version partout d'un coup : python3 version.py 31
# Le même numéro sert à la mémoire hors ligne et aux adresses des fichiers : un navigateur ne peut jamais mélanger deux versions.
import sys,re,glob,json,os
J=sys.argv[2] if len(sys.argv)>2 else '/home/claude/hurlelune-v3/jeu'; n=sys.argv[1]; os.chdir(J)
s=open('sw.js').read(); s=re.sub(r"(const SOCLE = 'hurlelune3?-socle-)\d+'",lambda m:m.group(1)+n+"'",s); open('sw.js','w').write(s)
mods=sorted(os.path.basename(f) for f in glob.glob('js/*.js') if 'app.js' not in f)
carte='<script type="importmap">'+json.dumps({'imports':{f'./js/{m}':f'./js/{m}?v={n}' for m in mods}},separators=(',',':'))+'</script>'
h=open('index.html').read(); h=re.sub(r'<script type="importmap">.*?</script>\n','',h,flags=re.S); h=re.sub(r'href="css/style\.css(\?v=\d+)?"',f'href="css/style.css?v={n}"',h); h=re.sub(r'src="js/app\.js(\?v=\d+)?"',f'src="js/app.js?v={n}"',h)
a='<link rel="manifest"'; assert a in h; h=h.replace(a,carte+'\n'+a,1); open('index.html','w').write(h); print('version',n,len(mods),'modules')
