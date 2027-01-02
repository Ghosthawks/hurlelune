// Moteur de règles. Aucun affichage ici : une partie est un générateur qui propose des scènes
// et reçoit les réponses des joueurs. Même configuration + mêmes réponses = même partie,
// ce qui permet de reprendre une partie interrompue ou de revenir en arrière.
import { DEFIS, DUELS, besoin, THEMES, PHRASES, JACQUES, lireScore } from './defis.js';
import { ROLES, NOMS_DE_NUIT, nomRole, texteDe, cartesNecessaires, totalCartes } from './roles.js';
import { CONTES, idConte } from './contes.js';
import { FETES } from './fetes.js';

export const VERSION_MOTEUR = 11;   // 11 : le Médecin, et « Passer » à plusieurs. 10 : le duel. Une partie des versions 8 et 9 se reprend avec ses anciennes règles (voir partieEnCours)

export function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const melanger = (t, r) => { for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };

export const OPTIONS = {
  nuit: 'appels',        // 'tour' : le téléphone passe de main en main dans le noir ; 'appels' : le narrateur réveille chaque rôle ; 'chacun' : chacun joue sur son propre téléphone
  eveil: 'appels',       // chacun son téléphone : 'appels' : le narrateur appelle chaque rôle, comme au vrai jeu ; 'ensemble' : tout le monde joue en même temps ; 'tour' : l'un après l'autre, dans un ordre tiré au sort
  mj: false,             // un maître du jeu mène la partie : il ne joue pas, il voit tout, et on lui montre ses choix
  temps: 10,             // secondes par joueur dans le tour, les mêmes pour tout le monde
  sorciere: 'voit',      // dans le tour : 'voit' : un second tour lui apprend qui est attaqué ; 'aveugle' : elle sauve sans savoir
  contes: false,         // dans le tour, le narrateur raconte une histoire pendant que le téléphone passe
  revele: 'role',        // 'role' | 'camp' | 'rien' : ce qu'on montre quand quelqu'un meurt
  capitaine: true,       // élection d'un capitaine le premier jour
  vote: 'main',          // 'main' | 'secret'
  egalite: 'duel',       // 'duel' : rien la première fois, un mini-jeu si le vote suivant finit encore à égalité ; 'aussitot' : le mini-jeu dès la première ; 'capitaine' : le capitaine tranche
  debat: 180,            // secondes, 0 = libre
  parole: 0,             // secondes par joueur avant le débat, 0 = non
  evenements: false,     // un événement surprise chaque matin à partir du deuxième jour
  fete: '',              // soirée à thème : 'an', 'halloween', 'noel', 'amour'. Elle apporte son conte, et un événement à elle le deuxième jour
  assis: true,           // les prénoms suivent l'ordre de la table (sinon, pas d'indice sur les voisins)
  indices: 'premier',    // 'premier' : un indice flou au premier matin ; 'toujours' : chaque matin ; 'jamais'
  defis: true,           // un mini-jeu, tout le village ensemble, pour mériter l'indice
  rumeur: true,          // au matin, le narrateur annonce le nom le plus soupçonné pendant la nuit
  contamines: false,     // la Voyante voit aussi si un joueur a été contaminé (par le Loup enragé, ou parce que c'était le Maudit)
  consignes: 'courtes',  // 'directes' : jamais d'explication ; 'courtes' : une seule fois, pour toujours ; 'conteur' : pareil, mais l'ambiance reste ; 'completes' : tout, à chaque fois
};

export const EVENEMENTS = {
  brume: { nom: 'Jour de brume', txt: 'Le village votera les yeux fermés.' },
  hate: { nom: 'Le temps presse', txt: 'Le débat ne durera qu’une minute.' },
  silence: { nom: 'Vœu de silence', txt: 'Le débat se fait sans un mot, par gestes.' },
  fievre: { nom: 'La fièvre', txt: 'Si le condamné est un loup, le village vote encore.' },
  remords: { nom: 'Le remords', txt: 'Si le condamné est innocent, le village vote encore.' },
  treve: { nom: 'Jour de fête', txt: 'Personne ne sera condamné aujourd’hui.' },
  chiens: { nom: 'Les chiens de garde', txt: 'La nuit prochaine, les loups ne dévorent personne.' },
  lune: { nom: 'Lune rousse', txt: 'La nuit prochaine, la meute dévore deux proies.' },
  urne: { nom: 'Vote secret', txt: 'Chacun vote en secret sur le téléphone.' },
  piece: { nom: 'Pile ou face', txt: 'Le condamné a une chance sur deux d’être gracié.' },
  somnambule: { nom: 'La Voyante parle en dormant', txt: 'Demain, tout le village saura quelle carte elle a vue.' },
  // Les soirées à thème. « comme » : la règle qui s'applique. Sans « comme », c'est au village de jouer le jeu.
  an_douze: { fete: 'an', comme: 'hate', nom: 'Les douze coups', txt: 'Le débat ne durera qu’une minute.' },
  an_voeux: { fete: 'an', nom: 'Les bons vœux', txt: 'Avant le vote, chacun souhaite la bonne année à celui qu’il soupçonne le plus.' },
  an_artifice: { fete: 'an', comme: 'chiens', nom: 'Le feu d’artifice', txt: 'La nuit prochaine, il fera trop clair : les loups ne dévoreront personne.' },
  an_resolution: { fete: 'an', nom: 'La bonne résolution', txt: 'Aujourd’hui, personne ne dit le mot « loup ». Celui qui l’oublie a un gage.' },
  hw_sort: { fete: 'halloween', comme: 'piece', nom: 'Un bonbon ou un sort', txt: 'Le condamné a une chance sur deux d’être gracié.' },
  hw_masques: { fete: 'halloween', comme: 'urne', nom: 'Le bal des masques', txt: 'Aujourd’hui, chacun vote en secret.' },
  hw_monstres: { fete: 'halloween', comme: 'lune', nom: 'La nuit des monstres', txt: 'La nuit prochaine, la meute dévore deux proies.' },
  hw_peur: { fete: 'halloween', nom: 'Même pas peur', txt: 'Pendant le débat, celui qui rit a perdu : il a un gage.' },
  nl_treve: { fete: 'noel', comme: 'chiens', nom: 'La trêve de Noël', txt: 'La nuit prochaine, les loups ne dévoreront personne.' },
  nl_cadeau: { fete: 'noel', comme: 'cadeau', nom: 'Un paquet sous le sapin', txt: 'Le village reçoit un indice, sans mini-jeu.' },
  nl_douce: { fete: 'noel', nom: 'Douce nuit', txt: 'Aujourd’hui, on débat en chuchotant.' },
  nl_pardon: { fete: 'noel', comme: 'treve', nom: 'Le jour du pardon', txt: 'Personne ne sera condamné aujourd’hui.' },
  am_compliment: { fete: 'amour', nom: 'Les compliments', txt: 'Avant d’accuser quelqu’un, il faut lui faire un compliment.' },
  am_secret: { fete: 'amour', comme: 'urne', nom: 'L’admirateur secret', txt: 'Aujourd’hui, chacun vote en secret.' },
  am_chagrin: { fete: 'amour', comme: 'remords', nom: 'Chagrin d’amour', txt: 'Si le condamné est innocent, le village vote encore.' },
};
const regleDe = e => (EVENEMENTS[e] && EVENEMENTS[e].comme) || e;

export const QUESTIONS = {
  nombre: 'Est-ce qu’il reste au moins deux loups en vie ?',
  voisins: 'Deux loups sont-ils assis côte à côte ?',
  voyante: 'La Voyante est-elle encore en vie ?',
  capitaine: 'Un loup est-il assis à côté du capitaine ?',
  condamne: 'Le dernier condamné était-il innocent ?',
  seul: 'Quelqu’un joue-t-il seul contre tous ?',
};

export function distribuer(cfg) {
  const r = hasard(cfg.graine), n = cfg.noms.length, paquet = [];
  for (const [id, q] of Object.entries(cfg.compo)) for (let i = 0; i < q; i++) paquet.push(id);
  if (totalCartes(cfg.compo) !== cartesNecessaires(cfg.compo, n)) throw new Error('Nombre de cartes incorrect');
  let main, centre;
  for (let essai = 0; essai < 900; essai++) {
    const d = melanger(paquet.slice(), r);
    main = d.slice(0, n); centre = d.slice(n);
    const loup = main.some(x => ROLES[x].loup);
    // Le Voleur et l'Innocent sont toujours distribués, les fratries ne sont jamais séparées par les cartes du milieu.
    const propre = !centre.some(x => ['voleur', 'soeur', 'frere', 'innocent'].includes(x));
    if (loup && (propre || essai > 800)) break;
  }
  const surnoms = melanger(NOMS_DE_NUIT.map((_, i) => i), r);
  return { main, centre, surnoms };
}

const unePrise = () => ({ pris: 0 });
const NEUF = {
  sorciere: () => ({ vie: 1, mort: 1 }), aubergiste: unePrise, sonneur: unePrise, enrage: unePrise, juge: unePrise, dictateur: unePrise, louve: unePrise,
  confesseur: unePrise, rebouteux: unePrise, pyromane: unePrise, exorciste: unePrise, fouine: unePrise, barbier: unePrise, chatelain: unePrise,
  protecteur: () => ({ dernier: null }), renard: () => ({ flair: 1 }), ancien: () => ({ vie: 1 }), marionnettiste: () => ({ vie: 1 }), idiot: () => ({ gracie: 0 }),
  enfant: () => ({ modele: null }), heritier: () => ({ choix: null }), institutrice: () => ({ hier: [] }), comedien: () => ({ masques: null }),
  medium: () => ({ posees: [] }), mercenaire: () => ({ cible: null }),
};
const etatNeuf = role => (NEUF[role] ? NEUF[role]() : {});
// Pouvoirs que le Rebouteux sait réparer.
const REPARABLES = ['sorciere', 'aubergiste', 'sonneur', 'enrage', 'juge', 'dictateur', 'louve', 'confesseur', 'pyromane', 'exorciste', 'fouine', 'barbier', 'chatelain', 'renard', 'ancien', 'marionnettiste', 'idiot', 'medium', 'comedien'];
// Pouvoirs que le Comédien peut emprunter.
const MASQUES = ['voyante', 'protecteur', 'renard', 'corbeau', 'detective', 'confesseur', 'aubergiste', 'sonneur', 'institutrice'];

