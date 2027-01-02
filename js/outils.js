// Petits outils d'affichage partagés.
import { ROLES } from './roles.js';
import { RANG } from './cartes.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dormir = ms => new Promise(r => setTimeout(r, ms));
export const corps = document.body;
// Une typographie soignée : apostrophes courbes, une espace insécable pour qu'un « ? » ne se retrouve jamais seul à la ligne, et « fais-toi » jamais coupé en deux.
const LIES = /-(?=(?:toi|moi|le|la|les|lui|leur|nous|vous|tu|il|elle|ils|elles|on|je|ce|ci|là|y|en|t)(?![\p{L}]))/gu;
export const typo = t => t.replace(/'/g, '’').replace(/« /g, '«\u00a0').replace(/ (?=[?!:;»])/g, '\u00a0').replace(/(\d) (?=(?:s|min)\b)/g, '$1\u00a0').replace(LIES, '-\u2060');
export function soigner(racine) { const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const t = typo(n.data); if (t !== n.data) n.data = t; } return racine; }

const T = {
  crayon: '<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/>', qr: '<path d="M4 9V5a1 1 0 011-1h4M15 4h4a1 1 0 011 1v4M20 15v4a1 1 0 01-1 1h-4M9 20H5a1 1 0 01-1-1v-4M8 8h3v3H8zM13.500 13.500H16V16M8 14h2.500v2.500M14 8h2v2.500"/>', ajouter: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>', telephone: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M12 7v6M9.500 11l2.500 2.500 2.500-2.500M10.500 18h3"/>',
  retour: '<path d="M15 5l-7 7 7 7"/>', avant: '<path d="M9.500 6l6 6-6 6"/>', pause: '<path d="M9 5v14M15 5v14"/>', croix: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>',
  poignee: '<path d="M6 9h12M6 15h12"/>', son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18.200 6.300a8 8 0 010 11.400"/>',
  micro: '<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3"/>', coche: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  carte: '<rect x="6" y="3.500" width="12" height="17" rx="2.500"/><path d="M12 15.500c-2-1.400-3-2.600-3-4a1.600 1.600 0 013-.8 1.600 1.600 0 013 .8c0 1.400-1 2.600-3 4z"/>', partager: '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11.500v8h12v-8"/>',
  medaille: '<path d="M5 17.500h14M5.500 14.500L4 7l4.500 3L12 5l3.500 5L20 7l-1.500 7.500z"/>', tombe: '<path d="M7 20V9.500a5 5 0 0110 0V20M4.500 20h15M12 8.500v5M10 10.500h4"/>', rasoir: '<path d="M4 14.500l9.500-9.500 4 4L8 18.500H4z"/><path d="M13 20h7"/>',
  oeil: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  geste: '<path d="M8 12V6.500a1.500 1.500 0 013 0V11V5a1.500 1.500 0 013 0v6-4.500a1.500 1.500 0 013 0V14a6 6 0 01-6 6c-3 0-4.500-1.500-6-4l-1.500-3a1.500 1.500 0 012.500-1.500z"/>',
};
export const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${T[n]}</svg>`;

// Le petit portrait rond d'un rôle. « mort » : les yeux en croix.
export function med(id, q, mort) {
  const r = ROLES[id], c = r ? r.camp : 'village', k = RANG[id];
  return `<span class="med ${c}${mort ? ' mort' : ''}" aria-hidden="true"><i style="--c:${(k ?? 0) % 8};--r:${(k ?? 0) >> 3}"></i>${q > 1 ? `<em>${q}</em>` : ''}</span>`;
}

// La carte entière d'un rôle, en couleurs et en petit : pour la galerie, les mélanges et les éventails.
export function mini(id, q) { const k = RANG[id] ?? 0; return `<span class="mini" aria-hidden="true"><i style="--c:${k % 8};--r:${k >> 3}"></i>${q > 1 ? `<em>${q}</em>` : ''}</span>`; }

// Le papier du moment : noir le soir, crème le jour, rouge quand quelqu'un meurt. Le réglage « Couleurs » en décide aussi.
const PAPIERS = { jeu: { crepuscule: 'noir', aube: 'creme', jour: 'creme', sang: 'rouge', deuil: 'sang' }, clair: { crepuscule: 'creme', aube: 'creme', jour: 'creme', sang: 'rouge', deuil: 'sang' }, nuit: { crepuscule: 'noir', aube: 'noir', jour: 'noir', sang: 'sang', deuil: 'sang' } };
export function papier() { const c = corps.dataset.ciel; corps.dataset.papier = c === 'nuit' ? 'nuit' : (PAPIERS[corps.dataset.theme] || PAPIERS.jeu)[c] || 'noir'; }

// Quand le ciel change, l'écran réapparaît en douceur : jamais un texte sombre sur un fond qui n'a pas fini de s'éclaircir.
let virage;
export function ciel(nom, lune) {
  if (nom && corps.dataset.ciel !== nom) {
    corps.dataset.ciel = nom; papier(); corps.classList.remove('vire'); void corps.offsetWidth; corps.classList.add('vire'); clearTimeout(virage); virage = setTimeout(() => corps.classList.remove('vire'), 600);
    const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(corps).getPropertyValue('--fond').trim();
  }
  if (lune) corps.dataset.lune = lune;
}

// Après chaque changement d'écran, les touches sont ignorées un instant : un double appui ne valide pas l'écran suivant.
export const gel = { ms: 400, fin: 0 };
export const geler = () => { gel.fin = performance.now() + gel.ms; };
addEventListener('click', e => { if (performance.now() < gel.fin) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

let minuteur;
export function avis(texte, ms = 2600) {
  const a = $('#avis'); a.textContent = typo(texte); a.classList.add('vu'); clearTimeout(minuteur); minuteur = setTimeout(() => a.classList.remove('vu'), Math.max(ms, 1500 + texte.length * 60));   // le temps de le lire
}

let fermeture = null, avant = null;
export function feuille(html, { brancher, fermer, verrou } = {}) {
  const f = $('#feuille'); if (f.hidden) avant = document.activeElement;
  f.innerHTML = `<div class="papier" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; f.hidden = false; fermeture = fermer || null; f.dataset.verrou = verrou ? 1 : '';
  const p = soigner(f.firstChild), titre = $('h2', p); if (titre) { titre.id = 'titre-feuille'; p.setAttribute('aria-labelledby', titre.id); } derriere(true);
  f.onclick = e => { if (e.target === f && !verrou) fermerFeuille(); };
  geler(); if (brancher) brancher(p);
  const b = $('[data-doux]', p) || $('button, input', p); if (!p.contains(document.activeElement)) (b && !('ontouchstart' in window) ? b : p).focus({ preventScroll: true });
  return p;
}
// Tant qu'une fenêtre est ouverte, on ne peut plus toucher ni atteindre ce qu'il y a derrière.
const derriere = oui => { for (const q of ['#vue', '#souffleur', '#bulle']) { const e = $(q); if (e) e.inert = oui; } };
export function fermerFeuille(sansRappel) {
  const f = $('#feuille'); if (f.hidden) return false;
  if (!sansRappel) { const o = f.cloneNode(true); o.removeAttribute('id'); o.className = 'feuille-sort'; o.inert = true; corps.append(o); setTimeout(() => o.remove(), 170); }   // elle redescend au lieu de disparaître d'un coup
  f.hidden = true; f.innerHTML = ''; derriere(false); geler(); const g = fermeture; fermeture = null; if (g && !sansRappel) g();
  if (avant && avant.isConnected) avant.focus({ preventScroll: true });
  return true;
}
export const feuilleOuverte = () => !$('#feuille').hidden;
// Au clavier : Échap ferme la fenêtre, et les flèches passent d'un choix à l'autre.
addEventListener('keydown', e => {
  if (e.key === 'Escape' && feuilleOuverte() && !$('#feuille').dataset.verrou) { e.preventDefault(); return fermerFeuille(); }
  const c = e.target.closest && e.target.closest('[role="radio"]'), pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], g = c && pas && c.closest('[role="radiogroup"]'); if (!g) return;
  e.preventDefault(); const l = $$('[role="radio"]', g), b = l[(l.indexOf(c) + pas + l.length) % l.length]; b.focus(); b.click();
});

// danger : ce qui sera perdu ne se rattrape pas. Le bouton est rouge, et ce n'est pas lui qui est choisi d'avance.
export function demander(titre, texte, oui, non = 'Annuler', danger = false) {
  return new Promise(r => feuille(`<h2>${esc(titre)}</h2><p class="grand">${esc(texte)}</p><button class="b ${danger ? 'danger' : ''}" data-r="1">${esc(oui)}</button><button class="b s" data-r="0" ${danger ? 'data-doux' : ''}>${esc(non)}</button>`, {
    fermer: () => r(false),
    brancher: p => { p.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { fermerFeuille(true); r(b.dataset.r === '1'); } }; },
  }));
}
