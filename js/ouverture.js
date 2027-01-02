// On entre dans Hurlelune par les volets : ils s'ouvrent sur la lune au lancement, et chaque maison du menu a les siens.
import { $ } from './outils.js';
import { calme } from './holo.js';
import { lire, ecrire } from './stockage.js';

const corps = document.body, attendre = ms => new Promise(r => setTimeout(r, ms));
const joue = (e, images, o) => (e ? e.animate(images, { fill: 'both', ...o }).finished.catch(() => {}) : Promise.resolve());
let fermes = false;
export const volets = { get fermes() { return fermes; } };

// Les grands volets. On les touche, ou ils s'ouvrent seuls : personne n'attend. sonner : lance la musique d'ouverture, et renvoie vrai si on l'entend.
export function grandsVolets({ sonner, ouverts, pret }) {
  if (calme()) return false; fermes = true; const vus = lire('ouvertures', 0); ecrire('ouvertures', vus + 1);
  const z = document.createElement('button'); z.id = 'volets'; z.setAttribute('aria-label', 'Ouvrir les volets'); z.innerHTML = '<i class="g"><b></b></i><i class="d"><b></b></i><u></u><span>Touche pour ouvrir</span>'; corps.classList.add('volets-fermes'); corps.append(z);
  let parti = false;
  const ouvrir = async touche => {
    if (parti) return; parti = true; clearTimeout(seul); z.classList.add('pousse'); const son = touche && await Promise.race([sonner(), attendre(500).then(() => false)]), G = $('.g', z), D = $('.d', z), elan = son ? 960 : 260;
    // quelque chose pousse derrière : ils tremblent, la lumière passe, puis ils cèdent
    joue($('u', z), [{ opacity: .25, transform: 'scaleX(1)' }, { opacity: 1, transform: 'scaleX(3.4)' }], { duration: elan, easing: 'ease-in' }); const n = Math.max(3, Math.round(elan / 130)), images = s => Array.from({ length: n + 1 }, (_, i) => ({ transform: `rotateY(${(s * (i % 2 ? 1 : .2) * (1 + i / n * 5)).toFixed(2)}deg)` }));
    await Promise.all([joue(G, images(-1), { duration: elan }), joue(D, images(1), { duration: elan })]);
    corps.classList.remove('volets-fermes'); fermes = false; if (navigator.vibrate && touche) try { navigator.vibrate([30, 40, 60]); } catch { /* rien */ } ouverts(); $('u', z).remove(); $('span', z).remove(); z.style.pointerEvents = 'none';
    const o = { duration: 1150, easing: 'linear(0, .05 4%, .22 12%, .5 22%, .82 32%, 1.02 41%, 1.07 50%, 1.05 60%, .985 74%, 1.005 88%, 1)' }; joue($('#scene'), [{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 1300, easing: 'cubic-bezier(.15, .8, .25, 1)', fill: 'none' });
    await Promise.all([joue(G, [{ transform: 'rotateY(-6deg)' }, { transform: 'rotateY(-101deg)' }], o), joue(D, [{ transform: 'rotateY(6deg)' }, { transform: 'rotateY(101deg)' }], { ...o, delay: 40 })]); await joue(z, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }); z.remove();
  };
  z.onclick = () => ouvrir(true); const seul = setTimeout(() => ouvrir(false), vus < 2 ? 4200 : 2300); if (pret) pret(); return ouvrir;
}
// On plonge dans la fenêtre touchée : ses volets s'ouvrent grand, et l'écran avance vers elle.
export async function plonger(maison, faire) {
  const v = $('#vue'), s = $('#scene'); if (calme() || !maison) return faire(); const r = $('.baie', maison).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; maison.classList.add('entre');
  const o = { duration: 300, easing: 'cubic-bezier(.55, 0, .85, .35)' }, k = 'scale(3.1)', vu = v.getBoundingClientRect(); v.style.transformOrigin = `${x - vu.left}px ${y - vu.top}px`; s.style.transformOrigin = `${x}px ${y}px`;
  const a = [v.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .55 }, { transform: k, opacity: 0 }], { ...o, fill: 'forwards' }), s.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .4 }, { transform: k, opacity: 0 }], { ...o, fill: 'forwards' })]; await Promise.all(a.map(q => q.finished.catch(() => {})));
  faire(); for (const q of a) q.cancel(); v.style.transformOrigin = s.style.transformOrigin = ''; s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
}
// Un nouvel écran : en avançant il vient de droite, en reculant de gauche. Court, parce qu'on le voit cent fois.
export function arriver(recule) {
  const v = $('#vue'); if (calme() || !v.animate) return; const e = $('.entete', v), d = recule ? -18 : 18; let k = 0;
  if (e) e.animate([{ opacity: 0, transform: `translateX(${d}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  for (const c of v.children) { if (c === e || c.classList.contains('bas')) continue; const r = c.getBoundingClientRect(); if (r.top > innerHeight) break; c.animate([{ opacity: 0, transform: `translate(${d * 1.3}px, 6px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(4, k++) * 38, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }); }
}
