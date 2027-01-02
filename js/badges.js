// Les badges de fin de partie, et les statistiques de chacun. Tout se calcule sur ce qui s'est vraiment passé.
import { ICONES } from './icones.js';
import { ROLES } from './roles.js';
import { esc } from './outils.js';

export const BADGES = {
  solo: { nom: 'Seul contre tous', txt: 'Gagner sans personne à ses côtés.', icone: 'trophy', c: 'solo' },
  coeur: { nom: 'Grand amour', txt: 'Finir la partie en vie, tous les deux.', icone: 'linked-rings', c: 'solo' },
  gachette: { nom: 'Fine gâchette', txt: 'Abattre un loup d’une balle ou d’un coup de rasoir.', icone: 'musket' },
  sauveur: { nom: 'Ange gardien', txt: 'Sauver quelqu’un des loups.', icone: 'health-potion' },
  menteur: { nom: 'Meilleur menteur', txt: 'Gagner avec les loups, sans se faire prendre.', icone: 'domino-mask', c: 'loups' },
  meute: { nom: 'Meute soudée', txt: 'Gagner sans perdre un seul loup.', icone: 'wolf-howl', c: 'loups' },
  saboteur: { nom: 'Saboteur', txt: 'Être un loup, et faire rater le mini-jeu du village.', icone: 'spy', c: 'loups' },
  oeil: { nom: 'Troisième œil', txt: 'Voir la carte d’un loup pendant la nuit.', icone: 'third-eye' },
  flair: { nom: 'Fin limier', txt: 'Avoir les soupçons de la nuit les plus justes.', icone: 'magnifying-glass' },
  juste: { nom: 'Dans le mille', txt: 'Voter contre les loups plus souvent que les autres.', icone: 'bullseye' },
  miracule: { nom: 'Miraculé', txt: 'Être attaqué la nuit, et finir la partie debout.', icone: 'heart-wings' },
  chef: { nom: 'Grand capitaine', txt: 'Être encore capitaine quand le village gagne.', icone: 'imperial-crown' },
  jeux: { nom: 'As des mini-jeux', txt: 'Réussir le plus de mini-jeux du matin.', icone: 'podium' },
  debout: { nom: 'Dernier debout', txt: 'Être le seul villageois encore en vie.', icone: 'flying-flag' },
  discret: { nom: 'Passe-muraille', txt: 'Survivre sans une seule voix contre soi.', icone: 'invisible' },
  innocent: { nom: 'Erreur judiciaire', txt: 'Être condamné par le village, et innocent.', icone: 'injustice', c: 'perdu' },
  premier: { nom: 'Parti trop tôt', txt: 'Être le premier éliminé.', icone: 'ghost', c: 'perdu' },
};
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
  return r;
}

// ---------- Le cachet ----------
// Un bord dentelé, une couronne de hachures, et le signe du badge.
const DENTS = (() => { let d = ''; const n = 44; for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * Math.PI * 2, r = k % 2 ? 54.5 : 58.5; d += `${k ? 'L' : 'M'}${(60 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)}`; } return d + 'Z'; })();
export const sceau = (id, i = 0) => { const b = BADGES[id]; return b ? `<span class="sceau ${b.c || ''}" style="--i:${i}" aria-hidden="true"><svg viewBox="0 0 120 120"><path class="cire" d="${DENTS}"/><circle class="bord" cx="60" cy="60" r="50.5"/><circle class="hachure" cx="60" cy="60" r="46"/><circle class="bord" cx="60" cy="60" r="41.5"/><g transform="translate(32 32) scale(.1094)">${ICONES[b.icone]}</g></svg></span>` : ''; };
// Tous les badges d'une partie, à la suite : [{ i, nom, id }]
export const listeBadges = (s, badges) => Object.keys(BADGES).flatMap(id => s.joueurs.filter(j => (badges[j.i] || []).includes(id)).map(j => ({ i: j.i, nom: j.nom, id })));
export const vitrine = l => `<section class="badges"><h3>Les badges de la partie</h3><ul class="vitrine">${l.map(x => `<li data-badge="${x.id}">${sceau(x.id)}<b>${esc(BADGES[x.id].nom)}</b><span>${esc(x.nom)}</span></li>`).join('')}</ul></section>`;

// Ce que dit le narrateur : une phrase par badge, puis les prénoms. Sept badges au plus, pour ne pas retenir la table : les six plus beaux, et le dernier pour rire.
export const annonces = l => { const t = [...new Set(l.map(x => x.id))], ids = t.length > 7 ? [...t.slice(0, 6), t[t.length - 1]] : t; return ids.length ? ['bd_ouvre', { p: 350 }, ...ids.flatMap(id => [`bd_${id}`, ...l.filter(x => x.id === id).flatMap((x, k, q) => (k && k === q.length - 1 ? ['et', { n: x.i }] : [{ n: x.i }])), { p: 450 }])] : []; };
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
