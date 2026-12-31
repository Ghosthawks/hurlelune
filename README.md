# Hurlelune

Le loup-garou raconté à voix haute. Un seul téléphone pour toute la table, un narrateur 100 % audio, et tout le village joue, même celui qui faisait toujours le meneur.

**Jouer : https://ghosthawks.github.io/hurlelune/**

## Installer sur un téléphone Android

1. Ouvrir le lien ci-dessus dans Chrome.
2. Menu ⋮, puis « Installer l'application » (ou « Ajouter à l'écran d'accueil »).
3. Dans le jeu : Réglages, « Tout télécharger ». Il marche ensuite sans internet.

Sur iPhone : ouvrir le lien dans Safari, bouton Partager, « Sur l'écran d'accueil ».

## Le tour dans le noir

Dans la plupart des jeux, celui qui a un rôle doit bouger la nuit pour toucher le téléphone, et tout le monde l'entend. Ici, le téléphone passe de main en main, et chacun fait exactement la même chose :

1. Le narrateur dit un prénom. On tend la main, on prend le téléphone, on ouvre les yeux.
2. On garde le doigt sur la lune : le chronomètre part. Il dure le même temps pour tout le monde (15 secondes, réglable), villageois compris.
3. Ceux qui ont un pouvoir l'utilisent. Les autres notent leur suspect. Les gestes sont les mêmes.
4. Même si on a fini, on attend le prénom suivant. Personne ne peut savoir qui avait quelque chose à faire.

Les loups ne se réveillent pas ensemble : chacun voit, à son tour, le nom des autres loups et la proie qu'ils ont déjà proposée. La proie la plus choisie est dévorée. À égalité, le dernier loup décide.

Pendant ce temps, le narrateur raconte un conte, une phrase par joueur. On peut aussi jouer à l'ancienne, avec le téléphone au centre et des rôles appelés un par un.

## Ce qu'il y a dedans

- De 5 à 25 joueurs, 58 personnages, aucun achat, aucune publicité, aucun compte.
- Un narrateur enregistré qui mène toute la partie : cartes, nuits, morts, débat minuté, vote, victoire. Quatre voix au choix.
- Il appelle les joueurs par leur prénom (plus de 1 200 prénoms enregistrés). Pour les autres, on peut enregistrer la prononciation au micro.
- Seize contes originaux pour les nuits.
- Cinq ambiances sonores qui couvrent le bruit des doigts sur l'écran.
- Compositions équilibrées toutes faites, ou cartes choisies une par une avec une jauge d'équilibre.
- Capitaine, vote secret, tour de parole, événements du matin, cartes révélées ou non.
- Une partie interrompue se reprend là où elle s'est arrêtée.
- Palmarès des joueurs et récit complet à la fin de chaque partie.

## Les personnages

**La meute** : Loup-garou, Loup vorace, Loup enragé, Chien-loup, Louveteau, Loup devin, Louve, Traître.

**Les gens simples** : Villageois, Cupidon, Sœurs, Frères, Innocent.

**Ceux qui savent** : Voyante, Petite Fille, Renard, Montreur d'ours, Veilleur, Détective, Médium, Confesseur, Fouine, Boulanger.

**Ceux qui protègent** : Sorcière, Protecteur, Ancien, Aubergiste, Chaperon rouge, Marionnettiste, Rebouteux.

**Ceux qui rendent les coups** : Chasseur, Chevalier, Colosse, Barbier, Exorciste, Pyromane, Fossoyeur.

**Ceux qui pèsent sur le vote** : Idiot du village, Bouc émissaire, Corbeau, Sonneur, Châtelain, Juge, Institutrice, Dictateur, Garde champêtre.

**Ceux qui changent** : Enfant sauvage, Voleur, Servante, Comédien, Héritier, Maudit.

**Seuls contre tous** : Loup solitaire, Joueur de flûte, Ange, Assassin, Sectaire, Mercenaire.

## Pour modifier le jeu

Aucune étape de construction : ce sont des fichiers HTML, CSS et JavaScript servis tels quels par GitHub Pages.

| Fichier | Rôle |
| --- | --- |
| `js/roles.js` | Les personnages, les textes des cartes, les compositions |
| `js/moteur.js` | Les règles, sans aucun affichage |
| `js/lignes.js` | Tout ce que dit le narrateur |
| `js/contes.js` | Les contes de la nuit |
| `js/jeu.js` | L'affichage d'une partie, scène par scène |
| `js/app.js` | Les menus, la préparation, le palmarès |
| `js/son.js` | Narrateur, ambiances, bruitages |
| `outils/simuler.mjs` | Joue des milliers de parties au hasard pour vérifier les règles |
| `outils/fabriquer_voix.py` | Réenregistre le narrateur quand un texte change |
| `outils/fabriquer_sons.py` | Recrée les ambiances et les bruitages |

Vérifier les règles après une modification : `node outils/simuler.mjs 20000`

## Crédits

Voir [CREDITS.md](CREDITS.md). Hurlelune est un jeu indépendant inspiré du jeu traditionnel du loup-garou. Il n'est lié à aucun éditeur.
