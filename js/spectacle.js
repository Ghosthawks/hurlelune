// Les grands moments : un nom qui tombe, une voix qui se pose, la mort qui frappe, le débat qui se tend, et le final.
import { $, $$, esc, ciel, corps, dormir, soigner } from './outils.js';
import { calme } from './holo.js';
import { carte } from './carte.js';
import { emblemes, sceau, changerSceau } from './emblemes.js';
import { PEUT_VIBRER } from './alertes.js';

// La nuit, le grand dessin du pouvoir, derrière les noms. Chacun est assombri pour éclairer le visage exactement comme les autres.
const POUVOIRS = { voyante: 0.116, medecin: 0.128, sorciere: 0.11, loup: 0.139, protecteur: 0.12, renard: 0.139, corbeau: 0.135, veilleur: 0.177, aubergiste: 0.104, sonneur: 0.153, juge: 0.134, dictateur: 0.139, garde: 0.077, institutrice: 0.102, medium: 0.187, comedien: 0.117, pyromane: 0.124, detective: 0.192, confesseur: 0.305, fouine: 0.219, rebouteux: 0.143, flute: 0.149, devin: 0.124, assassin: 0.253, exorciste: 0.193, vorace: 0.128, solitaire: 0.123, enrage: 0.124, louve: 0.107, cupidon: 0.323, voleur: 0.119, chienloup: 0.117, enfant: 0.109, heritier: 0.08, traitre: 0.132, mercenaire: 0.115, colosse: 0.091, boulanger: 0.301, petite: 0.107, village: 0.11 };
export const pouvoir = role => { const n = POUVOIRS[role] ? role : 'village'; return `<i class="pouvoir" style="background-image:url(img/pouvoir-${n}.webp);opacity:${POUVOIRS[n]}" aria-hidden="true"></i>`; };

