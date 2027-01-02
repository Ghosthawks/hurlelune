// Les badges de fin de partie, et les statistiques de chacun. Tout se calcule sur ce qui s'est vraiment passé.
import { ROLES } from './roles.js';
import { esc } from './outils.js';

import { BADGES, medaille, nomBadge } from './collection.js';
export { BADGES };
export const meilleurFlair = (s, robots = []) => s.joueurs.filter(j => j.flair && j.flair[0] && !robots.includes(j.i)).sort((a, b) => b.flair[0] / b.flair[1] - a.flair[0] / a.flair[1] || b.flair[0] - a.flair[0])[0] || null;

// Qui reçoit quoi : { numéro du joueur : [badges] }. Deux au plus par personne ; les badges de consolation vont à ceux qui n'ont rien d'autre.
// plus : { capitaine, jeux: { i: [réussis, joués] }, sabotages: { i: n } }, ce que le moteur ne sait pas.
export function attribuer(s, robots = [], plus = {}) {
  const H = s.joueurs.filter(j => !robots.includes(j.i)), r = {}, a = j => r[j.i] || [], v = new Set(s.vainqueurs), st = j => j.st || {}, donner = (j, id, maxi = 2) => { if (j && a(j).length < maxi && !a(j).includes(id)) (r[j.i] ||= []).push(id); };
  const loups = s.joueurs.filter(j => j.loup), premiers = (l, f) => { const m = Math.max(0, ...l.map(f)); return m > 0 ? l.filter(j => f(j) === m) : []; }, village = s.joueurs.filter(j => j.camp === 'village');
  if (['solitaire', 'flute', 'assassin', 'sectaire', 'ange'].includes(s.gagnant)) for (const j of H) if (v.has(j.i)) donner(j, 'solo');
  for (const j of H) if (j.amour !== null && j.amour !== undefined && j.vivant && s.joueurs[j.amour].vivant) donner(j, 'coeur');
  for (const j of H) { if (st(j).tir) donner(j, 'gachette'); if (st(j).sauve) donner(j, 'sauveur'); }
  if (s.gagnant === 'loups') {
    const debout = H.filter(j => j.loup && j.vivant); if (s.nuits > 1) donner(debout.sort((x, y) => (st(x).voix || 0) - (st(y).voix || 0))[0], 'menteur');
    if (loups.length > 1 && loups.every(j => j.vivant)) for (const j of H) if (j.loup) donner(j, 'meute');
  }
  for (const j of H) if (j.loup && plus.sabotages && plus.sabotages[j.i]) donner(j, 'saboteur');
  for (const j of H) if (!j.loup && st(j).vu) donner(j, 'oeil');
  donner(meilleurFlair(s, robots), 'flair');
  for (const j of premiers(H.filter(j => !j.loup && st(j).justes > 1 && st(j).justes * 2 >= st(j).votes), j => st(j).justes).slice(0, 2)) donner(j, 'juste');
  for (const j of H) if (st(j).vise && j.vivant && !j.loup) donner(j, 'miracule');
  if (s.gagnant === 'village') { const c = H.find(j => j.i === plus.capitaine); if (c && c.vivant && c.camp === 'village') donner(c, 'chef'); }
  if (plus.jeux) for (const j of premiers(H.filter(j => (plus.jeux[j.i] || [0, 0])[0] > 1), j => plus.jeux[j.i][0]).slice(0, 2)) donner(j, 'jeux');
  const reste = village.filter(j => j.vivant); if (reste.length === 1 && village.length > 2 && !robots.includes(reste[0].i)) donner(reste[0], 'debout');
  for (const j of H) if (j.vivant && !j.loup && s.nuits > 1 && st(j).voix === 0 && s.votes) donner(j, 'discret', 1);
  for (const j of H) if (j.fin && ['vote', 'bouc'].includes(j.fin.cause) && !j.loup && j.camp === 'village') donner(j, 'innocent', 1);
  const morts = s.joueurs.filter(j => j.fin && j.fin.cause !== 'depart').sort((x, y) => x.fin.n - y.fin.n || (x.fin.m === 'jour') - (y.fin.m === 'jour')), t = morts[0]; if (t && !robots.includes(t.i) && (!morts[1] || morts[1].fin.n !== t.fin.n || morts[1].fin.m !== t.fin.m)) donner(t, 'premier', 1);
  // Personne ne repart les mains vides : du plus rare au plus simple, jusqu'à ce que chacun ait le sien.
  const cause = j => (j.fin ? j.fin.cause : ''), plusVise = premiers(H.filter(j => st(j).voix > 1), j => st(j).voix), electeurs = premiers(H.filter(j => st(j).votes > 1), j => st(j).votes);
  for (const j of H) {
    if (j.contrat) donner(j, 'contrat'); if (cause(j) === 'chagrin') donner(j, 'veuf'); if (['feu', 'exorcisme'].includes(cause(j))) donner(j, 'cuit'); if (cause(j) === 'balle') donner(j, 'balle'); if (['rasoir', 'barbier'].includes(cause(j))) donner(j, 'rase');
    if (j.loup && ['vote', 'bouc'].includes(cause(j))) donner(j, 'demasque', 1); if (v.has(j.i) && !j.vivant) donner(j, 'posthume', 1); if (j.role !== j.carte || j.infecte) donner(j, 'girouette', 1); if (j.charme) donner(j, 'envoute', 1);
  }
  for (const [l, id] of [[plusVise.length < 3 ? plusVise : [], 'aimant'], [H.filter(j => st(j).votes > 1 && !st(j).justes && !j.loup), 'myope'], [H.filter(j => j.amour !== null && j.amour !== undefined), 'foudre'], [H.filter(j => cause(j) === 'loups'), 'croque'], [H.filter(j => v.has(j.i) && j.role === 'villageois'), 'paysan'],
    [s.nuits > 4 ? H.filter(j => j.vivant) : [], 'marathon'], [s.nuits < 3 ? H.filter(j => v.has(j.i)) : [], 'eclair'], [electeurs.length < 4 ? electeurs : [], 'electeur'], [H.filter(j => j.vivant), 'survivant'], [H.filter(j => v.has(j.i)), 'equipe'], [H, 'joueur']]) for (const j of l) donner(j, id, 1);
  return r;
}

