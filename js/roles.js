// Les cartes du jeu. Textes originaux.
// camp : 'village' | 'loups' | 'solo'
// loup : la carte se réveille avec la meute dès le début
// pv   : pouvoir de villageois (perdu si le village tue l'Ancien)
// poids : sert au calcul d'équilibre (positif = aide le village)
// max / pas : nombre maximum de cartes et pas du compteur
export const MIN = 4, MAX = 20;   // joueurs autour de la table
export const ROLES = {
  villageois: {
    nom: 'Villageois', art: 'le', camp: 'village', poids: 1, max: 24, fam: 'liens',
    court: 'Pas de pouvoir, mais une voix.',
    texte: "Tu n'as aucun pouvoir, sauf ta voix. Observe, débats, et vote pour démasquer les loups.",
  },
  voyante: {
    nom: 'Voyante', art: 'la', camp: 'village', pv: 1, poids: 7, max: 1, fam: 'savoir',
    court: 'Voit une carte chaque nuit.',
    texte: "Chaque nuit, tu regardes en secret la carte d'un joueur. Guide le village sans te faire repérer.",
    contamines: "Chaque nuit, tu regardes en secret la carte d'un joueur, et tu vois s'il a été contaminé. Guide le village sans te faire repérer.",
  },
  sorciere: {
    nom: 'Sorcière', art: 'la', camp: 'village', pv: 1, poids: 4, max: 1, fam: 'protection',
    court: 'Une potion pour sauver, une pour tuer.',
    texte: "Tu as deux potions, à utiliser une seule fois chacune. L'une sauve la victime des loups, l'autre élimine un joueur. Tu joues après les loups, et tu ne peux prendre qu'une potion par nuit.",
  },
  chasseur: {
    nom: 'Chasseur', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'riposte',
    court: 'Emporte quelqu’un en mourant.',
    texte: "La nuit, tu n'as rien à faire. Mais le jour où tu meurs, dévoré ou condamné, tu tires aussitôt une dernière balle. Tu choisis un joueur, et il meurt avec toi.",
  },
  cupidon: {
    nom: 'Cupidon', art: '', camp: 'village', poids: -2, max: 1, fam: 'liens',
    court: 'Unit deux amoureux la première nuit.',
    texte: "La première nuit, tu unis deux joueurs. Si l'un meurt, l'autre meurt de chagrin. S'ils sont de camps opposés, ils gagnent en restant les deux derniers vivants.",
  },
  petite: {
    nom: 'Petite Fille', art: 'la', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'savoir',
    court: 'Espionne les loups, à ses risques.',
    texte: "Chaque nuit, tu peux espionner les loups. Tu aperçois trois joueurs, dont au moins un loup. Mais une fois sur quatre, les loups te voient aussi.",
    appels: "Pendant le tour des loups, tu peux entrouvrir les yeux pour les espionner. Ne te fais pas prendre.",
  },
  protecteur: {
    nom: 'Protecteur', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'protection',
    court: 'Protège un joueur chaque nuit.',
    texte: "Chaque nuit, tu protèges un joueur contre les loups et contre l'Assassin, toi compris. Tu ne peux pas protéger le même joueur deux nuits de suite.",
  },
  ancien: {
    nom: 'Ancien', art: "l'", camp: 'village', pv: 1, poids: 1, max: 1, fam: 'protection',
    court: 'Survit à la première attaque.',
    texte: "Tu survis à la première attaque des loups. Mais si ce sont des villageois qui te tuent, tout le village perd ses pouvoirs.",
  },
  idiot: {
    nom: 'Idiot du village', art: "l'", camp: 'village', pv: 1, poids: 2, max: 1, fam: 'vote',
    court: 'Le village lui pardonne une fois.',
    texte: "Si le village vote contre toi, il découvre ta carte et te laisse en vie. Mais tu perds ton droit de vote.",
  },
  bouc: {
    nom: 'Bouc émissaire', art: 'le', camp: 'village', pv: 1, poids: 0, max: 1, fam: 'vote',
    court: 'Meurt en cas d’égalité.',
    texte: "Quand le vote finit sur une égalité, c'est toi qui meurs. Tu choisis alors qui aura le droit de voter le lendemain.",
  },
  renard: {
    nom: 'Renard', art: 'le', camp: 'village', pv: 1, poids: 4, max: 1, fam: 'savoir',
    court: 'Flaire trois voisins.',
    texte: "La nuit, tu flaires trois joueurs voisins. S'il y a un loup parmi eux, tu gardes ton flair. Sinon tu le perds, mais tu sais qu'aucun des trois n'est un loup.",
  },
  corbeau: {
    nom: 'Corbeau', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'vote',
    court: 'Ajoute deux voix contre un suspect.',
    texte: "Chaque nuit, tu peux accuser un joueur. Le lendemain, il commence le vote avec deux voix contre lui.",
  },
  ours: {
    nom: "Montreur d'ours", art: 'le', camp: 'village', pv: 1, poids: 4, max: 1, fam: 'savoir',
    court: 'Son ours grogne près d’un loup.',
    texte: "Chaque matin, si un loup est assis juste à côté de toi, ton ours grogne, et tout le village l'entend.",
  },
  chevalier: {
    nom: 'Chevalier', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'riposte',
    court: 'Son épée rouillée blesse un loup.',
    texte: "Si les loups te dévorent, ton épée rouillée blesse le premier loup assis à ta gauche. Il mourra la nuit suivante.",
  },
  enfant: {
    nom: 'Enfant sauvage', art: "l'", camp: 'village', poids: -1, max: 1, fam: 'metamorphose',
    court: 'Devient loup si son modèle meurt.',
    texte: "La première nuit, tu choisis un modèle. Tant qu'il vit, tu es avec le village. S'il meurt, tu rejoins les loups.",
  },
  soeur: {
    nom: 'Sœur', art: 'la', pluriel: 'Sœurs', camp: 'village', poids: 2, max: 2, pas: 2, fam: 'liens',
    court: 'Deux alliées qui se connaissent.',
    texte: "Vous êtes deux. La première nuit, tu découvres ta sœur. Vous pouvez vous faire confiance.",
  },
  frere: {
    nom: 'Frère', art: 'le', pluriel: 'Frères', camp: 'village', poids: 2, max: 3, pas: 3, fam: 'liens',
    court: 'Trois alliés qui se connaissent.',
    texte: "Vous êtes trois. La première nuit, tu découvres tes frères. Vous pouvez vous faire confiance.",
  },
  voleur: {
    nom: 'Voleur', art: 'le', camp: 'village', poids: 0, max: 1, fam: 'metamorphose',
    court: 'Peut échanger sa carte au début.',
    texte: "Tu découvres deux cartes oubliées. Avant que tout commence, tu peux échanger la tienne contre l'une d'elles.",
  },
  servante: {
    nom: 'Servante', art: 'la', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'metamorphose',
    court: 'Prend la carte d’un condamné.',
    texte: "Quand le village élimine quelqu'un, tu peux te lever avant que sa carte soit retournée, et échanger ta carte contre la sienne. Sauf si tu es amoureuse.",
  },
  veilleur: {
    nom: 'Veilleur', art: 'le', camp: 'village', pv: 1, poids: 4, max: 1, fam: 'savoir', exclu: 1,
    court: 'Sait qui agit la nuit.',
    texte: "Chaque nuit, tu surveilles une maison, et tu apprends si ce joueur agit la nuit, ou s'il dort.",
  },
  aubergiste: {
    nom: 'Aubergiste', art: "l'", camp: 'village', pv: 1, poids: 2, max: 1, fam: 'protection', exclu: 1,
    court: 'Barricade le village une nuit.',
    texte: "Une seule fois, tu peux barricader le village. Cette nuit-là, ni les loups, ni l'Assassin, ni le poison ne peuvent tuer.",
  },
  sonneur: {
    nom: 'Sonneur', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'vote', exclu: 1,
    court: 'Fait voter le village deux fois.',
    texte: "Une seule fois, tu peux sonner le tocsin pendant la nuit. Le lendemain, le village vote deux fois.",
  },

  innocent: {
    nom: 'Innocent', art: "l'", camp: 'village', poids: 2, max: 1, fam: 'liens',
    court: 'Tout le village sait qu’il est villageois.',
    texte: "Tout le village sait que tu es un simple villageois. Le narrateur le dit avant la première nuit. Ta parole pèse lourd.",
  },
  detective: {
    nom: 'Détective', art: 'le', camp: 'village', pv: 1, poids: 5, max: 1, fam: 'savoir',
    court: 'Compare deux joueurs chaque nuit.',
    texte: "Chaque nuit, tu choisis deux joueurs, et tu apprends s'ils sont dans le même camp.",
  },
  medecin: {
    nom: 'Médecin', art: 'le', camp: 'village', pv: 1, poids: 4, max: 1, fam: 'savoir',
    court: 'Sent qui a été contaminé.',
    texte: "Chaque nuit, tu auscultes un joueur, et tu apprends s'il a été contaminé. Un joueur contaminé garde sa carte, mais il joue avec les loups.",
  },
  medium: {
    nom: 'Médium', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'savoir',
    court: 'Pose des questions aux morts.',
    texte: "Dès qu'il y a un mort, tu peux poser une question aux esprits chaque nuit. Le narrateur donne leur réponse au matin, devant tout le monde.",
  },
  confesseur: {
    nom: 'Confesseur', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'savoir',
    court: 'Connaît le vrai camp d’un joueur, une fois.',
    texte: "Une seule fois, la nuit, tu confesses un joueur. Tu découvres son vrai camp, même s'il en a changé.",
  },
  fouine: {
    nom: 'Fouine', art: 'la', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'savoir',
    court: 'Regarde autant de cartes qu’elle ose.',
    texte: "Une seule nuit, tu peux regarder autant de cartes que tu veux. Mais si tu tombes sur un loup, tu meurs à l'aube.",
  },
  boulanger: {
    nom: 'Boulanger', art: 'le', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'savoir',
    court: 'Croise ceux qui bougent la nuit.',
    texte: "Chaque nuit, en allumant ton four, tu croises un joueur qui agit la nuit. Un ami, ou un loup ? À toi de le découvrir.",
    appels: "Chaque nuit, juste après le tour des loups, tu ouvres les yeux un instant. À toi de repérer ceux qui viennent de bouger.",
  },
  chaperon: {
    nom: 'Chaperon rouge', art: 'le', camp: 'village', pv: 1, poids: 1, max: 1, fam: 'protection',
    court: 'Intouchable tant que le Chasseur vit.',
    texte: "Tant que le Chasseur est en vie, les loups ne peuvent pas te dévorer.",
  },
  marionnettiste: {
    nom: 'Marionnettiste', art: 'le', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'protection',
    court: 'Sa marionnette meurt à sa place.',
    texte: "La première fois que les loups t'attaquent, ta marionnette meurt à ta place. Mais tout le village l'apprend, et tu ne parles plus que par gestes.",
  },
  rebouteux: {
    nom: 'Rebouteux', art: 'le', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'protection',
    court: 'Rend un pouvoir usé.',
    texte: "Une seule fois, tu peux rendre à un joueur le pouvoir qu'il a déjà utilisé. Tu ne sais pas s'il en avait un.",
  },
  chatelain: {
    nom: 'Châtelain', art: 'le', camp: 'village', pv: 1, poids: 1, max: 1, fam: 'vote',
    court: 'Gracie un condamné, une fois.',
    texte: "Une seule fois, quand le village condamne quelqu'un, tu peux te lever et le gracier. Même si c'est toi.",
  },
  juge: {
    nom: 'Juge', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'vote',
    court: 'Exige un second vote par surprise.',
    texte: "Une seule fois, tu peux exiger en secret un second vote. Le village ne l'apprend qu'après la première condamnation.",
  },
  institutrice: {
    nom: 'Institutrice', art: "l'", camp: 'village', pv: 1, poids: 2, max: 1, fam: 'vote',
    court: 'Prive deux joueurs de vote.',
    texte: "Chaque nuit, tu peux punir jusqu'à deux joueurs. Le lendemain, ils n'ont pas le droit de voter. Tu ne peux pas punir les mêmes deux jours de suite.",
  },
  dictateur: {
    nom: 'Dictateur', art: 'le', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'vote',
    court: 'Prend le pouvoir une journée.',
    texte: "Une seule fois, tu prends le pouvoir. Le lendemain, toi seul choisis le condamné. Si c'est un loup, tu deviens capitaine. Sinon, tu meurs aussi.",
  },
  garde: {
    nom: 'Garde champêtre', art: 'le', camp: 'village', pv: 1, poids: 1, max: 1, fam: 'vote',
    court: 'Décide de l’événement du lendemain.',
    texte: "Chaque nuit, tu découvres deux événements. Tu peux en choisir un, et le village le vivra le lendemain.",
  },
  colosse: {
    nom: 'Colosse', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'riposte',
    court: 'Emporte un de ses attaquants.',
    texte: "Si les loups te dévorent, tu découvres leurs noms, et tu en emportes un avec toi.",
  },
  barbier: {
    nom: 'Barbier', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'riposte',
    court: 'Tue en plein jour, à ses risques.',
    texte: "Une seule fois, pendant un débat, tu peux te lever et éliminer un joueur. Si c'est un loup, tu survis. Sinon, tu meurs aussi.",
  },
  exorciste: {
    nom: 'Exorciste', art: "l'", camp: 'village', pv: 1, poids: 3, max: 1, fam: 'riposte',
    court: 'Jette l’eau bénite, une fois.',
    texte: "Une seule fois, la nuit, tu jettes l'eau bénite sur un joueur. Si c'est un loup, il meurt. Sinon, c'est toi qui meurs.",
  },
  pyromane: {
    nom: 'Pyromane', art: 'le', camp: 'village', pv: 1, poids: 2, max: 1, fam: 'riposte',
    court: 'Incendie une maison, une fois.',
    texte: "Une seule fois, tu mets le feu à une maison. Si les loups y allaient, leur proie s'en sort, et le loup le plus proche brûle. Sinon, l'habitant de la maison ne vote pas le lendemain.",
  },
  fossoyeur: {
    nom: 'Fossoyeur', art: 'le', camp: 'village', pv: 1, poids: 3, max: 1, fam: 'riposte',
    court: 'Laisse deux noms en mourant.',
    texte: "Quand tu meurs, le narrateur révèle deux noms gravés sur ta tombe. L'un des deux est un loup.",
  },
  comedien: {
    nom: 'Comédien', art: 'le', camp: 'village', pv: 1, poids: 4, max: 1, fam: 'metamorphose',
    court: 'Emprunte trois pouvoirs.',
    texte: "Trois masques t'attendent. Chaque nuit, tu peux en porter un pour utiliser son pouvoir. Chaque masque ne sert qu'une fois.",
  },
  heritier: {
    nom: 'Héritier', art: "l'", camp: 'village', poids: 0, max: 1, fam: 'metamorphose',
    court: 'Reçoit la carte de celui qu’il a choisi.',
    texte: "La première nuit, tu choisis un joueur. À sa mort, tu prends sa carte, son pouvoir et son camp.",
  },
  maudit: {
    nom: 'Maudit', art: 'le', camp: 'village', poids: -3, max: 1, fam: 'metamorphose',
    court: 'Devient loup s’il est attaqué.',
    texte: "Tu es villageois. Mais si les loups t'attaquent, tu ne meurs pas : tu deviens l'un des leurs.",
  },

  loup: {
    nom: 'Loup-garou', art: 'le', pluriel: 'Loups-garous', camp: 'loups', loup: 1, poids: -6, max: 7,
    court: 'Dévore une proie chaque nuit.',
    texte: "Chaque nuit, tu choisis une proie avec la meute. Le jour, fais-toi passer pour un villageois.",
  },
  vorace: {
    nom: 'Loup vorace', art: 'le', camp: 'loups', loup: 1, poids: -9, max: 1,
    court: 'Dévore une seconde proie.',
    texte: "Tu chasses avec la meute. Et tant qu'aucun loup n'est mort, tu dévores une seconde proie, pour toi seul.",
  },
  enrage: {
    nom: 'Loup enragé', art: 'le', camp: 'loups', loup: 1, poids: -8, max: 1,
    court: 'Sa morsure peut contaminer.',
    texte: "Tu chasses avec la meute. Une seule fois, ta morsure peut contaminer la victime : elle survit, et devient loup.",
    contamines: "Tu chasses avec la meute. Une seule fois, ta morsure peut contaminer la victime : elle survit, et devient loup. Attention, la Voyante peut le voir.",
  },
  chienloup: {
    nom: 'Chien-loup', art: 'le', camp: 'loups', poids: -3, max: 1,
    court: 'Choisit son camp en secret.',
    texte: "Tu choisis ton camp en secret, une fois pour toutes : rester fidèle au village, ou rejoindre la meute.",
  },

  louveteau: {
    nom: 'Louveteau', art: 'le', camp: 'loups', loup: 1, poids: -8, max: 1,
    court: 'Sa mort rend la meute furieuse.',
    texte: "Tu chasses avec la meute. Si tu meurs, elle dévore deux proies la nuit suivante.",
  },
  devin: {
    nom: 'Loup devin', art: 'le', camp: 'loups', loup: 1, poids: -8, max: 1,
    court: 'Voit une carte chaque nuit.',
    texte: "Tu chasses avec la meute. Ensuite, chaque nuit, tu regardes en secret la carte d'un joueur.",
  },
  louve: {
    nom: 'Louve', art: 'la', camp: 'loups', loup: 1, poids: -8, max: 1,
    court: 'Éteint les pouvoirs du village une nuit.',
    texte: "Tu chasses avec la meute. Une seule fois, tu peux hurler. La nuit suivante, aucun pouvoir du village ne fonctionne.",
  },
  traitre: {
    nom: 'Traître', art: 'le', camp: 'loups', poids: -5, max: 1,
    court: 'Villageois qui joue pour les loups.',
    texte: "Tu n'es pas un loup, mais tu gagnes avec eux. La première nuit, tu découvres leurs noms. Eux ne savent pas qui tu es, et peuvent te dévorer.",
  },

  solitaire: {
    nom: 'Loup solitaire', art: 'le', camp: 'solo', loup: 1, poids: -5, max: 1,
    court: 'Le loup blanc : chasse avec la meute, mais veut gagner seul.', aussi: 'Loup blanc',
    texte: "Tu chasses avec la meute, mais tu veux être le dernier vivant. Une nuit sur deux, tu peux dévorer un autre loup.",
  },
  flute: {
    nom: 'Joueur de flûte', art: 'le', camp: 'solo', poids: -4, max: 1,
    court: 'Gagne quand tout le monde est charmé.',
    texte: "Chaque nuit, tu charmes deux joueurs. Dès que tous les autres survivants sont charmés, tu gagnes seul.",
  },
  ange: {
    nom: 'Ange', art: "l'", camp: 'solo', poids: -1, max: 1,
    court: 'Veut mourir le premier jour.',
    texte: "Tu veux quitter ce monde. Si tu es éliminé avant la deuxième nuit, tu gagnes seul. Sinon, tu deviens simple villageois.",
  },
  assassin: {
    nom: 'Assassin', art: "l'", camp: 'solo', poids: -7, max: 1,
    court: 'Tue seul, et veut rester le dernier.',
    texte: "Dès la deuxième nuit, tu élimines un joueur chaque nuit. Les loups ne peuvent pas te dévorer. Tu gagnes si tu es le dernier vivant.",
  },
  sectaire: {
    nom: 'Sectaire', art: 'le', camp: 'solo', poids: -2, max: 1,
    court: 'Veut voir disparaître l’autre rive.',
    texte: "Une rivière coupe le village en deux. Si tous les joueurs de l'autre rive disparaissent et que tu es vivant, tu gagnes seul.",
  },
  mercenaire: {
    nom: 'Mercenaire', art: 'le', camp: 'solo', poids: -1, max: 1,
    court: 'Doit faire condamner sa cible.',
    texte: "La première nuit, tu reçois une cible. Si le village la condamne tant que tu es en vie, tu gagnes, quelle que soit la fin. Sinon, tu gagnes avec le village.",
  },
};