export function* partie(cfg) {
  const { noms, compo } = cfg, opts = { ...OPTIONS, ...cfg.opts };
  const { main, centre, surnoms } = distribuer(cfg);
  const chacun = opts.nuit === 'chacun', appele = chacun && opts.eveil === 'appels', ensemble = chacun && !appele && opts.eveil !== 'tour';
  const tour = opts.nuit === 'tour' || chacun;   // les secrets s'écrivent sur un écran, le narrateur ne nomme aucun rôle
  const alea = hasard((cfg.graine ^ 0x9E3779B9) >>> 0);
  const auSort = t => t[Math.floor(alea() * t.length)];
  const J = noms.map((nom, i) => ({
    i, nom, surnom: surnoms[i], carte: main[i], role: main[i], loup: !!ROLES[main[i]].loup, vivant: true, infecte: false, amour: null,
    charme: false, muet: false, gestes: false, gagne: false, messages: [], soupcons: [], etat: etatNeuf(main[i]),
    st: { vise: 0, sauve: 0, vu: 0, voix: 0, votes: 0, justes: 0, tir: 0 },   // pour les badges : attaqué, a sauvé, a vu un loup, voix reçues, votes, votes contre un loup, loups abattus
  }));
  const leurres = surnoms.slice(noms.length);
  let leurreSuivant = 0;
  const G = {
    n: 0, moment: 'soir', honte: false, capitaine: null, vu: {}, retournees: {}, epuise: {}, loupMort: false, loupMortPublic: false,
    marques: [], tocsin: false, jugement: false, dictature: null, votants: null, punis: [], brule: null, rouille: null, ange: null, faim: 0, lune: false, hurle: false, hurleDemain: false, deuil: false,
    evenement: null, chiens: false, vision: null, somnambule: false, question: null, condamne: null, egalites: 0, duel: null, heritages: [], cote: null, journal: [], scene: 0, rappel: null, defis: null,
  };

  // ---------- Outils ----------
  const V = () => J.filter(p => p.vivant);
  const ids = t => t.map(p => p.i);
  const tient = r => J.filter(p => p.vivant && p.role === r);
  const N = i => ({ n: i });
  const S = (k, o) => ({ k, nuit: G.n, moment: G.moment, ...o });
  const note = (x, qui) => G.journal.push({ n: G.n, m: G.moment, x, ...(qui !== undefined ? { qui } : {}) });
  const nom = i => J[i].nom;
  const enListe = t => t.flatMap((i, k) => (k && k === t.length - 1 ? ['et', N(i)] : [N(i)]));
  const camp = p => {
    if (p.infecte) return 'loups';
    if (['solitaire', 'flute', 'assassin', 'sectaire'].includes(p.role)) return p.role;
    if (p.loup || p.role === 'traitre') return 'loups';
    return 'village';
  };
  const campVu = p => (p.role === 'ange' && !p.infecte && G.n < 2 ? 'ange' : camp(p));   // l'Ange joue seul jusqu'à la deuxième nuit
  const appelable = r => compo[r] > 0 && !(G.honte && ROLES[r].pv);
  // Toutes les cartes de ce rôle ont été retournées devant tout le monde.
  const publique = r => opts.revele === 'role' && (G.retournees[r] || 0) >= (compo[r] || 0);
  const enJeu = r => appelable(r) && (tient(r).length > 0 || !publique(r));
  const voisin = (i, pas) => { const n = J.length; for (let k = 1; k < n; k++) { const p = J[(((i + pas * k) % n) + n) % n]; if (p.vivant && p.i !== i) return p; } return null; };
  // Reste-t-il peut-être un loup, vu de la table ?
  const meutePossible = () => J.some(p => p.vivant && p.loup) || opts.revele !== 'role' || Object.keys(compo).some(r => compo[r] && ((ROLES[r].loup && !publique(r)) || MUES.includes(r)));
  const appel = r => {
    const court = G.vu[r] && opts.consignes !== 'completes' && !UNE_SEULE_VERSION.has(r);
    G.vu[r] = true;
    return r + (court ? '_on' : '_on1');
  };
  const oublierHier = p => { if ('dernier' in p.etat) p.etat.dernier = null; if (p.etat.hier) p.etat.hier = []; };
  const nomLeurre = () => leurres[leurreSuivant++ % leurres.length];
  const fete = FETES[opts.fete] || null, ditFete = quand => (fete && G.n === 1 ? [{ p: 350 }, `${fete.p}_${quand}`] : []);   // la première nuit et le premier matin ont un mot de plus

  // « qui » dit au maître du jeu qui a les yeux ouverts.
  const avec = function* (g, qui) { let e = g.next(); while (!e.done) e = g.next(yield { ...e.value, qui }); return e.value; };
  // Réveille un rôle. S'il n'est plus en jeu mais que la table l'ignore, le narrateur l'appelle quand même.
  function* reveil(r, faire) {
    if (!appelable(r)) return;
    const h = tient(r);
    if (h.length) {
      if (G.epuise[r] && h.every(p => p.etat.pris)) return;
      const dit = [appel(r)];
      if (G.hurle && ROLES[r].pv) h.forEach(oublierHier);
      if (G.hurle && ROLES[r].pv) yield { ...rien(r, dit, 'La Louve a hurlé : ton pouvoir ne répond pas cette nuit.'), qui: ids(h) };
      else yield* avec(faire(h[0], dit, h), ids(h));
    } else {
      if (publique(r) || G.epuise[r]) return;
      yield S('leurre', { role: r, qui: [], dit: [appel(r)] });
    }
    yield S('dodo', { role: r, dit: [r + '_off'] });
  }
  const messageHeritage = h => ({ heritage: 1, titre: nomRole(h.role), voit: h.role, txt: `Ton héritage. ${h.loup && !ROLES[h.role].loup ? 'Tu joues maintenant avec les loups. ' : ''}${texteDe(h.role, opts)}`, ...((h.etat.cible ?? h.etat.modele ?? h.etat.connus) != null ? { liste: h.etat.connus || [h.etat.cible ?? h.etat.modele] } : {}) });
  const rien = (role, dit, txt) => S('info', { role, dit, titre: nomRole(role), txt });
  const cible = (role, dit, o) => S('cible', { role, dit, titre: nomRole(role), min: 1, max: 1, ...o });
  // Un pouvoir qui ne sert qu'une fois : « pas cette nuit » ou l'action.
  function* uneFois(role, p, dit, e, txt, l, fait) {
    if (e.pris) { yield rien(role, dit, fait); return false; }
    if (e.direct) return true;   // masque du Comédien : il vient de choisir ce pouvoir
    const r = yield S('choix', { role, dit, titre: nomRole(role), txt, choix: [{ v: 'non', l: 'Pas cette nuit' }, { v: 'oui', l }] });
    if (r === 'oui') { e.pris = 1; return true; }
    return false;
  }

  // ---------- Morts et conséquences ----------
  // Le rôle de ce mort est déjà connu, ou va être dit dans la foulée : inutile de promettre le secret.
  const seDevoile = (p, cause) => opts.revele === 'rien' && (['innocent', 'idiot'].includes(p.role) && (p.role === 'innocent' || p.etat.gracie) || p.gestes
    || ['bouc', 'feu', 'rouille', 'colosse', 'dictateur', 'barbier'].includes(cause)
    || !G.honte && (['chasseur', 'fossoyeur'].includes(p.role) || (p.role === 'colosse' && cause === 'loups') || (p.role === 'ancien' && PAR_LE_VILLAGE.includes(cause))));
  function* trepas(liste, dits) {
    const morts = liste.filter(({ p }) => p.vivant);
    for (const { p, cause } of morts) { p.vivant = false; p.fin = { n: G.n, m: G.moment, cause }; }
    let k = 0; if (morts.length) G.deuil = true;
    for (const { p, cause } of morts) {
      const estLoup = p.loup || !!ROLES[p.role].loup;
      G.retournees[p.role] = (G.retournees[p.role] || 0) + 1;
      if (estLoup) { G.loupMort = true; if ((opts.revele === 'camp' || opts.revele === 'role' && ROLES[p.role].loup)) G.loupMortPublic = true; }
      const carte = opts.revele === 'role' ? ['carte', { r: p.role }] : seDevoile(p, cause) || p.echange ? [] : opts.revele === 'camp' ? [estLoup ? 'camp_loup' : 'camp_non'] : ['carte_secrete'];
      note(MORTS[cause](p.nom), p.i);
      yield S('mort', {
        p: p.i, cause, dit: [...dits(cause, k), N(p.i), ...carte],
        role: opts.revele === 'role' ? p.role : null, camp: opts.revele === 'camp' ? (estLoup ? 'loups' : 'autre') : null,
      });
      k++;
      if (cause === 'depart') { if (p.amour !== null) { J[p.amour].amour = null; p.amour = null; } }   // celui qui part n'emporte personne
      else if (p.role === 'ange' && G.n === 1 && !p.infecte) G.ange = p.i;
      else if (p.role === 'louveteau') G.faim++;
      if (p.i === G.capitaine) { G.capitaine = null; G.succession = p.i; }
    }
    // Contrats, héritages, modèles.
    for (const { p, cause } of morts) {
      const m = tient('mercenaire').find(q => q.etat.cible === p.i);
      if (m && cause === 'vote' && !m.gagne) { m.gagne = true; note(`Le contrat du Mercenaire est rempli : ${m.nom} a gagné.`, m.i); }
      for (const h of tient('heritier').filter(q => q.etat.choix === p.i)) {
        const e = GARDE_SON_ETAT.includes(p.role) ? { ...p.etat } : etatNeuf(p.role);
        h.role = p.role; h.etat = e; if (p.loup) h.loup = true; if (p.infecte) h.infecte = true; delete G.epuise[p.role];
        for (const x of ['cible', 'modele']) if (e[x] === h.i) e[x] = null;
        if (tour) prevenir(h, messageHeritage(h)); else G.heritages.push(h.i);
        note(`${h.nom}, l'Héritier, reçoit la carte de ${p.nom} (${ROLES[p.role].nom}).`, h.i);
      }
    }
    for (const e of tient('enfant')) if (!e.loup && e.etat.modele !== null && !J[e.etat.modele].vivant) { e.loup = true; note(`${e.nom}, l'Enfant sauvage, rejoint les loups.`, e.i); prevenir(e, { role: 'enfant', titre: 'Ton modèle est mort', txt: 'Tu rejoins les loups. Tu chasses maintenant avec eux.' }); }
    for (const { p, cause } of morts) {
      // L'Ancien tué par des villageois : tout le village perd ses pouvoirs.
      if (p.role === 'ancien' && !G.honte && PAR_LE_VILLAGE.includes(cause)) {
        G.honte = true;
        note("L'Ancien a été tué par les siens : le village perd ses pouvoirs.");
        yield S('voix', { titre: 'Le village perd ses pouvoirs', txt: 'Tous les rôles du village redeviennent de simples villageois.', dit: ['honte'] });
      }
      if (p.role === 'chevalier' && cause === 'loups' && !G.honte) {
        const n = J.length;
        for (let j = 1; j < n; j++) { const q = J[(p.i + j) % n]; if (q.vivant && q.loup) { G.rouille = q.i; note(`L'épée du Chevalier a blessé ${q.nom}.`, q.i); break; } }
      }
      if (p.role === 'fossoyeur' && !G.honte && cause !== 'depart') {
        const l = V().filter(q => q.loup), a = V().filter(q => !q.loup);
        if (l.length && a.length) {
          const duo = melanger([auSort(l).i, auSort(a).i], alea);
          note(`Le Fossoyeur laisse deux noms : ${duo.map(nom).join(' et ')}.`, p.i);
          yield S('voix', { titre: duo.map(nom).join(' ou '), txt: 'Deux noms gravés par le Fossoyeur. L’un des deux est un loup.', dit: ['fosse', ...enListe(duo)] });
        }
      }
    }
    // Le chagrin d'amour.
    for (const { p } of morts) {
      if (p.amour !== null && J[p.amour].vivant) yield* trepas([{ p: J[p.amour], cause: 'chagrin' }], () => ['chagrin']);
    }
    // Le Colosse emporte un loup, le Chasseur tire sa dernière balle.
    for (const { p, cause } of morts) {
      if (p.role === 'colosse' && cause === 'loups' && !G.honte) {
        const l = V().filter(q => q.loup);
        if (l.length) {
          const r = yield S('cible', { role: 'colosse', acteur: p.i, dit: [chacun ? 'colosse_c' : 'colosse'], jour: true, secret: 1, p: p.i, titre: 'Le Colosse', txt: `${p.nom}, voici tes attaquants. Choisis celui que tu emportes, sans rien montrer.`, de: ids(l), min: 1, max: 1, ok: 'L’emporter' });
          yield* trepas([{ p: J[r[0]], cause: 'colosse' }], () => ['colosse_mort']);
        }
      }
      if (p.role === 'chasseur' && cause !== 'depart' && !G.honte && V().length && gagnant() !== 'village') {
        const r = yield S('cible', { role: 'chasseur', acteur: p.i, dit: [chacun ? 'tir_c' : 'tir'], jour: true, titre: 'Dernière balle', txt: `${p.nom}, choisis qui tu emportes avec toi.`, de: ids(V()), min: 1, max: 1, ok: 'Tirer', son: 'fusil' }); if (J[r[0]].loup) p.st.tir++;
        yield* trepas([{ p: J[r[0]], cause: 'balle' }], () => ['balle']);
      }
    }
  }

  function* succession() {
    if (G.succession == null) return;
    const ancien = J[G.succession]; G.succession = null;
    const autres = V().filter(p => p.i !== ancien.i);
    if (!autres.length) return;
    if (ancien.fin && ancien.fin.cause === 'depart') return yield* nommer(auSort(autres).i, 'Le hasard l’a choisi. Sa voix compte double.');
    const r = yield S('cible', { acteur: ancien.i, dit: [ancien.vivant ? 'capitaine_cede' : 'capitaine_mort'], jour: true, titre: 'Succession', txt: `${ancien.nom}, choisis le nouveau capitaine.`, de: ids(autres), min: 1, max: 1, ok: 'Nommer capitaine' });
    yield* nommer(r[0], 'Nouveau capitaine du village. Sa voix compte double.');
  }
  function* nommer(i, txt) {
    G.capitaine = i;
    note(`${nom(i)} devient capitaine.`, i);
    yield S('voix', { titre: nom(i), txt, dit: ['capitaine_est', N(i)], medaille: 1 });
  }

  // ---------- Victoire ----------
  // Un joueur vivant qui peut encore renverser une meute aussi nombreuse que le village.
  const dangereux = p => {
    if (p.i === G.capitaine) return true;
    if (G.honte && ROLES[p.role].pv) return false;
    if (p.role === 'sorciere') return !!(p.etat.vie || p.etat.mort);
    if (['barbier', 'exorciste', 'dictateur', 'pyromane', 'rebouteux', 'chatelain'].includes(p.role)) return !p.etat.pris;
    return ['chasseur', 'protecteur', 'chevalier', 'colosse', 'corbeau', 'servante', 'institutrice', 'comedien'].includes(p.role);
  };
  const mixtes = p => p.amour !== null && camp(p) !== camp(J[p.amour]);
  // Avant le vote du jour, une décision de la nuit peut encore faire tomber un loup.
  const suspens = (M, H) => G.avantVote && ((G.dictature !== null && !G.honte && H.some(p => p.i === G.dictature && p.role === 'dictateur'))
    || M.some(p => (!G.honte && G.punis.includes(p.i)) || G.brule === p.i || (G.votants && !G.votants.includes(p.i)) || (!G.honte && G.marques.includes(p.i))));
  function gagnant() {
    const A = V();
    if (G.ange !== null) return 'ange';
    if (!A.length) return 'aucun';
    if (A.length === 2 && A[0].amour === A[1].i && camp(A[0]) !== camp(A[1])) return 'amoureux';
    const seul = r => A.find(p => p.role === r && !p.infecte);
    const flute = seul('flute'), assassin = seul('assassin'), solitaire = seul('solitaire'), sectaire = seul('sectaire');
    if (flute && A.every(p => p === flute || p.charme)) return 'flute';
    if (sectaire && G.cote && A.every(p => G.cote[p.i] === G.cote[sectaire.i]) && J.some(p => G.cote[p.i] !== G.cote[sectaire.i])) return 'sectaire';
    const W = A.filter(p => p.loup);
    if (!W.length && !flute && !assassin) return 'village';
    if (A.length === 1 && (solitaire || assassin)) return A[0].role;
    const M = A.filter(p => camp(p) === 'loups'), H = A.filter(p => camp(p) !== 'loups' && p !== solitaire);
    if (!W.length || solitaire || assassin) return null;
    if (!H.length) return 'loups';
    if (!flute && M.length >= H.length && G.rouille === null && !A.some(p => mixtes(p) && J[p.amour].vivant) && !H.some(dangereux) && !suspens(M, H)) return 'loups';
    return null;
  }
  function gagnants(w) {
    let g;
    if (w === 'aucun') g = [];
    else if (w === 'ange') g = [G.ange];
    else if (w === 'amoureux') g = ids(V());
    else if (['solitaire', 'flute', 'assassin', 'sectaire'].includes(w)) g = ids(V().filter(p => p.role === w));
    else g = ids(J.filter(p => camp(p) === w && !mixtes(p)));
    return [...new Set([...g, ...ids(J.filter(p => p.gagne))])];
  }
  function* verdict() {
    const w = gagnant();
    if (!w) return false;
    G.succession = null;
    const loups = ids(J.filter(p => p.loup));
    note(FINS[w]);
    yield S('fin', {
      gagnant: w, vainqueurs: gagnants(w),
      dit: ['fin_' + w, { p: 700 }, ...(loups.length ? [loups.length > 1 ? 'les_loups' : 'le_loup', ...enListe(loups)] : []), { p: 500 }, ...(fete ? [`${fete.p}_fin`, { p: 400 }] : []), 'merci'],
      joueurs: J.map(p => ({ i: p.i, nom: p.nom, carte: p.carte, role: p.role, camp: camp(p), loup: p.loup, infecte: p.infecte, vivant: p.vivant, fin: p.fin || null, amour: p.amour, charme: p.charme, contrat: p.gagne, flair: p.soupcons.length ? [p.soupcons.reduce((a, x) => a + x[1], 0), p.soupcons.length] : null, st: p.st })),
      journal: G.journal, nuits: G.n, centre, votes: !!G.votes,
    });
    return true;
  }

  // ---------- Pouvoirs de nuit ----------
  // Chaque pouvoir est une suite de scènes privées. Les deux façons de jouer la nuit s'en servent :
  // le tour dans le noir (le téléphone passe de main en main) et les appels (un rôle après l'autre).
  const NU = {};   // ce qui se passe pendant la nuit en cours
  const autres = p => V().filter(q => q !== p);
  // Dans le tour, un secret est écrit sur le téléphone la prochaine fois que ce joueur l'a en main.
  const prevenir = (p, m) => { if (tour) p.messages.push(m); };
  const agitLaNuit = q => q.loup || (DE_NUIT.has(q.role) && !(G.honte && ROLES[q.role].pv)) || (G.n === 1 && PREMIERE_NUIT.has(q.role) && !(tour && ['voleur', 'chienloup'].includes(q.role)));
  // Deux amoureux de camps différents n'ont plus qu'un camp : eux deux. On ne dit à chacun que ce qu'il sait déjà. Un loup connaît sa meute,
  // mais un Loup solitaire peut s'y cacher, et un Traître se cacher en dehors : dans ces parties-là, il n'apprend que la règle, comme un villageois.
  const couple = p => { const c = camp(p), q = J[p.amour]; return c !== 'village' && c !== 'loups' ? 'seuls' : !p.loup ? 'selon' : q.loup ? (compo.solitaire ? 'selon' : 'meute') : compo.traitre ? 'selon' : 'nous'; };
  // À lire en quelques secondes, dans le noir : deux phrases, pas plus.
  const campDesAmoureux = p => ({
    meute: 'Vous êtes loups tous les deux : vous gagnez avec la meute.', nous: `Ton camp n’est plus la meute, c’est ${nom(p.amour)}. Pour gagner, soyez les deux derniers en vie.`,
    seuls: `Ton camp, maintenant, c’est ${nom(p.amour)}. Pour gagner, soyez les deux derniers en vie.`, selon: 'Si vos camps sont différents, soyez les deux derniers en vie pour gagner.',
  }[couple(p)]);
  const unir = (a, b) => {
    J[a].amour = b; J[b].amour = a; NU.couple = [a, b]; note(`Cupidon unit ${nom(a)} et ${nom(b)}.`);
    for (const [x, y] of [[a, b], [b, a]]) prevenir(J[x], { role: 'cupidon', titre: nom(y), txt: `Vous êtes amoureux. Si l’un de vous meurt, l’autre aussi. ${campDesAmoureux(J[x])}` });
  };

  const agir = {
    // --- Première nuit ---
    * voleur(p, dit) {
      const deuxLoups = centre.every(c => ROLES[c].loup);
      const r = yield S('choix', {
        role: 'voleur', dit, titre: 'Le Voleur', cartes: centre.slice(),
        txt: deuxLoups ? 'Deux loups : tu dois en prendre un.' : 'Deux cartes ont été oubliées. Prends-en une, ou garde la tienne.',
        choix: [...centre.map((c, i) => ({ v: String(i), l: `Prendre ${nomRole(c, false)}` })), ...(deuxLoups ? [] : [{ v: 'non', l: 'Garder ma carte' }])],
      });
      if (r !== 'non') voler(p, +r);
    },
    * chienloup(p, dit) {
      const r = yield S('choix', { role: 'chienloup', dit, titre: 'Le Chien-loup', txt: 'Quel camp choisis-tu ?', choix: [{ v: 'village', l: 'Rester avec le village' }, { v: 'loups', l: 'Rejoindre la meute' }] });
      p.loup = r === 'loups';
      note(`${p.nom}, le Chien-loup, choisit ${p.loup ? 'la meute' : 'le village'}.`, p.i);
    },
    * heritier(p, dit) {
      const r = yield cible('heritier', dit, { auto: 1, txt: 'De qui veux-tu hériter ?', de: ids(autres(p)), ok: 'Attendre son héritage' });
      p.etat.choix = r[0]; note(`${p.nom}, l'Héritier, choisit ${nom(r[0])}.`, p.i);
    },
    * cupidon(p, dit) {
      const r = yield cible('cupidon', dit, { auto: 1, txt: 'Choisis les deux amoureux. Tu peux te choisir.', de: ids(V()), min: 2, max: 2, ok: 'Les unir' });
      unir(r[0], r[1]);
    },
    * enfant(p, dit) {
      const r = yield cible('enfant', dit, { auto: 1, txt: 'Choisis ton modèle. S’il meurt, tu deviens loup.', de: ids(autres(p)), ok: 'Choisir ce modèle' });
      p.etat.modele = r[0];
      note(`${p.nom}, l'Enfant sauvage, prend ${nom(r[0])} pour modèle.`, p.i);
    },
    * traitre(p, dit) {
      const l = ids(V().filter(q => q.loup)), connus = p.etat.connus || [];
      if (l.length && l.every(i => connus.includes(i))) return;   // rien de neuf depuis la dernière fois
      p.etat.connus = l; if (G.n === 1) note(`${p.nom}, le Traître, découvre les loups.`, p.i);
      yield S('info', { role: 'traitre', dit, titre: l.length > 1 ? 'Voici les loups' : l.length ? 'Voici le loup' : 'Plus aucun loup', liste: l, txt: l.length > 1 ? 'Aide-les à gagner. Ils ne savent pas que tu es avec eux.' : 'Aide-le à gagner. Il ne sait pas que tu es avec lui.' });
    },
    * mercenaire(p, dit) {
      if (p.etat.cible === null) { p.etat.cible = auSort(autres(p)).i; note(`${p.nom}, le Mercenaire, doit faire condamner ${nom(p.etat.cible)}.`, p.i); }
      yield S('info', { role: 'mercenaire', dit, titre: nom(p.etat.cible), txt: 'Voici ta cible. Fais-la condamner par le village tant que tu es en vie.' });
    },
    * soeur(p, dit) { const l = tient('soeur').filter(q => q !== p); yield S('info', { role: 'soeur', dit, titre: l.length ? 'Voici ta sœur' : 'Ta sœur n’est pas là', liste: ids(l), txt: 'Vous pouvez vous faire confiance.' }); },
    * frere(p, dit) { const l = tient('frere').filter(q => q !== p); yield S('info', { role: 'frere', dit, titre: l.length > 1 ? 'Voici tes frères' : 'Voici ton frère', liste: ids(l), txt: 'Vous pouvez vous faire confiance.' }); },

    // --- Ceux qui préparent la nuit et le lendemain ---
    * aubergiste(p, dit, e) {
      if (yield* uneFois('aubergiste', p, dit, e, 'Barricader le village cette nuit ? Tu ne peux le faire qu’une fois.', 'Barricader', 'Tu as déjà barricadé le village.')) { NU.barricade = true; note(`${p.nom} barricade le village.`, p.i); }
    },
    * sonneur(p, dit, e) {
      if (yield* uneFois('sonneur', p, dit, e, 'Faire voter le village deux fois demain ? Tu ne peux le faire qu’une fois.', 'Sonner le tocsin', 'Tu as déjà sonné le tocsin.')) { G.tocsin = true; note(`${p.nom} fait sonner le tocsin.`, p.i); }
    },
    * juge(p, dit, e) {
      if (yield* uneFois('juge', p, dit, e, 'Exiger un second vote demain ? Tu ne peux le faire qu’une fois.', 'Exiger un second vote', 'Tu as déjà exigé un second vote.')) { G.jugement = true; note(`${p.nom}, le Juge, exige un second vote.`, p.i); }
    },
    * dictateur(p, dit, e) {
      if (yield* uneFois('dictateur', p, dit, e, 'Prendre le pouvoir demain ? Tu ne peux le faire qu’une fois.', 'Prendre le pouvoir', 'Tu as déjà pris le pouvoir.')) { G.dictature = p.i; note(`${p.nom}, le Dictateur, prend le pouvoir.`, p.i); }
    },
    * garde(p, dit) {
      const deux = tirerEvenements(2);
      const r = yield S('choix', { role: 'garde', dit, titre: 'Le Garde champêtre', txt: 'Que se passera-t-il demain ?', choix: [...deux.map(e => ({ v: e, l: EVENEMENTS[e].nom, s: EVENEMENTS[e].txt })), { v: 'aucun', l: 'Un jour ordinaire' }] });
      G.evenement = r; if (r !== 'aucun') note(`${p.nom}, le Garde champêtre, choisit : ${EVENEMENTS[r].nom}.`, p.i);
    },
    * institutrice(p, dit, e) {
      const hier = e.hier || [], de = autres(p).filter(q => !hier.includes(q.i));
      if (!de.length) { yield rien('institutrice', dit, 'Tu as déjà puni tout le monde hier.'); e.hier = []; return; }
      const r = yield cible('institutrice', dit, { txt: 'Qui sera privé de vote demain ? Deux joueurs au maximum.', de: ids(de), min: 0, max: Math.min(2, de.length), sans: 'Ne punir personne', ok: 'Punir' });
      e.hier = r; G.punis.push(...r);
      if (r.length) note(`${p.nom} punit ${r.map(nom).join(' et ')}.`, p.i);
    },
    * medium(p, dit, e) {
      const q = Object.keys(QUESTIONS).filter(k => !e.posees.includes(k) && (k !== 'voyante' || compo.voyante) && (k !== 'capitaine' || G.capitaine !== null) && (k !== 'condamne' || G.condamne !== null));
      if (!q.length) { yield rien('medium', dit, 'Tu as posé toutes tes questions.'); return; }
      const r = yield S('choix', { role: 'medium', dit, titre: 'Le Médium', txt: 'Quelle question veux-tu poser aux morts ? Le narrateur donnera la réponse demain, à voix haute.', choix: [...q.map(k => ({ v: k, l: QUESTIONS[k] })), { v: 'non', l: 'Ne rien demander' }] });
      if (r !== 'non') { e.posees.push(r); G.question = r; note(`${p.nom}, le Médium, interroge les morts.`, p.i); }
    },

    // --- Ceux qui protègent, ceux qui savent ---
    * protecteur(p, dit, e) {
      const r = yield cible('protecteur', dit, { auto: 1, txt: 'Qui protèges-tu cette nuit ?', de: ids(V().filter(q => q.i !== e.dernier)), ok: 'Protéger', bloque: e.dernier !== null && e.dernier !== undefined && J[e.dernier].vivant ? { i: e.dernier, l: 'protégé la nuit dernière' } : null });
      NU.abris.add(r[0]); NU.sauveurs.set(r[0], p.i); e.dernier = r[0];
      note(`${p.nom} protège ${r[0] === p.i ? 'sa propre maison' : nom(r[0])}.`, p.i);
    },
    * comedien(p, dit, e) {
      if (!e.masques) { const libres = MASQUES.filter(r => !compo[r]); e.masques = melanger(libres.length >= 3 ? libres : MASQUES.slice(), alea).slice(0, 3); }
      if (!e.masques.length) { yield rien('comedien', dit, 'Tu as porté tous tes masques.'); return; }
      const r = yield S('choix', { role: 'comedien', dit, titre: 'Le Comédien', cartes: e.masques.slice(), txt: 'Quel masque portes-tu cette nuit ?', choix: [...e.masques.map(m => ({ v: m, l: nomRole(m), s: ROLES[m].court })), { v: 'non', l: 'Aucun cette nuit' }] });
      if (r === 'non') return;
      e.masques = e.masques.filter(m => m !== r);
      note(`${p.nom}, le Comédien, joue ${nomRole(r, false)}.`, p.i);
      yield* agir[r](p, null, { ...etatNeuf(r), direct: 1 });
    },
    * pyromane(p, dit, e) {
      if (!(yield* uneFois('pyromane', p, dit, e, 'Mettre le feu à une maison ? Tu ne peux le faire qu’une fois.', 'Allumer un feu', 'Tu as déjà allumé ton feu.'))) return;
      const r = yield cible('pyromane', null, { txt: 'Quelle maison veux-tu brûler ?', de: ids(autres(p)), ok: 'Brûler sa maison' });
      NU.feu = r[0]; note(`${p.nom}, le Pyromane, met le feu chez ${nom(r[0])}.`, p.i);
    },
    * voyante(p, dit) {
      const r = yield cible('voyante', dit, { txt: 'Quelle carte veux-tu voir ?', de: ids(autres(p)), ok: 'Voir sa carte' });
      const q = J[r[0]], sent = opts.contamines && (compo.enrage || compo.maudit) && !ROLES[q.role].loup;   // un choix fait avant la partie : sent-elle la morsure ?
      if (p.role === 'voyante') G.vision = q.role; if (q.loup) p.st.vu++;
      note(`${p.nom} découvre la carte de ${q.nom} : ${ROLES[q.role].nom}${sent && q.infecte ? ', contaminé' : ''}.`, p.i);
      yield S('info', { role: 'voyante', titre: q.nom, voit: q.role, txt: sent ? `${nomRole(q.role)}. ${q.infecte ? 'Contaminé : ce joueur est devenu loup.' : 'Pas contaminé.'}` : nomRole(q.role), ...(sent ? { mordu: q.infecte ? 1 : 0 } : {}) });
    },
    * renard(p, dit, e) {
      if (!e.flair) { yield rien('renard', dit, 'Tu as perdu ton flair.'); return; }
      const r = yield cible('renard', dit, { txt: 'Choisis un joueur. Ses deux voisins seront flairés aussi.', de: ids(V()), min: 0, sans: 'Ne pas flairer', ok: 'Flairer', voisins: 1 });
      if (!r.length) return;
      const trio = [...new Set([voisin(r[0], -1), J[r[0]], voisin(r[0], 1)].filter(Boolean))], loup = trio.some(q => q.loup);
      if (!loup) e.flair = 0;
      note(`${p.nom} flaire ${trio.map(q => q.nom).join(', ')} : ${loup ? 'il y a un loup' : 'aucun loup'}.`, p.i);
      yield S('info', { role: 'renard', titre: loup ? 'Tu flaires un loup' : 'Aucun loup ici', liste: ids(trio), txt: loup ? 'Il y a au moins un loup parmi ces joueurs.' : 'Aucun de ces joueurs n’est un loup. Tu perds ton flair.' });
    },
    * medecin(p, dit) {
      const r = yield cible('medecin', dit, { txt: 'Choisis un joueur à ausculter.', de: ids(autres(p)), ok: 'L’ausculter' }), q = J[r[0]];
      note(`${p.nom} ausculte ${q.nom} : ${q.infecte ? 'contaminé' : 'pas contaminé'}.`, p.i);
      yield S('info', { role: 'medecin', titre: q.infecte ? 'Contaminé' : 'Pas contaminé', liste: ids([q]), mordu: q.infecte ? 1 : 0, txt: q.infecte ? 'Ce joueur joue maintenant avec les loups. Sa carte n’a pas changé.' : 'Personne ne l’a mordu. Sa carte peut quand même cacher un loup.' });
    },
    * detective(p, dit) {
      const de = autres(p);
      if (de.length < 2) { yield rien('detective', dit, 'Il ne reste plus assez de joueurs à comparer.'); return; }
      const r = yield cible('detective', dit, { txt: 'Choisis deux joueurs à comparer.', de: ids(de), min: 2, max: 2, ok: 'Comparer' });
      const meme = campVu(J[r[0]]) === campVu(J[r[1]]);
      note(`${p.nom} compare ${nom(r[0])} et ${nom(r[1])} : ${meme ? 'même camp' : 'camps différents'}.`, p.i);
      yield S('info', { role: 'detective', titre: meme ? 'Même camp' : 'Camps différents', liste: r, txt: meme ? 'Ces deux joueurs jouent ensemble.' : 'Ces deux joueurs ne jouent pas ensemble.' });
    },
    * confesseur(p, dit, e) {
      if (!(yield* uneFois('confesseur', p, dit, e, 'Confesser un joueur cette nuit ? Tu ne peux le faire qu’une fois.', 'Confesser quelqu’un', 'Tu as déjà confessé un joueur.'))) return;
      const r = yield cible('confesseur', null, { txt: 'Qui veux-tu confesser ?', de: ids(autres(p)), ok: 'Confesser' });
      const c = campVu(J[r[0]]), l = c === 'loups' ? 'avec les loups' : c === 'village' ? 'avec le village' : 'seul contre tous';
      note(`${p.nom} confesse ${nom(r[0])}, qui joue ${l}.`, p.i);
      yield S('info', { role: 'confesseur', titre: nom(r[0]), txt: `Joue ${l}.` });
    },
    * fouine(p, dit, e) {
      if (!(yield* uneFois('fouine', p, dit, e, 'Fouiller les maisons cette nuit ? Tu ne peux le faire qu’une fois. Si tu trouves un loup, tu meurs.', 'Fouiller', 'Tu as déjà fouillé le village.'))) return;
      const vues = [];
      for (;;) {
        const de = autres(p).filter(q => !vues.includes(q.i));
        if (!de.length) break;
        const r = yield cible('fouine', null, { txt: vues.length ? 'Une autre carte ?' : 'Quelle carte veux-tu voir ?', de: ids(de), min: vues.length ? 0 : 1, sans: vues.length ? 'J’en ai assez vu' : null, ok: 'Regarder' });
        if (!r.length) break;
        const q = J[r[0]]; vues.push(q.i); p.entame = true;
        const loup = q.loup || !!ROLES[q.role].loup;
        note(`${p.nom}, la Fouine, regarde la carte de ${q.nom} : ${ROLES[q.role].nom}.`, p.i);
        if (loup) NU.curieuse = p.i;
        yield S('info', { role: 'fouine', titre: q.nom, voit: q.role, txt: loup ? 'C’est un loup. Il t’a vue : tu mourras à l’aube.' : nomRole(q.role) });
        if (loup) break;
      }
    },
    * rebouteux(p, dit, e) {
      if (!(yield* uneFois('rebouteux', p, dit, e, 'Rendre à quelqu’un un pouvoir déjà utilisé ? Tu ne peux le faire qu’une fois.', 'Soigner un pouvoir', 'Tu as déjà soigné un pouvoir.'))) return;
      const r = yield cible('rebouteux', null, { txt: 'À qui rends-tu son pouvoir ?', de: ids(autres(p)), ok: 'Soigner' });
      const q = J[r[0]];
      if (REPARABLES.includes(q.role)) {
        q.etat = etatNeuf(q.role); if (q.role === 'idiot') q.muet = false; if (q.role === 'marionnettiste') q.gestes = false; delete G.epuise[q.role];
        prevenir(q, { role: q.role, titre: 'Tu as été soigné', txt: 'Le Rebouteux t’a rendu ton pouvoir, comme au premier jour.' });
      }
      note(`${p.nom}, le Rebouteux, soigne ${q.nom}.`, p.i);
    },
    * veilleur(p, dit) {
      const r = yield cible('veilleur', dit, { txt: 'Quelle maison surveilles-tu cette nuit ?', de: ids(autres(p)), ok: 'Surveiller' });
      const a = agitLaNuit(J[r[0]]);
      note(`${p.nom}, le Veilleur, surveille ${nom(r[0])} : ${a ? 'agit la nuit' : 'dort la nuit'}.`, p.i);
      yield S('info', { role: 'veilleur', titre: nom(r[0]), txt: a ? 'De la lumière sous sa porte : ce joueur agit la nuit.' : 'Tout est éteint : ce joueur dort la nuit.' });
    },
    // Dans le tour, la Petite Fille et le Boulanger ne peuvent pas entrouvrir les yeux : le téléphone leur montre ce qu'ils aperçoivent.
    * petite(p, dit) {
      const r = yield S('choix', { role: 'petite', dit, titre: 'La Petite Fille', txt: 'Espionner les loups ? Tu verras trois noms, dont au moins un loup. Une fois sur quatre, ils t’aperçoivent.', choix: [{ v: 'non', l: 'Rester cachée' }, { v: 'oui', l: 'Espionner' }] });
      if (r !== 'oui') return;
      const l = V().filter(q => q.loup);
      if (!l.length) { yield rien('petite', null, 'Les rues sont vides. Aucun loup dehors.'); return; }
      const un = auSort(l), trio = melanger([un, ...melanger(autres(p).filter(q => q !== un), alea).slice(0, 2)], alea), vue = alea() < 0.25;
      note(`${p.nom}, la Petite Fille, espionne : ${trio.map(q => q.nom).join(', ')}.${vue ? ' Les loups l’ont aperçue.' : ''}`, p.i);
      if (vue) l.forEach(w => prevenir(w, { role: 'petite', titre: p.nom, txt: 'Quelqu’un vous espionnait derrière les volets : c’est la Petite Fille.' }));
      yield S('info', { role: 'petite', titre: 'Trois ombres', liste: ids(trio), txt: 'Il y a au moins un loup parmi ces joueurs.' });
    },
    * boulanger(p, dit) {
      const l = autres(p).filter(agitLaNuit), q = l.length ? auSort(l) : null;
      note(`${p.nom}, le Boulanger, ${q ? `croise ${q.nom}` : 'ne croise personne'}.`, p.i);
      yield S('info', { role: 'boulanger', dit, titre: q ? q.nom : 'Personne', txt: q ? 'Tu l’as croisé en allumant ton four. Ce joueur agit la nuit.' : 'Les rues étaient vides quand tu as allumé ton four.' });
    },

    // --- Les loups ---
    * proie(p, dit) {   // tour : chaque loup propose à son tour
      const meute = V().filter(q => q.loup), proies = V().filter(q => !q.loup);
      if (NU.chiens) { yield S('info', { role: 'loup', dit, titre: 'Les chiens montent la garde', txt: 'Les loups ne peuvent dévorer personne cette nuit.' }); return; }
      if (!proies.length) { yield S('info', { role: 'loup', dit, titre: 'Plus aucune proie', txt: 'Il ne reste que des loups.' }); return; }
      const q = Math.min(NU.affames ? 2 : 1, proies.length);
      const r = yield S('cible', {
        role: 'loup', auto: 1, dit, titre: meute.length > 1 ? 'La meute' : 'Le loup', de: ids(proies), min: q, max: q, ok: 'Dévorer', meute: ids(meute), moi: p.i, propositions: NU.voix.map(([w, l]) => [w, l.slice()]),
        ...(chacun && meute.length > 1 ? { commun: 1, txt: appele ? `Regardez-vous, puis touchez tous ${q > 1 ? 'les deux mêmes noms' : 'le même nom'}.` : q > 1 ? 'Mettez-vous d’accord en silence sur deux proies.' : 'Mettez-vous d’accord en silence : touchez tous le même nom.' } : { txt: q > 1 ? 'Deux proies cette nuit.' : 'Qui veux-tu dévorer ?' }),
      });
      NU.voix.push([p.i, r]); note(`${p.nom} propose de dévorer ${r.map(nom).join(' et ')}.`, p.i);
    },
    // Second tour : la meute n'était pas d'accord, elle revote entre les joueurs déjà proposés. Le dernier loup tranche.
    * departage(p) {
      const E = NU.egalite, meute = V().filter(q => q.loup); E.restent--;
      const r = yield S('cible', {
        role: 'loup', auto: 1, titre: 'La meute n’est pas d’accord', txt: `Choisis ${E.places > 1 ? 'deux proies' : 'une proie'} parmi celles que vous avez proposées.${E.restent ? '' : ' Tu es le dernier : s’il y a encore égalité, c’est ton choix qui compte.'}`,
        de: E.entre, min: E.places, max: E.places, ok: 'Dévorer', meute: ids(meute), moi: p.i, propositions: E.voix.map(([w, l]) => [w, l.slice()]),
      });
      E.voix.push([p.i, r]); note(`${p.nom} tranche pour ${r.map(nom).join(' et ')}.`, p.i);
    },
    * louve(p, dit, e) {
      if (yield* uneFois('louve', p, dit, e, 'Hurler ? La nuit prochaine, aucun pouvoir du village ne fonctionnera. Tu ne peux le faire qu’une fois.', 'Hurler', 'Tu as déjà hurlé.')) { G.hurleDemain = true; note(`${p.nom}, la Louve, hurle : la nuit prochaine, les pouvoirs du village seront éteints.`, p.i); }
    },
    * enrage(p, dit, e) {
      if (e.pris) { yield rien('enrage', dit, 'Tu as déjà utilisé ta morsure.'); return; }
      if (NU.chiens) { yield rien('enrage', dit, 'Les chiens montent la garde.'); return; }
      if (tour && !appele) {
        const r = yield S('choix', { role: 'enrage', dit, titre: 'Le Loup enragé', txt: 'Contaminer la proie de cette nuit au lieu de la tuer ? Une seule morsure pour toute la partie.', choix: [{ v: 'non', l: 'La laisser mourir' }, { v: 'oui', l: 'La contaminer' }] });
        if (r === 'oui') { e.pris = 1; NU.morsure = p.i; }
        return;
      }
      if (!NU.attaques.length) { yield rien('enrage', dit, 'Il n’y a pas de victime cette nuit.'); return; }
      const r = yield S('choix', { role: 'enrage', dit, titre: 'Le Loup enragé', txt: `La meute attaque ${NU.attaques.map(nom).join(' et ')}. Une seule morsure pour toute la partie.`, choix: [{ v: 'non', l: 'Laisser la meute dévorer' }, ...NU.attaques.map(i => ({ v: String(i), l: `Contaminer ${nom(i)}` }))] });
      if (r !== 'non') { e.pris = 1; NU.contamine = +r; note(`${p.nom}, le Loup enragé, mord ${nom(+r)}.`, p.i); }
    },
    * vorace(p, dit) {
      if (G.loupMort) { yield rien('vorace', dit, 'Un loup est mort : tu ne peux plus chasser seul.'); return; }
      if (NU.chiens) { yield rien('vorace', dit, 'Les chiens montent la garde.'); return; }
      const mienne = (NU.voix.find(([w]) => w === p.i) || [0, []])[1], proies = V().filter(q => !q.loup && !NU.attaques.includes(q.i) && !mienne.includes(q.i));
      if (!proies.length) { yield rien('vorace', dit, 'Il ne reste aucune autre proie.'); return; }
      const r = yield cible('vorace', dit, { auto: 1, txt: 'Choisis une autre proie, pour toi seul.', de: ids(proies), ok: 'Dévorer' });
      if (tour && !appele) NU.vorace = [r[0], ...mienne]; else NU.attaques.push(r[0]);
      note(`${p.nom}, le Loup vorace, attaque aussi ${nom(r[0])}.`, p.i);
    },
    * devin(p, dit) {
      const de = autres(p).filter(q => !q.loup);
      if (!de.length) { yield rien('devin', dit, 'Tu connais déjà tout le monde.'); return; }
      const r = yield cible('devin', dit, { txt: 'Quelle carte veux-tu voir ?', de: ids(de), ok: 'Voir sa carte' });
      const q = J[r[0]];
      note(`${p.nom}, le Loup devin, découvre la carte de ${q.nom} : ${ROLES[q.role].nom}.`, p.i);
      yield S('info', { role: 'devin', titre: q.nom, voit: q.role, txt: nomRole(q.role) });
    },
    * solitaire(p, dit) {
      const freres = autres(p).filter(q => q.loup);
      if (!freres.length) { yield rien('solitaire', dit, 'Tu es le dernier loup.'); return; }
      if (NU.chiens) { yield rien('solitaire', dit, 'Les chiens montent la garde.'); return; }
      const r = yield cible('solitaire', dit, { txt: 'Dévorer un autre loup ?', de: ids(freres), ...(V().some(q => !q.loup) ? { min: 0, sans: 'Épargner la meute' } : { min: 1 }), ok: 'Dévorer' });   // plus de proie : il doit frapper, sinon la partie ne finit jamais
      if (r.length) { NU.seule = r[0]; note(`${p.nom}, le Loup solitaire, attaque ${nom(r[0])}.`, p.i); }
    },
    * assassin(p, dit) {
      if (p.infecte) { yield rien('assassin', dit, 'Tu es contaminé : tu joues avec les loups, et tu ne tues plus seul.'); return; }
      const r = yield cible('assassin', dit, { auto: 1, txt: 'Qui va disparaître cette nuit ?', de: ids(autres(p)), ok: 'Éliminer' });
      NU.assassine = r[0]; note(`${p.nom}, l'Assassin, frappe chez ${nom(r[0])}.`, p.i);
    },

    // --- Potions, accusations, mélodies ---
    * vie(p, dit, e) {   // potion de vie
      const victimes = [...new Set(NU.attaques)].filter(i => i !== NU.contamine);
      if (!victimes.length) { yield S('info', { role: 'sorciere', dit, titre: 'Potion de vie', txt: 'Personne n’est à sauver cette nuit.' }); return; }
      const r = yield S('choix', {
        role: 'sorciere', dit, titre: 'Potion de vie', txt: `Cette nuit, les loups ont attaqué ${victimes.map(i => (i === p.i ? 'ta maison' : nom(i))).join(' et ')}.`,
        choix: [{ v: 'non', l: 'Ne sauver personne' }, ...victimes.map(i => ({ v: String(i), l: i === p.i ? 'Me sauver' : `Sauver ${nom(i)}` }))],
      });
      if (r !== 'non') { NU.sauve = +r; NU.sauveurs.set(+r, p.i); e.vie = 0; note(`${p.nom}, la Sorcière, sauve ${NU.sauve === p.i ? 'sa propre vie' : nom(NU.sauve)}.`, p.i); }
    },
    * mort(p, dit, e) {   // potion de mort
      const r = yield S('cible', { role: 'sorciere', dit, titre: 'Potion de mort', txt: 'Veux-tu empoisonner quelqu’un ? Tu n’as qu’une potion.', de: ids(autres(p)), min: 0, max: 1, sans: 'Garder la potion', ok: 'Empoisonner' });
      if (r.length) { NU.poison = r[0]; e.mort = 0; note(`${p.nom}, la Sorcière, empoisonne ${nom(r[0])}.`, p.i); }
    },
    * sorciere(p, dit, e) {   // appels : une potion après l'autre
      if (!e.vie && !e.mort) { yield rien('sorciere', dit, 'Tu n’as plus de potion.'); return; }
      if (e.vie) { yield* agir.vie(p, dit, e); dit = null; if (NU.sauve !== null) return; }   // une seule potion par nuit
      if (e.mort) yield* agir.mort(p, dit, e);
    },
    // Tour : une seule décision, après les loups. Elle sauve, elle empoisonne, ou elle ne fait rien.
    * potions(p, dit, e) {
      const aveugle = opts.sorciere === 'aveugle', E = NU.egalite, hesitent = !aveugle && !NU.arrete && E;
      const victimes = aveugle || hesitent ? [] : [...new Set(NU.attaques)].filter(i => i !== NU.contamine), chez = i => (i === p.i ? 'ta maison' : nom(i));
      const txt = !e.vie ? 'Il te reste la potion de mort.' : aveugle ? 'Tu ne sais pas qui les loups attaquent cette nuit.' : hesitent ? `Les loups hésitent entre ${E.entre.map(chez).join(' et ')}.` : victimes.length ? `Cette nuit, les loups ont attaqué ${victimes.map(chez).join(' et ')}.` : 'Personne n’est à sauver cette nuit.';
      const murmures = aveugle ? [] : compterVoix(NU.rumeur).slice(0, 3);
      const r = yield S('choix', { role: 'sorciere', dit, titre: 'La Sorcière', txt, ...(murmures.length ? { note: `Les soupçons de la nuit : ${murmures.map(x => `${nom(x.i)} (${x.v})`).join(', ')}.` } : {}), choix: [
        { v: 'non', l: 'Ne rien faire' },
        ...(e.vie ? victimes.map(i => ({ v: 'vie' + i, l: i === p.i ? 'Me sauver' : `Sauver ${nom(i)}` })) : []),
        ...(e.vie && (aveugle || hesitent) ? [{ v: 'benir', l: 'Sauver la victime' }] : []),
        ...(e.mort ? [{ v: 'mort', l: 'Empoisonner quelqu’un' }] : []),
      ] });
      if (r === 'benir') NU.benie = p.i;
      else if (r === 'mort') {
        const c = yield S('cible', { role: 'sorciere', auto: 1, titre: 'Potion de mort', txt: 'Qui veux-tu empoisonner ?', de: ids(autres(p)), min: 0, max: 1, sans: 'Garder la potion', ok: 'Empoisonner' });
        if (c.length) { NU.poison = c[0]; e.mort = 0; note(`${p.nom}, la Sorcière, empoisonne ${nom(c[0])}.`, p.i); }
      } else if (r !== 'non') { NU.sauve = +r.slice(3); NU.sauveurs.set(NU.sauve, p.i); e.vie = 0; note(`${p.nom}, la Sorcière, sauve ${NU.sauve === p.i ? 'sa propre vie' : nom(NU.sauve)}.`, p.i); }
    },
    * exorciste(p, dit, e) {
      if (!(yield* uneFois('exorciste', p, dit, e, 'Jeter l’eau bénite cette nuit ? Si tu te trompes, tu meurs.', 'Jeter l’eau bénite', 'Tu as déjà jeté l’eau bénite.'))) return;
      const r = yield cible('exorciste', null, { txt: 'Sur qui jettes-tu l’eau bénite ?', de: ids(autres(p)), ok: 'Jeter l’eau bénite' });
      NU.exorcise = J[r[0]].loup ? r[0] : p.i;
      note(`${p.nom}, l'Exorciste, vise ${nom(r[0])}${NU.exorcise === p.i ? ', qui n\'est pas un loup' : ', un loup'}.`, p.i);
    },
    * corbeau(p, dit) {
      const r = yield cible('corbeau', dit, { txt: 'Qui aura deux voix contre lui demain ?', de: ids(autres(p)), min: 0, sans: 'N’accuser personne', ok: 'Accuser' });
      if (r.length) { G.marques.push(r[0]); note(`${p.nom} accuse ${nom(r[0])}.`, p.i); }
    },
    * flute(p, dit) {
      if (p.infecte) { yield rien('flute', dit, 'Tu es contaminé : tu joues avec les loups, ta flûte ne charme plus.'); return; }
      const de = autres(p).filter(q => !q.charme);
      if (!de.length) { yield rien('flute', dit, 'Tout le monde est déjà sous le charme.'); return; }
      const q = Math.min(2, de.length);
      const r = yield cible('flute', dit, { auto: 1, txt: q > 1 ? 'Choisis deux joueurs à charmer.' : 'Choisis un joueur à charmer.', de: ids(de), min: q, max: q, ok: 'Charmer' });
      r.forEach(i => { J[i].charme = true; prevenir(J[i], { role: 'flute', titre: 'Une mélodie dans la nuit', txt: 'La flûte a chanté pour toi. Te voilà sous son charme.' }); }); NU.charmes = r;
      note(`${p.nom}, le Joueur de flûte, charme ${r.map(nom).join(' et ')}.`, p.i);
    },
    // Première nuit : personne ne sait encore rien, inutile de soupçonner quelqu'un.
    * repos(p) { yield S('info', { calme: 1, titre: 'Rien à faire cette nuit', txt: `${enAttente(p)}${p.role === 'chasseur' || p.role === 'sorciere' ? '' : 'Ta carte ne sert pas cette nuit. '}Dors, demain tu devras convaincre.` }); },
    // Dès la deuxième nuit, tout le monde a un nom à toucher : les gestes et la durée sont les mêmes pour tous.
    * soupcon(p) {
      const r = yield S('cible', { intuition: 1, auto: 1, titre: p.loup ? 'Ton instinct' : 'Ton intuition', txt: p.loup ? 'Qui est le plus dangereux pour la meute ? Note-le pour demain.' : `${enAttente(p)}Qui soupçonnes-tu ?${opts.rumeur ? ' Au matin, le narrateur dira le nom le plus cité.' : ' Personne ne le saura avant la fin.'}`, de: ids(autres(p)), min: 1, max: 1, ok: 'Garder pour moi' });
      if (!p.loup) { p.soupcons.push([r[0], J[r[0]].loup ? 1 : 0]); NU.rumeur.push([p.i, r]); }
    },
  };
  // Une carte qui ne sert pas maintenant dit quand elle servira.
  const enAttente = p => (G.honte && ROLES[p.role].pv ? '' : p.role === 'sorciere' && opts.sorciere === 'voit' && (p.etat.vie || p.etat.mort) && !G.hurle ? 'Tes potions t’attendent au second tour, après les loups. ' : p.role === 'chasseur' ? 'Ton fusil ne servira que si tu meurs. ' : '');
  function voler(p, i) {
    const c = centre[i];
    note(`${p.nom} vole la carte « ${ROLES[c].nom} ».`, p.i);
    centre[i] = 'voleur'; p.role = c; p.loup = !!ROLES[c].loup; p.etat = etatNeuf(c);
  }

  // ---------- La nuit ----------
  function* nuit() {
    G.n++; G.moment = 'nuit'; G.avantVote = false; G.punis = []; G.marques = []; G.brule = null; G.vision = null; G.question = null; G.evenement = null;
    G.hurle = !!G.hurleDemain; G.hurleDemain = false;
    const chiens = G.chiens, lune = G.lune; G.chiens = false; G.lune = false;
    Object.assign(NU, {
      barricade: false, abris: new Set(), sauve: null, poison: null, contamine: null, morsure: null, vorace: null, feu: null, exorcise: null, curieuse: null, attaques: [], voix: [], seule: null, assassine: null, couple: null, charmes: null, benie: null, prevenu: null, rumeur: [], egalite: null, arrete: false, sauveurs: new Map(),
      chiens, lune, affames: !chiens && (lune || G.faim > 0),
    });
    if (!chiens) G.faim = 0;   // la vengeance du Louveteau attend le départ des chiens
    if (appele) yield* nuitAppelee(); else if (tour) yield* nuitEnTour(); else yield* nuitParAppels();
    const bilan = yield* solder(chiens);
    if (appele && (enJeu('enrage') || enJeu('maudit') || V().some(p => p.messages.some(m => m === MORDU)))) yield* courrier();
    G.moment = 'jour'; G.avantVote = true;
    return bilan;
  }

  // ---------- Le tour dans le noir ----------
  // Chacun garde le téléphone le même temps, et le narrateur ne dit que des prénoms.
  // Passage 0 : la distribution des cartes. 1 : le tour de la nuit. 2 : le second tour, plus court.
  const duree = passage => (passage === 2 ? Math.max(8, Math.round(opts.temps * 0.7)) : passage === 1 ? opts.temps : Math.max(10, opts.temps) + (compo.voleur || compo.chienloup ? 5 : 0));
  // Les contes : une phrase par joueur, qui continuent d'une nuit à l'autre.
  const recit = !tour || !opts.contes ? [] : (cfg.contes && cfg.contes.length ? cfg.contes : melanger(CONTES.map((_, i) => i).filter(i => !CONTES[i].fete), hasard((cfg.graine ^ 0x51ED270B) >>> 0))).flatMap(c => CONTES[c].l.map((_, k) => idConte(c, k)));
  const debit = opts.temps >= 30 ? 3 : opts.temps >= 15 ? 2 : 1; let phrase = 0;   // assez de phrases pour suivre l'histoire, assez peu pour finir à temps
  const MORDU = { role: 'loup', titre: 'Tu as été mordu', txt: 'Tu joues maintenant avec les loups. Tu gardes ta carte, mais ton camp a changé.' };

  function* nuitEnTour() {
    const premiere = G.n === 1;
    const longue = premiere || opts.consignes === 'completes', consigne = ensemble ? (longue ? 'chacun1' : 'chacun') : chacun ? (longue ? 'chacun_tour1' : 'chacun_tour') : longue ? 'tour1' : 'tour';
    yield S('voix', { nuitTombe: 1, dit: [premiere ? 'nuit1' : 'nuit', ...ditFete('nuit'), { p: 300 }, consigne], titre: premiere ? 'Première nuit' : `Nuit ${G.n}`, txt: chacun ? 'Fermez les yeux. Votre téléphone vibrera quand ce sera à vous.' : 'Fermez les yeux. Attendez votre prénom.' });
    if (ensemble) return yield* nuitEnsemble(premiere);
    const table = V(), depart = table.indexOf(auSort(table.filter(p => p.i !== G.premier))), ordre = [...table.slice(depart), ...table.slice(0, depart)];   // jamais deux nuits de suite le même premier joueur
    G.premier = ordre[0].i;
    const faireLeTour = function* (n) {
      if (!chacun) { for (let k = 0; k < ordre.length; k++) yield* enMain(ordre[k], n, k, ordre[k + 1]); return; }
      const meute = n === 1 ? ordre.filter(p => p.loup) : []; let faite = false;   // un téléphone à la fois, mais la meute se réveille ensemble
      for (const p of ordre) { if (!meute.includes(p)) yield* vague([p], n); else if (!faite) { faite = true; yield* vague(meute, n); } }
    };
    yield* faireLeTour(1);
    if (premiere) oublis();
    NU.egalite = desaccord();
    if (!NU.egalite || chacun) arreterProies();

    // Second tour, plus court : les loups se départagent, puis la Sorcière apprend qui est attaqué, et les amoureux se découvrent. Les autres lisent « rien de nouveau ».
    if (secondUtile(premiere) || !NU.arrete) {
      yield S('voix', { relais: 1, titre: 'Second tour', txt: chacun ? 'Votre téléphone va vibrer encore une fois.' : 'Lisez votre message, puis attendez le prénom suivant.', dit: [chacun ? 'chacun2' : 'tour2'] });
      yield* faireLeTour(2);
    }
    if (!NU.arrete) arreterProies();
    benir();
    yield S('voix', { relais: 1, repos: 1, titre: chacun ? 'Fermez les yeux' : 'Repose le téléphone', txt: chacun ? 'La nuit s’achève.' : 'Au centre de la table. Puis referme les yeux.', dit: [chacun ? 'chacun_fin' : 'tour_fin'] });
  }
  const secondUtile = premiere => (enJeu('sorciere') && opts.sorciere === 'voit') || (premiere && compo.cupidon);

  // Chacun son téléphone, tous en même temps : une vague d'écrans, puis une seconde pour la Sorcière, qui sait alors qui est attaqué.
  function* nuitEnsemble(premiere) {
    yield* vague(V(), 1);
    if (premiere) oublis();
    NU.egalite = desaccord();
    arreterProies();
    if (secondUtile(premiere)) {
      yield S('voix', { relais: 1, titre: 'La nuit continue', txt: 'Gardez les yeux fermés. Votre téléphone va vibrer encore une fois.', dit: ['chacun2'] });
      yield* vague(V(), 2);
    }
    benir();
    yield S('voix', { relais: 1, repos: 1, titre: 'Fermez les yeux', txt: 'La nuit s’achève.', dit: ['chacun_fin'] });
  }
  const calme = () => S('info', { calme: 1, titre: 'Rien de nouveau', txt: auSort(CALMES) });
  // Première nuit : ceux qui devaient choisir et n'ont pas eu le temps. Le hasard décide.
  function oublis(r) {
    {
      for (const p of V()) {
        if ((!r || r === 'enfant') && p.role === 'enfant' && p.etat.modele === null) { p.etat.modele = auSort(autres(p)).i; note(`${p.nom}, l'Enfant sauvage, prend ${nom(p.etat.modele)} pour modèle.`, p.i); prevenir(p, { role: 'enfant', titre: nom(p.etat.modele), txt: 'Le temps a manqué : le hasard a choisi ton modèle.' }); }
        if ((!r || r === 'heritier') && p.role === 'heritier' && p.etat.choix === null) { p.etat.choix = auSort(autres(p)).i; note(`${p.nom}, l'Héritier, choisit ${nom(p.etat.choix)}.`, p.i); prevenir(p, { role: 'heritier', titre: nom(p.etat.choix), txt: 'Le temps a manqué : le hasard a choisi pour toi. Tu hériteras de ce joueur.' }); }
      }
      if ((!r || r === 'cupidon') && tient('cupidon').length && !NU.couple) { const d = melanger(ids(V()), alea); unir(d[0], d[1]); }
    }
  }

  // Les loups votent chacun leur tour. La proie la plus proposée est attaquée.
  const compterVoix = voix => { const t = new Map(); voix.forEach(([, r], k) => r.forEach(i => t.set(i, { i, v: (t.get(i) ? t.get(i).v : 0) + 1, k }))); return [...t.values()].sort((a, b) => b.v - a.v || b.k - a.k); };
  // Égalité : ceux qui sont sûrs d'être attaqués, ceux entre qui il faut choisir, et le nombre de places.
  function desaccord() {
    const l = compterVoix(NU.voix), q = NU.affames ? 2 : 1, meute = V().filter(p => p.loup).length;
    if (meute < 2 || l.length <= q || l[q - 1].v !== l[q].v) return null;
    const bord = l[q].v, surs = l.filter(x => x.v > bord).map(x => x.i);
    return { surs, entre: l.filter(x => x.v === bord).map(x => x.i).sort((a, b) => a - b), places: q - surs.length, voix: [], restent: meute };
  }
  function arreterProies() {
    const E = NU.egalite; NU.arrete = true;
    // Personne n'a tranché : la dernière proposition l'emporte. Si la meute était réveillée ensemble, le hasard choisit entre ses propositions.
    const encore = !E ? [] : chacun ? melanger(E.entre.slice(), alea) : [...compterVoix(E.voix), ...compterVoix(NU.voix).filter(x => E.entre.includes(x.i))].map(x => x.i);
    NU.attaques = E ? [...E.surs, ...[...new Set(encore)].slice(0, E.places)] : compterVoix(NU.voix).slice(0, NU.affames ? 2 : 1).map(x => x.i);
    if (NU.attaques.length) note(`Les loups attaquent ${NU.attaques.map(nom).join(' et ')}.`);
    if (NU.morsure !== null) {
      if (NU.attaques.length) { NU.contamine = NU.attaques[0]; note(`${nom(NU.morsure)}, le Loup enragé, mord ${nom(NU.contamine)}.`, NU.morsure); }
      else J[NU.morsure].etat.pris = 0;   // aucune proie : la morsure n'est pas perdue
    }
    if (NU.vorace) { const x = NU.vorace.find(i => !NU.attaques.includes(i)); if (x !== undefined) NU.attaques.push(x); }
    if (NU.contamine !== null && !NU.barricade && !NU.abris.has(NU.contamine) && NU.feu !== NU.contamine) { NU.prevenu = NU.contamine; prevenir(J[NU.contamine], MORDU); }
  }
  // La Sorcière a protégé la victime sans savoir qui c'était : on le découvre quand la nuit est finie.
  function benir() {
    if (NU.benie === null) return;
    const v = NU.attaques.find(i => i !== NU.contamine);
    if (v !== undefined) { NU.sauve = v; NU.sauveurs.set(v, NU.benie); J[NU.benie].etat.vie = 0; note(`${nom(NU.benie)}, la Sorcière, sauve ${v === NU.benie ? 'sa propre vie' : nom(v)}, sans le savoir.`, NU.benie); }
  }

  // Le téléphone est dans la main de p. Le temps est compté par l'écran : à la fin, il répond « temps » et le passage s'arrête là.
  // Sur les scènes « auto », un nom déjà touché compte quand même : c'est l'écran qui l'envoie à la place de « temps ».
  function* enMain(p, passage, k, suivant) {
    yield S('passe', { p: p.i, secs: duree(passage), passage, premier: !k, conte: passage === 1 && recit.length ? Array.from({ length: debit }, () => recit[phrase++ % recit.length]) : null, dit: passage ? [...(k ? [] : ['passe1']), N(p.i)] : ['a_toi', N(p.i)] });
    yield* passageDe(p, passage);
    yield S('rendre', { main: p.i, secs: duree(passage), passage, vers: suivant ? suivant.i : null });
  }
  // Tout ce que p fait pendant son temps. « temps » arrête tout de suite.
  function* passageDe(p, passage, faire) {
    let choisi = false, derniere = null;
    const relais = function* (g) {
      let s = g.next();
      while (!s.done) {
        derniere = s.value.k; if (derniere === 'cible') choisi = true;
        const r = yield { ...s.value, main: p.i, secs: duree(passage), passage };
        if (r === 'temps') { g.return(); return false; }
        s = g.next(r);
      }
      return true;
    };
    const avant = p.etat, etat = JSON.stringify(p.etat), role = p.role; p.entame = false;
    const fini = yield* relais((faire || [decouverte, premierPassage, secondPassage][passage])(p));
    if (!fini && derniere === 'cible' && p.role === role && p.etat === avant && !p.entame) p.etat = JSON.parse(etat);   // pouvoir annoncé mais pas utilisé : il n'est pas perdu
    if (!faire && fini && !choisi && passage === 1) { if (G.n > 1) yield* relais(agir.soupcon(p)); else if (derniere === null) yield* relais(agir.repos(p)); }
  }
  // Chacun son téléphone : plusieurs joueurs jouent en même temps. Chaque réponse { j, id, r } fait avancer un seul joueur.
  // { temps: { joueur: noms déjà touchés } } arrête tout le monde.
  function* vague(joueurs, passage, o = {}) {
    const fils = new Map(), n = ++G.scene, avancer = (i, f, e) => { if (e.done) fils.delete(i); else fils.set(i, { ...f, s: { ...e.value, id: ++G.scene } }); };
    for (const p of joueurs) { const g = passageDe(p, passage, o.faire); avancer(p.i, { g }, g.next()); }
    const appel = o.dit ? { dit: o.dit, role: o.role } : {};
    if (!fils.size && o.dit) { yield S('vague', { vague: n, qui: ids(joueurs), scenes: {}, passage, secs: 4 + Math.floor(alea() * 5), vide: 1, ...appel }); return; }   // plus personne ne porte cette carte, et la table ne doit pas le savoir
    const conte = !o.faire && passage === 1 && recit.length ? Array.from({ length: Math.max(1, Math.round(duree(1) / 7)) }, () => recit[phrase++ % recit.length]) : null;
    while (fils.size) {
      const scenes = {};
      for (const [i, f] of fils) {   // chaque loup voit en direct ce que les autres ont décidé
        scenes[i] = f.s.commun ? { ...f.s, propositions: NU.voix.map(([w, l]) => [w, l.slice()]) } : f.s;
      }
      const x = yield S('vague', { vague: n, qui: ids(joueurs), scenes, passage, secs: o.libre ? null : o.secs || duree(passage), conte, ...appel });
      if (x === 'temps' || x.temps) {
        for (const [i, f] of [...fils]) { const t = x.temps && x.temps[i]; let e = f.s.auto && t ? f.g.next(t) : f.g.next('temps'); if (!e.done) e = f.g.next('temps'); }
        return;
      }
      const f = fils.get(x.j); if (f && f.s.id === x.id) avancer(x.j, f, f.g.next(x.r));
    }
  }
  function* lireMessages(p) { let n = 0; while (p.messages.length) { yield S('info', { secret: 1, ...p.messages.shift() }); n++; } return n; }
  // Le Voleur et le Chien-loup choisissent dès la distribution : la nuit, tout le monde sait déjà qui est qui.
  function* decouverte(p) {
    yield S('carte', { p: p.i, encore: false, ...fiche(p) });
    if (p.role === 'voleur') { yield* agir.voleur(p, null); if (p.role !== 'voleur') yield S('carte', { p: p.i, encore: true, ...fiche(p) }); }
    if (p.role === 'chienloup') yield* agir.chienloup(p, null);
  }
  function* premierPassage(p) {
    yield* lireMessages(p);
    if (p.loup) yield* agir.proie(p, null);
    const r = p.role, f = agir[r];
    if (!f || ['loup', 'voleur', 'chienloup'].includes(r) || (G.honte && ROLES[r].pv)) return;
    if (PREMIERE_NUIT.has(r) && G.n > 1) return;
    if ((r === 'medium' && J.every(q => q.vivant)) || (r === 'solitaire' && G.n % 2) || (r === 'assassin' && G.n === 1) || (r === 'vorace' && G.loupMort)) return;
    if (G.hurle && ROLES[r].pv) { oublierHier(p); yield rien(r, null, 'La Louve a hurlé : ton pouvoir ne répond pas cette nuit.'); return; }
    if (r === 'sorciere') { if (opts.sorciere === 'aveugle') yield* agir.potions(p, null, p.etat); return; }
    yield* f(p, null, p.etat);
  }
  function* secondPassage(p) {
    let vu = yield* lireMessages(p);
    if (p.loup && NU.egalite && !NU.arrete) {
      try { yield* agir.departage(p); } finally { if (!NU.egalite.restent) arreterProies(); }   // le dernier loup vient de passer : la Sorcière peut savoir
      vu++;
    }
    if (p.role === 'sorciere' && (p.etat.vie || p.etat.mort) && !G.honte && !G.hurle && opts.sorciere === 'voit') { yield* agir.potions(p, null, p.etat); vu++; }
    if (!vu) yield calme();
  }

  // Chacun son téléphone, comme au vrai jeu : le narrateur appelle chaque rôle à voix haute, et le téléphone de celui qui le porte vibre.
  // Ceux qui jouent ensemble ouvrent les yeux, se voient et se concertent. Une carte morte que la table croit en vie est appelée dans le vide.
  function* nuitAppelee() {
    const premiere = G.n === 1;
    yield S('voix', { nuitTombe: 1, dit: [premiere ? 'nuit1' : 'nuit', ...ditFete('nuit'), ...(premiere ? [{ p: 300 }, 'appele1'] : [])], titre: premiere ? 'Première nuit' : `Nuit ${G.n}`, txt: 'Fermez les yeux. Votre téléphone vibre quand votre rôle est appelé.' });
    const appeler = function* (role, qui, faire, { on = [`b_${role}_on`], off = `b_${role}_off`, secs } = {}) {
      yield* vague(qui, 1, { faire, role, secs, dit: on });
      yield S('voix', { relais: 1, dort: 1, titre: 'Le village dort', txt: 'Fermez les yeux.', dit: [off] });
    };
    const role = function* (r, f, o) {   // les mêmes conditions que pour les appels autour d'un seul téléphone
      if (!appelable(r)) return; const h = tient(r);
      if (h.length ? G.epuise[r] && h.every(p => p.etat.pris) : publique(r) || G.epuise[r]) return;
      yield* appeler(r, h, function* (p) {
        yield* lireMessages(p);
        if (G.hurle && ROLES[r].pv) { oublierHier(p); yield rien(r, null, 'La Louve a hurlé : ton pouvoir ne répond pas cette nuit.'); } else yield* (f || agir[r])(p, null, p.etat);
      }, o);
    };
    if (G.deuil && compo.heritier) { const qui = V().filter(p => p.messages.some(m => m.heritage)); if (qui.length || !publique('heritier')) yield* appeler('heritier', qui, lireMessages); }
    G.deuil = false;
    yield* role('louve');
    if (premiere) {
      yield* role('heritier'); oublis('heritier');
      yield* role('cupidon'); oublis('cupidon');
      if (appelable('cupidon')) yield* appeler('amour', (NU.couple || []).map(i => J[i]), lireMessages, { off: 'amour_off', secs: 10 });
      yield* role('enfant'); oublis('enfant');
      for (const r of ['soeur', 'frere']) if (compo[r]) yield* appeler(r, tient(r), p => agir[r](p, null), { on: [r + '_on1'], off: r + '_off', secs: 8 });
      for (const r of ['traitre', 'mercenaire']) yield* role(r);
    }
    for (const r of ['aubergiste', 'sonneur', 'juge', 'dictateur', 'garde', 'institutrice']) yield* role(r);
    if (J.some(p => !p.vivant)) yield* role('medium');
    for (const r of ['protecteur', 'comedien', 'pyromane', 'voyante', 'medecin', 'detective', 'confesseur', 'renard', 'fouine', 'rebouteux']) yield* role(r);

    // La meute : les loups ouvrent les yeux ensemble, et s'entendent par gestes.
    if (meutePossible()) {
      const meute = V().filter(p => p.loup), on = ['b_loup_on'];
      if (NU.affames && (NU.lune || opts.revele === 'role')) on.push({ p: 300 }, NU.lune ? 'loup_lune' : 'loup_faim');
      if (enJeu('petite')) on.push({ p: 400 }, 'petite_on');
      yield* appeler('loup', meute, function* (p) { yield* lireMessages(p); yield* agir.proie(p, null); }, { on, secs: meute.length > 1 ? Math.max(30, duree(1)) : 0 });
      NU.egalite = desaccord();
    }
    arreterProies();
    if (meutePossible() && enJeu('boulanger')) yield* appeler('boulanger', tient('boulanger'), function* () { yield S('info', { role: 'boulanger', titre: 'L’heure du pain', txt: 'Garde les yeux ouverts un instant, et regarde qui vient de bouger.' }); }, { off: 'boulanger_off', secs: 5 });
    yield* role('enrage');
    if (!G.loupMortPublic) yield* role('vorace');
    yield* role('devin');
    if (G.n % 2 === 0) yield* role('solitaire');
    if (G.n > 1) yield* role('assassin');
    yield* role('sorciere', function* (p, d, e) { if (e.vie || e.mort) yield* agir.potions(p, null, e); else yield rien('sorciere', null, 'Tu n’as plus de potion.'); });
    for (const r of ['exorciste', 'corbeau', 'flute']) yield* role(r);
    if (enJeu('flute')) yield* appeler('charme', (NU.charmes || []).map(i => J[i]), lireMessages, { secs: 8 });
    yield* role('veilleur');
    benir();
  }
  // Une morsure change de camp : tout le monde regarde son écran, et un seul y lit quelque chose.
  function* courrier() {
    yield* vague(V(), 2, { faire: function* (p) { if (!(yield* lireMessages(p))) yield calme(); }, dit: ['b_courrier_on'], secs: 8 });
    yield S('voix', { relais: 1, dort: 1, titre: 'Fermez les yeux', txt: 'La nuit s’achève.', dit: ['b_courrier_off'] });
  }

  // Les appels : le narrateur réveille chaque rôle, et celui qui est appelé prend le téléphone au centre de la table.
  function* nuitParAppels() {
    const premiere = G.n === 1, jouer = r => (p, dit) => agir[r](p, dit, p.etat);
    yield S('voix', { nuitTombe: 1, dit: [premiere ? 'nuit1' : 'nuit', ...ditFete('nuit')], titre: premiere ? 'Première nuit' : `Nuit ${G.n}`, txt: 'Fermez les yeux.' });
    // Une carte héritée est remise en secret à son nouveau propriétaire.
    const recus = G.heritages.splice(0).filter(i => J[i].vivant);
    for (const i of recus) {
      yield S('info', { secret: 1, qui: [i], dit: opts.mj ? ['heritage'] : [{ s: J[i].surnom }, 'heritage'], ...messageHeritage(J[i]) });
      yield S('dodo', { dit: ['heritage_off'] });
    }
    if (!recus.length && G.deuil && compo.heritier && !publique('heritier')) {   // leurre : la table ne doit pas savoir si l'Héritier a hérité
      yield S('leurre', { secret: 1, qui: [], titre: 'L’héritage', dit: opts.mj ? ['heritage'] : [{ s: nomLeurre() }, 'heritage'] });
      yield S('dodo', { dit: ['heritage_off'] });
    }
    G.deuil = false;

    if (premiere) yield* reveil('voleur', jouer('voleur'));
    yield* reveil('louve', jouer('louve'));
    if (premiere) {
      for (const r of ['chienloup', 'heritier', 'cupidon']) yield* reveil(r, jouer(r));
      if (appelable('cupidon')) {
        const a = NU.couple ? NU.couple.map(i => J[i].surnom) : [nomLeurre(), nomLeurre()];
        yield S('leurre', { secret: 1, qui: NU.couple ? NU.couple.slice() : [], titre: 'Les amoureux', dit: [...(opts.mj ? [] : [{ s: a[0] }, { s: a[1] }]), 'amour', { p: 500 }, 'du_amour'], ms: 6000 });
        yield S('dodo', { dit: ['amour_off'] });
      }
      yield* reveil('enfant', jouer('enfant'));
      for (const r of ['soeur', 'frere']) {
        if (!compo[r]) continue;
        yield S('leurre', { role: r, qui: ids(tient(r)), dit: [r + '_on1'], ms: 5000 });
        yield S('dodo', { role: r, dit: [r + '_off'] });
      }
      for (const r of ['traitre', 'mercenaire']) yield* reveil(r, jouer(r));
    }
    for (const r of ['aubergiste', 'sonneur', 'juge', 'dictateur', 'garde', 'institutrice']) yield* reveil(r, jouer(r));
    if (J.some(p => !p.vivant)) yield* reveil('medium', jouer('medium'));
    for (const r of ['protecteur', 'comedien', 'pyromane', 'voyante', 'medecin', 'detective', 'confesseur', 'renard', 'fouine', 'rebouteux']) yield* reveil(r, jouer(r));

    // La meute se réveille ensemble
    if (meutePossible()) {
      const meute = V().filter(p => p.loup), proies = V().filter(p => !p.loup), dit = [appel('loup')];
      if (NU.affames && (NU.lune || opts.revele === 'role')) dit.push({ p: 300 }, NU.lune ? 'loup_lune' : 'loup_faim');   // cartes cachées : seul l'écran le dit à la meute
      if (enJeu('petite')) dit.push({ p: 400 }, 'petite_on');
      const guette = enJeu('petite') ? ids(tient('petite')) : [];
      if (!meute.length) yield S('leurre', { role: 'loup', qui: [], dit });
      else if (NU.chiens) yield S('info', { role: 'loup', qui: ids(meute), dit, titre: 'Les chiens montent la garde', txt: 'Vous ne pouvez dévorer personne cette nuit.' });
      else if (!proies.length) yield S('info', { role: 'loup', qui: ids(meute), dit, titre: 'Plus aucune proie', txt: 'Il ne reste que des loups.' });
      else {
        const q = Math.min(NU.affames ? 2 : 1, proies.length);
        const r = yield S('cible', { role: 'loup', dit, titre: meute.length > 1 ? 'La meute' : 'Le loup', txt: q > 1 ? 'Deux proies cette nuit.' : meute.length > 1 ? 'Choisissez votre proie ensemble.' : 'Choisis ta proie.', de: ids(proies), min: q, max: q, ok: 'Dévorer', meute: ids(meute), qui: ids(meute), guette });
        NU.attaques.push(...r); note(`Les loups attaquent ${r.map(nom).join(' et ')}.`);
      }
      yield S('dodo', { role: 'loup', dit: ['loup_off'] });
      if (enJeu('boulanger')) { yield S('leurre', { role: 'boulanger', qui: ids(tient('boulanger')), dit: [appel('boulanger')], ms: 2500 }); yield S('dodo', { role: 'boulanger', dit: ['boulanger_off'] }); }
    }
    yield* reveil('enrage', jouer('enrage'));
    if (!G.loupMortPublic) yield* reveil('vorace', jouer('vorace'));
    yield* reveil('devin', jouer('devin'));
    if (G.n % 2 === 0) yield* reveil('solitaire', jouer('solitaire'));
    if (G.n > 1) yield* reveil('assassin', jouer('assassin'));
    for (const r of ['sorciere', 'exorciste', 'corbeau', 'flute']) yield* reveil(r, jouer(r));
    if (enJeu('flute')) {
      const s = NU.charmes ? NU.charmes.map(i => J[i].surnom) : [nomLeurre(), nomLeurre()];
      yield S('leurre', { secret: 1, qui: NU.charmes || [], titre: 'La mélodie', dit: opts.mj ? ['charme'] : s.flatMap(x => [{ s: x }, 'charme', { p: 350 }]), ms: 800 });
    }
    yield* reveil('veilleur', jouer('veilleur'));
  }

  // ---------- Bilan de la nuit ----------
  function* solder(chiens) {
    const morts = new Map(), nouveaux = [], bilan = { marionnette: null, incendie: null };
    const tuer = (i, cause) => { if (!morts.has(i)) morts.set(i, { p: J[i], cause }); };
    for (const i of new Set(NU.attaques)) {
      const p = J[i];
      if (NU.barricade || chiens) continue; p.st.vise++;
      if (NU.feu === i) {   // les loups trouvent la maison en flammes : le plus proche brûle
        const n = J.length;
        for (let j = 1; j < n; j++) { const q = [J[(i - j + n) % n], J[(i + j) % n]].find(x => x.vivant && x.loup); if (q) { tuer(q.i, 'feu'); break; } }
        continue;
      }
      if (NU.abris.has(i) || NU.sauve === i) { const q = NU.sauveurs.get(i); if (q !== undefined && q !== i) J[q].st.sauve++; continue; }
      if (i === NU.contamine || p.role === 'maudit') { nouveaux.push(p); continue; }
      if (p.role === 'assassin' && !p.infecte) { note(`${p.nom}, l'Assassin, échappe aux loups.`, i); continue; }
      if (!G.honte && !G.hurle) {
        if (p.role === 'ancien' && p.etat.vie) { p.etat.vie = 0; note(`${p.nom}, l'Ancien, survit à l'attaque.`, i); prevenir(p, { role: 'ancien', titre: 'Les loups sont venus', txt: 'Tu as survécu à leur attaque. La prochaine fois, tu n’auras pas cette chance.' }); continue; }
        if (p.role === 'chaperon' && tient('chasseur').length) { note(`${p.nom}, le Chaperon rouge, est à l'abri grâce au Chasseur.`, i); continue; }
        if (p.role === 'marionnettiste' && p.etat.vie) { p.etat.vie = 0; p.gestes = true; bilan.marionnette = i; note(`La marionnette de ${p.nom} meurt à sa place.`, i); continue; }
      }
      tuer(i, 'loups');
    }
    if (NU.feu !== null && ![...morts.values()].some(m => m.cause === 'feu')) { bilan.incendie = NU.feu; G.brule = NU.feu; }
    for (const p of nouveaux) { p.loup = true; p.infecte = true; note(`${p.nom} devient loup.`, p.i); if (NU.prevenu !== p.i) prevenir(p, MORDU); }
    if (NU.seule !== null && !NU.barricade && !NU.abris.has(NU.seule)) tuer(NU.seule, 'solitaire');
    if (NU.assassine !== null && !NU.barricade && !NU.abris.has(NU.assassine)) tuer(NU.assassine, 'assassin');
    if (NU.poison !== null && !NU.barricade) tuer(NU.poison, 'poison');
    if (NU.exorcise !== null) tuer(NU.exorcise, 'exorcisme');
    if (NU.curieuse !== null) tuer(NU.curieuse, 'curiosite');
    // Appels : le narrateur prévient ceux qui viennent d'être contaminés. Sinon, il parle dans le vide pour ne rien trahir.
    if (!tour && (enJeu('enrage') || enJeu('maudit') || nouveaux.length)) {
      const places = Math.max(1, nouveaux.length, (enJeu('enrage') ? 1 : 0) + (enJeu('maudit') ? 1 : 0));
      const s = melanger([...nouveaux.map(p => p.surnom), ...Array.from({ length: places - nouveaux.length }, nomLeurre)], alea);
      yield S('leurre', { secret: 1, qui: ids(nouveaux), titre: 'La morsure', dit: opts.mj ? ['morsure'] : s.flatMap(x => [{ s: x }, 'morsure', { p: 300 }]), ms: 1500 });
    }
    bilan.blesse = G.rouille !== null && G.rouilleNuit !== undefined && G.rouilleNuit < G.n ? G.rouille : null;
    if (bilan.blesse !== null) { morts.delete(bilan.blesse); G.rouille = null; G.rouilleNuit = undefined; if (!J[bilan.blesse].vivant) bilan.blesse = null; }
    bilan.morts = [...morts.values()].sort((a, b) => a.p.i - b.p.i);   // ordre de la table : rien ne trahit la cause
    return bilan;
  }

  // deFete : seulement les événements de la soirée à thème.
  function tirerEvenements(q, deFete) {
    const possibles = Object.keys(EVENEMENTS).filter(id => { const e = regleDe(id), f = EVENEMENTS[id].fete; return (deFete ? f === opts.fete : !f || f === opts.fete) && id !== G.dernierEvenement
      && (e !== 'somnambule' || (opts.revele === 'role' && enJeu('voyante')))
      && (opts.revele !== 'rien' || !['fievre', 'remords'].includes(e))
      && (e !== 'urne' || opts.vote !== 'secret') && (e !== 'brume' || (opts.vote !== 'secret' && !chacun)) && (e !== 'hate' || opts.debat !== 60); });
    return melanger(possibles, alea).slice(0, q);
  }

  // ---------- Les indices du matin ----------
  // Extrêmement flous, et jamais une preuve : de quoi lancer les accusations, sans rien trancher, même à quatre joueurs.
  function* indice(offert) {
    const A = V(), loups = A.filter(p => p.loup), n = A.length, pistes = []; if (!loups.length) return;
    const ranger = l => l.slice().sort((x, y) => x.i - y.i), citer = l => (l.length > 1 ? `${l.slice(0, -1).map(p => p.nom).join(', ')} et ${l[l.length - 1].nom}` : l[0].nom), tirer = (l, k) => melanger(l, alea).slice(0, k);
    // La meute n'était pas d'accord : trois maisons où elle a failli frapper, ou pas. Ce peut être celle d'un loup.
    const rates = [...new Set(NU.voix.flatMap(x => x[1]))].filter(i => J[i].vivant && !NU.attaques.includes(i)).map(i => J[i]);
    if (rates.length && n > 3) { const r = tirer(rates, 2), l = ranger([...r, ...tirer(A.filter(p => !r.includes(p)), 3 - r.length)]); pistes.push({ p: 3, titre: 'Les loups ont hésité', txt: `On les a entendus devant chez ${citer(l)}. Cherchaient-ils une proie, ou rentraient-ils chez eux ?`, rappel: `Les loups sont passés devant chez ${citer(l)}.`, dit: ['indice_hesite', ...enListe(ids(l)), 'indice_hesite2'] }); }
    // Des traces devant trois à cinq portes : assez de monde pour qu'un loup s'y trouve presque toujours, même par hasard. Une fois sur sept, il n'y est pas.
    const sans = k => { let q = 1; for (let i = 0; i < k; i++) q *= Math.max(0, n - loups.length - i) / (n - i); return q; }; let k = 3; while (k < 5 && sans(k) > 0.3) k++;
    if (k < n) { const w = auSort(loups), doux = A.filter(p => !p.loup), faux = alea() < 0.15 && doux.length >= k, l = ranger(faux ? tirer(doux, k) : [w, ...tirer(A.filter(p => p !== w), k - 1)]); pistes.push({ p: 3, titre: 'Des traces de pattes', txt: `Elles s’arrêtent devant chez ${citer(l)}. Un loup habite peut-être là.`, rappel: `Des traces de pattes devant chez ${citer(l)}.`, dit: ['indice_traces', ...enListe(ids(l)), 'indice_traces2'] }); }
    // Les chiens : un loup est assis quelque part autour de cette maison, à deux ou trois places, ou c'est la sienne.
    if (opts.assis) {
      const autour = q => { const l = new Set([q]); for (const pas of [1, -1]) { let x = q; for (let j = 0; j < (n > 8 ? 3 : 2); j++) { x = voisin(x.i, pas) || x; l.add(x); } } return [...l]; }, coins = A.filter(q => autour(q).some(p => p.loup));
      const q = auSort(coins); pistes.push({ p: 2, titre: 'Les chiens ont aboyé', txt: `Le bruit venait du côté de chez ${q.nom}. Un loup ne devait pas être loin.`, rappel: `Les chiens ont aboyé du côté de chez ${q.nom}.`, dit: ['indice_chiens', N(q.i), 'indice_chiens2'] });
    }
    if (!pistes.length) return;
    const x = auSort(pistes.flatMap(p => Array(p.p).fill(p)));
    if (opts.defis && !offert && !(yield* miniJeu(A))) return;
    G.rappel = x.rappel; note(`Indice du matin : ${x.rappel}`); yield S('voix', { indice: 1, titre: x.titre, txt: x.txt, dit: x.dit });
  }

  // Un mini-jeu, tout le village ensemble. S'il est réussi, l'indice est donné à voix haute. Les loups ont intérêt à le saboter.
  const roue = (jeu, l) => melanger([jeu, ...melanger(l.filter(k => k !== jeu), alea).slice(0, 7)], alea);   // huit cases au plus, dont celle qui sort
  function* miniJeu(A) {
    const humains = A.filter(p => !(cfg.robots || []).includes(p.i)), possible = k => DEFIS[k] && (DEFIS[k].forme === 'tel' ? chacun && A.length > 2 : humains.length > 2 && humains.length <= (DEFIS[k].max || 99));
    if (!G.defis || !G.defis.some(possible)) G.defis = cfg.defis ? cfg.defis.slice() : melanger(Object.keys(DEFIS), alea);
    const jeu = G.defis.find(possible); if (!jeu) return true; G.defis.splice(G.defis.indexOf(jeu), 1);
    const d = DEFIS[jeu], qui = ids(d.forme === 'tel' ? A : humains), depart = Math.floor(alea() * qui.length), ordre = [...qui.slice(depart), ...qui.slice(0, depart)], tours = d.forme === 'tours' && qui.length < 7 ? 2 : 1, groupe = d.forme === 'groupe', sur = groupe ? 1 : qui.length * tours, b = groupe ? 1 : besoin(sur);
    const o = { jeu, forme: d.forme, qui, ordre, tours, sur, besoin: b, titre: d.titre, txt: d.txt, secs: d.secs || 0, graine: Math.floor(alea() * 1e9), intro: [G.n === 1 ? 'defi' : 'defi_encore'], roue: roue(jeu, Object.keys(DEFIS).filter(possible)) }, dit = ['defi_' + jeu];
    if (jeu === 'categorie') { const t = Math.floor(alea() * THEMES.length); o.txt = `Chacun son tour, trouve ${THEMES[t]} en trois secondes. Jamais deux fois le même mot.`; dit.push({ p: 200 }, 'theme_' + t); }
    if (jeu === 'message') o.phrase = auSort(PHRASES);
    if (jeu === 'jacques') {   // de plus en plus vite, et le dernier ordre est un piège
      const vrais = melanger(Object.keys(JACQUES).filter(k => JACQUES[k]), alea), faux = melanger(Object.keys(JACQUES).filter(k => !JACQUES[k]), alea), suite = [vrais.pop(), vrais.pop(), ...melanger([vrais.pop(), vrais.pop(), vrais.pop(), faux.pop(), faux.pop()], alea), faux.pop()];
      suite.forEach((k, i) => dit.push({ p: Math.max(1000, 2300 - i * 190) }, k)); dit.push({ p: 1300 }, 'defi_jacques2');
    }
    const r = yield S('defi', { ...o, dit }); if (!r || r.passe) return true;
    const n = Math.max(0, Math.min(sur, r.n | 0)), ok = n >= b, bilan = groupe ? '' : `${n} réussite${n > 1 ? 's' : ''} sur ${sur}, il en fallait ${b}. `;
    note(`Mini-jeu « ${d.titre} » ${ok ? 'réussi' : 'raté'}${groupe ? '' : ` : ${n} sur ${sur}`}.`);
    yield S('voix', { titre: ok ? 'C’est réussi' : 'C’est raté', txt: `${bilan}${ok ? 'Voici votre indice.' : 'L’indice est perdu. À qui la faute ?'}`, defi: ok ? 'gagne' : 'perdu', dit: [ok ? 'defi_gagne' : 'defi_perdu'] });
    if (!ok) G.rappel = `Mini-jeu raté${groupe ? '' : `, ${n} sur ${sur}`}. Quelqu’un l’a saboté ?`;
    return ok;
  }

  // ---------- Le matin ----------
  function* aube({ morts, blesse, marionnette, incendie }) {
    yield S('voix', { aube: 1, dit: ['aube', ...ditFete('aube')], titre: `Jour ${G.n}`, txt: 'Ouvrez les yeux.' });
    if (incendie !== null && !morts.some(m => m.p.i === incendie)) yield S('voix', { titre: `La maison de ${nom(incendie)}`, txt: 'Elle a brûlé cette nuit. Pas de vote aujourd’hui pour ce joueur.', dit: ['incendie', N(incendie), 'incendie2'] });
    if (marionnette !== null && J[marionnette].vivant && !morts.some(m => m.p.i === marionnette)) yield S('voix', { titre: nom(marionnette), voit: 'marionnettiste', txt: 'Sa marionnette est morte à sa place. Ce joueur ne parle plus que par gestes.', dit: ['marionnette', N(marionnette)] });
    if (!morts.length && blesse === null) { yield S('voix', { titre: 'Personne n’est mort', txt: 'La nuit n’a fait aucune victime.', dit: ['rien'] }); note('Personne ne meurt cette nuit.'); }
    if (morts.length) yield* trepas(morts, (cause, k) => [cause === 'feu' ? 'feu' : k ? 'mort2' : 'mort1']);
    if (blesse !== null && J[blesse].vivant) yield* trepas([{ p: J[blesse], cause: 'rouille' }], () => ['rouille']);
    if (G.rouille !== null && G.rouilleNuit === undefined) G.rouilleNuit = G.n;
    if (yield* verdict()) return true;
    yield* succession();
    G.rappel = null;
    if (opts.indices === 'toujours' || (opts.indices === 'premier' && G.n === 1)) yield* indice();
    if (opts.rumeur && NU.rumeur.length > 1) {   // un seul soupçon ne fait pas une rumeur
      const l = compterVoix(NU.rumeur).filter(x => J[x.i].vivant), q = l.length ? J[auSort(l.filter(x => x.v === l[0].v)).i] : null;
      if (q) { note(`La rumeur accuse ${q.nom}.`, q.i); if (!G.rappel) G.rappel = `La rumeur accuse ${q.nom}.`; yield S('voix', { rumeur: 1, titre: q.nom, txt: 'C’est le nom que le village a le plus murmuré cette nuit.', dit: ['rumeur', N(q.i)] }); }
    }
    if (G.question !== null) {
      const l = V().filter(p => p.loup), oui = {
        nombre: () => l.length >= 2,
        voisins: () => l.some(p => { const q = voisin(p.i, 1); return q && q.loup; }),
        voyante: () => tient('voyante').length > 0,
        capitaine: () => G.capitaine !== null && [voisin(G.capitaine, 1), voisin(G.capitaine, -1)].some(q => q && q.loup),
        condamne: () => !J[G.condamne].loup && !ROLES[J[G.condamne].role].loup,
        seul: () => V().some(p => ['flute', 'assassin', 'solitaire', 'sectaire'].includes(camp(p))),
      }[G.question]();
      note(`Les morts répondent ${oui ? 'oui' : 'non'} : « ${QUESTIONS[G.question]} »`);
      yield S('voix', { esprits: 1, titre: oui ? 'Oui' : 'Non', txt: QUESTIONS[G.question], dit: ['medium_jour', { p: 200 }, 'q_' + G.question, { p: 500 }, oui ? 'medium_oui' : 'medium_non'] });
      G.question = null;
    }
    if (G.somnambule) {
      G.somnambule = false;
      if (G.vision) { note(`La Voyante a parlé en dormant : ${ROLES[G.vision].nom}.`); yield S('voix', { titre: nomRole(G.vision), voit: G.vision, txt: 'Voilà la carte que la Voyante a vue cette nuit.', dit: ['somnambule', { r: G.vision }] }); }
    }
    const o = tient('ours')[0];
    if (o && !G.honte) {
      const d = voisin(o.i, 1), g = voisin(o.i, -1);
      if ((d && d.loup) || (g && g.loup)) { note("L'ours grogne.", o.i); yield S('voix', { ours: 1, titre: 'L’ours grogne', txt: 'Un loup est assis juste à côté de son maître.', dit: ['ours'] }); }
    }
    return false;
  }

  // ---------- Le jour ----------
  function* jour() {
    const chef = G.dictature !== null && J[G.dictature].vivant && J[G.dictature].role === 'dictateur' && !G.honte ? J[G.dictature] : null;
    let ev = G.evenement && G.evenement !== 'aucun' ? G.evenement : null;
    if (!ev && fete && G.n === 2) ev = tirerEvenements(1, true)[0] || null;
    if (!ev && G.evenement !== 'aucun' && opts.evenements && G.n > 1) ev = tirerEvenements(1)[0] || null;
    if (chef && !['chiens', 'lune', 'somnambule'].includes(regleDe(ev))) ev = null;   // ni débat ni vote aujourd'hui : seuls les événements de la nuit ont un sens
    G.dernierEvenement = ev;
    if (ev) {
      note(`Événement : ${EVENEMENTS[ev].nom}.`);
      yield S('voix', { evenement: regleDe(ev), titre: EVENEMENTS[ev].nom, txt: EVENEMENTS[ev].txt, dit: [EVENEMENTS[ev].fete ? ev.replace('_', '_ev_') : 'ev_' + ev], ...(EVENEMENTS[ev].fete ? { fete: opts.fete } : {}) });
      ev = regleDe(ev); if (ev === 'cadeau') yield* indice(true);
      if (ev === 'chiens') G.chiens = true;
      if (ev === 'lune') G.lune = true;
      if (ev === 'somnambule') G.somnambule = true;
    }
    if (opts.capitaine && G.n === 1) {
      const r = chacun ? yield* elire() : yield S('cible', { dit: ['capitaine_vote'], jour: true, titre: 'Élection du capitaine', txt: 'Votez à main levée, puis touchez le nom de l’élu.', de: ids(V()), min: 0, max: 1, sans: 'Pas de capitaine', ok: 'Élire' });
      if (r.length) yield* nommer(r[0], 'Capitaine du village. Sa voix compte double.');
    }
    if (G.dictature !== null) { G.dictature = null; if (chef) { G.epuise.dictateur = true; G.avantVote = false; } }
    const restriction = G.votants; G.votants = null;
    if (chef) {
      yield S('voix', { titre: 'Le Dictateur a pris le pouvoir', txt: 'Pas de vote aujourd’hui.', dit: ['dictature'] });
      const r = yield S('cible', { role: 'dictateur', acteur: chef.i, dit: [chacun ? 'dictateur_choix_c' : 'dictateur_choix'], jour: true, titre: 'Le Dictateur', txt: `${chef.nom}, désigne le condamné.`, de: ids(V().filter(p => p !== chef)), min: 1, max: 1, ok: 'Condamner' });
      return yield* finDeDictature(chef, r[0]);
    }
    // Un jour de fête ne gâche ni le tocsin ni la décision du Juge : ils attendent le vote suivant.
    const tocsin = G.tocsin && ev !== 'treve', jugement = G.jugement && ev !== 'treve';
    if (tocsin) G.tocsin = false;
    if (jugement) G.jugement = false;
    if (tocsin) { G.epuise.sonneur = true; yield S('voix', { tocsin: 1, titre: 'Le tocsin', txt: 'Le village votera deux fois aujourd’hui.', dit: ['tocsin'] }); }
    if (opts.parole && ev !== 'silence') {
      yield S('voix', { titre: 'Tour de parole', txt: 'Chacun parle à son tour.', dit: ['parole_intro'] });
      for (const p of V()) if (!p.gestes) yield S('parole', { p: p.i, secs: opts.parole, dit: [N(p.i), 'parole'] });
    }
    const secs = ev === 'hate' ? 60 : opts.debat; let reste = secs;
    let ouverture = secs ? [ev === 'silence' ? 'debat_muet' : 'debat', { p: 250 }, 'vous_avez', 't60x' + secs / 60] : [ev === 'silence' ? 'debat_muet' : 'debat', 'debat_libre'];
    for (;;) {
      const rasoir = enJeu('barbier') && !G.epuise.barbier, lame = chacun && rasoir ? tient('barbier').find(p => !p.etat.pris) : null;
      const r = yield S('debat', { secs, reste, dit: ouverture, rappel: G.rappel, barbier: rasoir && !chacun, ...(chacun ? { lame: lame ? lame.i : null } : {}), silence: ev === 'silence' });
      if (String(r).startsWith('depart:')) {   // quelqu'un doit rentrer chez lui : il quitte le village, et le débat reprend
        const [, i, t] = String(r).split(':'); if (secs) reste = Math.max(10, +t || secs); ouverture = null; if (!J[+i] || !J[+i].vivant) continue;
        yield* trepas([{ p: J[+i], cause: 'depart' }], () => ['depart']);
        if (yield* verdict()) return true;
        yield* succession(); continue;
      }
      if (!String(r).startsWith('barbier')) break;
      if (secs) reste = Math.max(10, +String(r).split(':')[1] || secs);
      const qui = chacun ? (lame ? [lame.i] : []) : yield S('cible', { role: 'barbier', dit: ['barbier_appel'], jour: true, titre: 'Qui est le Barbier ?', txt: 'Le Barbier se lève et touche son nom.', de: ids(V()), min: 0, max: 1, sans: 'Fausse alerte', ok: 'C’est moi' });
      const b = qui.length ? J[qui[0]] : null;
      if (!b || b.role !== 'barbier' || b.etat.pris) { if (b) yield S('voix', { titre: 'Le débat continue', txt: 'Ce joueur ne peut pas se servir du rasoir.', dit: ['barbier_faux'] }); ouverture = null; continue; }
      b.etat.pris = 1; G.epuise.barbier = true;
      const c = yield S('cible', { role: 'barbier', acteur: b.i, dit: [chacun ? 'barbier_c' : 'barbier_cible'], jour: true, titre: 'Le Barbier', txt: `${b.nom}, choisis ta victime.`, de: ids(V().filter(p => p !== b)), min: 1, max: 1, ok: 'Trancher' });
      const loup = J[c[0]].loup; if (loup) b.st.tir++;
      yield* trepas([{ p: J[c[0]], cause: 'rasoir' }], () => ['rasoir']);
      if (!loup && b.vivant) yield* trepas([{ p: b, cause: 'barbier' }], () => ['barbier_mort']);
      if (yield* verdict()) return true;
      yield* succession();
      break;
    }
    if (ev === 'treve') { yield S('voix', { titre: 'Jour de fête', txt: 'Personne n’est condamné aujourd’hui.', dit: ['personne'] }); note('Jour de fête : pas de vote.'); return false; }
    const suites = [...(tocsin ? ['tocsin2'] : []), ...(jugement ? ['juge_jour'] : [])];
    for (let t = 0; ; t++) {
      const res = yield* vote(restriction, t, ev);
      if (yield* verdict()) return true;
      yield* succession();
      if (res && res.vide) break;   // personne ne peut voter : inutile de recommencer
      if (res && res.mort && ((ev === 'fievre' && res.loup) || (ev === 'remords' && !res.loup))) { suites.unshift(ev + '2'); ev = null; }
      const suite = suites.shift();
      if (!suite) break;
      if (suite === 'juge_jour') { G.epuise.juge = true; note('Le Juge impose un second vote.'); }
      yield S('voix', { tocsin: suite === 'tocsin2' ? 1 : 0, titre: 'Il faut voter encore', txt: { tocsin2: 'Le tocsin sonne une seconde fois.', juge_jour: 'Le Juge exige un nouveau vote.', fievre2: 'Le village est pris de fièvre.', remords2: 'Le village est rongé de remords.' }[suite], dit: [suite] });
    }
    return false;
  }

  function* finDeDictature(chef, i) {
    const loup = J[i].loup, res = yield* condamner(i, null, 'condamne_dictateur');
    if (res.mort && chef.vivant) {
      if (loup) { G.succession = null; yield S('voix', { titre: chef.nom, txt: 'C’était un loup. Le Dictateur devient capitaine.', dit: ['dictateur_bien'], medaille: 1 }); G.capitaine = chef.i; note(`${chef.nom} avait raison : le Dictateur devient capitaine.`, chef.i); }
      else yield* trepas([{ p: chef, cause: 'dictateur' }], () => ['dictateur_mort']);
    }
    if (yield* verdict()) return true;
    yield* succession();
    return false;
  }

  // Le capitaine élu sur les téléphones. À égalité, on tire au sort parmi les premiers.
  function* elire() {
    const v = ids(V()), r = yield S('scrutin', { election: 1, titre: 'Élection du capitaine', txt: 'Qui sera capitaine ? Tu peux voter pour toi.', ok: 'Voter', blanc: 'Voter blanc', dit: ['capitaine_vote_c'], de: v, soi: 1, votants: v, marques: {}, capitaine: null, secs: 30 });
    const urne = {}; for (const i of v) { const x = (r[i] || [])[0]; if (x !== undefined) urne[x] = (urne[x] || 0) + 1; }
    const max = Math.max(0, ...Object.values(urne)); return max ? [auSort(Object.keys(urne).map(Number).filter(i => urne[i] === max))] : [];
  }
  const compterVote = (p, i) => { G.votes = true; p.st.votes++; J[i].st.voix++; if (J[i].loup) p.st.justes++; };
  function* vote(restriction, tour, ev) {
    G.avantVote = false;
    const prives = new Set([...(G.honte ? [] : G.punis), ...(G.brule !== null ? [G.brule] : [])]);
    const votants = V().filter(p => !p.muet && !prives.has(p.i) && (!restriction || restriction.includes(p.i)));
    if (!votants.length) { yield S('voix', { titre: 'Aucun vote', txt: 'Personne n’a le droit de voter aujourd’hui.', dit: ['vote_vide'] }); return { vide: true }; }
    const dit = [];
    if (tour === 0) {
      if (restriction) dit.push('votants', ...enListe(ids(V().filter(p => !p.muet && restriction.includes(p.i)))), { p: 500 });
      const punis = G.honte ? [] : G.punis.filter(i => J[i].vivant);
      if (punis.length) dit.push('punis', ...enListe([...new Set(punis)]), { p: 500 });
      if (!G.honte) for (const i of new Set(G.marques)) if (J[i].vivant) dit.push({ fx: 'plume' }, 'marque', N(i), { p: 500 });
    }
    const marques = {}; if (tour === 0 && !G.honte) for (const i of G.marques) if (J[i].vivant) marques[i] = (marques[i] || 0) + 2;
    const candidats = ids(V());
    let elu = null, ex = null;
    if (chacun) {
      const secret = opts.vote === 'secret' || ev === 'urne', urne = { ...marques }, votes = {};
      const r = yield S('scrutin', { titre: 'Le vote', txt: 'Qui est condamné ?', ok: 'Voter', blanc: 'Voter blanc', dit: [...dit, secret ? 'scrutin_secret' : 'scrutin'], de: candidats, votants: ids(votants), marques, capitaine: G.capitaine, secs: 30 });
      for (const p of votants) { const v = (r[p.i] || [])[0]; votes[p.i] = v ?? null; if (v !== undefined) { urne[v] = (urne[v] || 0) + (p.i === G.capitaine ? 2 : 1); compterVote(p, v); } }
      const max = Math.max(0, ...Object.values(urne)), tete = Object.keys(urne).map(Number).filter(i => urne[i] === max);
      if (max > 0) { if (tete.length === 1) elu = tete[0]; else ex = tete; }
      note(`Vote : ${Object.entries(urne).sort((a, b) => b[1] - a[1]).map(([i, v]) => `${nom(i)} ${v}`).join(', ') || 'que des bulletins blancs'}.`);
      yield S('scores', { urne, marques, votes: secret ? null : votes, dit: ['secret_fin'], titre: 'Dépouillement' });
      if (!max) { G.egalites = 0; yield S('voix', { titre: 'Personne', txt: 'Que des bulletins blancs.', dit: ['personne'] }); note('Personne n’est condamné.'); return null; }
    } else if (opts.vote === 'secret' || ev === 'urne') {
      const urne = { ...marques };
      yield S('voix', { titre: 'Vote secret', txt: 'Faites passer le téléphone.', dit: [...dit, 'secret'] });
      for (const p of votants) {
        const r = yield S('bulletin', { p: p.i, dit: ['a_toi', N(p.i)], de: candidats.filter(i => i !== p.i), double: p.i === G.capitaine });
        if (r.length) { urne[r[0]] = (urne[r[0]] || 0) + (p.i === G.capitaine ? 2 : 1); compterVote(p, r[0]); }
      }
      const max = Math.max(0, ...Object.values(urne));
      const tete = Object.keys(urne).map(Number).filter(i => urne[i] === max);
      if (max > 0) { if (tete.length === 1) elu = tete[0]; else ex = tete; }
      note(`Vote : ${Object.entries(urne).sort((a, b) => b[1] - a[1]).map(([i, v]) => `${nom(i)} ${v}`).join(', ') || 'que des bulletins blancs'}.`);
      yield S('scores', { urne, marques, dit: ['secret_fin'], titre: 'Dépouillement' });
      if (!max) { G.egalites = 0; yield S('voix', { titre: 'Personne', txt: 'Que des bulletins blancs.', dit: ['personne'] }); note('Personne n’est condamné.'); return null; }
    } else {
      const brume = ev === 'brume';
      const r = yield S('vote', {
        dit: [...dit, brume ? 'vote_brume' : 'vote', { p: 900 }, 'compte', { p: 2500 }, ...(brume ? ['brume_fin'] : []), 'vote_res'],
        de: candidats, marques, capitaine: G.capitaine, muets: ids(V().filter(p => !votants.includes(p))), titre: 'Le vote',
      });
      if (r === 'personne') { G.egalites = 0; yield S('voix', { titre: 'Personne', txt: 'Aucun condamné aujourd’hui.', dit: ['personne'] }); note('Personne n’est condamné.'); return null; }
      if (r === 'egalite') ex = candidats; else { elu = r[0]; J[elu].st.voix++; }
    }
    let parDuel = false;
    if (elu === null) {
      G.egalites++; const b = !G.honte && tient('bouc')[0], duel = !b && (opts.egalite === 'aussitot' || (opts.egalite === 'duel' && G.egalites > 1));
      yield S('voix', { titre: 'Égalité', txt: duel && G.egalites > 1 ? 'Encore une fois, le village n’arrive pas à choisir.' : 'Le village n’arrive pas à choisir.', dit: ['egalite'] });
      if (b) {
        G.egalites = 0;
        yield* trepas([{ p: b, cause: 'bouc' }], () => ['bouc']);
        const reste = V();
        if (reste.length && !gagnant()) {
          const r = yield S('cible', { role: 'bouc', acteur: b.i, dit: [chacun ? 'bouc_choix_c' : 'bouc_choix'], jour: true, titre: 'La vengeance du Bouc', txt: `${b.nom}, choisis qui votera demain.`, de: ids(reste), min: 1, max: reste.length, ok: 'Valider' });
          if (r.length < reste.length) { G.votants = r; note(`Demain, seuls ${r.map(nom).join(', ')} pourront voter.`); }
        }
        return null;
      }
      const c = G.capitaine;
      if (duel) {
        if (!chacun && ex === candidats && candidats.length > 2) ex = yield S('cible', { dit: ['du_qui'], jour: true, titre: 'Qui est à égalité ?', txt: 'Touche tous ceux qui ont reçu le plus de voix.', de: candidats, min: 2, max: candidats.length, ok: 'Lancer le duel' });
        elu = yield* departager(ex); parDuel = true;
      } else if (opts.egalite !== 'capitaine') {
        yield S('voix', { titre: 'Personne', txt: 'Aucun condamné aujourd’hui. Si le prochain vote finit encore à égalité, un duel départagera.', dit: ['personne', { p: 400 }, 'du_prevenir'] }); note('Égalité : personne n’est condamné.'); return null;
      } else if (c !== null && J[c].vivant && votants.some(p => p.i === c)) {
        const r = yield S('cible', { acteur: c, dit: [chacun ? 'tranche_c' : 'tranche'], jour: true, titre: 'Le capitaine tranche', txt: `${nom(c)}, qui est condamné ?`, de: ex, min: 1, max: 1, ok: 'Condamner' });
        elu = r[0];
      } else { yield S('voix', { titre: 'Personne', txt: 'Aucun condamné aujourd’hui.', dit: ['personne'] }); note('Égalité : personne n’est condamné.'); return null; }
    }
    G.egalites = 0; return yield* condamner(elu, ev, parDuel ? 'du_perdu' : 'condamne');
  }
  // Le duel : les joueurs à égalité jouent au même mini-jeu. Le moins bon est condamné.
  function* departager(ex) {
    const l = (!chacun && ex.length === 2 ? ['lune', 'porte'] : DUELS).filter(k => k !== G.duel), jeu = G.duel = l[Math.floor(alea() * l.length)];
    const r = yield S('duel', { qui: ex, jeu, secs: DEFIS[jeu].secs, graine: Math.floor(alea() * 1e9), titre: 'Le duel', face: !chacun && ex.length === 2 ? 1 : 0, dit: ['du_ouvre', ...enListe(ex), { p: 500 }] });
    const p = r && ex.includes(r.p) ? r.p : auSort(ex), points = r && r.s ? ex.filter(i => Number.isFinite(r.s[i])).map(i => `${nom(i)} : ${lireScore(jeu, r.s[i])}`) : [], noms = ex.map(nom), entre = `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`;
    note(!r || r.sort ? `Duel entre ${entre}. Le hasard désigne ${nom(p)}.` : `Duel entre ${entre}. ${nom(p)} perd${points.length ? ` (${points.join(', ')})` : ''}.`); return p;
  }

  // Quelqu'un se lève pendant le verdict. Le moteur vérifie que c'est bien lui.
  function* seLever(role, dit, titre, ok, de, valide, faux, res) {
    if (!enJeu(role) || G.epuise[role]) return null;
    if (chacun) {   // la question part sur un seul téléphone ; la table attend, que quelqu'un puisse répondre ou non
      const q = tient(role).find(p => de.includes(p.i) && valide(p)) || null;
      return (yield S('leve', { role, acteur: q ? q.i : null, dit: [role + '_c'], jour: true, titre: { chatelain: 'Le Châtelain', servante: 'La Servante' }[role], txt: { chatelain: `Gracier ${nom(res)} ? Tu ne peux le faire qu’une fois.`, servante: `Prendre la carte de ${nom(res)} ? Tu joueras son rôle, et tu ne connaîtras pas sa carte avant.` }[role], oui: { chatelain: 'Gracier', servante: 'Prendre sa carte' }[role], secs: 12 })) === 'oui' ? q : null;
    }
    const r = yield S('cible', { role, dit: [dit], jour: true, titre, txt: 'Si oui, touchez son nom.', de, min: 0, max: 1, sans: 'Personne ne se lève', ok });
    if (!r.length) return null;
    if (J[r[0]].role === role && valide(J[r[0]])) return J[r[0]];
    yield S('voix', { titre: 'Ce n’est pas possible', txt: 'Le verdict est maintenu.', dit: [faux] });
    return null;
  }

  function* condamner(i, ev, ligne = 'condamne') {
    const p = J[i], res = { i, mort: false, loup: p.loup };
    yield S('voix', { condamne: 1, titre: p.nom, txt: ligne === 'condamne' ? 'Condamné par le village.' : ligne === 'du_perdu' ? 'Le duel a choisi.' : 'Condamné par le Dictateur.', dit: [ligne, N(i)] });
    const g = yield* seLever('chatelain', 'chatelain_appel', 'Le Châtelain se lève-t-il ?', 'C’est le Châtelain', ids(V()), q => !q.etat.pris, 'chatelain_faux', i);
    if (g) {
      g.etat.pris = 1; G.epuise.chatelain = true; note(`${g.nom}, le Châtelain, gracie ${p.nom}.`, g.i);
      yield S('voix', { titre: p.nom, txt: 'Gracié par le Châtelain.', dit: ['chatelain_oui'] });
      return res;
    }
    if (ev === 'piece') {
      const pile = alea() < 0.5;
      yield S('voix', { titre: pile ? 'Pile : gracié' : 'Face : condamné', txt: pile ? `${p.nom} est gracié.` : 'Le verdict est maintenu.', dit: [pile ? 'piece_pile' : 'piece_face'] });
      if (pile) { note(`Pile : ${p.nom} est gracié.`, i); return res; }
    }
    // La Servante peut prendre la carte avant qu'elle soit retournée.
    const s = ligne !== 'condamne' ? null : yield* seLever('servante', 'servante_appel', 'La Servante se lève-t-elle ?', 'C’est la Servante', ids(V().filter(q => q !== p)), q => q.amour === null, 'servante_faux', i);
    if (s) {
      note(`${s.nom}, la Servante, prend la carte de ${p.nom} (${ROLES[p.role].nom}).`, s.i);
      s.role = p.role; s.etat = p.role === 'heritier' || GARDE_SON_ETAT.includes(p.role) ? { ...p.etat } : etatNeuf(p.role); s.charme = false;
      delete G.epuise[p.role]; G.epuise.servante = true; p.echange = true;
      for (const k of ['modele', 'choix', 'cible']) if (s.etat[k] === s.i) s.etat[k] = null;
      s.loup = p.loup; s.infecte = p.infecte;
      p.role = 'servante'; p.loup = false; p.infecte = false; p.etat = {};
      yield S('voix', { titre: s.nom, txt: 'La Servante prend la carte du condamné.', dit: [chacun ? 'servante_oui_c' : 'servante_oui'] });
      yield S('carte', { p: s.i, acteur: s.i, encore: true, ...fiche(s) });
    }
    if (p.role === 'idiot' && !p.etat.gracie && !G.honte) {
      p.etat.gracie = 1; p.muet = true;
      note(`${p.nom} est l'Idiot du village : gracié.`, i);
      yield S('voix', { titre: p.nom, voit: 'idiot', txt: 'C’est l’Idiot du village. Il reste en vie, mais ne vote plus.', dit: ['idiot'] });
      if (G.capitaine === i) { G.capitaine = null; G.succession = i; }
      return res;
    }
    res.mort = true; res.loup = opts.revele === 'role' ? !!ROLES[p.role].loup : p.loup; G.condamne = i;   // ce que la table a vu
    yield* trepas([{ p, cause: 'vote' }], () => []);
    return res;
  }

  const surnomUtile = !tour && !opts.mj && !!(compo.cupidon || compo.enrage || compo.maudit || compo.flute || compo.heritier);
  const fiche = p => ({
    role: p.role, surnom: surnomUtile ? p.surnom : null, infecte: p.infecte, loup: p.loup, amour: p.amour, charme: p.charme, gestes: p.gestes, couple: p.amour === null ? null : couple(p),
    modele: p.etat.modele ?? null, choix: p.etat.choix ?? null, cible: p.etat.cible ?? null, connus: p.etat.connus ?? null, cote: G.cote ? G.cote[p.i] : null,
  });

  // Accès en lecture pour l'affichage (relire sa carte en journée, voir qui est vivant).
  if (cfg.lien) {
    cfg.lien.fiche = i => fiche(J[i]);
    cfg.lien.journal = () => G.journal;
    cfg.lien.table = () => J.map(p => ({ i: p.i, nom: p.nom, vivant: p.vivant, capitaine: p.i === G.capitaine, muet: p.muet, gestes: p.gestes, cote: G.cote ? G.cote[p.i] : null, role: !p.vivant && opts.revele === 'role' ? p.role : null, fin: p.fin || null }));
  }

  // ---------- Déroulé ----------
  if (fete) yield S('voix', { fete: opts.fete, ouvre: 1, titre: fete.titre, txt: fete.txt, dit: [`${fete.p}_ouvre`] });
  yield S('voix', { titre: 'Les cartes', txt: chacun ? 'Regardez votre téléphone, et ne montrez votre carte à personne.' : tour ? 'Chacun garde le téléphone le même temps.' : 'Faites passer le téléphone.', dit: [chacun ? 'cartes_c' : tour ? 'cartes_tour' : 'cartes'], cartes: 1 });
  if (tour) {
    if (chacun) yield* vague(J, 0, { libre: 1 }); else for (const p of J) yield* enMain(p, 0, p.i, J[p.i + 1]);
    for (const p of J) if (p.role === 'voleur' && centre.length && centre.every(c => ROLES[c].loup)) { voler(p, 0); prevenir(p, { titre: nomRole(p.role), voit: p.role, txt: 'Le temps a manqué : le hasard a choisi ta nouvelle carte.' }); }
  } else for (const p of J) yield S('carte', { p: p.i, encore: false, dit: ['a_toi', N(p.i)], ...fiche(p) });
  yield S('voix', { titre: 'Tout est prêt', txt: chacun ? 'Gardez votre téléphone en main, et fermez les yeux.' : opts.mj ? 'Reprends le téléphone. Tout le monde ferme les yeux, sauf toi.' : 'Posez le téléphone au centre de la table et montez le son.', dit: [...(surnomUtile ? ['noms_de_nuit'] : []), chacun ? 'cartes_fin_c' : 'cartes_fin'], pret: 1 });
  for (const p of J) if (p.role === 'innocent') { note(`Tout le village sait que ${p.nom} est innocent.`, p.i); yield S('voix', { titre: p.nom, voit: 'innocent', txt: 'Tout le village le sait : ce joueur est innocent.', dit: ['innocent', N(p.i)] }); }
  if (compo.sectaire) {
    const ordre = melanger(J.map(p => p.i), alea), gauche = ordre.slice(0, Math.floor(J.length / 2)).sort((a, b) => a - b);
    G.cote = J.map(p => (gauche.includes(p.i) ? 'gauche' : 'droite'));
    note(`Rive gauche : ${gauche.map(nom).join(', ')}.`);
    yield S('voix', { titre: 'Les deux rives', txt: `Rive gauche : ${gauche.map(nom).join(', ')}. Tous les autres : rive droite.`, dit: ['rives', ...enListe(gauche), { p: 300 }, 'rives2'] });
  }

  for (let garde = 0; garde < 400; garde++) {
    const bilan = yield* nuit();
    if (yield* aube(bilan)) return;
    if (yield* jour()) return;
  }
}