// Tous les badges d'une partie, à la suite : [{ i, nom, id }]
export const listeBadges = (s, badges) => Object.keys(BADGES).flatMap(id => s.joueurs.filter(j => (badges[j.i] || []).includes(id)).map(j => ({ i: j.i, nom: j.nom, id })));
// Un joueur sur son téléphone voit d'abord les siens.
export const vitrine = (tous, moi) => { const l = moi >= 0 ? [...tous.filter(x => x.i === moi), ...tous.filter(x => x.i !== moi)] : tous; return `<section class="badges"><h3>Les badges de la partie</h3><ul class="vitrine">${l.map(x => `<li data-badge="${x.id}"${x.i === moi ? ' class="mien"' : ''}>${medaille(x.id)}<b>${nomBadge(x.id)}</b><span>${esc(x.nom)}</span></li>`).join('')}</ul></section>`; };

// Ce que dit le narrateur : une phrase par badge, puis les prénoms. Cinq badges au plus, pour ne pas retenir la table : les quatre plus beaux, et le dernier pour rire.
export const annonces = tous => { const l = tous.filter(x => BADGES[x.id].dit), t = [...new Set(l.map(x => x.id))], ids = t.length > 5 ? [...t.slice(0, 4), t[t.length - 1]] : t; return ids.length ? ['bd_ouvre', { p: 350 }, ...ids.flatMap(id => [`bd_${id}`, ...l.filter(x => x.id === id).flatMap((x, k, q) => (k && k === q.length - 1 ? ['et', { n: x.i }] : [{ n: x.i }])), { p: 450 }])] : []; };
// Le badge dont parle le narrateur s'allume, sur tous les téléphones. L'écran ne le suit que si personne ne l'a déjà fait défiler.
export function suivreAnnonce(page, son) {
  const z = page.querySelector('.badges'); if (!z) return; let libre = true; const lache = () => { libre = false; }; for (const e of ['pointerdown', 'wheel', 'keydown']) page.addEventListener(e, lache, { once: true, passive: true });
  son.surClip = c => {
    if (!z.isConnected) { son.surClip = null; return; } const id = (/^bd_(\w+)/.exec(c) || [])[1]; if (!id && c === 'et') return;
    const l = id ? [...z.querySelectorAll(`[data-badge="${id}"]`)] : []; z.classList.toggle('annonce', l.length > 0); for (const x of z.querySelectorAll('.la')) x.classList.remove('la'); for (const x of l) x.classList.add('la');
    if (l[0] && libre) l[0].scrollIntoView({ block: 'nearest', behavior: document.documentElement.classList.contains('calme') ? 'auto' : 'smooth' });
  };
}

// ---------- Les statistiques d'un joueur ----------
// h : les parties gardées dans le palmarès, de la plus récente à la plus ancienne. cle : ce qui reconnaît un prénom.
export function statistiques(h, nom, cle) {
  const c = cle(nom), l = h.map(p => ({ p, j: p.j.find(x => cle(x.n) === c) })).filter(x => x.j), r = { n: l.length, v: 0, s: 0, camps: { village: [0, 0], loups: [0, 0], solo: [0, 0] }, cartes: {}, badges: {}, serie: 0, record: 0 }; let suite = 0, ouverte = true;
  for (const { j } of l) {
    r.v += j.v; r.s += j.s; const k = j.l ? 'loups' : ROLES[j.r] && ROLES[j.r].camp === 'solo' ? 'solo' : 'village'; r.camps[k][1]++; r.camps[k][0] += j.v; r.cartes[j.r] = (r.cartes[j.r] || 0) + 1; for (const b of j.b || []) if (BADGES[b]) r.badges[b] = (r.badges[b] || 0) + 1;
    if (j.v) { suite++; if (ouverte) r.serie = suite; } else { suite = 0; ouverte = false; } r.record = Math.max(r.record, suite);
  }
  r.carte = Object.keys(r.cartes).sort((a, b) => r.cartes[b] - r.cartes[a])[0] || null; return r;
}