export const FAMILLES = {
  liens: 'Les gens simples', savoir: 'Ceux qui savent', protection: 'Ceux qui protègent', riposte: 'Ceux qui rendent les coups',
  vote: 'Ceux qui pèsent sur le vote', metamorphose: 'Ceux qui changent',
};
export const ORDRE = Object.keys(ROLES).sort((a, b) => {
  const r = id => (ROLES[id].camp === 'village' ? Object.keys(FAMILLES).indexOf(ROLES[id].fam) : ROLES[id].camp === 'loups' ? 10 : 20);
  return r(a) - r(b);
});

// Noms de nuit : chaque joueur en reçoit un, écrit sur sa carte. Le narrateur s'en sert
// pour parler à quelqu'un à voix haute sans que la table sache de qui il s'agit.
export const NOMS_DE_NUIT = ['Clairière', 'Étincelle', 'Trompette', 'Tournesol', 'Framboise', 'Châtaigne', 'Brouillard', 'Avalanche', 'Lanterne', 'Genièvre', 'Noisette', 'Marécage', 'Papillon', 'Montagne', 'Réglisse', 'Cannelle', 'Fontaine', 'Bruyère', 'Ardoise', 'Velours', 'Sablier', 'Chardon', 'Tambour', 'Falaise', 'Enclume', 'Sorbier', 'Tempête', 'Guitare', 'Horloge', 'Cascade', 'Colline', 'Miroir', 'Moulin', 'Diamant', 'Soleil', 'Violon', 'Domino', 'Flocon', 'Comète', 'Nuage'];

