// La collection : tous les badges à gagner, ceux qu'on a, et ce qu'il reste à faire pour les autres.
// Tout se recalcule à partir des parties gardées sur ce téléphone ; ce qui est gagné est noté à part, et ne se perd plus.
import { ROLES, ORDRE, nomRole } from './roles.js';
import { RANG } from './cartes.js';
import { ecrire, lire } from './stockage.js';
import { esc } from './outils.js';

// ---------- Les badges d'une partie ----------
// c : la couleur du sceau. dit : le narrateur sait l'annoncer.
export const BADGES = {
  solo: { nom: 'Seul contre tous', txt: 'Gagner sans personne à ses côtés.', ic: 'lorc/trophy', c: 'solo', dit: 1 },
  coeur: { nom: 'Grand amour', txt: 'Finir la partie en vie, tous les deux.', ic: 'lorc/linked-rings', c: 'solo', dit: 1 },
  gachette: { nom: 'Fine gâchette', txt: 'Abattre un loup d’une balle ou d’un coup de rasoir.', ic: 'skoll/musket', dit: 1 },
  sauveur: { nom: 'Ange gardien', txt: 'Sauver quelqu’un des loups.', ic: 'delapouite/health-potion', dit: 1 },
  menteur: { nom: 'Meilleur menteur', txt: 'Gagner avec les loups, sans se faire prendre.', ic: 'lorc/domino-mask', c: 'loups', dit: 1 },
  meute: { nom: 'Meute soudée', txt: 'Gagner sans perdre un seul loup.', ic: 'lorc/wolf-howl', c: 'loups', dit: 1 },
  saboteur: { nom: 'Saboteur', txt: 'Être un loup, et faire rater le mini-jeu du village.', ic: 'delapouite/spy', c: 'loups', dit: 1 },
  oeil: { nom: 'Troisième œil', txt: 'Voir la carte d’un loup pendant la nuit.', ic: 'lorc/third-eye', dit: 1 },
  flair: { nom: 'Fin limier', txt: 'Avoir les soupçons de la nuit les plus justes.', ic: 'lorc/magnifying-glass', dit: 1 },
  juste: { nom: 'Dans le mille', txt: 'Voter contre les loups plus souvent que les autres.', ic: 'skoll/bullseye', dit: 1 },
  miracule: { nom: 'Miraculé', txt: 'Être attaqué la nuit, et finir la partie debout.', ic: 'delapouite/heart-wings', dit: 1 },
  chef: { nom: 'Grand capitaine', txt: 'Être encore capitaine quand le village gagne.', ic: 'delapouite/imperial-crown', dit: 1 },
  jeux: { nom: 'As des mini-jeux', txt: 'Réussir le plus de mini-jeux du matin.', ic: 'delapouite/podium', dit: 1 },
  debout: { nom: 'Dernier debout', txt: 'Être le seul villageois encore en vie.', ic: 'lorc/flying-flag', dit: 1 },
  discret: { nom: 'Passe-muraille', txt: 'Survivre sans une seule voix contre soi.', ic: 'delapouite/invisible', dit: 1 },
  innocent: { nom: 'Erreur judiciaire', txt: 'Être condamné par le village, et innocent.', ic: 'delapouite/injustice', c: 'perdu', dit: 1 },
  premier: { nom: 'Parti trop tôt', txt: 'Être le premier éliminé.', ic: 'lorc/ghost', c: 'perdu', dit: 1 },
  contrat: { nom: 'Contrat rempli', txt: 'Mercenaire, faire condamner sa cible.', ic: 'lorc/scroll-unfurled', c: 'solo' },
  posthume: { nom: 'Vu d’en haut', txt: 'Gagner alors qu’on est déjà mort.', ic: 'lorc/angel-wings' },
  demasque: { nom: 'Démasqué', txt: 'Être un loup, et se faire condamner par le village.', ic: 'lorc/wolf-trap', c: 'perdu' },
  veuf: { nom: 'Mort d’amour', txt: 'Suivre son amoureux dans la tombe.', ic: 'lorc/broken-heart', c: 'perdu' },
  cuit: { nom: 'Bien cuit', txt: 'Finir dans les flammes.', ic: 'carl-olsen/flame', c: 'perdu' },
  balle: { nom: 'Balle perdue', txt: 'Tomber sous le tir du Chasseur.', ic: 'lorc/bullets', c: 'perdu' },
  rase: { nom: 'De trop près', txt: 'Passer entre les mains du Barbier.', ic: 'delapouite/razor', c: 'perdu' },
  croque: { nom: 'Plat du soir', txt: 'Se faire dévorer par les loups.', ic: 'lorc/chicken-leg', c: 'perdu' },
  aimant: { nom: 'Aimant à soupçons', txt: 'Recevoir plus de voix que tout le monde.', ic: 'lorc/magnet' },
  myope: { nom: 'Myope', txt: 'Voter au moins deux fois, sans jamais toucher un loup.', ic: 'skoll/sight-disabled', c: 'perdu' },
  electeur: { nom: 'Électeur modèle', txt: 'Voter plus souvent que tout le monde.', ic: 'delapouite/vote' },
  girouette: { nom: 'Girouette', txt: 'Finir avec une autre carte, ou dans un autre camp.', ic: 'delapouite/boomerang' },
  envoute: { nom: 'Envoûté', txt: 'Tomber sous le charme de la flûte.', ic: 'delapouite/flute' },
  foudre: { nom: 'Coup de foudre', txt: 'Être choisi par Cupidon.', ic: 'skoll/hearts' },
  paysan: { nom: 'Sans pouvoir', txt: 'Gagner en simple villageois.', ic: 'delapouite/farmer' },
  marathon: { nom: 'Marathon', txt: 'Tenir jusqu’au bout d’une partie de cinq nuits.', ic: 'lorc/hourglass' },
  eclair: { nom: 'Partie éclair', txt: 'Gagner en deux nuits ou moins.', ic: 'lorc/lightning-storm' },
  survivant: { nom: 'Toujours là', txt: 'Être en vie à la fin.', ic: 'delapouite/rooster' },
  equipe: { nom: 'Bonne équipe', txt: 'Gagner avec son camp.', ic: 'lorc/laurels' },
  joueur: { nom: 'Bon perdant', txt: 'Rester jusqu’à la fin, et en redemander.', ic: 'lorc/beer-stein' },
};

