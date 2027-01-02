// Les joueurs IA. Ils ne savent que ce que leur carte et la table leur apprennent, comme tout le monde : rien n'est lu dans le moteur.
import { ROLES } from './roles.js';

export const NOMS_IA = ['Gaspard', 'Ursule', 'Hector', 'Clotilde', 'Basile', 'Célestine', 'Anatole', 'Odette', 'Firmin', 'Hortense', 'Gustave', 'Eugénie', 'Aristide', 'Apolline', 'Clovis', 'Édith'];
const au = l => l[Math.floor(Math.random() * l.length)], melange = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const flair = (i, j, g) => { let h = (i + 1) * 7349 + (j + 1) * 9151 + (g % 65521) * 31; h = (h ^ (h >>> 7)) * 2654435761 >>> 0; return (h % 1000) / 1000; };   // une première impression, la même toute la partie

const CHERCHE = new Set(['voyante', 'medecin', 'detective', 'renard', 'confesseur', 'fouine', 'veilleur', 'devin', 'medium']), AIDE = new Set(['protecteur', 'aubergiste', 'marionnettiste', 'rebouteux', 'enfant']), MORD = new Set(['loup', 'vorace', 'solitaire', 'assassin', 'enrage']);

// Ce que le joueur i a vu, lu et entendu depuis le début de la partie.
export function memoire(jeu, i) {
  const noms = jeu.cfg.noms, f = jeu.lien.fiche(i), table = jeu.lien.table(), n = noms.length, sur = new Map(), doute = noms.map((_, j) => flair(i, j, jeu.cfg.graine) * 0.9), vus = new Set(), contre = noms.map(() => 0); let dernier = null, preuve = null;
  const chez = t => noms.indexOf(t), douter = (j, v) => { if (j >= 0 && j !== i) doute[j] += v; };
  for (const x of f.connus || []) sur.set(x, true);
  if (f.amour !== null && f.amour !== undefined) sur.set(f.amour, false);
  const lire = s => {
    if (s.k !== 'info') return; const l = s.liste || [], j = chez(s.titre);
    if (s.voit && j >= 0) { const loup = !!ROLES[s.voit].loup || !!s.mordu; sur.set(j, loup); if (loup) preuve = j; }
    else if (s.role === 'confesseur' && j >= 0) { const loup = /loups/.test(s.txt); sur.set(j, loup); if (loup) preuve = j; }
    else if (s.role === 'soeur' || s.role === 'frere') l.forEach(x => sur.set(x, false));
    else if (s.role === 'renard') l.forEach(x => (/Aucun/.test(s.titre) ? sur.set(x, false) : douter(x, 1.4)));
    else if (s.role === 'petite') l.forEach(x => douter(x, 1.4));
    else if (s.role === 'medecin') l.forEach(x => (s.mordu ? sur.set(x, true) : douter(x, -.3)));
    else if (s.role === 'detective' && l.length === 2) { const [a, b] = l; if (sur.has(a)) sur.set(b, /Même/.test(s.titre) === sur.get(a)); else if (sur.has(b)) sur.set(a, /Même/.test(s.titre) === sur.get(b)); }
  };
  let urne = null;
  for (const s of jeu.scenes) {
    if (s.k === 'vague') { const x = s.scenes[i]; if (x && !vus.has(x.id)) { vus.add(x.id); lire(x); } } else if (s.main === i || (s.main === undefined && s.moment === 'nuit' && s.qui && s.qui.includes(i))) lire(s);
    if (s.moment !== 'jour') continue;
    if (s.k === 'scores') { urne = s.votes || null; if (urne) for (const [v, c] of Object.entries(urne)) { if (c === i) { douter(+v, 0.5); } if (c !== null) contre[c]++; } }
    if (s.k === 'mort') {
      const loup = s.role ? !!ROLES[s.role].loup : s.camp ? s.camp === 'loups' : null; dernier = { p: s.p, loup, cause: s.cause };
      if (urne && loup !== null && s.cause === 'vote') for (const [v, c] of Object.entries(urne)) if (c !== null) douter(+v, c === s.p ? (loup ? -0.9 : 0.6) : loup ? 0.4 : -0.1);   // qui a voté contre un innocent, qui a épargné un loup
      if (s.cause === 'vote') urne = null;
    }
    if (s.indice || s.rumeur) for (const d of s.dit || []) if (d && d.n !== undefined) douter(d.n, s.rumeur ? 0.5 : 0.35);
  }
  const vivants = table.filter(p => p.vivant).map(p => p.i), loup = !!f.loup, note = j => (sur.has(j) ? (sur.get(j) ? 100 : -100) : doute[j]);
  return { i, n, loup, role: f.role, sur, note, preuve, contre, vivants, dernier, amour: f.amour ?? null, amis: new Set([i, ...(f.amour !== null && f.amour !== undefined ? [f.amour] : []), ...(loup ? [...sur].filter(x => x[1]).map(x => x[0]) : [])]) };
}
const tri = (l, f) => l.map(j => [f(j) + Math.random() * 0.25, j]).sort((a, b) => b[0] - a[0]).map(x => x[1]);

