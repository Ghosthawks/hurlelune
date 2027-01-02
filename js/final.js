// Le final : huit secondes, comme au théâtre. Le noir, les gagnants abattent leurs cartes, et le titre tombe. On touche l'écran pour passer.
import { $, $$, esc, corps, ciel, soigner } from './outils.js';
import { calme } from './holo.js';
import { carte } from './carte.js';
import { emblemes, sceau } from './emblemes.js';
import { choc, claquer, secouer } from './spectacle.js';
import { TITRES_FIN, cielDeFin } from './fin.js';
import { fermer, ouvrir } from './gravure.js';

// Ce qui vole dans l'air. Le village : des étincelles de fête. Les loups : des cendres. Les amoureux : des pétales.
function poussiere(c, genre, va) {
  const x = c.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), L = c.width = innerWidth * k, H = c.height = innerHeight * k, l = [], h = Math.random, clair = corps.dataset.papier === 'creme', encre = clair ? '#0d0d0f' : '#e8e2d2'; let t0 = performance.now(), avant = t0, tir = 0;
  const naitre = { village(t) { if (t < tir) return; tir = t + 260 + h() * 260; const u = L * (.1 + h() * .8), v = H * (.08 + h() * .5), r = h() < .5; for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283, w = (.34 + .13 * (i % 2)) * L / 1000; l.push({ x: u, y: v, vx: Math.cos(a) * w, vy: Math.sin(a) * w, g: L * 1.3e-7, d: 1150, t, e: 3.6 * k, c: r ? '#d63426' : encre, f: 0 }); } },
    loups(t) { if (l.length < 90 && h() < .5) l.push({ x: h() * L, y: H * 1.02, vx: (h() - .5) * .05 * k, vy: -(.06 + h() * .16) * k, g: 0, d: 5200, t, e: (1 + h() * 2.4) * k, c: h() < .6 ? '#d63426' : '#8b8678', f: 1, s: h() * 6 }); },
    amoureux(t) { if (l.length < 70 && h() < .35) l.push({ x: h() * L, y: -20, vx: (h() - .5) * .04 * k, vy: (.07 + h() * .09) * k, g: 0, d: 9000, t, e: (4 + h() * 5) * k, c: h() < .7 ? '#d63426' : encre, f: 2, s: h() * 6 }); } };
  (function pas(t) { if (!c.isConnected || !va()) return; const dt = Math.min(40, t - avant); avant = t; (naitre[genre] || naitre.loups)(t); x.clearRect(0, 0, L, H);
    for (let i = l.length - 1; i >= 0; i--) { const p = l[i], q = (t - p.t) / p.d; if (q >= 1 || p.y > H + 40 || p.y < -60) { l.splice(i, 1); continue; } p.vy += p.g * dt * k; if (!p.f) { p.vx *= .985; p.vy *= .985; } p.x += p.vx * dt + (p.f ? Math.sin(t / 500 + p.s) * .25 * k : 0); p.y += p.vy * dt; x.globalAlpha = p.f ? Math.min(1, (1 - q) * 2) : 1 - q; x.fillStyle = x.strokeStyle = p.c;
      if (!p.f) { x.lineWidth = p.e * (1 - q * .6); x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 110, p.y - p.vy * 110); x.stroke(); } else if (p.f === 1) { x.beginPath(); x.arc(p.x, p.y, p.e, 0, 7); x.fill(); } else { x.save(); x.translate(p.x, p.y); x.rotate(t / 700 + p.s); x.scale(1, .45 + .4 * Math.sin(t / 400 + p.s)); x.beginPath(); x.ellipse(0, 0, p.e * 1.5, p.e, 0, 0, 7); x.fill(); x.restore(); } }
    x.globalAlpha = 1; requestAnimationFrame(pas); })(t0);
}
// Les loups : des yeux s'ouvrent dans le noir, un par un.
const YEUX = '<svg viewBox="0 0 120 40"><path d="M4 8C18 4 40 12 48 26 34 30 12 26 4 8Z"/><path d="M116 8C102 4 80 12 72 26 86 30 108 26 116 8Z"/><circle cx="30" cy="18" r="4.6"/><circle cx="90" cy="18" r="4.6"/></svg>';
const regards = n => Array.from({ length: n }, (_, i) => { const a = (i * .618 + .13) % 1, b = (i * .7549 + .07) % 1, g = i ? .35 + ((i * 7) % 5) * .11 : 1.5; return `<i style="left:${i ? 6 + a * 80 : 50}%;top:${i ? 8 + b * 78 : 34}%;--g:${g};--d:${i ? 350 + i * 135 : 1500}ms">${YEUX}</i>`; }).join('');
const GENRE = { village: 'village', amoureux: 'amoureux', loups: 'loups' };

