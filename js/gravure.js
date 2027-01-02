// La scène vivante : les anneaux gravés qui vibrent avec la voix, le loup derrière la colline, la nuit qui tombe, les mâchoires.
import { $, $$, papier } from './outils.js';
import { DECOR, LUNE } from './decor.js';
import { peindreTete, image, calme } from './holo.js';
import { regard } from './carte.js';

const corps = document.body, TAU = Math.PI * 2, borner = (a, b, x) => Math.max(a, Math.min(b, x)), attendre = ms => new Promise(r => setTimeout(r, ms));
const joue = (e, images, o) => (e ? e.animate(images, { fill: 'both', easing: 'ease', ...o }).finished.catch(() => {}) : Promise.resolve());
let toile = null, x = null, encre = '#e8e2d2', sale = 4, naissance = -1e9, anciens = '';
const voix = new Float32Array(72), N = 18, P = 120;
// le trait n'est jamais parfait : chaque anneau a ses propres tremblements
const trembles = Array.from({ length: N + 60 }, (_, k) => { const a = Math.sin(k * 12.9) * 43, b = Math.sin(k * 78.2) * 51, c = Math.sin(k * 3.7) * 37; return Float32Array.from({ length: P }, (_, i) => { const t = (i / P) * TAU; return Math.sin(t * 3 + a) * .5 + Math.sin(t * 7 + b) * .32 + Math.sin(t * 13 + c) * .18; }); });
const PORTEE = { accueil: 15, centre: 14, tenue: 9, monte: 12, coin: 3, haut: 5, cachee: 0 };

export function monter() {
  const l = $('#lune'); l.innerHTML = '<div class="flotte"><canvas class="anneaux"></canvas><span id="disque-lune"></span></div>'; $('#disque-lune').innerHTML = LUNE; $('#decor').innerHTML = DECOR;
  if (!$('#ciel-fete')) { const c = document.createElement('canvas'); c.id = 'ciel-fete'; $('#decor').before(c); }
  if (!$('#passage')) { const p = document.createElement('div'); p.id = 'passage'; p.setAttribute('aria-hidden', 'true'); p.innerHTML = '<i class="noir"></i><i class="machoire haut"></i><i class="machoire basse"></i>'; corps.append(p); }
  toile = $('.anneaux'); toile.width = toile.height = Math.min(1500, Math.round(900 * Math.min(2, devicePixelRatio || 1))); x = toile.getContext('2d');
  new MutationObserver(changer).observe(corps, { attributes: true, attributeFilter: ['data-papier', 'data-lune', 'data-ciel'] }); changer();
}
function changer() {
  encre = getComputedStyle(corps).getPropertyValue('--encre').trim() || '#e8e2d2'; sale = 4; const j = corps.dataset.ciel === 'aube' && corps.dataset.papier === 'creme'; if (j && anciens !== 'aube') naissance = performance.now(); anciens = corps.dataset.ciel;
  if (nuit && (corps.dataset.ciel !== 'nuit' || !['centre', 'tenue'].includes(corps.dataset.lune))) finir();
}
// La voix part de la lune et s'éloigne d'anneau en anneau. Le jour, les anneaux deviennent des rayons.
function dessiner(t) {
  const L = toile.width, R = L / 6.4, n = PORTEE[corps.dataset.lune] ?? 10, soleil = ['jour', 'aube'].includes(corps.dataset.ciel) && corps.dataset.papier !== 'nuit'; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, L, L); if (!n) return; x.translate(L / 2, L / 2); x.fillStyle = encre;
  if (soleil) {
    const q = borner(0, 1, (t - naissance) / 1300), pousse = q >= 1 ? 1 : 1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2), M = 60, court = corps.dataset.lune === 'coin' ? .34 : corps.dataset.lune === 'haut' ? .6 : 1; x.beginPath();
    for (let i = 0; i < M; i++) { const a = (i / M) * TAU, v = voix[(i * 7) % 13], b = trembles[i][5], long = [.5, .13, .26, .13][i % 4] * court, r0 = R * (1.085 + (i % 4 ? .012 : 0)), r1 = r0 + R * Math.max(.01, (long + b * .05 + v * (i % 2 ? .12 : .34)) * pousse), e = [.017, .008, .012, .008][i % 4] * (1 + v * .8) * (1 + b * .2); const c = Math.cos(a), s = Math.sin(a), w = R * e * 1.5; x.moveTo(c * r0 - s * w, s * r0 + c * w); x.quadraticCurveTo(c * (r0 + r1) / 2 - s * w * .8, s * (r0 + r1) / 2 + c * w * .8, c * r1, s * r1); x.quadraticCurveTo(c * (r0 + r1) / 2 + s * w * .8, s * (r0 + r1) / 2 - c * w * .8, c * r0 + s * w, s * r0 - c * w); x.closePath(); } x.fill(); return;
  }
  for (let k = 0; k < n; k++) {
    const v = voix[Math.min(71, Math.round(k * 2.4))], r = R * (1.088 + .066 * k + .0016 * k * k) + v * R * .05, e = R * .0125 * Math.exp(-k / 6.4) * (1 + v * 1.7), b = trembles[k], c = trembles[k + 20]; if (e < .16) break; x.beginPath();
    for (let i = 0; i <= P; i++) { const j = i % P, a = (j / P) * TAU, q = r + b[j] * R * .0052 + Math.max(.05, e * (.8 + c[j] * .55)); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } for (let i = P; i >= 0; i--) { const j = i % P, a = (j / P) * TAU, q = r + b[j] * R * .0052 - Math.max(.05, e * (.8 + c[j] * .55)); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill();
  }
}

