// L'écran de fin, et l'historique. Une partie finie reste sur chaque téléphone qui l'a jouée : on la rouvre quand on veut, telle qu'on l'a vue.
import { ROLES, nomRole } from './roles.js';
import { carte } from './carte.js';
import { listeBadges, meilleurFlair, vitrine } from './badges.js';
import { medaille, nomBadge, COLLECTION } from './collection.js';
import { lire, ecrire, oublier } from './stockage.js';
import { esc, med } from './outils.js';

export const TITRES_FIN = { village: 'Le village gagne', loups: 'Les loups gagnent', amoureux: 'Les amoureux gagnent', solitaire: 'Le Loup solitaire gagne', flute: 'Le Joueur de flûte gagne', assassin: 'L’Assassin gagne', sectaire: 'Le Sectaire gagne', ange: 'L’Ange gagne', aucun: 'Personne n’a survécu' };
export const cielDeFin = g => (g === 'village' ? 'aube' : g === 'loups' || g === 'aucun' ? 'sang' : 'crepuscule');
const NOCTURNES = ['loups', 'solitaire', 'assassin', 'poison', 'exorcisme', 'curiosite', 'feu', 'rouille'];
export const lignesDeScores = l => `<div class="lignes">${l.map(x => `<div><span><strong>${esc(x.n)}</strong>${x.g ? ` <span class="plus1">+${x.g}</span>` : ''}</span><b>${x.p} point${x.p > 1 ? 's' : ''}</b></div>`).join('')}</div>`;

// Les cartes des gagnants, ouvertes en éventail. Cinq au plus.
function mainGagnante(s) {
  if (!s.vainqueurs.length) return `<div class="triomphe">${carte('villageois', { mort: 1, inerte: 1, nom: 'Personne', epitaphe: 'Plus personne pour l’écrire.' })}</div>`;
  const l = s.vainqueurs.map(i => s.joueurs[i]).sort((a, b) => b.vivant - a.vivant).slice(0, 5), n = l.length, c = (n - 1) / 2; return `<div class="triomphe main-${n}">${l.map((j, k) => `<div style="--a:${(k - c).toFixed(1)};--k:${k}">${carte(j.role, { inerte: 1, nom: j.nom, fige: n > 3 })}</div>`).join('')}</div>`;
}
function detail(s, p) {
  const sort = p.vivant ? 'en vie' : !p.fin ? '' : p.fin.cause === 'depart' ? `parti le jour ${p.fin.n}` : ['vote', 'bouc'].includes(p.fin.cause) ? `condamné le jour ${p.fin.n}` : NOCTURNES.includes(p.fin.cause) ? `mort la nuit ${p.fin.n}` : `mort le jour ${p.fin.n}`;
  return [p.role !== p.carte ? `carte de départ : ${ROLES[p.carte].nom}` : '', p.infecte ? 'contaminé' : p.loup && !ROLES[p.role].loup ? 'passé chez les loups' : '', p.amour !== null ? `amoureux de ${s.joueurs[p.amour].nom}` : '', p.contrat ? 'contrat rempli' : '', sort].filter(Boolean).join(', ');
}
function recit(journal) {
  const jours = []; for (const e of journal) { const c = `${e.n}${e.m}`; if (!jours.length || jours[jours.length - 1].c !== c) jours.push({ c, t: e.m === 'soir' ? 'Avant la nuit' : e.m === 'nuit' ? `Nuit ${e.n}` : `Jour ${e.n}`, l: [] }); jours[jours.length - 1].l.push(e.x); }
  return `<div class="recit">${jours.map(x => `<h3>${x.t}</h3>${x.l.map(l => `<p>${esc(l)}</p>`).join('')}`).join('')}</div>`;
}
// Tout ce qu'on lit quand la partie est finie. relu : on la rouvre depuis l'historique, le récit est déjà déplié.
// Ce qui vient d'entrer dans la collection. gains : { joueur : [badges] }. Sur son téléphone, on ne voit que les siens.
function neufs(s, gains, moi) {
  const l = Object.entries(gains || {}).filter(([i, b]) => b.length && (!(moi >= 0) || +i === moi)); if (!l.length) return '';
  return `<section class="neufs${moi >= 0 ? '' : ' tous'}"><h3>${moi >= 0 ? 'Nouveau dans ta collection' : 'Nouveau dans les collections'}</h3>${l.map(([i, b]) => `<div>${moi >= 0 ? '' : `<p>${esc(s.joueurs[i].nom)}</p>`}<ul>${b.slice(0, 12).map((id, k) => `<li>${medaille(id, { i: k, n: 1 })}<b>${nomBadge(id)}</b>${COLLECTION[id].cat === 'role' ? '<span>Personnage</span>' : ''}</li>`).join('')}</ul></div>`).join('')}</section>`;
}
export function corpsDeFin(s, { robots = [], points = null, badges = {}, relu, gains, moi = -1 } = {}) {
  const g = new Set(s.vainqueurs), l = listeBadges(s, badges), nez = meilleurFlair(s, robots);
  return `${mainGagnante(s)}<h2>${TITRES_FIN[s.gagnant]}</h2>${s.vainqueurs.length ? `<p class="gagnants">${esc(s.vainqueurs.map(i => s.joueurs[i].nom).join(', '))}</p>` : ''}${moi >= 0 ? neufs(s, gains, moi) : ''}${l.length ? vitrine(l, moi) : ''}${moi >= 0 ? '' : neufs(s, gains, moi)}${nez && !l.some(b => b.id === 'flair') ? `<p>Meilleur flair : <b>${esc(nez.nom)}</b>, ${nez.flair[0]} ${nez.flair[0] > 1 ? 'soupçons justes' : 'soupçon juste'} sur ${nez.flair[1]}.</p>` : ''}<ul>${s.joueurs.slice().sort((a, b) => g.has(b.i) - g.has(a.i)).map(j => `<li class="j ${g.has(j.i) ? 'g' : ''}">${med(j.role, 0, !j.vivant)}<div><b>${esc(j.nom)}</b>, ${esc(nomRole(j.role, false))}<br><small>${esc(detail(s, j))}</small></div></li>`).join('')}</ul>${points && points.l.length ? `<section class="soiree"><h3>Scores de la soirée</h3><p class="doux">${points.parties > 1 ? `Après ${points.parties} parties.` : 'Première partie.'} Une victoire : 3 points. Rester en vie : 1. Meilleur flair : 1.</p>${lignesDeScores(points.l)}</section>` : ''}${s.journal.length ? `<details${relu ? ' open' : ''}><summary>Lire le récit de la partie</summary>${recit(s.journal)}</details>` : ''}`;
}

