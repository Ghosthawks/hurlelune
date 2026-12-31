// Petits outils d'affichage partagés.
import { ROLES } from './roles.js';
import { ICONES } from './icones.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dormir = ms => new Promise(r => setTimeout(r, ms));
export const corps = document.body;

const T = {
  retour: '<path d="M15 5l-7 7 7 7"/>', pause: '<path d="M9 5v14M15 5v14"/>', croix: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>',
  poignee: '<path d="M6 9h12M6 15h12"/>', son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18.200 6.300a8 8 0 010 11.400"/>',
  micro: '<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3"/>', coche: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  carte: '<rect x="6" y="3.500" width="12" height="17" rx="2.500"/><path d="M12 15.500c-2-1.400-3-2.600-3-4a1.600 1.600 0 013-.8 1.600 1.600 0 013 .8c0 1.400-1 2.600-3 4z"/>', partager: '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11.500v8h12v-8"/>',
  medaille: '<path d="M5 17.500h14M5.500 14.500L4 7l4.500 3L12 5l3.500 5L20 7l-1.500 7.500z"/>', tombe: '<path d="M7 20V9.500a5 5 0 0110 0V20M4.500 20h15M12 8.500v5M10 10.500h4"/>', rasoir: '<path d="M4 14.500l9.500-9.500 4 4L8 18.500H4z"/><path d="M13 20h7"/>',
  oeil: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  geste: '<path d="M8 12V6.500a1.500 1.500 0 013 0V11V5a1.500 1.500 0 013 0v6-4.500a1.500 1.500 0 013 0V14a6 6 0 01-6 6c-3 0-4.500-1.500-6-4l-1.500-3a1.500 1.500 0 012.500-1.500z"/>',
};
export const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${T[n]}</svg>`;

export function med(id, q) {
  const r = ROLES[id], c = r ? r.camp : 'village', i = r ? r.icone : id;
  return `<span class="med ${c}" aria-hidden="true"><svg viewBox="-90 -90 692 692"><circle cx="256" cy="256" r="340"/><g>${ICONES[i] || ''}</g></svg>${q > 1 ? `<em>${q}</em>` : ''}</span>`;
}

export function ciel(nom, lune) {
  if (nom && corps.dataset.ciel !== nom) {
    corps.dataset.ciel = nom;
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
  const a = $('#avis'); a.textContent = texte; a.classList.add('vu'); clearTimeout(minuteur); minuteur = setTimeout(() => a.classList.remove('vu'), ms);
}

let fermeture = null, avant = null;
export function feuille(html, { brancher, fermer, verrou } = {}) {
  const f = $('#feuille'); avant = document.activeElement;
  f.innerHTML = `<div class="papier" role="dialog" aria-modal="true">${html}</div>`; f.hidden = false; fermeture = fermer || null;
  f.onclick = e => { if (e.target === f && !verrou) fermerFeuille(); };
  geler(); if (brancher) brancher(f.firstChild);
  const b = $('button, input', f); if (b && !('ontouchstart' in window)) b.focus();
  return f.firstChild;
}
export function fermerFeuille(sansRappel) {
  const f = $('#feuille'); if (f.hidden) return false;
  f.hidden = true; f.innerHTML = ''; geler(); const g = fermeture; fermeture = null; if (g && !sansRappel) g();
  if (avant && avant.isConnected) avant.focus({ preventScroll: true });
  return true;
}
export const feuilleOuverte = () => !$('#feuille').hidden;

export function demander(titre, texte, oui, non = 'Annuler') {
  return new Promise(r => feuille(`<h2>${esc(titre)}</h2><p class="grand">${esc(texte)}</p><button class="b" data-r="1">${esc(oui)}</button><button class="b s" data-r="0">${esc(non)}</button>`, {
    fermer: () => r(false),
    brancher: p => { p.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { fermerFeuille(true); r(b.dataset.r === '1'); } }; },
  }));
}