// ---------- Le loup ----------
const LOUP = { lacet: 0, paupiere: 1, corps: 1, libre: true, cil: 0, bond: 0 }; let arrive = 0;
function loup(t) {
  const c = $('.tete3d'); if (!c || (corps.dataset.lune !== 'accueil' && !nuit)) return; const fige = calme();
  if (LOUP.libre) { const vise = fige ? 0 : t - regard.vu < 1700 ? regard.y * 30 : Math.sin(t / 1900) * 17 + Math.sin(t / 830) * 4; LOUP.lacet += (borner(-30, 30, vise) - LOUP.lacet) * .075; if (!fige && t > LOUP.cil) { LOUP.cil = t + 2200 + Math.random() * 3200; LOUP.ferme = t; } const d = t - (LOUP.ferme || -1e9); LOUP.paupiere = t < arrive ? 0 : d < 70 ? 1 - d / 70 : d < 200 ? (d - 70) / 130 : 1; }
  peindreTete(c, { lacet: LOUP.lacet, paupiere: LOUP.paupiere, corps: LOUP.corps, tremble: fige ? 0 : 1 + Math.floor(t / 140) % 997 });
}
// Sur l'accueil, il sort de derrière la colline.
export function arrivee() {
  for (let k = 0; k < 13; k++) { const n = String(k).padStart(2, '0'); image('tete' + n); image('oeil' + n); } finir(); Object.assign(LOUP, { corps: 1, libre: true, lacet: -26 }); if (calme()) return; arrive = performance.now() + 1150; joue($('.tete3d'), [{ transform: 'translateY(250px)' }, { transform: 'translateY(-14px)', offset: .72 }, { transform: 'none' }], { duration: 950, delay: 350, easing: 'cubic-bezier(.2, .7, .3, 1)' });
}

