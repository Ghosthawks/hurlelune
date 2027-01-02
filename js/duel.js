// Le duel. Quand deux votes de suite finissent à égalité, les joueurs concernés se départagent à un mini-jeu, et le moins bon est condamné.
// Chacun joue sur son téléphone. S'il n'y en a qu'un : à deux, on le pose entre les joueurs et chacun a sa moitié d'écran ; à plus, chacun joue à son tour.
import { centieme, DEFIS, entre, force, lireScore, REGLES_DUEL } from './defis.js';
import { $$, esc } from './outils.js';

// ---------- Ce qu'on lit ----------
// L'affiche : deux noms face à face, comme pour un combat de foire. À plus de deux, une simple liste.
export const affiche = noms => (noms.length === 2 ? `<div class="affiche${Math.max(...noms.map(n => n.length)) > 12 ? ' longue' : ''}"><b>${esc(noms[0])}</b><i>contre</i><b>${esc(noms[1])}</b></div>` : `<div class="affiche foule"><b>${esc(noms.slice(0, -1).join(', '))} et ${esc(noms[noms.length - 1])}</b></div>`);
export const classement = (jeu, l, s, perdus, nom) => `<ol class="classement${l.length > 4 ? ' serre' : ''}">${l.slice().sort((a, b) => force(jeu, s[b]) - force(jeu, s[a])).map(i => `<li${perdus.includes(i) ? ' class="perd"' : ''}><b>${esc(nom(i))}</b><span>${s[i] === undefined || s[i] === null ? 'Pas joué' : lireScore(jeu, s[i])}</span></li>`).join('')}</ol>`;
// La règle sur un seul téléphone. gens : les joueurs qui ne sont pas des IA.
export function regle(jeu, face, gens, ia) {
  if (!face) return { titre: DEFIS[jeu].titre, txt: `Chacun joue à son tour, sur ce téléphone. ${REGLES_DUEL[jeu]}`, dit: ['du_tour', 'du_' + jeu] };
  const bras = jeu === 'porte', titre = bras ? 'Bras de fer' : DEFIS[jeu].titre, dit = [bras ? 'du_bras' : 'du_' + jeu];
  if (gens.length === 2) return { titre, dit: ['du_face', ...dit], txt: `Posez le téléphone entre vous deux. ${bras ? 'Touchez votre côté le plus vite possible, pour repousser l’autre jusqu’au bord.' : 'Touchez votre côté dès que la lune devient rouge. Trop lent ou trop tôt, c’est perdu.'}` };
  return { titre, dit, txt: `${gens[0]}, prends le téléphone. ${bras ? `Touche l’écran le plus vite possible, pour repousser ${ia[0]} jusqu’au bord.` : 'Touche l’écran dès que la lune devient rouge. Trop lent ou trop tôt, c’est perdu.'}` };
}

