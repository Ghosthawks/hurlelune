// La grande roue des mini-jeux. Elle est gravée une seule fois dans une image, puis le téléphone la fait tourner sans jamais la redessiner :
// le mouvement reste fluide, même sur un petit appareil. Toute la course est calculée d'avance, la même sur chaque téléphone.
import { DEFIS } from './defis.js';

const TOUR = Math.PI * 2, OS = '#e8e2d2', NOIR = '#0d0d0f', ROUGE = '#d63426', images = new Map();
export const vignette = k => `img/j-${k}.webp`;
const image = src => { if (!images.has(src)) images.set(src, new Promise(r => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => r(i)); i.onerror = () => { images.delete(src); r(null); }; i.src = src; })); return images.get(src); };
export const prechargerRoue = (cles = Object.keys(DEFIS)) => Promise.all([image('img/lune.webp'), ...cles.map(k => image(vignette(k)))]).catch(() => {});

// ---------- Le burin ----------  rayon 300, angles comptés depuis le haut, dans le sens de la montre
const pt = (a, r) => [r * Math.sin(a), -r * Math.cos(a)];
function arc(x, a, b, r, e) {   // un trait courbe, plein au milieu, fin aux deux bouts
  const n = 14; x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo(...pt(a + ((b - a) * i) / n, r + (e / 2) * Math.sin((Math.PI * i) / n) ** 0.7)); for (let i = n; i >= 0; i--) x.lineTo(...pt(a + ((b - a) * i) / n, r - (e / 2) * Math.sin((Math.PI * i) / n) ** 0.7)); x.fill();
}
function taille(x, a, b, r, e) { const n = 10; x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo(...pt(a + ((b - a) * i) / n, r + (e / 2) * (1 - i / n))); for (let i = n; i >= 0; i--) x.lineTo(...pt(a + ((b - a) * i) / n, r - (e / 2) * (1 - i / n))); x.fill(); }   // part du bord, et s'affine
const cercle = (x, r, c, a = 0, d = 0) => { x.fillStyle = c; x.beginPath(); x.arc(...pt(a, d), r, 0, TOUR); x.fill(); };
const anneau = (x, r, e, c) => { x.strokeStyle = c; x.lineWidth = e; x.beginPath(); x.arc(0, 0, r, 0, TOUR); x.stroke(); };
const quartier = (x, a, b, r0, r1) => { x.beginPath(); x.arc(0, 0, r1, a - TOUR / 4, b - TOUR / 4); x.arc(0, 0, r0, b - TOUR / 4, a - TOUR / 4, true); x.closePath(); };
function titre(x, t, milieu, r, large, c) {   // les lettres suivent la courbe de la roue
  let h = 25; const p = getComputedStyle(document.body).getPropertyValue('--titre') || 'serif', mesurer = () => { x.font = `400 ${h}px ${p}`; return [...t].map(l => x.measureText(l).width * 1.02); }; let l = mesurer(); const tout = () => l.reduce((a, b) => a + b, 0) / r; while (tout() > large && h > 14) { h -= 0.5; l = mesurer(); }
  let a = milieu - tout() / 2; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; [...t].forEach((s, i) => { a += l[i] / r / 2; x.save(); x.rotate(a); x.fillText(s, 0, -r); x.restore(); a += l[i] / r / 2; });
}
async function graver(toile, cles, seule = -1) {
  const n = cles.length, a = TOUR / n, [lune, ...vues] = await Promise.all([image('img/lune.webp'), ...cles.map(k => image(vignette(k))), document.fonts ? document.fonts.load('400 24px Hurlefell', 'Aàé').catch(() => null) : null]);
  const px = Math.round(Math.min(1440, toile.clientWidth * Math.min(2, devicePixelRatio || 1))) || 900; toile.width = toile.height = px; const x = toile.getContext('2d'); x.scale(px / 600, px / 600); x.translate(300, 300);
  const marge = Math.min(0.16 * a, 0.16), grand = n > 6 ? 122 : 136, dessiner = (i, k) => { const v = vues[i]; if (!v) return; x.save(); x.rotate((i + 0.5) * a); const c = grand * k; x.drawImage(v, -c / 2, -158 - c / 2, c, c); x.restore(); };
  if (seule >= 0) {   // la case tirée, rallumée : papier crème et filet rouge
    const d = seule * a, f = d + a; quartier(x, d, f, 70, 263); x.fillStyle = OS; x.fill(); x.save(); x.clip(); x.fillStyle = ROUGE;
    for (let k = 0; k <= 22; k++) { const b = d + (a * k) / 22; x.beginPath(); x.moveTo(...pt(b - 0.006, 262)); x.lineTo(...pt(b + 0.006, 262)); x.lineTo(...pt(b, k % 2 ? 214 : 196)); x.fill(); } x.fillStyle = OS; quartier(x, d + 0.035, f - 0.035, 222, 254); x.fill(); x.restore();
    quartier(x, d, f, 70, 263); x.strokeStyle = NOIR; x.lineWidth = 13; x.lineJoin = 'round'; x.stroke(); x.strokeStyle = ROUGE; x.lineWidth = 7; x.stroke(); dessiner(seule, 1.1); titre(x, DEFIS[cles[seule]].titre, d + a / 2, 231, a * 0.84, ROUGE); return;
  }
  cercle(x, 299, NOIR);
  cles.forEach((k, i) => {
    const d = i * a, f = d + a, gris = n % 2 && i === n - 1, clair = !gris && i % 2 === 0, encre = clair ? NOIR : OS; quartier(x, d, f, 60, 264); x.fillStyle = clair ? OS : NOIR; x.fill(); x.save(); x.clip(); x.fillStyle = encre;
    for (let r = 84, j = 0; r < 222; r += 8.5, j++) { const l = marge * (1.05 + 0.35 * Math.sin(j * 2.1 + i)) * (0.55 + 90 / r), e = 1.6 + 2.6 * (r / 222); taille(x, d, d + l, r, e); if (gris || j % 2) taille(x, f, f - l * (gris ? 1.9 : 0.72), r + 3, e * 0.9); }
    for (let j = 0; j < 3; j++) arc(x, d + a * 0.06, f - a * 0.06, 259 - j * 4.2, 2.4 - j * 0.7); x.restore();
    dessiner(i, 1); titre(x, DEFIS[k].titre, d + a / 2, 229, a * 0.82, encre);
  });
  for (let i = 0; i < n; i++) { x.save(); x.rotate(i * a); x.fillStyle = NOIR; x.fillRect(-7, -264, 14, 200); x.fillStyle = OS; x.fillRect(-4.2, -264, 8.4, 200); x.fillStyle = NOIR; for (const [u, v, w] of [[-1.4, 92, 60], [1.2, 148, 74], [-0.6, 228, 26]]) { x.beginPath(); x.moveTo(u - 0.9, -v - w / 2); x.lineTo(u + 0.9, -v); x.lineTo(u - 0.9, -v + w / 2); x.fill(); } x.restore(); }
  // La jante : des planches cintrées, leur fil, et une cheville entre deux cases.
  quartier(x, 0, TOUR - 1e-4, 262, 299); x.fillStyle = NOIR; x.fill(); anneau(x, 264, 3.4, OS); anneau(x, 294.5, 5, OS); x.fillStyle = OS; const m = n * 3, b = TOUR / m;
  for (let i = 0; i < m; i++) { const d = (i + 0.5) * b; for (const [r, u, v, e] of [[271, 0.05, 0.72, 2.6], [276.5, 0.3, 0.95, 2.1], [283, 0.04, 0.6, 2.8], [287.5, 0.42, 0.96, 1.8]]) { const g = 0.07 * Math.sin(i * 3.7 + r); arc(x, d + b * (u + g + 0.02), d + b * (v + g), r, e); } x.save(); x.rotate(d); x.fillRect(-1.1, -294, 2.2, 30); x.restore(); }
  for (let i = 0; i < n; i++) { cercle(x, 13.4, NOIR, i * a, 279); cercle(x, 10.2, OS, i * a, 279); x.save(); x.rotate(i * a); x.translate(0, -279); x.fillStyle = NOIR; x.beginPath(); x.arc(0, 0, 8.2, 0.1, 1.9); x.arc(-1.6, -1.8, 7.6, 1.7, 0.3, true); x.fill(); x.restore(); }
  // Le moyeu, c'est la lune.
  cercle(x, 76, NOIR); anneau(x, 72, 3, OS); for (let i = 0; i < n; i++) cercle(x, 2.6, OS, (i + 0.5) * a, 65.5); if (lune) x.drawImage(lune, -59, -59, 118, 118); else cercle(x, 56, OS);
}