// ---------- Les exploits ----------
// [identifiant, nom, ce qu'il faut faire, silhouette, ce qu'on compte, combien, couleur ou « secret »]
const E = [
  ['p1', 'Premier soir', 'Finir une partie.', 'lorc/sprout', 'parties', 1], ['p5', 'Habitué', 'Finir 5 parties.', 'lorc/candle-flame', 'parties', 5], ['p10', 'Enfant du village', 'Finir 10 parties.', 'delapouite/house', 'parties', 10], ['p25', 'Pilier de taverne', 'Finir 25 parties.', 'delapouite/tavern-sign', 'parties', 25], ['p50', 'Notable', 'Finir 50 parties.', 'delapouite/castle', 'parties', 50], ['p100', 'Légende du village', 'Finir 100 parties.', 'delapouite/jewel-crown', 'parties', 100],
  ['v1', 'Première victoire', 'Gagner une partie.', 'lorc/medal', 'victoires', 1], ['v5', 'Ça rentre', 'Gagner 5 parties.', 'delapouite/ladder', 'victoires', 5], ['v10', 'Redoutable', 'Gagner 10 parties.', 'delapouite/ribbon-medal', 'victoires', 10], ['v25', 'Terreur des tables', 'Gagner 25 parties.', 'lorc/crowned-heart', 'victoires', 25], ['v50', 'Presque imbattable', 'Gagner 50 parties.', 'lorc/laurel-crown', 'victoires', 50], ['v100', 'Mythe', 'Gagner 100 parties.', 'delapouite/star-formation', 'victoires', 100],
  ['l1', 'Premières dents', 'Gagner avec les loups.', 'skoll/fangs', 'vloups', 1, 'loups'], ['l3', 'Grand méchant loup', 'Gagner 3 fois avec les loups.', 'lorc/wolf-head', 'vloups', 3, 'loups'], ['l10', 'Chef de meute', 'Gagner 10 fois avec les loups.', 'lorc/evil-moon', 'vloups', 10, 'loups'], ['l25', 'La Bête', 'Gagner 25 fois avec les loups.', 'lorc/werewolf', 'vloups', 25, 'loups'],
  ['w1', 'Bon voisin', 'Gagner avec le village.', 'delapouite/barn', 'vvillage', 1], ['w5', 'Fourche en main', 'Gagner 5 fois avec le village.', 'delapouite/pitchfork', 'vvillage', 5], ['w15', 'Sauveur du clocher', 'Gagner 15 fois avec le village.', 'delapouite/viking-church', 'vvillage', 15], ['w40', 'Statue sur la place', 'Gagner 40 fois avec le village.', 'delapouite/shaking-hands', 'vvillage', 40],
  ['s1', 'Loup de mer', 'Gagner seul contre tous.', 'lorc/anchor', 'vsolo', 1, 'solo'], ['s3', 'Cavalier seul', 'Gagner 3 fois seul contre tous.', 'skoll/chess-knight', 'vsolo', 3, 'solo'], ['cameleon', 'Caméléon', 'Gagner avec le village, avec les loups, et seul.', 'lorc/duality-mask', 'camps', 3, 'solo'],
  ['e5', 'Dur à cuire', 'Finir 5 parties en vie.', 'lorc/shield-reflect', 'vies', 5], ['e15', 'Increvable', 'Finir 15 parties en vie.', 'lorc/oak', 'vies', 15], ['e40', 'Immortel', 'Finir 40 parties en vie.', 'lorc/fire-ring', 'vies', 40],
  ['m5', 'Habitué du cimetière', 'Mourir 5 fois.', 'lorc/tombstone', 'morts', 5, 'perdu'], ['m20', 'Concession à vie', 'Mourir 20 fois.', 'lorc/coffin', 'morts', 20, 'perdu'], ['m50', 'Fantôme en titre', 'Mourir 50 fois.', 'delapouite/graveyard', 'morts', 50, 'perdu'],
  ['r2', 'Doublé', 'Gagner 2 parties d’affilée.', 'lorc/footprint', 'record', 2], ['r3', 'Triplé', 'Gagner 3 parties d’affilée.', 'lorc/three-leaves', 'record', 3], ['r5', 'Inarrêtable', 'Gagner 5 parties d’affilée.', 'lorc/run', 'record', 5],
  ['d3', 'Poissard', 'Perdre 3 parties d’affilée.', 'lorc/umbrella', 'poisse', 3, 'perdu'], ['d5', 'Le chat noir', 'Perdre 5 parties d’affilée.', 'lorc/cat', 'poisse', 5, 'perdu'],
  ['k2', 'Encore loup ?', 'Être loup 2 parties d’affilée.', 'lorc/paw-print', 'crocs', 2, 'loups'], ['k3', 'Pleine lune', 'Être loup 3 parties d’affilée.', 'lorc/moon-claws', 'crocs', 3, 'loups'],
  ['c5', 'Touche-à-tout', 'Jouer 5 personnages différents.', 'faithtoken/card-draw', 'cartes', 5], ['c15', 'Troupe de théâtre', 'Jouer 15 personnages différents.', 'delapouite/theater-curtains', 'cartes', 15], ['c30', 'Mille visages', 'Jouer 30 personnages différents.', 'lorc/mirror-mirror', 'cartes', 30], ['c59', 'Le grand livre', 'Jouer les 59 personnages.', 'delapouite/spell-book', 'cartes', 59], ['bis', 'Déjà vu', 'Recevoir deux fois de suite la même carte.', 'faithtoken/card-pick', 'bis', 1],
  ['t10', 'Grande tablée', 'Jouer à 10 ou plus.', 'delapouite/round-table', 'table', 10], ['t15', 'Banquet', 'Jouer à 15 ou plus.', 'delapouite/meal', 'table', 15], ['t20', 'Tout le village', 'Jouer à 20.', 'delapouite/village', 'table', 20], ['t4', 'Petit comité', 'Jouer à quatre.', 'lorc/campfire', 'petite', 1],
  ['j3', 'Encore une !', 'Finir 3 parties le même jour.', 'lorc/clockwork', 'jour', 3], ['j5', 'Nuit blanche', 'Finir 5 parties le même jour.', 'lorc/owl', 'jour', 5], ['j8', 'Plus de café', 'Finir 8 parties le même jour.', 'delapouite/coffee-cup', 'jour', 8],
  ['o3', 'Rendez-vous', 'Jouer 3 jours différents.', 'lorc/sundial', 'jours', 3], ['o10', 'Tradition', 'Jouer 10 jours différents.', 'delapouite/windmill', 'jours', 10], ['o30', 'Fidèle au poste', 'Jouer 30 jours différents.', 'delapouite/watchtower', 'jours', 30],
  ['a10', 'Bonne compagnie', 'Jouer avec 10 personnes différentes.', 'delapouite/three-friends', 'amis', 10], ['a25', 'Connu de tous', 'Jouer avec 25 personnes différentes.', 'delapouite/meeple-group', 'amis', 25], ['a50', 'Maire du village', 'Jouer avec 50 personnes différentes.', 'lorc/conversation', 'amis', 50],
  ['b10', 'Collectionneur', 'Recevoir 10 badges de partie.', 'lorc/locked-chest', 'recus', 10], ['b30', 'Vitrine pleine', 'Recevoir 30 badges de partie.', 'skoll/open-chest', 'recus', 30], ['b75', 'Musée', 'Recevoir 75 badges de partie.', 'delapouite/book-pile', 'recus', 75],
  ['h10', 'Bon réflexe', 'Toucher 10 loups à la chasse de la salle d’attente.', 'lorc/stopwatch', 'chasse', 10], ['h20', 'Œil de lynx', 'Toucher 20 loups à la chasse.', 'carl-olsen/crossbow', 'chasse', 20], ['h30', 'Chasseur-né', 'Toucher 30 loups à la chasse.', 'lorc/target-dummy', 'chasse', 30],
  ['x0', 'Après minuit', 'Finir une partie entre minuit et cinq heures.', 'delapouite/night-sleep', 'minuit', 1, 'secret'], ['x13', 'Vendredi 13', 'Jouer un vendredi 13.', 'lorc/broken-skull', 'v13', 1, 'secret'], ['xan', 'Bonne année', 'Jouer à la Saint-Sylvestre ou au jour de l’an.', 'delapouite/party-popper', 'an', 1, 'secret'], ['xhw', 'La nuit des morts', 'Jouer le soir d’Halloween.', 'lorc/pumpkin-lantern', 'halloween', 1, 'secret'], ['xnl', 'Sous le sapin', 'Jouer à Noël.', 'lorc/snowman', 'noel', 1, 'secret'], ['xam', 'Billet doux', 'Jouer à la Saint-Valentin.', 'delapouite/love-letter', 'amour', 1, 'secret'],
  ['xf', 'Fin du monde', 'Finir une partie où personne ne survit.', 'lorc/skull-crossed-bones', 'neant', 1, 'secret'], ['xange', 'Vœu exaucé', 'Gagner avec l’Ange.', 'lorc/feather', 'ange', 1, 'secret'], ['xabo', 'Abonné', 'Être deux fois de suite le premier éliminé.', 'skoll/hasty-grave', 'abonne', 2, 'secret'], ['xaube', 'Jusqu’à l’aube', 'Finir une partie entre cinq et huit heures du matin.', 'delapouite/sunrise', 'aube', 1, 'secret'],
];

