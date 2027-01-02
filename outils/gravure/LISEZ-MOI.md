# L'atelier de gravure

Les programmes qui dessinent Hurlelune. Le jeu n'en a pas besoin pour marcher : ils servent à refaire ou à changer une image.

Il faut Python 3 avec `numpy`, `Pillow`, `scipy`, `shapely`, `fonttools`, et `playwright` pour les essais. Les chemins écrits dans les fichiers (`/home/claude/hurlelune-v3/…`) sont ceux de l'atelier d'origine : ce dossier s'y appelait `cartes58`, `atelier` et `essais`, et le jeu `jeu`.

## Dessiner

- `cartes/` : un personnage par fonction (`village1.py` à `village7.py`, `loups.py`, `solos.py`, `refonte.py`). `moteur.py` transforme une forme et un ton en traits de gravure, `kit.py` et `kit2.py` savent faire une tête, un œil, une main, un chapeau.
- `cartes/export.py` range les dessins en feuilles, `cartes/vivre.py` trouve les articulations et dessine les yeux fermés et les yeux en croix, `cartes/rig.py` écrit `js/cartes.js`, `cartes/medaillons.py` fait les petits portraits ronds, `cartes/tombe.py` le cimetière.
- `atelier/decor.py` et `atelier/objets.py` : la lune, le village, la forêt, les volets, les bougies. `atelier/icone.py` : l'icône de l'appli. `atelier/vignettes.py poser` : les petits dessins des boutons de l'accueil. `atelier/vignettes_jeux.py poser` : ceux des mini-jeux, sur la roue.

Après un changement : `export.py`, `vivre.py`, `rig.py`, `medaillons.py`, puis copier les paupières dans `img/y-<carte>.webp`.

## Vérifier

- `essais/vie.py` montre les cartes à un instant de leur boucle, ou en train de mourir ; `revue.py` les vraies cartes du jeu ; `menus.py`, `scenes.py` et `invite.py` tous les écrans.
- `essais/lumiere.py` mesure la lumière de chaque fenêtre, pour qu'aucune carte n'éclaire plus qu'une autre.
- `essais/passage.py` fait passer une appli de l'ancienne version à la nouvelle, puis coupe internet.

## Avant de mettre en ligne

Quand une image change sans changer de nom, augmenter le numéro de `GRAVURES` dans `sw.js`. Quand un fichier change, lancer `atelier/version.py <numéro>` : il change le numéro partout d'un coup.