export const nomRole = (id, maj = true) => {
  const r = ROLES[id];
  const s = r.art === "l'" ? "l'" + r.nom : r.art ? r.art + ' ' + r.nom : r.nom;
  return maj ? s[0].toUpperCase() + s.slice(1) : s;
};

// Deux rôles se jouent autrement quand le narrateur appelle les rôles un par un.
export const yeuxOuverts = o => o.nuit === 'appels' || (o.nuit === 'chacun' && o.eveil === 'appels');   // le narrateur appelle chaque rôle à voix haute
export const texteDe = (id, o) => { const x = typeof o === 'string' ? { nuit: o } : o || {}; return (x.contamines && ROLES[id].contamines) || (yeuxOuverts(x) && ROLES[id].appels) || ROLES[id].texte; };

export const totalCartes = compo => Object.values(compo).reduce((a, b) => a + b, 0);
export const cartesNecessaires = (compo, n) => n + (compo.voleur ? 2 : 0);

export function equilibre(compo, capitaine) {
  let s = 0;
  for (const [id, q] of Object.entries(compo)) s += (ROLES[id].poids || 0) * q;
  s -= Math.max(0, totalCartes(compo) - cartesNecessaires(compo, 0) - 12);   // passé douze joueurs, un villageois de plus n'aide plus le village (mesuré sur des milliers de parties simulées)
  return s + (capitaine ? 1 : 0);
}