// Tout, dans l'ordre : { nom, txt, cat, compte, seuils, ic ou role, c, secret }
export const COLLECTION = {
  ...Object.fromEntries(Object.entries(BADGES).map(([id, b]) => [id, { ...b, cat: 'partie', compte: 'b:' + id, seuils: [1, 5, 15] }])),
  ...Object.fromEntries(E.map(([id, nom, txt, ic, compte, n, c]) => [id, { nom, txt, ic, compte, seuils: [n], cat: c === 'secret' ? 'secret' : 'exploit', c: c === 'secret' ? 'solo' : c }])),
  ...Object.fromEntries(ORDRE.map(r => ['r-' + r, { nom: ROLES[r].nom, role: r, txt: `Une lune pour avoir joué ${nomRole(r, false)}, deux pour une victoire, trois pour trois victoires.`, cat: 'role', compte: 'r:' + r, seuils: [1, 2, 3] }])),
};
export const CATEGORIES = [['partie', 'En partie', 'À la fin d’une partie, chacun en reçoit au moins un.'], ['role', 'Personnages', 'Un sceau par personnage joué.'], ['exploit', 'Exploits', 'Ils viennent avec le temps.'], ['secret', 'Secrets', 'À toi de deviner comment les avoir.']];
export const SCEAUX = Object.keys(COLLECTION).filter(id => COLLECTION[id].ic);   // l'ordre de la planche gravée (outils/gravure)
export const niveau = (id, v) => COLLECTION[id].seuils.filter(s => v >= s).length;