// ---------- La course ----------
// Un petit élan en arrière, puis la roue part, ralentit longtemps, et retombe d'un rien. La griffe plie sur chaque cheville, et revient en vibrant.
const AVANT = 2.8, APRES = 2.3;   // degrés : où la cheville touche la griffe, où elle la lâche
export function course(n, k, graine) {
  const a = 360 / n, dans = 0.24 + 0.52 * ((graine % 997) / 997), fin = 360 - (k + dans) * a, recul = 0.5, elan = 0.55, glisse = 4.7, p = 1.9, D = recul + elan + glisse + 0.75, h = 1 / 240;   // à l'arrêt, la griffe est au milieu d'une case
  const plein = elan / 2 + glisse / (p + 1), repos = -a / 2, tours = Math.round((610 * plein - fin) / 360), total = tours * 360 + fin + 1.5 - repos, R = 6.5, v = (total + R) / plein, angle = t => repos + deplacement(t), deplacement = t => {
    if (t < recul) return -R * 0.5 * (1 - Math.cos((Math.PI * t) / recul)); t -= recul;
    if (t < elan) return -R + v * (t * t) / (2 * elan); t -= elan; if (t < glisse) return -R + v * (elan / 2 + (glisse / (p + 1)) * (1 - (1 - t / glisse) ** (p + 1))); t -= glisse; return total - 0.75 * (1 - Math.cos(Math.PI * Math.min(1, t / 0.7)));
  };
  const roue = [], griffe = [], coups = []; let g = 0, vg = 0, avant = null;
  for (let i = 0, N = Math.round(D / h); i <= N; i++) {
    const t = i * h, o = angle(t), q = (((o + AVANT) % a) + a) % a;   // distance parcourue depuis le contact
    const pousse = q < AVANT + APRES && t > recul ? -(Math.atan((q * 279 * Math.PI) / 180 / 74) * 180) / Math.PI : null;
    if (pousse !== null && pousse < g) { vg = (pousse - g) / h; g = pousse; if (vg < -900) vg = -900; } else { const f = -1500 * g - 21 * vg; vg += f * h; g += vg * h; }
    if (avant !== null && avant - q > a / 2 && t > recul) coups.push({ t, v: Math.max(0, (o - angle(t - h)) / h / v) }); avant = q;
    if (i % 8 === 0) roue.push(o); if (i % 4 === 0) griffe.push(Math.max(-26, Math.min(9, g)));
  }
  return { D, roue, griffe, coups, fin: tours * 360 + fin };
}