const DE_NUIT = new Set(['voyante', 'medecin', 'sorciere', 'protecteur', 'renard', 'corbeau', 'veilleur', 'aubergiste', 'sonneur', 'juge', 'dictateur', 'garde', 'institutrice', 'medium', 'comedien', 'pyromane', 'detective', 'confesseur', 'fouine', 'rebouteux', 'exorciste', 'petite', 'boulanger', 'flute', 'assassin']);
const PREMIERE_NUIT = new Set(['voleur', 'chienloup', 'heritier', 'cupidon', 'enfant', 'soeur', 'frere', 'mercenaire']);
const MUES = ['maudit', 'enfant', 'chienloup', 'voleur', 'heritier', 'servante', 'enrage'];   // ceux par qui un loup inconnu peut encore exister
const CALMES = ['Tu dors profondément.', 'Le vent siffle sous la porte.', 'Tu rêves d’un feu de cheminée.', 'La lune passe derrière un nuage.', 'Un hibou veille sur ton toit.', 'Tu te retournes sous la couverture.'];
const UNE_SEULE_VERSION = new Set(['voleur', 'chienloup', 'heritier', 'cupidon', 'enfant', 'soeur', 'frere', 'traitre', 'mercenaire']);
const PAR_LE_VILLAGE = ['vote', 'balle', 'poison', 'rasoir'];
const GARDE_SON_ETAT = ['enfant', 'mercenaire', 'traitre'];   // ce que le précédent propriétaire a appris ou choisi suit la carte

