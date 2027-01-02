// En attendant que la partie commence : la chasse. Des têtes sortent aux fenêtres, on touche les loups, jamais les villageois. Quinze secondes, chacun pour soi.
import { $, $$, esc, med, soigner } from './outils.js';
import { calme } from './holo.js';
import { emb } from './emblemes.js';
const LOUPS = ['loup', 'louve', 'louveteau', 'vorace', 'enrage', 'devin'], GENS = ['villageois', 'petite', 'boulanger', 'voyante', 'cupidon', 'institutrice', 'ancien', 'idiot', 'chaperon'], DUREE = 15000;
const au = l => l[Math.floor(Math.random() * l.length)];

export const tableauDeChasse = (noms, scores, moi) => (scores && scores.length ? `<ol class="chasseurs">${scores.slice(0, 5).map(([n, v], k) => `<li class="${n === moi ? 'moi' : ''}"><i>${k + 1}</i>${emb(noms, Math.max(0, noms.indexOf(n)))}<b>${esc(n)}</b><em>${v}</em></li>`).join('')}</ol>` : '');
let ouverte = null;
export const fermerChasse = () => { if (ouverte) ouverte(); };
// son(nom, force) : sur ce téléphone seulement. fini(score) : à chaque partie terminée. classement() : les scores du moment, en html.
export function chasser({ son, fini, classement }) {
  fermerChasse(); const z = document.createElement('div'); z.id = 'chasse'; document.body.append(z); let t0 = 0, points = 0, vivante = true, minute = 0, image = 0;
  const fermer = () => { if (!vivante) return; vivante = false; ouverte = null; clearTimeout(minute); cancelAnimationFrame(image); z.remove(); removeEventListener('hurlelune-scores', maj); };
  const maj = () => { const c = $('[data-classement]', z); if (c) c.innerHTML = classement(); }; addEventListener('hurlelune-scores', maj);
  const intro = score => {
    z.innerHTML = `<div class="papier-chasse"><h2>${score === undefined ? 'La chasse' : `${score} loup${Math.abs(score) > 1 ? 's' : ''}`}</h2><p>${score === undefined ? 'Touche les loups. Laisse les villageois tranquilles. Tu as quinze secondes.' : 'Ton meilleur score est gardé.'}</p><div data-classement>${classement()}</div><button class="b" data-go>${score === undefined ? 'C’est parti' : 'Encore une fois'}</button><button class="b t" data-non>${score === undefined ? 'Plus tard' : 'Arrêter'}</button></div>`; soigner(z);
    $('[data-go]', z).onclick = jouer; $('[data-non]', z).onclick = fermer;
  };
  const jouer = () => {
    points = 0; z.innerHTML = `<div class="rue-chasse"><div class="tete-chasse"><b data-points>0</b><span class="jauge"><i></i></span></div><div class="fenetres">${Array.from({ length: 9 }, (_, i) => `<button class="trou" data-i="${i}" aria-label="Fenêtre ${i + 1}"><span></span><i class="g"></i><i class="d"></i></button>`).join('')}</div></div>`; const f = $$('.trou', z), jauge = $('.jauge i', z), compte = $('[data-points]', z); t0 = performance.now();
    const sortir = () => {
      if (!vivante) return; const t = performance.now() - t0; if (t > DUREE - 250) return; const q = t / DUREE, libres = f.filter(x => !x.classList.contains('ouvert')); let n = q > .45 && Math.random() < .5 ? 2 : 1;
      while (n-- && libres.length) { const x = libres.splice(Math.floor(Math.random() * libres.length), 1)[0], loup = Math.random() < .64, duree = 1050 - 480 * q; x.dataset.loup = loup ? 1 : 0; $('span', x).innerHTML = med(au(loup ? LOUPS : GENS)); x.className = 'trou ouvert'; setTimeout(() => { if (!x.dataset.touche) x.classList.remove('ouvert'); }, duree); }
      minute = setTimeout(sortir, 620 - 270 * q);
    };
    z.onpointerdown = e => {
      const x = e.target.closest('.trou'); if (!x || !x.classList.contains('ouvert') || x.dataset.touche) return; const bon = x.dataset.loup === '1'; x.dataset.touche = 1; points += bon ? 1 : -1; compte.textContent = points; x.classList.add(bon ? 'bien' : 'mal'); x.dataset.plus = bon ? '+1' : '−1'; son(bon ? 'toc' : 'tic', bon ? .9 : .7); if (!bon && navigator.vibrate) try { navigator.vibrate(60); } catch { /* rien */ }
      if (!calme()) compte.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 180 }); setTimeout(() => { x.className = 'trou'; delete x.dataset.touche; }, 330);
    };
    const pas = () => { if (!vivante) return; const q = Math.min(1, (performance.now() - t0) / DUREE); jauge.style.transform = `scaleX(${1 - q})`; if (q < 1) image = requestAnimationFrame(pas); else { clearTimeout(minute); z.onpointerdown = null; son('gong', .5); const s = Math.max(0, points); fini(s); intro(s); } }; pas(); sortir();
  };
  ouverte = fermer; intro(); return fermer;
}