// ---------- La main qui tient le téléphone ----------
// Aux grands moments, tous les téléphones vibrent. Plus fort pour celui qui est concerné.
const COUPS = { mort: [40, 70, 190], vote: [30, 60, 30, 60, 140], victoire: [60, 60, 60, 60, 60, 60, 320], voix: [14], coeur: [24, 90, 16] }, FORCE = { douce: .5, normale: .8, forte: 1.25 };
export function secouer(app, quoi) { const f = app.reglages.vibration; if (f === 'aucune' || !PEUT_VIBRER || document.hidden) return; try { navigator.vibrate(COUPS[quoi].map((x, i) => (i % 2 ? x : Math.round(x * (FORCE[f] || 1))))); } catch { /* refusé */ } }
// L'écran encaisse le coup.
export function choc(force = 1) {
  if (calme()) return; const v = $('#vue'), d = [0, -13, 10, -7, 5, -2, 0]; v.animate(d.map((y, i) => ({ transform: `translate(${(i % 2 ? 4 : -4) * force * (i && i < 6 ? 1 : 0)}px, ${y * force}px)` })), { duration: 420, easing: 'linear' });
}
function eclair(couleur) { if (calme()) return; const e = document.createElement('i'); e.className = 'eclair'; e.style.background = couleur; corps.append(e); e.animate([{ opacity: .92 }, { opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.1, .6, .3, 1)' }).finished.catch(() => {}).then(() => e.remove()); }

// ---------- Ce qui s'abat ----------
// La nuit, ce sont toujours des griffes : montrer un poison dirait à tout le monde que la Sorcière a joué.
const ARME = { vote: 'vote', sentence: 'vote', bouc: 'vote', dictateur: 'vote', barbier: 'vote', balle: 'balle', chagrin: 'chagrin', feu: 'feu', rouille: 'rouille', rasoir: 'rasoir', colosse: 'colosse' };
export const arme = cause => ARME[cause] || 'nuit';
export const prechargerArmes = () => { for (const n of ['nuit', 'vote', 'balle', 'chagrin']) new Image().src = `img/mort-${n}.webp`; };
export const fondArme = cause => `<i class="arme ${arme(cause)}" style="background-image:url(img/mort-${arme(cause)}.webp)" aria-hidden="true"></i>`;
const GESTES = {   // chaque arme a son geste
  nuit: [[{ clipPath: 'polygon(0 0, 100% 0, 100% 0, 0 0)' }, { clipPath: 'polygon(0 0, 100% 0, 100% 140%, 0 100%)' }], 230, 'cubic-bezier(.3, 0, .6, 1)'],
  vote: [[{ transform: 'translateY(75%)' }, { transform: 'translateY(-4%)', offset: .7 }, { transform: 'none' }], 520, 'cubic-bezier(.2, .8, .3, 1)'],
  feu: [[{ transform: 'translateY(80%) scaleY(.6)' }, { transform: 'translateY(-3%) scaleY(1.06)', offset: .75 }, { transform: 'none' }], 620, 'cubic-bezier(.2, .7, .3, 1)'],
  balle: [[{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .5 }, { transform: 'none' }], 200, 'ease-out'],
  rouille: [[{ transform: 'translateY(-110%)' }, { transform: 'translateY(3%)', offset: .6 }, { transform: 'none' }], 300, 'cubic-bezier(.5, 0, .9, .6)'],
  rasoir: [[{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 210, 'ease-in'],
  chagrin: [[{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .45 }, { transform: 'none' }], 420, 'ease-out'],
  colosse: [[{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: .6 }, { transform: 'none' }], 240, 'ease-in'],
};
export function frapper(p, cause) { const a = $('.arme', p); if (!a || a.classList.contains('la')) return; a.classList.add('la'); eclair(['balle', 'rasoir'].includes(arme(cause)) ? '#e8e2d2' : '#d63426'); choc(1.1); if (calme()) return; const [i, duration, easing] = GESTES[arme(cause)]; a.animate(i, { duration, easing }); }

// ---------- Un nom qui tombe ----------
// Les emblèmes des vivants défilent, de plus en plus vite, jusqu'au nom.
export const loterie = () => '<div class="loterie" aria-hidden="true"><i class="emb"></i></div>';
export function defiler(p, noms, vivants) {
  const z = $('.loterie', p), e = $('.emb', z), l = emblemes(noms); let fini = false, avant = -1; if (!vivants.length) vivants = noms.map((_, i) => i);
  (async () => { let pas = 210; while (!fini && z.isConnected) { let i; do { i = vivants[Math.floor(Math.random() * vivants.length)]; } while (i === avant && vivants.length > 1); avant = i; changerSceau(e, l[i]); if (!calme()) e.animate([{ transform: 'translateY(-26%) scale(.94)', opacity: .15 }, { transform: 'none', opacity: 1 }], { duration: Math.min(150, pas), easing: 'ease-out' }); await dormir(calme() ? 600 : pas); pas = Math.max(75, pas * .955); } })();
  return { poser(i) { if (fini) return; fini = true; changerSceau(e, l[i]); z.classList.add('pose'); if (!calme()) e.animate([{ transform: 'scale(2.3)' }, { transform: 'scale(.93)', offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'ease-in' }); }, arreter() { fini = true; } };
}
export function claquer(h, texte, maxi) {   // le nom, énorme, d'un seul coup
  if (!h || h.dataset.dit) return; h.dataset.dit = 1; h.textContent = texte; soigner(h); h.classList.add('dit'); ajuster(h, maxi); if (!calme()) h.animate([{ transform: 'scale(2.7)', opacity: 0, filter: 'blur(5px)' }, { transform: 'scale(.95)', opacity: 1, filter: 'none', offset: .55 }, { transform: 'scale(1.02)', offset: .78 }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 380, easing: 'cubic-bezier(.4, 0, .8, .5)' });
}
// Un long prénom doit tenir sur une ligne, aussi grand que possible.
export function ajuster(h, maxi = 88) { const e = h.parentElement, c = e && getComputedStyle(e), l = (e ? e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) : innerWidth) - 4; h.style.fontSize = maxi + 'px'; const s = h.scrollWidth; if (s > l) h.style.fontSize = Math.max(38, Math.floor(maxi * l / s) - 1) + 'px'; }

// ---------- Le dépouillement : une voix après l'autre ----------
// votes : [[qui, contre]] si le vote est public, ou seulement les noms dans un vote secret. La voix qui décide tombe la dernière.
export function ordreDesVoix(urne, votes, marques = {}) {
  const l = []; let n = 0; for (const [i, v] of Object.entries(urne)) { const de = votes ? Object.entries(votes).filter(x => x[1] === +i).map(x => +x[0]) : []; let reste = v; for (let k = 0; k < (marques[i] || 0); k++) { l.push({ i: +i, corbeau: 1 }); reste--; } for (const q of de) { l.push({ i: +i, de: q }); reste--; } while (reste-- > 0) { const d = l.findLast(x => x.i === +i && x.de !== undefined); if (d && votes) d.double = 1; else l.push({ i: +i }); } n += v; }
  const h = l.map((x, k) => [Math.sin((x.i + 1) * 91.7 + k * 37.3 + n) * 1e4 % 1, x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), tete = +Object.entries(urne).sort((a, b) => b[1] - a[1])[0]?.[0], d = h.findLastIndex(x => x.i === tete); if (d >= 0) h.push(h.splice(d, 1)[0]); return h;
}
export const rythmeDesVoix = n => Math.max(230, Math.min(760, 5200 / Math.max(1, n)));
const BATON = (t, x = 4 + (t % 5) * 7) => (t % 5 === 4 ? 'M0 20L29 5' : `M${x} 2q1.8 10 0 20`);
// Renvoie quand tout est compté. son(fort) : le coup de chaque bulletin.
export async function depouiller(p, { voix, noms, va, son, sceaux = emblemes(noms) }) {
  const pas = rythmeDesVoix(voix.length), n = {}, b = $('.bulletin', p); let k = 0;
  for (const v of voix) {
    if (!va()) return false; const r = $(`[data-rang="${v.i}"]`, p), dernier = ++k === voix.length, combien = v.double ? 2 : 1; if (dernier && voix.length > 2) { b.classList.add('attend'); await dormir(Math.min(900, pas * 1.6)); if (!va()) return false; b.classList.remove('attend'); }
    b.innerHTML = v.corbeau ? `<span>Le Corbeau</span><em>contre</em>${sceau(sceaux[v.i])}<b>${esc(noms[v.i])}</b>` : v.de !== undefined ? `${sceau(sceaux[v.de])}<span>${esc(noms[v.de])}</span><em>${v.double ? 'deux voix contre' : 'contre'}</em>${sceau(sceaux[v.i])}<b>${esc(noms[v.i])}</b>` : `<em>${v.double ? 'deux voix contre' : 'contre'}</em>${sceau(sceaux[v.i])}<b>${esc(noms[v.i])}</b>`; soigner(b);
    if (!calme()) b.animate([{ transform: 'translateY(-70%) rotateX(80deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: Math.min(190, pas * .5), easing: 'cubic-bezier(.2, .8, .3, 1)' });
    son(dernier, k / voix.length); await dormir(pas * .45); if (!va()) return false;
    for (let q = 0; q < combien; q++) { const t = n[v.i] = (n[v.i] || 0) + 1, z = $('.batons', r); let s = z.lastElementChild; if (t % 5 === 1) { z.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 30 24"></svg>'); s = z.lastElementChild; } s.insertAdjacentHTML('beforeend', `<path class="trace" d="${BATON(t - 1)}"/>`); }
    $('b', r).textContent = n[v.i]; r.style.setProperty('--part', n[v.i]); if (!calme()) r.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 170 }); const m = Math.max(...Object.values(n)); $$('[data-rang]', p).forEach(x => x.classList.toggle('tete', n[x.dataset.rang] === m)); await dormir(pas * .55);
  }
  b.classList.add('fini'); p.classList.add('compte'); return va();
}

// ---------- Le débat se tend ----------
// Les trente dernières secondes : la lune rougit, et le cœur bat de plus en plus fort. Les dix dernières, le jour s'éteint.
export const SEUIL = 30;
export function tendre(reste, total) { const q = total > SEUIL + 15 && reste <= SEUIL ? 1 - Math.max(0, reste) / SEUIL : 0; corps.classList.toggle('tendu', q > 0); corps.style.setProperty('--tension', q.toFixed(3)); if (q > 0 && reste <= 10) ciel('deuil'); else if (corps.dataset.ciel === 'deuil') ciel('jour'); return q; }
export const detendre = () => { corps.classList.remove('tendu'); corps.style.removeProperty('--tension'); };