// Renvoie quand tout est fini, ou quand on a touché l'écran.
export async function final(s, { app, va }) {
  const g = GENRE[s.gagnant] || 'loups', noms = s.joueurs.map(j => j.nom), titre = TITRES_FIN[s.gagnant].replace(/ (gagnent|gagne|survécu)$/, '\n$1'), l = s.vainqueurs.map(i => s.joueurs[i]).sort((a, b) => b.vivant - a.vivant); let passe = false;
  if (g === 'loups' && s.gagnant === 'loups' && !calme()) { await fermer(); if (!va()) return ouvrir(); }
  ciel(cielDeFin(s.gagnant) === 'sang' ? 'deuil' : cielDeFin(s.gagnant), g === 'village' ? 'centre' : 'cachee'); $('#vue').innerHTML = '';
  const z = document.createElement('div'); z.id = 'final'; z.className = g; const n = Math.min(5, l.length); z.innerHTML = `${g === 'loups' ? `<div class="regards">${regards(s.gagnant === 'loups' ? 11 : 1)}</div>` : ''}<canvas class="poussiere"></canvas><div class="abattues n${n}">${l.slice(0, n).map((j, k) => `<div style="--a:${(k - (n - 1) / 2).toFixed(1)}">${carte(j.role, { inerte: 1, nom: j.nom, fige: n > 3 })}</div>`).join('')}</div><h2></h2><p>${l.length > n ? `${esc(l.map(j => j.nom).join(', '))}` : ''}</p><div class="rang">${l.map(j => sceau(emblemes(noms)[j.i], j.vivant ? '' : 'brise')).join('')}</div><span>Touche pour passer</span>`; soigner(z); corps.append(z);
  const marche = () => va() && !passe && z.isConnected, attendre = async ms => { const t = performance.now() + ms; while (performance.now() < t) { if (!marche()) return false; await new Promise(r => setTimeout(r, 40)); } return marche(); }; z.onclick = () => { passe = true; };
  if (calme()) { $('h2', z).textContent = titre; z.classList.add('dit'); $$('.abattues > div', z).forEach(e => e.classList.add('la')); await attendre(2600); return z.remove(); }
  if (s.gagnant === 'loups') ouvrir(true); poussiere($('.poussiere', z), g, () => marche());
  (async () => {
    if (!(await attendre(g === 'loups' ? 2500 : 1700))) return;
    for (const e of $$('.abattues > div', z)) { e.classList.add('la'); e.animate([{ transform: `translateY(-70vh) rotate(${(Math.random() * 50 - 25).toFixed(0)}deg) scale(1.5)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: getComputedStyle(e).transform }], { duration: 330, easing: 'cubic-bezier(.5, 0, .9, .5)' }).finished.then(() => choc(.5)).catch(() => {}); if (!(await attendre(Math.max(300, 1900 / Math.max(1, n))))) return; }
    if (!(await attendre(500))) return; z.classList.add('dit'); claquer($('h2', z), titre, 74); choc(1.3); secouer(app, 'victoire');
  })();
  await attendre(8300); const f = z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: passe ? 160 : 420, fill: 'forwards' }); f.finished.catch(() => {}).then(() => z.remove());
}
