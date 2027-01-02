// Scénarios écrits à la main pour le tour dans le noir : on impose les cartes et les réponses, on vérifie la règle.
// Usage : node outils/scenarios.mjs
import { partie, distribuer } from '../js/moteur.js';
import { ROLES, texteDe, MIN, MAX, ORDRE, verifier } from '../js/roles.js';
import { melange, melanges, memesCartes, nbLoups } from '../js/melanges.js';

const V = 'villageois', L = 'loup';
function graine(compo, n, main, centre) {
  const noms = Array.from({ length: n }, (_, i) => 'J' + i);
  for (let g = 1; g < 4e6; g++) { const d = distribuer({ noms, compo, graine: g }); if (main.every((r, i) => d.main[i] === r) && (!centre || d.centre.slice().sort().join() === centre.slice().sort().join())) return g; }
  throw new Error('aucune graine');
}
// rep : { 'N1 2 loup': [3] } = nuit 1, joueur 2, scène du rôle loup. 'temps' = le joueur laisse filer le temps.
function jouer(main, rep = {}, { opts = {}, centre, max = 3 } = {}) {
  const compo = {}; for (const r of [...main, ...(centre || [])]) compo[r] = (compo[r] || 0) + 1;
  const n = main.length, lien = {}, it = partie({ noms: main.map((_, i) => 'J' + i), compo, graine: graine(compo, n, main, centre), lien, opts: { nuit: 'tour', capitaine: false, contes: false, rumeur: false, indices: 'jamais', ...opts } });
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
  const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [3], 'N1 1 La Sorcière': 'vie3' }), x = t.chez('N1', 1, { titre: 'La Sorcière' }); egal(t.morts('J1'), []); egal(x.length, 1, 'une seule décision'); egal(x[0].passage, 2); vrai(/attaqué J3/.test(x[0].txt), x[0].txt); vrai(/second tour/.test(t.chez('N1', 1, { calme: 1 })[0].txt), 'au premier tour, elle attend');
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
test('le Chasseur et la Sorcière savent quand leur carte servira', () => { const t = jouer([L, 'sorciere', 'chasseur', V, V, V], {}); vrai(/fusil/.test(t.chez('N1', 2, { calme: 1 })[0].txt), 'chasseur'); vrai(/second tour/.test(t.chez('N1', 1, { calme: 1 })[0].txt), 'sorcière'); });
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
test('Voyante et Loup enragé : sans le réglage, un joueur contaminé lui paraît innocent', () => {
  const t = jouer(['enrage', 'voyante', V, V, V, V, V], { 'N1 0 loup': [2], 'N1 0 enrage': 'oui', 'N2 1 voyante': [2] }), x = t.chez('N2', 1, { k: 'info', role: 'voyante' })[0]; egal(t.lien.fiche(2).loup, true); egal([x.voit, x.txt, x.mordu], [V, 'Le Villageois', undefined]);
});
test('Voyante et Loup enragé : avec le réglage, elle voit qui est contaminé et qui ne l’est pas', () => {
  const o = { opts: { contamines: true } }, rep = { 'N1 0 loup': [2], 'N1 0 enrage': 'oui', 'N1 1 voyante': [2] }, vu = (t, m) => { const x = t.chez(m, 1, { k: 'info', role: 'voyante' })[0]; return [x.titre, x.voit, x.mordu]; };
  const t = jouer(['enrage', 'voyante', V, V, V, V, V], { ...rep, 'N2 1 voyante': [2] }, o); egal(vu(t, 'N1'), ['J2', V, 0], 'avant la morsure'); egal(vu(t, 'N2'), ['J2', V, 1], 'après la morsure'); vrai(/Contaminé/.test(t.chez('N2', 1, { k: 'info', role: 'voyante' })[0].txt), 'le texte le dit aussi'); vrai(t.lien.journal().some(e => /contaminé/.test(e.x)), 'le récit le garde');
  egal(vu(jouer(['enrage', 'voyante', V, V, V, V, V], { ...rep, 'N2 1 voyante': [3] }, o), 'N2'), ['J3', V, 0], 'un autre joueur'); egal(vu(jouer(['enrage', 'voyante', V, V, V, V, V], { ...rep, 'N2 1 voyante': [0] }, o), 'N2'), ['J0', 'enrage', undefined], 'un vrai loup : sa carte suffit');
  vrai(/contaminé/.test(texteDe('voyante', o.opts)) && /Voyante/.test(texteDe('enrage', o.opts)) && !/contaminé/.test(texteDe('voyante', {})), 'les cartes disent la règle');
});
test('Voyante et Maudit : le même réglage, et rien s’il n’y a ni Maudit ni Loup enragé', () => {
  const o = { opts: { contamines: true } }, t = jouer([L, 'voyante', 'maudit', V, V, V, V], { 'N1 0 loup': [2], 'N2 1 voyante': [2] }, o), x = t.chez('N2', 1, { k: 'info', role: 'voyante' })[0]; egal([x.voit, x.mordu], ['maudit', 1]);
  egal(jouer([L, 'voyante', V, V, V, V, V], { 'N1 1 voyante': [2] }, o).chez('N1', 1, { k: 'info', role: 'voyante' })[0].mordu, undefined);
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
test('dès la deuxième nuit, un simple villageois a aussi un nom à toucher, et son flair est compté', () => { const t = jouer([L, V, V, V, V, V], { 'N2 1 intuition': [0], 'N1 0 loup': 'temps', 'N2 0 loup': 'temps', 'J2 vote': [0] }); egal(t.chez('N1', 1, { intuition: 1 }).length, 0); egal(t.fin.gagnant, 'village'); egal(t.fin.joueurs[1].flair, [1, 1]); egal(t.fin.joueurs[0].flair, null); });
test('Rebouteux : le joueur soigné est prévenu, et retrouve son pouvoir', () => { const t = jouer([L, 'rebouteux', 'renard', V, V, V, V, V, V, V], { 'N1 2 renard': [6], 'N1 0 loup': [9], 'N2 1 rebouteux': { choix: 'oui', cible: [2] }, 'N2 0 loup': [8] }, { max: 3 }); const m = t.s.filter(s => s.main === 2 && s.titre === 'Tu as été soigné'); egal(m.length, 1, 'message'); vrai(t.chez('N3', 2, { role: 'renard', k: 'cible' }).length === 1, 'le Renard flaire de nouveau'); });
test('Mercenaire : découvre sa cible au premier passage', () => { const t = jouer([L, 'mercenaire', V, V, V, V], {}); vrai(/^J\d$/.test(t.chez('N1', 1, { role: 'mercenaire' })[0].titre), 'cible'); });
test('Joueur de flûte : le charme est annoncé au prochain passage du joueur charmé', () => { const t = jouer([L, 'flute', V, V, V, V, V, V], { 'N1 1 flute': [2, 3], 'N1 0 loup': [7] }); egal([2, 3].map(i => t.s.filter(s => s.main === i && s.role === 'flute' && s.secret).length), [1, 1]); });
test('la Sorcière est morte aux yeux de tous : le second tour disparaît', () => { const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [1] }); egal(t.morts('J1'), ['1:loups']); egal(t.s.filter(s => s.m === 'N2' && s.passage === 2).length, 0); });
test('carte secrète : le second tour continue même si la Sorcière est morte', () => { const t = jouer([L, 'sorciere', V, V, V, V, V], { 'N1 0 loup': [1] }, { opts: { revele: 'rien' } }); vrai(t.s.filter(s => s.m === 'N2' && s.k === 'passe' && s.passage === 2).length === 6, 'second tour'); });
test('le premier à prendre le téléphone change d’une nuit à l’autre', () => { const d = new Set(); for (let g = 0; g < 12; g++) { const t = partie({ noms: Array.from({ length: 10 }, (_, i) => 'J' + i), compo: { loup: 2, villageois: 8 }, graine: 1000 + g, opts: { nuit: 'tour' } }); let e = t.next(); while (!(e.value.k === 'passe' && e.value.passage === 1)) e = t.next(1); d.add(e.value.p); } vrai(d.size >= 5, 'départs ' + [...d]); });
// ---------- Chacun son téléphone ----------
// prive(s, i, m) : réponse du joueur i à sa scène ; 'temps' = il ne répond pas. Les joueurs répondent dans l'ordre donné par « ordre ».
function jouerC(main, prive = () => {}, { opts = {}, centre, max = 2, public: pub = () => {}, ordre = v => Object.keys(v.scenes).map(Number) } = {}) {
  const compo = {}; for (const r of [...main, ...(centre || [])]) compo[r] = (compo[r] || 0) + 1;
  const n = main.length, lien = {}, it = partie({ noms: main.map((_, i) => 'J' + i), compo, graine: graine(compo, n, main, centre), lien, opts: { nuit: 'chacun', eveil: 'ensemble', capitaine: false, contes: false, rumeur: false, indices: 'jamais', ...opts } });
  const t = { s: [], p: [], lien, fin: null }; let e = it.next(), k = 0; const muets = new Set();
  while (!e.done && k++ < 5000) {
    const s = e.value, m = (s.moment === 'nuit' ? 'N' : s.moment === 'jour' ? 'J' : 'S') + (s.moment === 'soir' ? '' : s.nuit); if (s.nuit > max) break;
    let r;
    if (s.k === 'vague') {
      const i = ordre(s, m).find(i => s.scenes[i] && !muets.has(s.vague + ':' + i));
      if (i === undefined) r = { temps: t.touches || {} };
      else { const x = s.scenes[i]; let y = prive(x, i, m); if (y === undefined) y = x.k === 'choix' ? (x.choix.find(c => c.v === 'non') || x.choix[0]).v : x.k === 'cible' ? (x.min ? x.de.slice(-x.min) : []) : 1; if (y === 'temps') { muets.add(s.vague + ':' + i); continue; } t.p.push({ ...x, m, i, r: y, vague: s.vague }); r = { j: i, id: x.id, r: y }; }
    } else { r = pub(s, m); if (r === undefined) r = s.k === 'scrutin' ? {} : s.k === 'cible' ? (s.min ? s.de.slice(-s.min) : []) : s.k === 'leve' ? 'non' : 1; t.s.push({ ...s, m, r }); if (s.k === 'fin') t.fin = s; }
    e = it.next(r);
  }
  t.morts = m => t.s.filter(s => s.k === 'mort' && s.m === m).map(s => s.p + ':' + s.cause).sort();
  t.chez = (m, i, f = {}) => t.p.filter(s => s.m === m && s.i === i && Object.entries(f).every(([a, b]) => s[a] === b));
  return t;
}
const vise = o => (s, i) => (s.role === 'loup' && s.k === 'cible' ? o[i] : undefined);
test('téléphones : la meute est réveillée ensemble, et chacun voit ce que l’autre a choisi', () => {
  const t = jouerC([L, V, V, L, V, V, V, V], vise({ 0: [5], 3: [5] })), a = t.chez('N1', 0, { role: 'loup' })[0], b = t.chez('N1', 3, { role: 'loup' })[0]; egal(a.vague, b.vague, 'même moment'); egal([a.commun, a.meute], [1, [0, 3]]); egal(b.propositions, [[0, [5]]]); egal(t.morts('J1'), ['5:loups']);
});
test('téléphones : la meute n’est pas d’accord, pas de second vote, une victime parmi ses propositions, et la Sorcière voit la bonne', () => {
  const vus = new Set();
  for (const w of [[5, 6], [6, 5], [4, 7], [7, 6], [5, 4]]) {
    let dit; const t = jouerC([L, 'sorciere', V, L, V, V, V, V], (s, i, m) => (s.role === 'sorciere' && s.k === 'choix' ? (m === 'N1' ? (dit = s.txt, 'non') : 'non') : vise({ 0: [w[0]], 3: [w[1]] })(s, i))), v = [...new Set(t.p.filter(x => x.m === 'N1').map(x => x.vague))], mort = +t.morts('J1')[0].split(':')[0];
    egal(v.length, 2, 'deux vagues'); vrai(w.includes(mort), 'victime proposée'); vrai(dit.includes('attaqué J' + mort), dit); vus.add(w.indexOf(mort));
  }
  egal(vus.size, 2, 'le hasard ne favorise pas toujours le même loup');
});
test('téléphones : le temps s’arrête, le nom touché compte, le reste est perdu', () => {
  const compo = [L, 'protecteur', V, V, V, V, V], t0 = {}; const f = (s, i, m) => (m === 'N1' && [0, 1].includes(i) ? 'temps' : undefined);
  const it = jouerC(compo, f, { max: 1 }); egal(it.morts('J1'), [], 'personne n’a rien touché'); void t0;
});
test('téléphones : chacun a quelque chose à toucher la nuit', () => { const t = jouerC([L, 'voyante', 'chasseur', V, V, V, V], (s, i) => (s.role === 'loup' ? 'temps' : undefined), { max: 2 }); for (let i = 1; i < 7; i++) { vrai(t.chez('N1', i).length >= 1, 'J' + i + ' nuit 1'); vrai(t.chez('N2', i, { k: 'cible' }).length === 1, 'J' + i + ' nuit 2'); } });
test('première nuit : aucun soupçon, donc aucune rumeur au matin', () => { const t = jouerC([L, V, V, V, V, V, V], vise({ 0: [6] }), { opts: { rumeur: true }, max: 2 }); egal(t.p.filter(x => x.m === 'N1' && x.intuition).length, 0); egal(t.s.filter(s => s.rumeur && s.m === 'J1').length, 0); vrai(t.s.some(s => s.rumeur && s.m === 'J2'), 'rumeur du deuxième matin'); });
test('téléphones : le vote est compté tout seul, le capitaine compte double', () => {
  const t = jouerC([L, V, V, V, V, V, V], vise({ 0: [6] }), { opts: { capitaine: true, egalite: 'capitaine' }, max: 1, public: s => (s.k === 'scrutin' ? (s.election ? { 1: [1], 2: [1], 0: [0] } : { 0: [2], 1: [0], 2: [0], 3: [2], 4: [], 5: [2] }) : undefined) });
  const u = t.s.find(s => s.k === 'scores'); egal(u.urne, { 0: 3, 2: 3 }); egal(u.votes, { 0: 2, 1: 0, 2: 0, 3: 2, 4: null, 5: 2 }); egal(t.s.find(s => s.k === 'cible' && /tranche/.test(s.titre)).acteur, 1, 'le capitaine tranche sur son téléphone');
});
test('téléphones : vote secret, on ne dit pas qui a voté quoi', () => { const t = jouerC([L, V, V, V, V, V], vise({ 0: [5] }), { opts: { vote: 'secret' }, max: 1, public: s => (s.k === 'scrutin' ? { 1: [0], 2: [0] } : undefined) }); egal(t.s.find(s => s.k === 'scores').votes, null); egal(t.fin.gagnant, 'village'); });
test('téléphones : le Barbier agit depuis son écran, sans se dénoncer', () => {
  const t = jouerC([L, 'barbier', V, V, V, V, V], vise({ 0: [6] }), { max: 1, public: s => (s.k === 'debat' && s.lame != null ? `barbier:50:${s.lame}` : s.k === 'cible' && s.role === 'barbier' ? [0] : undefined) }); egal(t.s.find(s => s.k === 'debat').lame, 1); vrai(!t.s.some(s => /Qui est le Barbier/.test(s.titre || '')), 'personne ne demande qui il est'); egal(t.morts('J1'), ['0:rasoir', '6:loups']);
});
test('téléphones : la Servante et le Châtelain répondent en secret', () => {
  const t = jouerC([L, 'servante', 'voyante', V, V, V, V], vise({ 0: [6] }), { max: 1, public: s => (s.k === 'scrutin' ? { 1: [2], 3: [2] } : s.k === 'leve' ? 'oui' : undefined) }), l = t.s.find(s => s.k === 'leve'); egal([l.acteur, l.role], [1, 'servante']); vrai(/J2/.test(l.txt), l.txt); egal(t.lien.fiche(1).role, 'voyante'); egal(t.s.find(s => s.k === 'carte').acteur, 1);
  const u = jouerC([L, 'chatelain', V, V, V, V, V], vise({ 0: [1] }), { opts: { revele: 'rien' }, max: 1, public: s => (s.k === 'scrutin' ? { 2: [3], 4: [3] } : undefined) }), c = u.s.find(s => s.k === 'leve'); egal(c.acteur, null, 'le Châtelain est mort, mais la table ne le sait pas'); egal(u.morts('J1').length, 2);
});
test('téléphones, l’un après l’autre : une personne à la fois, sauf la meute', () => {
  const t = jouerC([L, 'voyante', V, L, V, V, V, V], vise({ 0: [5], 3: [5] }), { opts: { eveil: 'tour' }, max: 1 }), v = Object.values(t.p.filter(x => x.m === 'N1').reduce((a, x) => { (a[x.vague] ||= new Set()).add(x.i); return a; }, {})).map(x => [...x].sort());
  egal(v.length, 7); egal(v.filter(x => x.length > 1), [[0, 3]]); egal(t.morts('J1'), ['5:loups']);
});
// ---------- Chaque rôle est appelé à voix haute, téléphone en main ----------
const A = { opts: { eveil: 'appels' } }, appels = (t, m) => t.s.filter(s => s.m === m && s.k === 'voix' && s.dort).map(s => s.dit[0].replace(/^b_|_off$/g, ''));
test('appels : les rôles sont appelés l’un après l’autre, et la meute ouvre les yeux ensemble', () => {
  const t = jouerC([L, 'voyante', V, L, 'sorciere', V, V, V], vise({ 0: [5], 3: [5] }), { ...A, max: 1 }); egal(appels(t, 'N1'), ['voyante', 'loup', 'sorciere']); egal(t.morts('J1'), ['5:loups']);
  const q = {}; for (const x of t.p.filter(x => x.m === 'N1')) (q[x.vague] ||= new Set()).add(x.i); egal(Object.values(q).map(x => [...x].sort()), [[1], [0, 3], [4]]); egal(t.chez('N1', 2).length + t.chez('N1', 5).length, 0, 'un villageois dort');
});
test('appels : la Sorcière voit la victime, et la sauve', () => { let vu; const t = jouerC([L, 'sorciere', V, V, V, V], (s, i) => (s.role === 'sorciere' && s.k === 'choix' ? (vu = s.txt, 'vie4') : vise({ 0: [4] })(s, i)), { ...A, max: 1 }); vrai(/J4/.test(vu), vu); egal(t.morts('J1'), []); });
test('appels : une carte morte en secret est appelée quand même, dans le vide', () => {
  const t = jouerC([L, 'voyante', V, V, V, V, V], vise({ 0: [1] }), { opts: { eveil: 'appels', revele: 'rien' }, max: 2 }); egal(t.morts('J1'), ['1:loups']); egal(appels(t, 'N2'), ['voyante', 'loup']); egal(t.chez('N2', 1).length, 0);
  const u = jouerC([L, 'voyante', V, V, V, V, V], vise({ 0: [1] }), { ...A, max: 2 }); egal(appels(u, 'N2'), ['loup'], 'sa carte a été montrée : on ne l’appelle plus');
});
test('appels : Cupidon choisit, puis les amoureux se reconnaissent', () => {
  const t = jouerC([L, 'cupidon', V, V, V, V, V], (s, i) => (s.role === 'cupidon' && s.k === 'cible' ? [2, 3] : vise({ 0: [4] })(s, i)), { ...A, max: 1 }), a = t.p.filter(x => x.m === 'N1' && x.k === 'info'); egal(a.map(x => x.i).sort(), [2, 3]); egal(a[0].vague, a[1].vague, 'ensemble');
});
test('appels : une morsure se lit quand tout le monde regarde son écran', () => {
  const t = jouerC(['enrage', L, V, V, V, V, V, V, V], (s, i) => (s.role === 'enrage' && s.k === 'choix' ? '4' : vise({ 0: [4], 1: [4] })(s, i)), { ...A, max: 1 }), c = t.p.filter(x => x.m === 'N1'), v = c[c.length - 1].vague; egal(c.filter(x => x.vague === v).map(x => x.i).sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]); egal(t.morts('J1'), []); vrai(t.lien.fiche(4).loup, 'mordu');
});
test('appels : une partie commencée avant la mise à jour garde sa nuit', () => { const t = jouerC([L, 'voyante', V, V, V, V], vise({ 0: [4] }), { max: 1 }); egal(appels(t, 'N1'), []); });
test('indices du premier matin : très flous, jamais une preuve', () => {
  const vus = {}, dedans = {}, P = ['Manon', 'Lucas', 'Chloé', 'Mathis', 'Inès', 'Hugo', 'Zoé', 'Karim', 'Léa', 'Tom'];
  for (let g = 1; g < 900; g++) {
    const n = 4 + (g % 7), noms = P.slice(0, n), lien = {}, compo = n < 7 ? { loup: 1, villageois: n - 1 } : { loup: 2, villageois: n - 2 }, it = partie({ noms, compo, graine: g * 7919, lien, opts: { nuit: 'chacun', capitaine: false, contes: false, defis: false } }); let e = it.next(), ind = null, k = 0;
    while (!e.done && k++ < 400 && !(e.value.k === 'debat')) {
      const s = e.value; if (s.indice) ind = s; let r = s.k === 'scrutin' ? {} : 1;
      if (s.k === 'vague') { const i = +Object.keys(s.scenes)[0], x = s.scenes[i]; r = { j: i, id: x.id, r: x.k === 'cible' ? [x.de[(g + i) % x.de.length]] : x.k === 'choix' ? 'non' : 1 }; }
      e = it.next(r);
    }
    if (e.done || !ind) { vus.aucun = (vus.aucun || 0) + 1; continue; }
    const t = lien.table(), loup = i => lien.fiche(i).loup, viv = t.filter(p => p.vivant), q = ind.dit.filter(d => d.n !== undefined).map(d => d.n), d0 = ind.dit[0]; vus[d0] = (vus[d0] || 0) + 1; egal(e.value.rappel !== null, true, 'rappel pendant le débat');
    vrai(q.every(i => t[i].vivant), 'un mort est cité'); vrai(new Set(q).size === q.length, 'cité deux fois');
    if (d0 === 'indice_hesite') vrai(q.length === 3 && viv.length > 3, 'trois maisons');
    if (d0 === 'indice_traces') { vrai(q.length >= 3 && q.length <= 5 && q.length < viv.length, `traces ${q.length}/${viv.length}`); (dedans[n] ||= [0, 0])[q.some(loup) ? 0 : 1]++; }
    if (d0 === 'indice_chiens') { vrai(q.length === 1, 'un seul nom'); const d = viv.length > 8 ? 3 : 2, o = viv.map(p => p.i), k = o.indexOf(q[0]), l = o.filter((_, j) => { const x = Math.abs(j - k); return Math.min(x, o.length - x) <= d; }); vrai(l.some(loup) && l.length >= Math.min(5, viv.length), 'chiens'); }
  }
  for (const k of ['indice_hesite', 'indice_traces', 'indice_chiens']) vrai(vus[k] > 30, k + ' ' + JSON.stringify(vus));
  const oui = Object.values(dedans).reduce((a, x) => a + x[0], 0), non = Object.values(dedans).reduce((a, x) => a + x[1], 0); vrai(non > 10 && oui > 3 * non, `les traces doivent rester incertaines ${oui}/${non}`);
});
test('mini-jeu du matin : le village réussit ensemble, ou l’indice est perdu', () => {
  const vus = {};
  for (const nuit of ['chacun', 'tour']) for (const cas of ['gagne', 'juste', 'perdu', 'passe']) for (let g = 1; g < 40; g++) {
    const P = ['Manon', 'Lucas', 'Chloé', 'Hugo', 'Zoé', 'Tom', 'Léa'], lien = {}, it = partie({ noms: P, compo: { loup: 1, villageois: 6 }, graine: g * 77, lien, robots: [5], opts: { nuit, capitaine: false, contes: false } }); let e = it.next(), k = 0, d = null, ind = null, bilan = null;
    while (!e.done && k++ < 400 && e.value.k !== 'debat') {
      const s = e.value; let r = s.k === 'scrutin' ? {} : 1; if (s.indice) ind = s; if (s.defi) bilan = s;
      if (s.k === 'vague') { const i = +Object.keys(s.scenes)[0], x = s.scenes[i]; r = { j: i, id: x.id, r: x.k === 'cible' ? [x.de[0]] : 1 }; } else if (s.k === 'cible') r = s.de.slice(0, s.min);
      if (s.k === 'defi') { d = s; vus[s.jeu] = 1; vrai(nuit === 'chacun' || s.forme !== 'tel', 'jeu sur téléphone impossible ici'); if (s.forme !== 'tel') vrai(!s.qui.includes(5), 'une IA joue autour de la table'); vrai(s.besoin <= s.sur && s.besoin > s.sur / 2, 'seuil'); r = { gagne: { n: s.sur }, juste: { n: s.besoin }, perdu: { n: s.besoin - 1 }, passe: { passe: 1 } }[cas]; }
      e = it.next(r);
    }
    if (e.done) continue; vrai(!!d, 'pas de mini-jeu'); egal(!!ind, cas !== 'perdu', 'indice ' + cas); egal(!!bilan, cas !== 'passe', 'bilan'); vrai(!!e.value.rappel, 'rappel'); if (cas === 'perdu') vrai(/raté/.test(e.value.rappel), 'rappel du raté');
  }
  egal(Object.keys(vus).length, 13, 'tous les mini-jeux sortent ' + Object.keys(vus));
});
test('rumeur : le nom le plus soupçonné est annoncé au matin, et la Sorcière le voit pendant la nuit', () => {
  const f = (s, i, m) => (s.intuition ? [i === 2 ? 3 : 2] : s.role === 'loup' ? (m === 'N1' ? 'temps' : [5]) : undefined), t = jouerC([L, 'sorciere', V, V, V, V, V], f, { opts: { rumeur: true }, max: 2 }), x = t.chez('N2', 1, { role: 'sorciere' })[0];
  egal(t.s.find(s => s.rumeur).titre, 'J2'); egal(t.s.find(s => s.rumeur).m, 'J2'); vrai(/J2 \(5\)/.test(x.note), x.note);
  const u = jouer([L, 'sorciere', V, V, V, V, V], Object.fromEntries([['N1 0 loup', 'temps'], ['N2 0 loup', [5]], ...[1, 3, 4, 5, 6].map(i => [`N2 ${i} intuition`, [2]])]), { opts: { rumeur: true } }); vrai(u.s.some(s => s.rumeur && s.titre === 'J2'), 'dans le tour aussi');
});
// ---------- Égalité au vote : rien la première fois, un duel la deuxième ----------
// votes : { J1: [bulletins], J2: … }. Personne ne meurt la nuit.
const parVotes = (main, votes, { opts = {}, max = 3, duel } = {}) => jouerC(main, (s, i) => (s.role === 'loup' ? 'temps' : undefined), { opts, max, public: (s, m) => (s.k === 'scrutin' ? (s.election ? { 0: [votes.cap ?? 0], 1: [votes.cap ?? 0] } : votes[m] || {}) : s.k === 'duel' && duel ? duel(s) : undefined) });
const DEUX = { 0: [1], 1: [0], 2: [1], 3: [0] }, noms = (t, m) => t.s.filter(s => s.m === m && ['Égalité', 'Personne'].includes(s.titre)).map(s => s.titre);
test('égalité : rien la première fois, un duel la deuxième, et le perdant est condamné', () => {
  const t = parVotes([L, V, V, V, V, V, V], { J1: DEUX, J2: DEUX }, { duel: s => ({ p: 1, s: { 0: 410, 1: 900 } }) }), d = t.s.filter(s => s.k === 'duel');
  egal(t.morts('J1'), []); egal(noms(t, 'J1'), ['Égalité', 'Personne']); vrai(/prochain vote/.test(t.s.find(s => s.m === 'J1' && s.titre === 'Personne').txt), 'on prévient'); egal(d.length, 1); egal([d[0].m, d[0].qui], ['J2', [0, 1]]); egal(t.morts('J2'), ['1:vote']);
  egal(t.s.find(s => s.condamne).txt, 'Le duel a choisi.'); vrai(t.lien.journal().some(e => /^Duel entre J0 et J1\. J1 perd/.test(e.x)), 'récit : ' + t.lien.journal().map(e => e.x).join(' | '));
});
test('égalité : un vote qui condamne, ou un vote blanc, remet le compte à zéro', () => {
  const a = parVotes([L, V, V, V, V, V, V, V], { J1: DEUX, J2: { 0: [5], 1: [5] }, J3: DEUX }); egal(a.morts('J2'), ['5:vote']); egal(a.s.filter(s => s.k === 'duel').length, 0, 'après une condamnation'); egal(a.morts('J3'), []);
  const b = parVotes([L, V, V, V, V, V, V, V], { J1: DEUX, J2: { 0: [], 1: [] }, J3: DEUX }); egal(b.s.filter(s => s.k === 'duel').length, 0, 'après un vote blanc');
  const c = parVotes([L, V, V, V, V, V, V, V], { J1: DEUX, J2: DEUX, J3: DEUX }, { duel: () => ({ p: 0, s: {} }) }); egal(c.fin && c.fin.gagnant, 'village', 'le loup perd le duel');
});
test('égalité : les deux autres réglages', () => {
  const a = parVotes([L, V, V, V, V, V], { J1: DEUX }, { opts: { egalite: 'aussitot' }, max: 1 }); egal(a.s.filter(s => s.k === 'duel').map(s => s.m), ['J1']);
  const b = parVotes([L, V, V, V, V, V], { J1: DEUX, J2: DEUX, J3: DEUX }, { opts: { egalite: 'capitaine' } }); egal(b.s.filter(s => s.k === 'duel').length, 0); egal([b.morts('J1'), b.morts('J2'), b.morts('J3')], [[], [], []], 'sans capitaine, personne ne meurt');
});
test('égalité : le Bouc émissaire meurt à la place des autres, sans duel', () => { const t = parVotes([L, 'bouc', V, V, V, V, V], { J1: { 0: [2], 2: [0] }, J2: { 0: [2], 2: [0] } }, { max: 2 }); egal(t.morts('J1'), ['1:bouc']); egal(t.s.filter(s => s.k === 'duel').length, 0, 'la mort du Bouc remet le compte à zéro'); });
test('égalité : une réponse absurde ou un duel sans vainqueur, et le hasard choisit parmi eux', () => { for (const r of [1, null, { p: 9 }, { p: 5, s: {} }, {}]) { const t = parVotes([L, V, V, V, V, V, V, V], { J1: DEUX, J2: DEUX }, { max: 2, duel: () => r }); vrai(['0:vote', '1:vote'].includes(t.morts('J2')[0]), JSON.stringify(r) + ' ' + t.morts('J2')); } });
test('égalité : jamais deux fois de suite le même jeu', () => { const t = parVotes([L, V, V, V, V, V, V, V, V, V, V, V], { J1: DEUX, J2: { 2: [3], 3: [2] }, J3: { 4: [5], 5: [4] }, J4: { 6: [7], 7: [6] } }, { opts: { egalite: 'aussitot' }, max: 4, duel: s => ({ p: s.qui.find(i => i), s: {} }) }), j = t.s.filter(s => s.k === 'duel').map(s => s.jeu); egal(j.length, 4); vrai(j.every((x, i) => x !== j[i - 1]), j.join()); });
// La partie qui a donné l'idée : Robin (0) est capitaine et vote double, les deux amoureux (1 loup, 2 villageois) votent contre lui. Deux voix contre deux, pour toujours.
test('à trois, le capitaine contre les deux amoureux : le duel débloque la partie', () => {
  const compo = [V, L, V, 'cupidon'], prive = (s, i, m) => (s.role === 'cupidon' && s.k === 'cible' ? [1, 2] : s.role === 'loup' ? (m === 'N1' ? [3] : 'temps') : undefined), votes = { 0: [1], 1: [0], 2: [0] };
  for (const [perdant, gagne] of [[0, 'amoureux'], [1, 'village']]) {
    const t = jouerC(compo, prive, { opts: { capitaine: true }, max: 4, public: s => (s.k === 'scrutin' ? (s.election ? { 0: [0], 1: [0], 2: [0] } : votes) : s.k === 'duel' ? { p: perdant, s: { 0: 30, 1: 31 } } : undefined) }), u = t.s.find(s => s.k === 'scores' && s.m === 'J1');
    egal(u.urne, { 0: 2, 1: 2 }, 'deux contre deux'); egal(t.s.filter(s => s.k === 'duel').map(s => [s.m, s.qui]), [['J2', [0, 1]]]); egal(t.fin.gagnant, gagne);
  }
});
test('amoureux : chacun apprend quel est son camp, et rien de plus', () => {
  const dit = (main, a, b, plus = {}) => { const t = jouerC(main, (s, i) => (s.role === 'cupidon' && s.k === 'cible' ? [a, b] : s.role === 'loup' ? 'temps' : undefined), { max: 2, ...plus }); return [a, b].map(i => [t.lien.fiche(i).couple, (t.p.filter(x => x.i === i && /amoureux/.test(x.txt || ''))[0] || {}).txt || '']); };
  const m = dit([L, V, 'cupidon', V, V, V], 0, 1); egal(m.map(x => x[0]), ['nous', 'selon']); vrai(/Ton camp n’est plus la meute, c’est J1\./.test(m[0][1]), m[0][1]); vrai(/Si vos camps sont différents/.test(m[1][1]) && !/meute|J0/.test(m[1][1]), m[1][1]);
  egal(dit([L, L, 'cupidon', V, V, V, V], 0, 1).map(x => x[0]), ['meute', 'meute']); egal(dit([V, V, 'cupidon', L, V, V], 0, 1).map(x => x[0]), ['selon', 'selon']);
  egal(dit([L, 'traitre', 'cupidon', V, V, V, V], 0, 1).map(x => x[0]), ['selon', 'selon'], 'un loup ne devine pas le Traître'); egal(dit([L, V, 'cupidon', 'traitre', V, V, V], 0, 1).map(x => x[0]), ['selon', 'selon'], 'ni qu’il ne l’est pas');
  egal(dit([L, 'solitaire', 'cupidon', V, V, V, V, V], 0, 1).map(x => x[0]), ['selon', 'seuls'], 'ni le Loup solitaire');
});
test('un seul téléphone : main levée, on demande qui est à égalité, sauf s’il ne reste que deux joueurs', () => {
  const t = jouer([L, V, V, V, V, V], { 'N1 loup': 'temps', 'N2 loup': 'temps', 'N1 0 loup': 'temps', 'N2 0 loup': 'temps', 'J1 vote': 'egalite', 'J2 vote': 'egalite', 'J2  Qui est à égalité ?': [2, 4], 'J2 duel': s => ({ p: s.qui[1], s: { 2: 300, 4: 500 } }) }, { max: 2 });
  egal(t.s.filter(s => s.titre === 'Qui est à égalité ?').map(s => [s.m, s.min, s.de.length]), [['J2', 2, 6]]); const d = t.s.find(s => s.k === 'duel'); egal([d.qui, d.face], [[2, 4], 1]); vrai(['lune', 'porte'].includes(d.jeu), d.jeu); egal(t.morts('J2'), ['4:vote']);
});
// ---------- Les mélanges tout prêts ----------
test('mélanges : dix par taille de table, tous jouables, tous différents, et chaque phrase dit vrai', () => {
  // Un rôle nommé dans la phrase doit être dans les cartes. L'Idiot du village y est appelé l'Idiot.
  const cite = (t, r) => [r === 'idiot' ? 'Idiot' : ROLES[r].nom, ROLES[r].pluriel].filter(Boolean).some(x => new RegExp(`(?<![\\p{L}-])${x}(?![\\p{L}])`, 'u').test(t.replace(/’/g, "'")));
  let cites = 0;
  for (let n = MIN; n <= MAX; n++) {
    const l = melanges(n); egal(l.length, 10, `à ${n}`); for (const k of ['id', 'nom', 'txt']) egal(new Set(l.map(m => m[k])).size, 10, `à ${n}, deux fois le même ${k}`);
    l.forEach((m, i) => {
      const ou = `${m.nom}, à ${n} :`; egal(verifier(m.compo, n), [], ou); vrai(Object.keys(m.compo).every(r => ROLES[r] && m.compo[r] <= ROLES[r].max && (!ROLES[r].pas || m.compo[r] === ROLES[r].pas)), ou + ' carte impossible');
      vrai(!l.some((x, j) => j < i && memesCartes(x.compo, m.compo)), ou + ' mêmes cartes qu’un autre'); vrai(m.id === 'ancienne' || (m.compo.villageois || 0) <= n * 0.36, ou + ' trop de villageois');
      vrai(m.txt.length <= 100 && !/[[\]|—]/.test(m.txt + m.nom) && m.nom.length <= 24, ou + ' texte ' + m.txt); egal(/(et|,) un loup\b/.test(m.txt) && nbLoups(m.compo) > 1, false, ou + ' un loup, ou des loups ?');
      for (const r of ORDRE) if (r !== 'villageois' && cite(m.txt, r)) { cites++; vrai(m.compo[r], `${ou} la phrase parle de ${ROLES[r].nom}, qui n’y est pas`); }
      vrai(!/amoureux|Cupidon/.test(m.txt) || m.compo.cupidon, ou + ' des amoureux sans Cupidon'); vrai(!/flûte/.test(m.txt) || m.compo.flute, ou + ' une flûte sans joueur'); egal(melange(n, m.id).nom, m.nom);
    });
  }
  vrai(cites > 300, 'des rôles sont bien cités : ' + cites); egal(memesCartes({ loup: 1, voyante: 0 }, { loup: 1 }), true); egal(memesCartes({ loup: 1 }, { loup: 2 }), false); egal(melanges(3), []);
});
void ROLES;
console.log(`${ok} scénarios conformes, ${ko} écart${ko > 1 ? 's' : ''}`); process.exit(ko ? 1 : 0);