// ---------- Face à face, sur un seul écran ----------
const AVANCE = 16, DUREE = 10000;   // le bras de fer : seize coups d'avance, ou le plus de coups au bout de dix secondes
// La moitié du haut est à l'envers, pour celui qui est assis en face. Contre une IA, tout l'écran est au joueur, et le nom de l'IA se lit à l'endroit.
// Rend { perdu: 0, 1 ou null si c'est encore l'égalité, s: [score du haut, score du bas] }.
export function face(p, { jeu, noms, ia, son, stop }) {
  return new Promise(fini => {
    $$('.face', p).forEach(x => x.remove()); const z = document.createElement('div'); z.className = `face ${jeu}${ia[0] || ia[1] ? '' : ' assis'}`;
    z.innerHTML = `<i class="moitie"></i>${[0, 1].map(k => `<button class="rive r${k}"><span class="nomme">${esc(noms[k])}</span><span class="etat">${ia[k] ? 'Prêt' : 'Touche pour être prêt'}</span><span class="gros"></span></button>`).join('')}<i class="meche"></i><i class="astre"></i>`; p.append(z);
    const gros = $$('.gros', z), mot = $$('.etat', z), prets = ia.slice(), minuteries = []; let etat = 'attente', clos = false, toucher = () => {};
    const plus = (ms, f) => minuteries.push(setTimeout(() => { if (!clos && !stop()) f(); }, ms)), partout = (l, t) => l.forEach(x => { x.textContent = t; });
    const finir = (perdu, s) => {
      etat = 'fini'; z.classList.add('fini'); if (perdu !== null) z.classList.add('perd' + perdu); z.style.setProperty('--y', 50); son('gong', 0.6);
      [0, 1].forEach(k => { gros[k].textContent = s[k] === undefined ? '' : lireScore(jeu, s[k]); mot[k].textContent = perdu === null ? 'Égalité' : perdu === k ? 'Perdu' : 'Gagné'; });
      plus(2600, () => { clos = true; minuteries.forEach(clearTimeout); fini({ perdu, s }); });
    };
    const lune = () => {
      let rouge = 0; const s = [], bilan = () => { if (etat === 'jeu') { const [a = Infinity, b = Infinity] = s; finir(a === b ? null : a > b ? 0 : 1, s); } }; partout(mot, 'Attends…');
      toucher = (k, t) => {
        if (s[k] !== undefined) return; if (!rouge) { s[k] = 0; return finir(k, s); }
        s[k] = Math.max(10, centieme(t - rouge)); gros[k].textContent = lireScore('lune', s[k]); mot[k].textContent = ''; if (s[1 - k] !== undefined) bilan(); else plus(1500, bilan);
      };
      plus(entre(1600, 6200), () => {
        z.classList.add('rouge'); partout(mot, 'Touche !'); plus(4000, bilan);
        requestAnimationFrame(() => { rouge = performance.now(); ia.forEach((x, k) => { if (x) { const t = entre(300, 620); plus(t, () => { if (etat === 'jeu') toucher(k, rouge + t); }); } }); });
      });
    };
    const bras = () => {
      const n = [0, 0]; let subite = false; partout(gros, '0'); partout(mot, 'Touche, vite !'); z.classList.add('brule');
      const arreter = () => { if (etat !== 'jeu') return; etat = 'arret'; plus(500, () => finir(n[0] === n[1] ? null : n[0] < n[1] ? 0 : 1, n)); };
      toucher = k => {
        gros[k].textContent = ++n[k]; if (n[k] % 3 === 1) son('toc', 0.4); const d = n[1] - n[0]; z.style.setProperty('--y', 50 - Math.max(-46, Math.min(46, (d * 50) / AVANCE)));
        if (Math.abs(d) >= AVANCE || subite) arreter();
      };
      ia.forEach((x, k) => { if (!x) return; const rythme = entre(125, 190), coup = () => { if (etat !== 'jeu') return; toucher(k); plus(rythme * entre(0.65, 1.35), coup); }; plus(entre(150, 320), coup); });
      plus(DUREE, () => { if (n[0] !== n[1]) return arreter(); subite = true; partout(mot, 'Encore un coup !'); plus(4000, arreter); });
    };
    const compter = k => { if (!k) { etat = 'jeu'; partout(gros, ''); return jeu === 'porte' ? bras() : lune(); } partout(gros, k); son('toc', 0.5); plus(700, () => compter(k - 1)); };
    const pret = k => { if (prets[k]) return; prets[k] = true; mot[k].textContent = 'Prêt'; son('toc', 0.5); if (prets[0] && prets[1]) { etat = 'compte'; plus(500, () => { partout(mot, ''); compter(3); }); } };
    $$('.rive', z).forEach((c, i) => {
      const k = ia[i] ? 1 - i : i, t = e => { e.preventDefault(); const n = performance.now(), q = e.timeStamp > 0 && e.timeStamp <= n && n - e.timeStamp < 400 ? e.timeStamp : n; if (etat === 'attente') pret(k); else if (etat === 'jeu') toucher(k, q); };
      c.onpointerdown = t; c.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) t(e); }; c.oncontextmenu = e => e.preventDefault();
    });
  });
}
