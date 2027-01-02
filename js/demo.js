// « Comment on joue », en trente secondes : six tableaux, la voix du narrateur, et on passe quand on veut.
import { $, $$, ciel, corps, esc, soigner, dormir } from './outils.js';
import { LIGNES } from './lignes.js';
import { calme } from './holo.js';
import { carte } from './carte.js';
import { emb } from './emblemes.js';
import { claquer, fondArme, frapper, pouvoir } from './spectacle.js';
const N = ['Inès', 'Tom', 'Zoé', 'Karim', 'Lou', 'Hugo'], LOUP = 3, MORT = 1;
const ronde = (classe = '') => `<div class="ronde-demo ${classe}">${N.map((n, i) => `<span style="--a:${i * 60}deg" data-q="${i}">${emb(N, i)}<b>${n}</b></span>`).join('')}</div>`;
const attend = async (ms, va) => { const t = performance.now() + ms; while (performance.now() < t) { if (!va()) return false; await dormir(40); } return va(); };
const TABLEAUX = [
  { ciel: 'crepuscule', h: () => `${ronde()}<div class="secret">${carte('loup', { inerte: 1, dos: 1, nom: 'Un loup-garou' })}</div>`, async joue(z, va) { const c = $('h-carte', z); if (await attend(1900, va)) c.tourner(true); if (await attend(1900, va)) c.tourner(false); } },
  { ciel: 'nuit', h: () => `${pouvoir('loup')}${ronde('dort')}`, async joue(z, va) { if (!(await attend(2100, va))) return; $(`[data-q="${LOUP}"]`, z).classList.add('loup'); if (await attend(1500, va)) $(`[data-q="${MORT}"]`, z).classList.add('vise'); } },
  { ciel: 'nuit', h: () => `${pouvoir('voyante')}<div class="deux-demo">${carte('voyante', { inerte: 1 })}${carte('loup', { inerte: 1, dos: 1, nom: 'Karim' })}</div>`, async joue(z, va) { if (await attend(2300, va)) $$('h-carte', z)[1].tourner(true); } },
  { ciel: 'deuil', h: () => `${fondArme('loups')}<h2 class="victime"></h2>`, async joue(z, va) { if (await attend(900, va)) { claquer($('h2', z), N[MORT]); frapper(z, 'loups'); } } },
  { ciel: 'jour', h: () => `<div class="barres depouille-demo">${[3, 0, 4].map(i => `<div data-rang="${i}">${emb(N, i)}<span>${N[i]}</span><i class="batons"></i><b></b></div>`).join('')}</div>`, async joue(z, va) { const n = {}; if (!(await attend(1500, va))) return; for (const i of [0, 3, 4, 3, 3]) { const r = $(`[data-rang="${i}"]`, z), b = $('.batons', r); n[i] = (n[i] || 0) + 1; if (!b.firstChild) b.innerHTML = '<svg viewBox="0 0 30 24"></svg>'; b.firstChild.insertAdjacentHTML('beforeend', `<path class="trace" d="M${4 + (n[i] - 1) * 7} 2q1.8 10 0 20"/>`); $('b', r).textContent = n[i]; r.classList.toggle('tete', n[i] > 1); if (!(await attend(560, va))) return; } } },
  { ciel: 'aube', h: () => `<div class="eventail-demo">${['voyante', 'loup', 'sorciere'].map((c, k) => `<div style="--a:${k - 1}">${carte(c, { inerte: 1, fige: 1 })}</div>`).join('')}</div>`, async joue() { /* l'éventail s'ouvre tout seul */ } },
];
let sortir = null;
export const fermerDemo = () => { if (sortir) sortir(); };
export async function demo(app) {
  fermerDemo();
  let suite = true; const z = document.createElement('div'), avant = corps.dataset.ciel, lune = corps.dataset.lune; z.id = 'demo'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Comment on joue'); z.innerHTML = '<div class="pas-demo" aria-hidden="true"></div><div class="scene-demo"></div><p aria-live="polite"></p><button class="b s fin" data-passer>Passer</button>'; corps.append(z); app.demoOuverte = true;
  const va = () => suite && z.isConnected, son = app.son; $('.pas-demo', z).innerHTML = TABLEAUX.map(() => '<i></i>').join(''); let fini = false;
  const sortie = new Promise(r => { $('[data-passer]', z).onclick = sortir = () => { suite = false; r(!fini); }; });
  (async () => {
    const parle = !son.coupe && await son.ouvrir().catch(() => false) && await Promise.race([son.piste(son.repertoire() + '-demo').then(() => true, () => false), dormir(2500).then(() => false)]); if (!va()) return; app.son.ambiance('mystere');
    for (let i = 0; i < TABLEAUX.length; i++) {
      const t = TABLEAUX[i], texte = LIGNES['demo' + (i + 1)]; ciel(t.ciel, 'cachee'); $$('.pas-demo i', z).forEach((x, k) => { x.className = k < i ? 'fait' : k === i ? 'la' : ''; }); const s = $('.scene-demo', z); s.innerHTML = t.h(); s.className = 'scene-demo t' + (i + 1); $('p', z).textContent = texte; soigner(z); if (!calme()) s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      t.joue(s, () => va() && s.className.endsWith(i + 1)); const mini = attend(3900, va); if (parle) await son.dire(['demo' + (i + 1)], {}); else await attend(1600 + texte.length * 46, va); if (!(await mini)) return; if (!(await attend(250, va))) return;
    }
    fini = true; const b = $('[data-passer]', z); b.textContent = 'Jouer'; b.classList.remove('s');
  })();
  await sortie; sortir = null; son.taire(); son.ambiance(null); ciel(avant, lune); z.remove(); app.demoOuverte = false;
}