// Contre qui voter, ou qui accuser ? Un loup cherche un innocent déjà suspect, les autres suivent leur soupçon.
export function suspect(m, de = m.vivants, contre = m.contre) {
  const l = de.filter(j => !m.amis.has(j)); if (!l.length) return null;
  return tri(l, m.loup ? j => (m.sur.get(j) ? -50 : 0) + 0.5 * contre[j] + 0.6 * m.note(j) : j => m.note(j) + 0.12 * contre[j])[0];
}
const complet = (l, s, reste) => { const r = [...new Set(l)].filter(x => s.de.includes(x)).slice(0, s.max); for (const x of melange(reste || s.de)) { if (r.length >= s.min) break; if (!r.includes(x) && s.de.includes(x)) r.push(x); } return r; };

export function decider(jeu, i, s) {
  if (s.k === 'choix') return choisir(memoire(jeu, i), s);
  if (s.k === 'cible') return viser(memoire(jeu, i), s);
  if (s.k === 'leve') return Math.random() < 0.5 ? 'oui' : 'non';
  return 1;
}
function choisir(m, s) {
  const v = s.choix.map(c => c.v), non = v.find(x => x === 'non' || x === 'aucun'), autres = v.filter(x => x !== non);
  if (s.role === 'sorciere') {
    const vies = v.filter(x => /^(vie|benir)/.test(x) || /^\d+$/.test(x)), moi = vies.find(x => x === 'vie' + m.i || x === String(m.i)), mechant = m.vivants.some(j => m.sur.get(j) === true);
    if (moi) return moi; if (mechant && v.includes('mort')) return 'mort'; if (vies.length && Math.random() < 0.6) return au(vies); if (v.includes('mort') && s.nuit > 2 && Math.random() < 0.3) return 'mort'; return non || au(v);
  }
  if (non && Math.random() < 0.5) return non; return au(autres.length ? autres : v);
}
function viser(m, s) {
  const r = s.role, de = s.de, ennemis = tri(de.filter(j => !m.amis.has(j)), m.note), gentils = tri(de, j => -m.note(j));
  if (r === 'loup') { const dit = (s.propositions || []).flatMap(x => x[1]).filter(x => de.includes(x)); return complet([...dit, ...tri(de.filter(j => !m.amis.has(j)), j => Math.random() + 0.2 * m.contre[j])], s); }
  if (MORD.has(r)) return complet(melange(de.filter(j => !m.amis.has(j))), s);
  if (s.intuition) return complet(m.loup ? melange(de) : ennemis, s);
  if (CHERCHE.has(r)) return complet(tri(de.filter(j => !m.sur.has(j)), m.note), s);
  if (AIDE.has(r)) return complet(gentils, s);
  if (r === 'cupidon') return complet(melange(de), s);
  if (r === 'bouc') return complet(gentils.slice(0, Math.max(s.min, Math.ceil(de.length / 2))), s);
  if (!r) return complet(/Succession/.test(s.titre) ? gentils : ennemis, s);   // le capitaine
  const x = ennemis[0]; if (s.min === 0 && (x === undefined || (m.note(x) < 50 && Math.random() < 0.6))) return []; return complet(ennemis, s);
}

// Le matin, chaque joueur IA dit ce qu'il pense. Un loup ment, un innocent se trompe souvent.
export function avis(jeu, i) {
  const m = memoire(jeu, i), v = m.vivants, preuve = [...m.sur].filter(([j, l]) => l && !m.amis.has(j) && v.includes(j)).map(x => x[0]);
  if (!m.loup && preuve.length && m.preuve !== null && preuve.includes(m.preuve) && Math.random() < 0.75) return { t: 'sait', j: m.preuve };
  if (Math.random() < 0.16) return { t: 'muet' }; const j = suspect(m); if (j === null) return { t: 'muet' };
  if (m.loup && Math.random() < 0.07) return { t: 'sait', j };   // un loup se fait passer pour la Voyante
  const surs = [...m.sur].filter(([x, l]) => (m.loup ? l && x !== i : !l) && x !== i && v.includes(x)).map(x => x[0]); if (surs.length && Math.random() < 0.18) return { t: 'defend', j: au(surs) };
  return { t: 'accuse', j };
}
export const direAvis = (i, a) => ['ia_avis', { n: i }, 'ia_' + a.t, ...(a.j !== undefined ? [{ n: a.j }] : []), { p: 250 }];
export const ecrireAvis = (noms, i, a) => `${noms[i]} ${{ accuse: 'se méfie de', sait: 'dit avoir vu la carte d’un loup :', defend: 'se porte garant de', muet: 'n’a pas encore d’avis' }[a.t]}${a.j !== undefined ? ' ' + noms[a.j] : ''}.`.replace(/ de ([AEIOUYÀÂÉÈÊÎÔÛH])/i, (x, c) => (/h/i.test(c) ? x : ` d’${c}`));

// Son bulletin. S'il voit déjà les votes des autres, il peut suivre le mouvement.
export function voter(jeu, i, s, urne = {}) {
  const m = memoire(jeu, i), de = s.de.filter(j => s.soi || j !== i);
  if (s.election) return [Math.random() < 0.35 && de.includes(i) ? i : tri(de.filter(j => j !== i), j => (m.loup && m.amis.has(j) ? 1 : -m.note(j)))[0]];
  const contre = m.contre.map((c, j) => 0.3 * c + 1.3 * (urne[j] || 0)), j = suspect(m, de, contre); if (j === null || (Math.random() < 0.06 && m.note(j) < 50)) return []; return [j];
}