// ---------- L'écran ----------
export const html = (n = 8) => `<div class="foire" aria-hidden="true"><div class="disque"><canvas data-roue></canvas><canvas data-tiree></canvas></div><svg class="griffe" viewBox="0 0 64 112"><path d="M9 4H55V24C55 31 51 35 47 36C47 62 41 88 32 108C23 88 17 62 17 36C13 35 9 31 9 24Z" fill="#0d0d0f" stroke="#0d0d0f" stroke-width="8" stroke-linejoin="round"/><path d="M19 32H45C45 60 39 86 32 103C25 86 19 60 19 32Z" fill="#d63426"/><path d="M25 38C24 56 27 76 31 92C29 74 28.500 56 29.500 38Z" fill="#e8e2d2"/><path d="M42.500 42C42 60 38.500 76 34 90L38 62Z M44 36L39 52L37.500 38Z" fill="#0d0d0f"/><path d="M12 7H52V23C52 29 47 32 42 32H22C17 32 12 29 12 23Z" fill="#e8e2d2"/><path d="M12 22H52V23C52 29 47 32 42 32H22C17 32 12 29 12 23Z M17 13H30V14.600H17Z M35 17H47V18.600H35Z" fill="#0d0d0f" opacity=".92"/><circle cx="32" cy="16" r="5.600" fill="#0d0d0f"/><circle cx="32" cy="16" r="3" fill="#d63426"/></svg></div>`;
export async function dessiner(zone, s) { const k = s.roue.indexOf(s.jeu); $$(zone, 'data-roue').style.transform = `rotate(${-180 / s.roue.length}deg)`; zone.prete = Promise.all([graver($$(zone, 'data-roue'), s.roue), graver($$(zone, 'data-tiree'), s.roue, k)]).then(() => zone.classList.add('prete')).catch(() => zone.classList.add('prete')); return zone.prete; }
const $$ = (z, a) => z.querySelector(`[${a}]`);
// Lance la roue. Renvoie sa durée, et de quoi l'arrêter si l'on quitte la partie.
export function lancer(zone, s, { calme = false, son = null } = {}) {
  const n = s.roue.length, c = course(n, s.roue.indexOf(s.jeu), s.graine), d = $$(zone, 'data-roue'), t = $$(zone, 'data-tiree'), g = zone.querySelector('.griffe'); t.style.transform = `rotate(${c.fin}deg)`;
  if (calme || !d.animate) { d.style.transform = `rotate(${c.fin}deg)`; if (son) son([{ t: 0, v: 0 }]); return { ms: 300, arreter() {} }; }
  const vues = [d.animate(c.roue.map(o => ({ transform: `rotate(${o.toFixed(3)}deg)` })), { duration: c.D * 1000, fill: 'forwards' }), g.animate(c.griffe.map(o => ({ transform: `rotate(${o.toFixed(2)}deg)` })), { duration: c.D * 1000 })], taire = son ? son(c.coups) : null;
  return { ms: c.D * 1000, arreter() { vues.forEach(x => x.cancel()); if (taire) taire(); } };
}
