# L'ancienne adresse de la version d'essai (v2/) : un navigateur est envoyé au jeu officiel ; une appli déjà installée depuis là reste en plein écran et charge le jeu officiel.
import sys
racine, v2 = sys.argv[1], sys.argv[2]; t = open(racine + '/index.html').read()
tete = '''<head>
<meta charset="utf-8">
<!-- L'adresse de l'ancienne version d'essai. Dans un navigateur, on va droit au jeu officiel, avec le code de la partie s'il y en a un.
     Une appli installée depuis cette adresse reste en plein écran, et charge le jeu officiel d'ici. -->
<script>
if (!['standalone', 'fullscreen', 'minimal-ui'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; }) && navigator.standalone !== true) {
  location.replace('../' + location.search + location.hash); document.write('<plaintext style="display:none">');
}
</script>
<base href="../">
'''
assert '<head>\n<meta charset="utf-8">\n' in t
open(v2 + '/index.html', 'w').write(t.replace('<head>\n<meta charset="utf-8">\n', tete, 1))
open(v2 + '/sw.js', 'w').write("// L'ancienne version d'essai n'a plus besoin de sa propre mémoire : le jeu officiel a repris ses voix et ses scores. Ce fichier s'efface tout seul du téléphone.\nself.addEventListener('install', () => self.skipWaiting());\nself.addEventListener('activate', e => e.waitUntil(self.registration.unregister()));\n")