const MORTS = {
  loups: n => `${n} est dévoré par les loups.`,
  solitaire: n => `${n} est dévoré par le Loup solitaire.`,
  assassin: n => `${n} est éliminé par l'Assassin.`,
  poison: n => `${n} meurt empoisonné.`,
  exorcisme: n => `${n} succombe à l'eau bénite.`,
  curiosite: n => `${n} paie sa curiosité.`,
  feu: n => `${n} brûle dans l'incendie.`,
  rouille: n => `${n} succombe à la rouille.`,
  chagrin: n => `${n} meurt de chagrin.`,
  balle: n => `${n} est emporté par la dernière balle du Chasseur.`,
  colosse: n => `${n} est entraîné par le Colosse.`,
  rasoir: n => `${n} est éliminé par le Barbier.`,
  barbier: n => `${n}, le Barbier, est puni pour son erreur.`,
  dictateur: n => `${n}, le Dictateur, est puni pour son erreur.`,
  vote: n => `${n} est condamné par le village.`,
  bouc: n => `${n}, le Bouc émissaire, paie pour les autres.`,
  depart: n => `${n} quitte la partie.`,
};
const FINS = {
  village: 'Victoire du village.', loups: 'Victoire des loups-garous.', amoureux: 'Victoire des amoureux.', solitaire: 'Victoire du Loup solitaire.',
  flute: 'Victoire du Joueur de flûte.', assassin: "Victoire de l'Assassin.", sectaire: 'Victoire du Sectaire.', ange: "Victoire de l'Ange.", aucun: 'Aucun survivant.',
};