// Ordre d'arrivée des cartes spéciales selon le style choisi.
export const STYLES = {
  premiere: { nom: 'Première partie', detail: 'Les rôles faciles, pour apprendre.', suite: ['voyante', 'chasseur', 'sorciere'], loups: [] },
  classique: { nom: 'Classique', detail: 'Les grands rôles du village.', suite: ['voyante', 'sorciere', 'chasseur', 'cupidon', 'petite', 'protecteur', 'ancien', 'voleur', 'idiot', 'bouc'], loups: [] },
  veillee: { nom: 'Veillée', detail: 'Mystère, morts bavards et second vote.', suite: ['voyante', 'medium', 'veilleur', 'sorciere', 'aubergiste', 'sonneur', 'fossoyeur', 'corbeau', 'renard', 'ours', 'servante', 'idiot', 'chatelain'], loups: ['enrage', 'louve'] },
  tribunal: { nom: 'Tribunal', detail: 'Tout se joue au vote.', suite: ['detective', 'juge', 'corbeau', 'dictateur', 'institutrice', 'chatelain', 'barbier', 'bouc', 'idiot', 'garde', 'mercenaire'], loups: ['traitre', 'devin'] },
  bestiaire: { nom: 'Grande meute', detail: 'Les loups spéciaux sortent du bois.', suite: ['voyante', 'sorciere', 'protecteur', 'chasseur', 'chaperon', 'renard', 'ours', 'chevalier', 'colosse', 'exorciste', 'corbeau', 'maudit'], loups: ['louveteau', 'enrage', 'devin', 'solitaire', 'vorace', 'louve', 'chienloup'] },
  masques: { nom: 'Bal masqué', detail: 'Personne ne reste ce qu’il était.', suite: ['voyante', 'comedien', 'heritier', 'servante', 'voleur', 'enfant', 'marionnettiste', 'maudit', 'rebouteux', 'fouine', 'cupidon'], loups: ['chienloup', 'enrage'] },
  chaos: { nom: 'Chaos', detail: 'Tirage au sort parmi les 58 personnages.', suite: null, loups: null },
};