// ---------- L'historique ----------
const GARDEES = 60;
// Les statistiques (« palmares ») gardent deux cents parties en quelques mots ; « parties » garde les dernières en entier. moi : le joueur qui tenait ce téléphone.
export function garderPartie(d, s, { robots = [], points = null, badges = {}, moi = null }) {
  const p = { d, moi, robots, points, badges, s: { gagnant: s.gagnant, vainqueurs: s.vainqueurs, nuits: s.nuits, journal: s.journal, joueurs: s.joueurs.map(({ i, nom, carte: c, role, loup, infecte, vivant, fin, amour, contrat, flair }) => ({ i, nom, carte: c, role, loup, infecte, vivant, fin, amour, contrat, flair })) } };
  let l = [p, ...lire('parties', []).filter(x => x.d !== d)].slice(0, GARDEES); while (!ecrire('parties', l) && l.length > 1) l = l.slice(0, l.length >> 1);   // téléphone plein : les plus vieilles s'en vont
}
export const oublierParties = () => { oublier('palmares'); oublier('parties'); };
// Une partie d'avant l'historique n'a pas de récit, mais on sait encore qui jouait quoi.
export function partieGardee(d) {
  const p = lire('parties', []).find(x => x.d === d); if (p) return p; const h = lire('palmares', []).find(x => x.d === d); if (!h) return null;
  return { d, moi: null, robots: [], points: null, badges: Object.fromEntries(h.j.map((j, i) => [i, j.b || []])), s: { gagnant: h.g, nuits: h.n, journal: [], vainqueurs: h.j.map((j, i) => (j.v ? i : -1)).filter(i => i >= 0), joueurs: h.j.map((j, i) => ({ i, nom: j.n, carte: j.r, role: j.r, loup: !!ROLES[j.r].loup, vivant: !!j.s, fin: null, amour: null, flair: null })) } };
}
export const heure = d => { const x = new Date(d), j = new Date(), hier = new Date(j.getFullYear(), j.getMonth(), j.getDate() - 1), h = `${x.getHours()} h ${String(x.getMinutes()).padStart(2, '0')}`; return `${x.toDateString() === j.toDateString() ? 'Aujourd’hui' : x.toDateString() === hier.toDateString() ? 'Hier' : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(x.getFullYear() === j.getFullYear() ? {} : { year: 'numeric' }) })} à ${h}`; };
// Une ligne par partie : la carte qu'on avait, qui a gagné, quand, et si c'était nous.
export function lignesDesParties(h) {
  const entieres = new Map(lire('parties', []).map(p => [p.d, p]));
  return `<div class="lignes">${h.map(p => {
    const e = entieres.get(p.d), moi = e && e.moi !== null ? e.s.joueurs[e.moi] : null, n = e ? e.s.joueurs.length : p.j.length, r = moi ? moi.role : (p.j.find(j => j.v) || p.j[0] || { r: 'villageois' }).r;
    return `<button class="passee" data-partie="${p.d}">${med(r)}<span><strong>${TITRES_FIN[p.g]}</strong><small>${heure(p.d)}, ${n} joueurs${moi ? `. Tu étais ${esc(nomRole(moi.role, false))}` : ''}</small></span>${moi ? `<b>${e.s.vainqueurs.includes(e.moi) ? 'Gagné' : 'Perdu'}</b>` : ''}</button>`;
  }).join('')}</div>`;
}
