// Scénarios écrits à la main pour le tour dans le noir : on impose les cartes et les réponses, on vérifie la règle.
// Usage : node outils/scenarios.mjs
import { partie, distribuer } from '../js/moteur.js';
import { ROLES } from '../js/roles.js';

const V = 'villageois', L = 'loup';
function graine(compo, n, main, centre) {
  const noms = Array.from({ length: n }, (_, i) => 'J' + i);
  for (let g = 1; g < 4e6; g++) { const d = distribuer({ noms, compo, graine: g }); if (main.every((r, i) => d.main[i] === r) && (!centre || d.centre.slice().sort().join() === centre.slice().sort().join())) return g; }
  throw new Error('aucune graine');
}
// rep : { 'N1 2 loup': [3] } = nuit 1, joueur 2, scène du rôle loup. 'temps' = le joueur laisse filer le temps.
function jouer(main, rep = {}, { opts = {}, centre, max = 3 } = {}) {
  const compo = {}; for (const r of [...main, ...(centre || [])]) compo[r] = (compo[r] || 0) + 1;
  const n = main.length, lien = {}, it = partie({ noms: main.map((_, i) => 'J' + i), compo, graine: graine(compo, n, main, centre), lien, opts: { nuit: 'tour', capitaine: false, contes: false, ...opts } });
  const t = { s: [], lien, fin: null }; let e = it.next(), k = 0;
  while (!e.done && k++ < 5000) {
    const s = e.value, m = (s.moment === 'nuit' ? 'N' : s.moment === 'jour' ? 'J' : 'S') + (s.moment === 'soir' ? '' : s.nuit); if (s.nuit > max) break;
    const qui = s.main ?? s.p ?? '', cles = [`${m} ${qui} ${s.titre}`, `${m} ${qui} ${s.role || (s.intuition ? 'intuition' : s.k)}`, `${m} ${s.role || s.k}`];
    let r; const c = cles.find(c => c in rep); if (c) r = typeof rep[c] === 'function' ? rep[c](s) : rep[c]; if (r && r.choix) r = r[s.k];   // { choix, cible } : deux scènes de suite
    if (r === undefined) r = s.k === 'choix' ? (s.choix.find(c => ['non', 'aucun'].includes(c.v)) || s.choix[0]).v : s.k === 'cible' ? (s.min ? s.de.slice(-s.min) : []) : s.k === 'vote' ? 'personne' : s.k === 'bulletin' ? [] : 1;
    if (s.k === 'cible' && r !== 'temps' && (r.length < s.min || r.length > s.max || r.some(i => !s.de.includes(i)))) throw new Error(`réponse interdite ${cles[1]} : ${r} dans ${s.de}`);
    if (s.k === 'choix' && r !== 'temps' && !s.choix.some(c => c.v === r)) throw new Error(`choix interdit ${cles[1]} : ${r} dans ${s.choix.map(c => c.v)}`);
    t.s.push({ ...s, m, r }); if (s.k === 'fin') t.fin = s; e = it.next(r);
  }
  t.morts = m => t.s.filter(s => s.k === 'mort' && s.m === m).map(s => s.p + ':' + s.cause).sort();
  t.chez = (m, i, f = {}) => t.s.filter(s => s.m === m && s.main === i && !['rendre'].includes(s.k) && Object.entries(f).every(([a, b]) => s[a] === b));
  return t;
}
let ok = 0, ko = 0;
const egal = (a, b, x = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${x} obtenu ${JSON.stringify(a)}, attendu ${JSON.stringify(b)}`); };
const vrai = (a, x) => { if (!a) throw new Error(x); };
const test = (nom, f) => { try { f(); ok++; } catch (e) { ko++; console.log('KO  ' + nom + '\n      ' + e.message); } };

test('trois loups : la proie la plus proposée est dévorée', () => { const t = jouer([L, V, L, V, L, V, V, V, V, V, V], { 'N1 0 loup': [5], 'N1 2 loup': [6], 'N1 4 loup': [5] }); egal(t.morts('J1'), ['5:loups']); });
test('chaque loup voit la meute et les propositions déjà faites', () => {
  const t = jouer([L, V, V, L, V, V, V, V], { 'N1 0 loup': [5], 'N1 3 loup': [6] }), l = t.s.filter(s => s.m === 'N1' && s.role === 'loup'); egal(l[0].meute, [0, 3]); egal(l[0].propositions, []); egal(l[1].propositions, [[l[0].main, l[0].r]]);
});
test('aucun loup n’a eu le temps : personne n’est dévoré', () => { const t = jouer([L, V, V, V, V, V], { 'N1 0 loup': 'temps' }); egal(t.morts('J1'), []); });
test('la Sorcière voit la victime au second tour, et la sauve', () => {
  const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [3], 'N1 1 La Sorcière': 'vie3' }), x = t.chez('N1', 1, { titre: 'La Sorcière' }); egal(t.morts('J1'), []); egal(x.length, 1, 'une seule décision'); egal(x[0].passage, 2); vrai(/attaqué J3/.test(x[0].txt), x[0].txt); vrai(t.chez('N1', 1, { intuition: 1 }).length === 1, 'au premier tour, elle note un soupçon comme les autres');
  vrai(t.s.filter(s => s.k === 'passe' && s.m === 'N1' && s.passage === 2).length === 7, 'second tour pour tout le monde');
});
test('Sorcière à l’aveugle : pas de second tour, la victime est sauvée', () => {
  const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [3], 'N1 1 La Sorcière': 'benir' }, { opts: { sorciere: 'aveugle' } }); egal(t.morts('J1'), []); egal(t.s.filter(s => s.k === 'passe' && s.passage === 2).length, 0); egal(t.chez('N2', 1, { titre: 'La Sorcière' })[0].choix.map(c => c.v), ['non', 'mort'], 'potion usée');
});
test('Sorcière à l’aveugle : sans victime, la potion est gardée', () => { const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': 'temps', 'N1 1 La Sorcière': 'benir' }, { opts: { sorciere: 'aveugle' } }); vrai(t.chez('N2', 1, { titre: 'La Sorcière' })[0].choix.some(c => c.v === 'benir'), 'potion gardée'); });
test('la Sorcière empoisonne au lieu de sauver : une seule potion par nuit', () => {
  const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [3], 'N1 1 La Sorcière': 'mort', 'N1 1 Potion de mort': [4] }); egal(t.morts('J1'), ['3:loups', '4:poison']); egal(t.chez('N2', 1, { titre: 'La Sorcière' })[0].choix.filter(c => c.v === 'mort').length, 0, 'poison usé');
});
test('loups à égalité : ils revotent au second tour entre les joueurs proposés, et il y a une victime', () => {
  const t = jouer([L, V, V, L, V, V, V, V], { 'N1 0 loup': [5], 'N1 3 loup': [6], 'N1 0 La meute n’est pas d’accord': [5], 'N1 3 La meute n’est pas d’accord': [5] }), d = t.s.filter(s => s.titre === 'La meute n’est pas d’accord');
  egal(d.length, 2); egal(d.map(s => s.de), [[5, 6], [5, 6]]); egal(d.map(s => s.passage), [2, 2]); vrai(!/dernier/.test(d[0].txt) && /dernier/.test(d[1].txt), 'le dernier loup est prévenu'); egal(d[1].propositions, [[d[0].main, [5]]]); egal(t.morts('J1'), ['5:loups']);
  vrai(t.s.filter(s => s.k === 'passe' && s.m === 'N1' && s.passage === 2).length === 8, 'second tour pour tout le monde');
});
test('encore égalité au second tour : le dernier loup tranche', () => {
  const t = jouer([L, V, V, L, V, V, V, V], { 'N1 0 loup': [5], 'N1 3 loup': [6], 'N1 0 La meute n’est pas d’accord': [5], 'N1 3 La meute n’est pas d’accord': [6] }), d = t.s.filter(s => s.titre === 'La meute n’est pas d’accord'); egal(t.morts('J1'), [(d[1].main === 0 ? 5 : 6) + ':loups']);
});
test('aucun loup ne tranche au second tour : la dernière proposition du premier tour compte', () => {
  const t = jouer([L, V, V, L, V, V, V, V], { 'N1 0 loup': [5], 'N1 3 loup': [6], 'N1 0 La meute n’est pas d’accord': 'temps', 'N1 3 La meute n’est pas d’accord': 'temps' }), o = t.s.filter(s => s.m === 'N1' && s.titre === 'La meute').map(s => s.main); egal(t.morts('J1'), [(o[1] === 0 ? 5 : 6) + ':loups']);
});
test('loups d’accord : pas de second tour sans Sorcière', () => { const t = jouer([L, V, V, L, V, V, V, V], { 'N1 0 loup': [5], 'N1 3 loup': [5] }); egal(t.s.filter(s => s.k === 'passe' && s.passage === 2).length, 0); egal(t.morts('J1'), ['5:loups']); });
test('égalité et Sorcière : elle ne sauve que la vraie victime', () => {
  let vus = 0, hesite = 0;
  for (const [a, b] of [[5, 5], [6, 6], [5, 6]]) {
    const t = jouer([L, 'sorciere', V, L, V, V, V, V], { 'N1 0 loup': [5], 'N1 3 loup': [6], 'N1 0 La meute n’est pas d’accord': [a], 'N1 3 La meute n’est pas d’accord': [b], 'N1 1 La Sorcière': s => { const c = s.choix.find(c => /^vie|benir/.test(c.v)); c.v === 'benir' ? hesite++ : vus++; if (c.v !== 'benir') vrai(s.choix.filter(c => /^vie/.test(c.v)).length === 1, 'une seule victime'); return c.v; } });
    egal(t.morts('J1'), [], 'la victime est sauvée'); egal(t.lien.fiche(1).role, 'sorciere');
  }
  vrai(vus + hesite === 3, 'elle a joué trois fois');
});
test('deux nuits de suite, le premier prénom change', () => { const t = jouer([L, V, V, V, V, V, V, V], { 'N1 0 loup': 'temps', 'N2 0 loup': 'temps', 'N3 0 loup': 'temps' }, { max: 3 }), p = t.s.filter(s => s.k === 'passe' && s.premier && s.passage === 1).map(s => s.p); vrai(p.length === 3 && p[0] !== p[1] && p[1] !== p[2], p.join()); });
test('le Chasseur et la Sorcière savent quand leur carte servira', () => { const t = jouer([L, 'sorciere', 'chasseur', V, V, V], {}); vrai(/fusil/.test(t.chez('N1', 2, { intuition: 1 })[0].txt), 'chasseur'); vrai(/second tour/.test(t.chez('N1', 1, { intuition: 1 })[0].txt), 'sorcière'); });
test('sans Sorcière ni Cupidon : un seul tour', () => { const t = jouer([L, 'voyante', V, V, V, V], {}); egal(t.s.filter(s => s.k === 'passe' && s.passage === 2).length, 0); });
test('les amoureux se découvrent la première nuit, au plus tard au second tour', () => {
  const t = jouer([L, 'cupidon', V, V, V, V], { 'N1 1 cupidon': [2, 4], 'N1 0 loup': [2] }); for (const [a, b] of [[2, 4], [4, 2]]) { const x = t.chez('N1', a, { secret: 1 })[0]; vrai(x && x.role === 'cupidon' && x.titre === 'J' + b, 'message à J' + a); }
  egal(t.s.filter(s => s.m === 'N1' && s.k === 'passe' && s.passage === 2).length, 6);
  egal(t.morts('J1'), ['2:loups', '4:chagrin']); egal(t.s.filter(s => s.m === 'N2' && s.passage === 2).length, 0);
});
test('Cupidon laisse filer le temps : le hasard forme le couple', () => { const t = jouer([L, 'cupidon', V, V, V, V], { 'N1 1 cupidon': 'temps' }); egal(t.s.filter(s => s.m === 'N1' && s.secret && s.role === 'cupidon').length, 2); });
test('le Voleur choisit pendant la distribution, et joue sa nouvelle carte dès la première nuit', () => {
  const t = jouer([L, 'voleur', V, V, V, V], { 'S 1 voleur': '0' }, { centre: ['voyante', 'voyante'].slice(0, 1).concat(L) }), x = t.s.find(s => s.role === 'voleur' && s.k === 'choix'); vrai(x.m === 'S' && x.main === 1, 'moment');
  const pris = x.cartes[0]; egal(t.lien.fiche(1).role, pris); vrai(t.chez('N1', 1).some(s => s.role === pris), 'il joue ' + pris); vrai(t.chez('S', 1, { k: 'carte', encore: true }).length === 1, 'il voit sa nouvelle carte');
});
test('Voleur devant deux loups sans choisir : le hasard décide, et il l’apprend', () => { const t = jouer([L, 'voleur', V, V, V, V, V, V], { 'S 1 voleur': 'temps' }, { centre: [L, L] }); egal(t.lien.fiche(1).role, L); vrai(t.chez('N1', 1)[0].voit === L, 'message'); });
test('Chien-loup : choisit pendant la distribution, et le Traître le voit dès la première nuit', () => {
  const t = jouer([L, 'chienloup', 'traitre', V, V, V, V, V, V], { 'S 1 chienloup': 'loups' }); egal(t.chez('N1', 2, { role: 'traitre' })[0].liste, [0, 1]); egal(t.chez('N1', 1, { role: 'loup' })[0].meute, [0, 1]);
});
test('Loup enragé : la proie finale est contaminée, prévenue la nuit même, et rejoint la meute', () => {
  const t = jouer(['enrage', V, V, 'sorciere', V, V, V, V], { 'N1 0 loup': [2], 'N1 0 enrage': 'oui' }); egal(t.morts('J1'), []); vrai(t.chez('N1', 2, { titre: 'Tu as été mordu' }).length === 1, 'prévenu'); egal(t.chez('N2', 2, { role: 'loup' })[0].meute, [0, 2]);
  vrai(/Personne n’est à sauver/.test(t.chez('N1', 3, { titre: 'La Sorcière' })[0].txt), 'la Sorcière ne voit pas de victime'); vrai(/déjà utilisé/.test(t.chez('N2', 0, { role: 'enrage' })[0].txt), 'une seule morsure');
});
test('Loup enragé : proie protégée, pas de contamination ni de message', () => { const t = jouer(['enrage', V, V, 'protecteur', V, V, V], { 'N1 0 loup': [2], 'N1 0 enrage': 'oui', 'N1 3 protecteur': [2] }); egal(t.morts('J1'), []); egal(t.lien.fiche(2).loup, false); egal(t.chez('N2', 2, { titre: 'Tu as été mordu' }).length, 0); });
test('Maudit attaqué : devient loup, et l’apprend à son prochain passage', () => { const t = jouer([L, 'maudit', V, V, V, V, V], { 'N1 0 loup': [1] }); egal(t.morts('J1'), []); egal(t.chez('N2', 1, { titre: 'Tu as été mordu' }).length, 1); });
test('Louve : le hurlement éteint les pouvoirs la nuit suivante, pas la même', () => {
  const t = jouer(['louve', 'voyante', 'sorciere', 'ancien', V, V, V, V, V], { 'N1 0 loup': [8], 'N1 0 louve': 'oui', 'N1 1 voyante': [0], 'N2 0 loup': [3] }, { max: 3 });
  egal(t.chez('N1', 1, { k: 'info', role: 'voyante' })[0].voit, 'louve'); vrai(/a hurlé/.test(t.chez('N2', 1, { role: 'voyante' })[0].txt), 'Voyante éteinte'); egal(t.chez('N2', 2, { titre: 'La Sorcière', k: 'choix' }).length, 0); egal(t.morts('J2'), ['3:loups'], 'Ancien'); vrai(t.chez('N3', 1, { role: 'voyante', k: 'cible' }).length === 1, 'Voyante rallumée');
});
test('Loup vorace : une seconde proie, différente de celle de la meute', () => { const t = jouer(['vorace', V, V, V, V, V, V, V], { 'N1 0 loup': [3], 'N1 0 vorace': [4] }); egal(t.morts('J1'), ['3:loups', '4:loups']); vrai(!t.chez('N1', 0, { role: 'vorace' })[0].de.includes(3), 'proie déjà prise'); });
test('Louveteau mort : deux proies la nuit suivante', () => { const t = jouer([L, 'louveteau', V, V, V, V, V, V, V, V], { 'N1 0 loup': [9], 'N1 1 loup': [9], 'J1 vote': [1], 'N2 0 loup': [7, 8] }); egal(t.chez('N2', 0, { role: 'loup' })[0].max, 2); egal(t.morts('J2'), ['7:loups', '8:loups']); });
test('pouvoir unique interrompu par le temps : il n’est pas perdu', () => { const t = jouer([L, 'exorciste', V, V, V, V, V], { 'N1 1 exorciste': { choix: 'oui', cible: 'temps' }, 'N1 0 loup': [6] }); egal(t.chez('N1', 1, { role: 'exorciste' }).map(s => s.k), ['choix', 'cible']); vrai(t.chez('N2', 1, { role: 'exorciste', k: 'choix' }).length === 1, 'choix de nouveau proposé'); });
test('Fouine : une carte vue avant la fin du temps, le pouvoir est bien utilisé', () => { let k = 0; const t = jouer([L, 'fouine', V, V, V, V, V], { 'N1 1 fouine': { choix: 'oui', get cible() { return k++ ? 'temps' : [2]; } }, 'N1 0 loup': [6] }); egal(t.chez('N2', 1, { role: 'fouine' }).map(s => s.k), ['info']); });
test('Protecteur : pas deux fois le même, et le temps écoulé ne change rien', () => { const t = jouer([L, 'protecteur', V, V, V, V, V, V], { 'N1 1 protecteur': [2], 'N1 0 loup': [2], 'N2 1 protecteur': 'temps', 'N2 0 loup': 'temps' }); egal(t.morts('J1'), []); vrai(!t.chez('N2', 1, { role: 'protecteur' })[0].de.includes(2), 'refusé la nuit 2'); vrai(!t.chez('N3', 1, { role: 'protecteur' })[0].de.includes(2), 'rien choisi la nuit 2 : l’interdit reste'); });
test('Héritier : reçoit la carte à son prochain passage, et s’en sert aussitôt', () => { const t = jouer([L, 'heritier', 'voyante', V, V, V, V], { 'N1 1 heritier': [2], 'N1 0 loup': [2], 'N2 1 voyante': [0] }); egal(t.chez('N2', 1)[0].voit, 'voyante'); egal(t.chez('N2', 1, { k: 'info', titre: 'J0' })[0].voit, L); });
test('Enfant sauvage : modèle mort, il devient loup et l’apprend', () => { const t = jouer([L, 'enfant', V, V, V, V, V], { 'N1 1 enfant': [2], 'N1 0 loup': [2] }); egal(t.chez('N2', 1)[0].titre, 'Ton modèle est mort'); egal(t.chez('N2', 1, { role: 'loup' })[0].meute, [0, 1]); });
test('Petite Fille : trois noms, dont au moins un loup', () => { const t = jouer([L, 'petite', V, V, V, V, V], { 'N1 1 petite': 'oui' }), x = t.chez('N1', 1, { titre: 'Trois ombres' })[0]; vrai(x.liste.length === 3 && x.liste.includes(0) && !x.liste.includes(1), 'liste ' + x.liste); });
test('Boulanger : croise quelqu’un qui agit la nuit', () => { const t = jouer([L, 'boulanger', 'voyante', V, V, V, V], {}); vrai(['J0', 'J2'].includes(t.chez('N1', 1, { role: 'boulanger' })[0].titre), 'croisé ' + t.chez('N1', 1, { role: 'boulanger' })[0].titre); });
test('Assassin : dès la deuxième nuit, et le Loup solitaire une nuit sur deux', () => { const t = jouer(['solitaire', L, 'assassin', V, V, V, V, V, V], { 'N2 2 assassin': [8], 'N2 0 solitaire': [1], 'N1 0 loup': [7], 'N1 1 loup': [7], 'N2 0 loup': [6], 'N2 1 loup': [6] }); egal(t.chez('N1', 2, { role: 'assassin' }).length, 0); egal(t.chez('N1', 0, { role: 'solitaire' }).length, 0); egal(t.morts('J2'), ['1:solitaire', '6:loups', '8:assassin']); });
test('Ancien tué par le village : plus aucun pouvoir dans le tour', () => { const t = jouer([L, 'ancien', 'voyante', 'sorciere', V, V, V, V], { 'N1 0 loup': [7], 'J1 vote': [1] }); egal(t.chez('N2', 2, { role: 'voyante' }).length, 0); egal(t.s.filter(s => s.m === 'N2' && s.passage === 2).length, 0, 'plus de second tour'); vrai(t.chez('N2', 2, { intuition: 1 }).length === 1, 'elle note son suspect, comme tout le monde'); });
test('un simple villageois a aussi un nom à toucher, et son flair est compté', () => { const t = jouer([L, V, V, V, V, V], { 'N1 1 intuition': [0], 'N1 0 loup': [5], 'J1 vote': [0] }); egal(t.fin.gagnant, 'village'); egal(t.fin.joueurs[1].flair, [1, 1]); egal(t.fin.joueurs[0].flair, null); });
test('Rebouteux : le joueur soigné est prévenu, et retrouve son pouvoir', () => { const t = jouer([L, 'rebouteux', 'renard', V, V, V, V, V, V, V], { 'N1 2 renard': [6], 'N1 0 loup': [9], 'N2 1 rebouteux': { choix: 'oui', cible: [2] }, 'N2 0 loup': [8] }, { max: 3 }); const m = t.s.filter(s => s.main === 2 && s.titre === 'Tu as été soigné'); egal(m.length, 1, 'message'); vrai(t.chez('N3', 2, { role: 'renard', k: 'cible' }).length === 1, 'le Renard flaire de nouveau'); });
test('Mercenaire : découvre sa cible au premier passage', () => { const t = jouer([L, 'mercenaire', V, V, V, V], {}); vrai(/^J\d$/.test(t.chez('N1', 1, { role: 'mercenaire' })[0].titre), 'cible'); });
test('Joueur de flûte : le charme est annoncé au prochain passage du joueur charmé', () => { const t = jouer([L, 'flute', V, V, V, V, V, V], { 'N1 1 flute': [2, 3], 'N1 0 loup': [7] }); egal([2, 3].map(i => t.s.filter(s => s.main === i && s.role === 'flute' && s.secret).length), [1, 1]); });
test('la Sorcière est morte aux yeux de tous : le second tour disparaît', () => { const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [1] }); egal(t.morts('J1'), ['1:loups']); egal(t.s.filter(s => s.m === 'N2' && s.passage === 2).length, 0); });
test('carte secrète : le second tour continue même si la Sorcière est morte', () => { const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [1] }, { opts: { revele: 'rien' } }); vrai(t.s.filter(s => s.m === 'N2' && s.k === 'passe' && s.passage === 2).length === 6, 'second tour'); });
test('le premier à prendre le téléphone change d’une nuit à l’autre', () => { const d = new Set(); for (let g = 0; g < 12; g++) { const t = partie({ noms: Array.from({ length: 10 }, (_, i) => 'J' + i), compo: { loup: 2, villageois: 8 }, graine: 1000 + g, opts: { nuit: 'tour' } }); let e = t.next(); while (!(e.value.k === 'passe' && e.value.passage === 1)) e = t.next(1); d.add(e.value.p); } vrai(d.size >= 5, 'départs ' + [...d]); });
void ROLES;
console.log(`${ok} scénarios conformes, ${ko} écart${ko > 1 ? 's' : ''}`); process.exit(ko ? 1 : 0);