const MENACES = ['flute', 'assassin', 'solitaire'];   // ceux qui jouent seuls et éliminent tout le monde

function assembler(n, nbLoups, suite, speciaux, style) {
  const compo = {};
  const poser = (id, q = 1) => { compo[id] = (compo[id] || 0) + q; };
  // Les loups : au moins un loup simple, puis les spéciaux selon la taille de la table.
  let reste = nbLoups, menaces = 0;
  const nbSpeciaux = Math.min(speciaux.length, n < 8 ? 0 : Math.max(1, Math.floor(nbLoups / 2)));
  for (const l of speciaux.slice(0, nbSpeciaux)) {
    if (ROLES[l].loup && reste < 2) continue;
    poser(l); if (ROLES[l].loup) reste--;
    if (MENACES.includes(l)) menaces++;
  }
  poser('loup', Math.max(1, reste));
  // Les cartes spéciales du village : on garde toujours quelques villageois simples.
  const maxSpe = style === 'chaos' ? n : Math.max(2, Math.round(n * (style === 'premiere' ? 0.3 : 0.5)));
  let nbSpe = 0;
  for (const id of suite) {
    if ((id === 'chaperon' && !compo.chasseur) || (id === 'medecin' && !compo.enrage && !compo.maudit)) continue;
    if (id === 'assassin' && n < 9) continue;
    if (MENACES.includes(id) && menaces >= (n < 14 ? 1 : 2)) continue;
    const q = ROLES[id].pas || 1;
    const besoin = cartesNecessaires({ ...compo, ...(id === 'voleur' ? { voleur: 1 } : {}) }, n);
    if (nbSpe + q > maxSpe || totalCartes(compo) + q > besoin) continue;
    poser(id, q); nbSpe += q;
    if (MENACES.includes(id)) menaces++;
  }
  const manque = cartesNecessaires(compo, n) - totalCartes(compo);
  if (manque > 0) poser('villageois', manque);
  return compo;
}

