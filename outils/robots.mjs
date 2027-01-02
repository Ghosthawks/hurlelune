// Des tables entières de joueurs IA : vérifie que leurs réponses sont toujours permises, et mesure qui gagne.
import { partie, OPTIONS } from '../js/moteur.js';
import { composer, ROLES, ORDRE, verifier, cartesNecessaires, totalCartes, STYLES } from '../js/roles.js';
import { decider, voter, avis } from '../js/cerveau.js';
import { scoreIA, derniers } from '../js/defis.js';
const N = +(process.argv[2] || 2000), au = l => l[Math.floor(Math.random() * l.length)], gagne = {}, long = []; let refus = 0, duels = 0;
for (let g = 0; g < N; g++) {
  const n = 4 + (g % 12), styles = Object.keys(STYLES), compo = composer(n, au(styles)), lien = {}, nuit = au(['chacun', 'chacun', 'tour', 'appels']);
  const cfg = { noms: Array.from({ length: n }, (_, i) => 'J' + i), compo, graine: Math.floor(Math.random() * 2 ** 32) }, jeu = { cfg, lien, scenes: [], reponses: [] };
  const it = partie({ ...cfg, opts: { ...OPTIONS, nuit, mj: nuit === 'appels', contes: false, contamines: Math.random() < 0.5, vote: nuit === 'chacun' ? 'main' : 'secret', temps: 10 }, lien }); let e = it.next(), k = 0;
  const bon = (s, r) => { if (s.k === 'cible' && !(Array.isArray(r) && r.length >= s.min && r.length <= s.max && new Set(r).size === r.length && r.every(x => s.de.includes(x)))) { refus++; console.log('refusé', s.role, s.titre, JSON.stringify(s.de), s.min, s.max, JSON.stringify(r)); } if (s.k === 'choix' && !s.choix.some(c => c.v === r)) { refus++; console.log('refusé', s.role, r); } };
  while (!e.done) {
    if (++k > 4000) throw new Error('interminable'); const s = e.value; let r = 1;
    if (s.k === 'vague' && !Object.keys(s.scenes).length) r = { temps: {} };   // un rôle appelé que plus personne ne porte
    else if (s.k === 'vague') { const l = Object.keys(s.scenes).map(Number), i = au(l), x = s.scenes[i], y = decider(jeu, i, x); bon(x, y); r = { j: i, id: x.id, r: y }; }
    else if (s.k === 'scrutin') { r = {}; const u = {}; for (const i of s.votants) { r[i] = voter(jeu, i, s, u); if (r[i].length) { if (!s.de.includes(r[i][0])) { refus++; console.log('vote refusé'); } u[r[i][0]] = (u[r[i][0]] || 0) + 1; } } }
    else if (s.k === 'duel') { const x = Object.fromEntries(s.qui.map(i => [i, scoreIA(s.jeu)])); duels++; r = { p: derniers(s.jeu, s.qui, x)[0], s: x }; }
    else if (s.k === 'bulletin') r = voter(jeu, s.p, s); else if (s.k === 'leve') r = s.acteur === null ? 'non' : decider(jeu, s.acteur, s);
    else if (s.k === 'cible' || s.k === 'choix') { const i = s.main ?? s.acteur ?? (s.moment === 'nuit' && s.qui && s.qui.length ? s.qui[0] : lien.table().find(p => p.vivant).i); r = decider(jeu, i, s); bon(s, r); }
    if (s.k === 'debat') for (const p of lien.table()) if (p.vivant) avis(jeu, p.i);
    if (s.k === 'fin') { gagne[s.gagnant] = (gagne[s.gagnant] || 0) + 1; long.push(s.nuits); }
    jeu.scenes.push(s); jeu.reponses.push(r); e = it.next(r);
  }
}
console.log(N, 'tables', JSON.stringify(gagne), 'nuits en moyenne', (long.reduce((a, b) => a + b, 0) / long.length).toFixed(1), 'duels', duels, 'refus', refus);
if (refus) process.exit(1);