// ---------- Ce qu'un joueur a fait ----------
const SOLOS = ['solitaire', 'flute', 'assassin', 'sectaire', 'ange'];
// h : les parties, de la plus récente à la plus ancienne. Renvoie un compteur pour chaque chose qu'on mesure.
export function compter(h, cle, nomCle, plus = {}) {
  const r = { chasse: plus.chasse || 0 }, un = (k, n = 1) => { r[k] = (r[k] || 0) + n; }, max = (k, n) => { r[k] = Math.max(r[k] || 0, n); }, cartes = new Set(), camps = new Set(), jours = {}, amis = new Set(); let suite = 0, creux = 0, crocs = 0, tot = 0, avant = null;
  for (const p of h.slice().reverse()) {
    const j = p.j.find(x => nomCle(x.n) === cle); if (!j) continue; const d = new Date(p.d), b = j.b || [], solo = SOLOS.includes(p.g), jour = d.toDateString(), he = d.getHours(), m = d.getMonth(), q = d.getDate(), table = p.t || p.j.length;
    un('parties'); un(j.s ? 'vies' : 'morts'); if (j.v) { un('victoires'); if (p.g === 'village') { un('vvillage'); camps.add('village'); } if (p.g === 'loups' && j.l) { un('vloups'); camps.add('loups'); } if (solo) { un('vsolo'); camps.add('solo'); } if (p.g === 'ange') un('ange'); }
    suite = j.v ? suite + 1 : 0; creux = j.v ? 0 : creux + 1; crocs = j.l ? crocs + 1 : 0; tot = b.includes('premier') ? tot + 1 : 0; max('record', suite); max('poisse', creux); max('crocs', crocs); max('abonne', tot);
    cartes.add(j.r); if (avant === j.r) un('bis'); avant = j.r; max('table', table); if (table === 4) un('petite'); jours[jour] = (jours[jour] || 0) + 1; max('jour', jours[jour]); for (const x of p.j) if (x !== j) amis.add(nomCle(x.n));
    un('recus', b.length); for (const x of b) un('b:' + x); max('r:' + j.r, 1); if (j.v) un('g:' + j.r); if (r['g:' + j.r]) max('r:' + j.r, r['g:' + j.r] >= 3 ? 3 : 2);
    if (he < 5) un('minuit'); else if (he < 8) un('aube'); if (d.getDay() === 5 && q === 13) un('v13'); if ((m === 11 && q === 31) || (m === 0 && q === 1)) un('an'); if (m === 9 && q === 31) un('halloween'); if (m === 11 && (q === 24 || q === 25)) un('noel'); if (m === 1 && q === 14) un('amour'); if (p.g === 'aucun') un('neant');
  }
  r.cartes = cartes.size; r.camps = camps.size; r.jours = Object.keys(jours).length; r.amis = amis.size; return r;
}