// ---------- Les mâchoires ----------
export async function fermer(ms = 260) {
  const p = $('#passage'); if (!p) return; p.classList.add('la'); if (calme()) return joue($('.noir', p), [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  const o = { duration: ms, easing: 'cubic-bezier(.6, 0, .9, .4)' }; await Promise.all([joue($('.haut', p), [{ transform: 'translateY(-101%)' }, { transform: 'none' }], o), joue($('.basse', p), [{ transform: 'translateY(101%)' }, { transform: 'none' }], o)]);
  joue($('.noir', p), [{ opacity: 1 }, { opacity: 1 }], { duration: 1 }); await joue(p, [0, -10, 7, -4, 2, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 280, easing: 'linear' });
}
export async function ouvrir(fondu = false) {
  const p = $('#passage'); if (!p || !p.classList.contains('la')) return;
  if (fondu || calme()) await joue(p, [{ opacity: 1 }, { opacity: 0 }], { duration: fondu ? 430 : 200 });
  else { joue($('.noir', p), [{ opacity: 0 }, { opacity: 0 }], { duration: 1 }); const o = { duration: 560, easing: 'cubic-bezier(.6, 0, .25, 1)' }; await Promise.all([joue($('.haut', p), [{ transform: 'none' }, { transform: 'translateY(9px)', offset: .14 }, { transform: 'translateY(-101%)' }], o), joue($('.basse', p), [{ transform: 'none' }, { transform: 'translateY(-9px)', offset: .14 }, { transform: 'translateY(101%)' }], o)]); }
  p.classList.remove('la'); for (const a of p.getAnimations({ subtree: true })) a.cancel();
}

// ---------- La nuit tombe ----------
// Les fenêtres s'éteignent une à une pendant que le narrateur parle. Au hurlement, deux yeux cherchent quelqu'un, puis il bondit et tout devient noir.
let nuit = null; const RUEE = k => image('ruee' + String(k).padStart(2, '0'));
export const prechargerNuit = () => { for (let k = 1; k <= 12; k++) RUEE(k); };
export function nuitTombe() {
  finir(); if (calme()) return; prechargerNuit(); nuit = { bond: false }; corps.classList.add('tombe'); corps.dataset.papier = 'noir'; Object.assign(LOUP, { corps: 0, paupiere: 0, lacet: 0, libre: false });
  const v = $$('.noires > *'), m = (v.length - 1) / 2; v.map((e, i) => [Math.abs(i - m), e]).sort((a, b) => b[0] - a[0]).forEach(([, e], k) => joue(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 50, delay: 500 + k * 150 })); for (const f of $$('.fumee')) joue(f, [{ opacity: .75 }, { opacity: 0 }], { duration: 900, delay: 700 });
}
// Le son dirige l'image : sur tous les téléphones, le loup bondit quand on l'entend hurler.
export function entendre(nom, ms = 0) { if (nom === 'hurlement' && nuit && !nuit.bond) { nuit.bond = true; const n = nuit; setTimeout(() => bondir(n), ms + 120); } }
async function bondir(n) {
  const la = () => nuit === n, T = $('.tete3d'), R = $('.ruee'); if (!la()) return; const glisse = (de, vers, ms, f) => new Promise(r => { const t0 = performance.now(), pas = t => { if (!la()) return r(); const q = Math.min(1, (t - t0) / ms), e = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; f(de + (vers - de) * e); q < 1 ? requestAnimationFrame(pas) : r(); }; requestAnimationFrame(pas); });
  joue(T, [{ transform: 'translate(-6px, 40px)' }, { transform: 'translate(-6px, 40px)' }], { duration: 1 }); await glisse(0, 1, 130, q => { LOUP.paupiere = q; }); joue(T, [{ transform: 'translate(-6px, 40px)' }, { transform: 'translate(-34px, 40px)' }], { duration: 340, easing: 'cubic-bezier(.6, 0, .12, 1)' }); await glisse(0, -28, 340, q => { LOUP.lacet = q; }); await attendre(70); if (!la()) return;
  joue(T, [{ transform: 'translate(-34px, 40px)' }, { transform: 'translate(26px, 40px)' }], { duration: 450, easing: 'cubic-bezier(.6, 0, .12, 1)' }); await glisse(-28, 28, 450, q => { LOUP.lacet = q; }); await glisse(1, 0, 80, q => { LOUP.paupiere = q; }); if (!la()) return;
  joue($('#vue'), [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }); const c = R.getContext('2d'); R.style.visibility = 'visible'; T.style.visibility = 'hidden'; let vu = 0; for (const s of ['.bourg', '.avant', '.foret', '.colline']) joue($(s), [{ transform: 'none' }, { transform: 'translateY(-14px)', offset: .25 }, { transform: 'translateY(420px)' }], { duration: 470, delay: 90, easing: 'cubic-bezier(.5, 0, .9, .5)' });
  const monte = Math.max(0, innerHeight - 758), grand = Math.max(1, innerHeight / 844, innerWidth / 490); joue($('#lune'), [{ opacity: 1 }, { opacity: 0 }], { duration: 170, delay: 430 });   // plus il approche, plus il remplit l'écran, du haut jusqu'en bas
  const saut = glisse(1, 12.99, 780, () => {}), t0 = performance.now(); (function pas(t) { if (!la()) return; const k = Math.min(12, 1 + Math.floor((t - t0) / 65)); if (k !== vu) { vu = k; const i = RUEE(k), q = borner(0, 1, (k - 5) / 4); R.style.transform = q ? `translateY(${(-monte * q).toFixed(1)}px) scale(${(1 + (grand - 1) * q).toFixed(3)})` : ''; if (i.complete && i.naturalWidth) { c.clearRect(0, 0, 784, 1350); c.drawImage(i, 0, 0); } } if (k < 12) requestAnimationFrame(pas); })(t0);
  await Promise.race([saut, attendre(640)]); if (!la()) return; await fermer(230); if (!la()) return ouvrir(true); finir(); await ouvrir(true);
}
function finir() {
  if (!nuit) return; nuit = null; corps.classList.remove('tombe'); papier(); const c = $('.ruee'); c.getContext('2d').clearRect(0, 0, 784, 1350); c.style.visibility = c.style.transform = $('.tete3d').style.visibility = ''; Object.assign(LOUP, { corps: 1, paupiere: 1, libre: true });
  for (const e of [$('#decor'), $('#vue'), $('#lune')]) for (const a of e.getAnimations({ subtree: e.id === 'decor' })) if (!(a instanceof CSSAnimation) && !(a instanceof CSSTransition)) a.cancel();
}

// ---------- L'horloge ----------
let pair = false;
export function battre(v) {
  voix.copyWithin(1, 0); voix[0] = v < .012 ? 0 : v; const t = performance.now(), vivant = voix.some(q => q > .012) || t - naissance < 1400; pair = !pair;
  if (toile && ((vivant && pair && !calme()) || sale > 0)) { if (sale > 0) sale--; dessiner(t); if (!vivant || calme()) { /* la dernière image reste */ } else sale = Math.max(sale, 2); }
  loup(t); if (corps.dataset.lune === 'accueil' && !calme()) { const s = $('#scene').style, r = t - regard.vu < 1700; px += ((r ? regard.y : Math.sin(t / 2600) * .5) - px) * .06; py += ((r ? regard.x : Math.sin(t / 3400) * .4) - py) * .06; s.setProperty('--px', px.toFixed(3)); s.setProperty('--py', py.toFixed(3)); }
}
let px = 0, py = 0;

// Un titre qui arrive lettre par lettre, puis redevient un texte normal.
let dernier = '';
export function lettres(e, { toujours = false, d = 0 } = {}) {
  if (!e || calme() || corps.dataset.papier === 'nuit') return; const t = e.textContent; if (!t || t.length > 46 || (!toujours && t === dernier)) return; dernier = t; let i = 0; e.setAttribute('aria-label', t); e.style.setProperty('--d', d + 'ms');
  e.innerHTML = t.split(/( )/).map(m => (m === ' ' ? ' ' : `<span class="mot" aria-hidden="true">${[...m].map(c => `<span class="lettre" style="--i:${i++}">${c.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join('')}</span>`)).join('');
  setTimeout(() => { if (e.isConnected && e.querySelector('.lettre') && e.getAttribute('aria-label') === t) { e.textContent = t; e.removeAttribute('aria-label'); } }, d + i * 26 + 620);
}
export const oublierTitre = () => { dernier = ''; };