// Dans trois styles, les loups spéciaux pèsent plus que leurs points. À partir de treize joueurs, au-delà de ces nombres, la meute gagne sept parties sur dix (parties simulées).
const PLAFOND = { veillee: () => 3, masques: n => (n < 16 ? 2 : 3), bestiaire: n => (n < 17 ? 3 : 4) };

// Propose une composition : on essaie plusieurs nombres de loups et on garde la plus équilibrée.
export function composer(n, style = 'classique', alea = Math.random) {
  const s = STYLES[style] || STYLES.classique;
  let suite = s.suite, speciaux = s.loups;
  if (!suite) {
    const m = t => { t = t.slice(); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
    suite = m(ORDRE.filter(r => ROLES[r].camp !== 'loups' && !ROLES[r].loup && r !== 'villageois'));
    const a = suite.indexOf('chaperon'), b = suite.indexOf('chasseur');   // le Chaperon rouge vient toujours après le Chasseur
    if (a < b) { suite.splice(b + 1, 0, 'chaperon'); suite.splice(a, 1); }
    const c = suite.indexOf('medecin'), d = suite.indexOf('maudit'); if (c < d) { suite.splice(d + 1, 0, 'medecin'); suite.splice(c, 1); }   // et le Médecin après le Maudit
    speciaux = m(['enrage', 'solitaire', 'vorace', 'chienloup', 'louveteau', 'devin', 'louve', 'traitre']);
  }
  let mieux = null, ecart = Infinity;
  const haut = Math.min(Math.max(1, Math.floor(n / 3.2)), n > 12 && PLAFOND[style] ? PLAFOND[style](n) : 99);
  for (let k = Math.min(haut, Math.max(n > 12 ? 3 : 1, Math.round(n * 0.16))); k <= haut; k++) {
    const c = assembler(n, k, suite, speciaux, style), e = Math.abs(equilibre(c));
    if (e < ecart) { ecart = e; mieux = c; }
  }
  return mieux;
}

// Renvoie la liste des problèmes d'une composition (vide = prête à jouer).
export function verifier(compo, n) {
  const pb = [];
  const total = totalCartes(compo), besoin = cartesNecessaires(compo, n);
  const loups = ORDRE.filter(r => ROLES[r].loup).reduce((a, r) => a + (compo[r] || 0), 0);
  if (total < besoin) pb.push(`Il manque ${besoin - total} carte${besoin - total > 1 ? 's' : ''}.`);
  if (total > besoin) pb.push(`Il y a ${total - besoin} carte${total - besoin > 1 ? 's' : ''} en trop.`);
  if (compo.chaperon && !compo.chasseur) pb.push('Le Chaperon rouge a besoin du Chasseur.');
  if (compo.medecin && !compo.enrage && !compo.maudit) pb.push('Le Médecin a besoin du Maudit ou du Loup enragé : sans eux, personne n’est contaminé.');
  const meute = loups + (compo.traitre || 0), proies = 1 + (compo.vorace || 0);   // la 1re nuit coûte une ou deux vies
  if (!loups) pb.push('Ajoute au moins un loup.');
  else if (meute * 2 >= n - proies) pb.push('Trop de loups : ils gagneraient dès la première nuit.');
  return pb;
}