// ---------- L'album de chacun ----------
// { clé du prénom : { n: prénom, b: { badge : [niveau, date] } } }. On ne perd jamais ce qu'on a gagné, même quand de vieilles parties s'effacent.
export const album = cle => (lire('album', {})[cle] || { b: {} }).b;
// Après une partie : ce qui est neuf pour ce joueur, ou qui a monté d'un cran.
export function ranger(h, nom, nomCle, plus) {
  const cle = nomCle(nom), tous = lire('album', {}), deja = !!tous[cle], a = (tous[cle] ||= { n: nom, b: {} }), neufs = []; a.n = nom;
  const poser = (c, date, noter) => { for (const id in COLLECTION) { const n = niveau(id, c[COLLECTION[id].compte] || 0); if (n > (a.b[id] ? a.b[id][0] : 0)) { a.b[id] = [n, date]; if (noter) neufs.push(id); } } };
  if (!deja && h.length > 1) poser(compter(h.slice(1), cle, nomCle), h[1].d, false);   // ce qu'il avait déjà fait avant que la collection existe
  poser(compter(h, cle, nomCle, plus), h[0] ? h[0].d : Date.now(), true); ecrire('album', tous); return neufs;
}
export const total = Object.keys(COLLECTION).length;

// ---------- Le sceau ----------
// n : les lunes gagnées. vide : pas encore. cache : un secret.
export function medaille(id, { n = 1, vide, cache, i = 0 } = {}) {
  const b = COLLECTION[id]; if (!b) return ''; const k = SCEAUX.indexOf(id), r = RANG[b.role] ?? 0, s = b.seuils.length;
  return `<span class="medaille ${b.role ? 'perso ' + ROLES[b.role].camp : ''}${vide ? ' vide' : ''}" style="--i:${i}" aria-hidden="true">${cache ? '<i class="cache">?</i>' : b.role ? `<i class="portrait" style="--c:${r % 8};--r:${r >> 3}"></i>` : `<i style="--c:${k % 12};--r:${Math.floor(k / 12)}"></i>`}${s > 1 ? `<u>${Array.from({ length: s }, (_, q) => `<s class="${!vide && q < n ? 'pleine' : ''}"></s>`).join('')}</u>` : ''}</span>`;
}
export const nomBadge = id => esc(COLLECTION[id].nom);
