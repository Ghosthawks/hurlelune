// Les soirées à thème : leurs dates, leur décor, et le compte à rebours du Nouvel An. Les règles des événements sont dans moteur.js.
export const FETES = {
  an: { nom: 'Nouvel An', soir: 'Soirée du Nouvel An', p: 'an', titre: 'La dernière nuit de l’année', txt: 'On a pendu des lampions, et sorti les beaux verres. Quelqu’un n’est pas venu pour trinquer.' },
  halloween: { nom: 'Halloween', soir: 'Soirée d’Halloween', p: 'hw', titre: 'La nuit des morts', txt: 'On a posé des lanternes aux fenêtres. Ce soir, certains masques ne s’enlèvent pas.' },
  noel: { nom: 'Noël', soir: 'Soirée de Noël', p: 'nl', titre: 'La nuit de Noël', txt: 'Le sapin est dressé sur la place. Il y a une assiette de trop, et personne ne sait qui l’a mise.' },
  amour: { nom: 'Saint-Valentin', soir: 'Soirée de la Saint-Valentin', p: 'am', titre: 'La fête des amoureux', txt: 'Il y a des mots doux sous les portes. Certains cœurs ont des griffes.' },
};
// « Selon la date » : le village se décore tout seul, le bon soir.
export function feteDuJour(d = new Date()) {
  const j = (d.getMonth() + 1) * 100 + d.getDate();
  return j >= 1230 || j <= 102 ? 'an' : j >= 1201 ? 'noel' : j >= 1020 && j <= 1102 ? 'halloween' : j >= 210 && j <= 216 ? 'amour' : null;
}

// ---------- Le décor ----------
const TOITS = [[-6, 268], [45, 271], [97, 287], [139, 222], [177, 275], [242, 265], [291, 293], [343, 271], [406, 262]];   // les faîtes des maisons, de gauche à droite
const CAPUCHONS = [[15, 75, 45, 304, 272], [75, 119, 97, 312, 288], [148, 210, 177, 301, 276], [213, 271, 242, 304, 266], [271, 311, 291, 314, 294], [311, 375, 343, 306, 272]];
const suspendre = (creux, pas, dessin) => {   // un fil d'un toit à l'autre, et ce qu'on y accroche
  let fil = `M${TOITS[0].join(' ')}`, l = '', k = 0;
  for (let i = 1; i < TOITS.length; i++) {
    const [x0, y0] = TOITS[i - 1], [x1, y1] = TOITS[i], cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + creux; fil += `Q${cx} ${cy} ${x1} ${y1}`;
    const n = Math.max(2, Math.round((x1 - x0) / pas)); for (let j = 1; j <= n; j++) { const t = (j - 0.5) / n, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1; l += dessin(x.toFixed(1), y.toFixed(1), k++); }
  }
  return `<path class="fil-fete" d="${fil}"/>${l}`;
};
const coeur = (x, y, e, c = 'f1', o = 1) => `<path class="${c}" opacity="${o}" transform="translate(${x} ${y}) scale(${e})" d="M0 5C-6 0-5-6 0-3C5-6 6 0 0 5Z"/>`;
const citrouille = (x, y, e) => `<g transform="translate(${x} ${y}) scale(${e})"><path class="f2" d="M-3-15q-1-6 3-9l3 2q-3 2-2 7z"/><path class="f1" d="M0-16C9-19 18-14 18-3S9 13 0 11C-9 13-18 8-18-3S-9-19 0-16Z"/><path class="feu" d="M-11-5l5-6 3 6zM11-5l-5-6-3 6zM-11 1q11 4 22 0q-3 8-7 6l-2-3-2 4-3-1-2-3-2 2q-3-1-4-5z"/></g>`;
const chauveSouris = (x, y, e, r) => `<path class="f3" transform="translate(${x} ${y}) rotate(${r}) scale(${e})" d="M0 4C-3 1-6 1-9 4C-9-1-14-5-22-5C-17-9-8-9-4-5L-3-9L0-6L3-9L4-5C8-9 17-9 22-5C14-5 9-1 9 4C6 1 3 1 0 4Z"/>`;
const DECORS = {
  an: () => suspendre(13, 13, (x, y, k) => `<circle class="f${(k % 3) + 1}" cx="${x}" cy="${+y + 3}" r="2.7"/>`) + '<g transform="translate(268 219) rotate(-14)"><path class="f1" d="M-6 0L0-15L6 0Z"/><path class="f3" d="M-4.200-4.500L4.200-4.500L3-7.500L-3-7.500Z"/><circle class="f2" cy="-15.500" r="2.600"/></g>',
  halloween: () => `${citrouille(66, 361, 1.05)}${citrouille(214, 359, 0.8)}${citrouille(330, 362, 1.2)}${citrouille(356, 366, 0.66)}${chauveSouris(92, 168, 0.95, -10)}${chauveSouris(318, 142, 0.7, 12)}${chauveSouris(206, 186, 0.5, 4)}<g transform="translate(267 220) rotate(-10)"><path class="f3" d="M-13 1Q0-4 13 1Q0 5-13 1ZM-6-1L2-19L6-1Z"/><path class="f1" d="M-5.400-3L5.600-3L5.100-6L-4.300-6Z"/></g>`,
  noel: () => CAPUCHONS.map(([a, b, m, bas, haut]) => `<path class="neige" d="M${a} ${bas + 1}L${m} ${haut}L${b} ${bas + 1}"/>`).join('') + '<path class="neige" d="M126 262L139 208L152 262" stroke-width="3"/>' + suspendre(15, 15, (x, y, k) => `<circle class="f${(k % 3) + 1}" cx="${x}" cy="${+y + 3}" r="2.400"/>`)
    + '<g transform="translate(212 356)"><path class="sapin" d="M0-74L13-50H7L19-30H11L24-6H4V2H-4V-6H-24L-11-30H-19L-7-50H-13Z"/><path class="f1" d="M0-84L2.600-77.500L9.500-77L4.200-72.600L6-66L0-69.700L-6-66L-4.200-72.600L-9.500-77L-2.600-77.500Z"/><circle class="f2" cx="-6" cy="-40" r="2.600"/><circle class="f1" cx="6" cy="-46" r="2.200"/><circle class="f1" cx="-10" cy="-18" r="2.600"/><circle class="f2" cx="9" cy="-22" r="2.600"/><circle class="f3" cx="0" cy="-30" r="2.400"/><circle class="f3" cx="14" cy="-11" r="2.300"/></g><g transform="translate(267 220) rotate(-12)"><path class="f2" d="M-6 0Q-3-14 8-10Q3-8 5 0Z"/><rect class="blanc" x="-7.500" y="-1.500" width="14" height="3.600" rx="1.800"/><circle class="blanc" cx="8.500" cy="-9.500" r="2.500"/></g>',
  amour: () => suspendre(13, 17, (x, y, k) => coeur(x, +y + 4, 0.85, `f${(k % 2) + 1}`)) + [[61, 262], [229, 256], [357, 268]].map(([x, y]) => coeur(x + 2, y - 8, 0.9, 'f1', 0.95) + coeur(x + 9, y - 26, 1.4, 'f1', 0.8) + coeur(x + 2, y - 50, 2, 'f1', 0.55)).join(''),
};
export function decorer(f) {
  document.body.dataset.fete = f || ''; const l = document.querySelector('.lande'); if (!l) return; let g = l.querySelector('.fete'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'fete'); l.append(g); }
  if (g.dataset.f !== (f || '')) { g.dataset.f = f || ''; g.innerHTML = f && DECORS[f] ? DECORS[f]() : ''; }
}

// ---------- Le ciel s'anime quelques secondes, puis se repose ----------
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2, au = (a, b) => a + Math.random() * (b - a);
const COULEURS = ['#ffd76a', '#ff9c86', '#cdbbff', '#93d6ff', '#fff3d6'];
let enCours = 0;
export function eteindre() { enCours++; const c = document.querySelector('#ciel-fete'); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); }
// bas : sur l'accueil, le ciel du haut porte du texte ; les fusées éclatent plus bas, autour de la lune.
export function animer(f, secondes = 7, c = document.querySelector('#ciel-fete'), bas = false) {
  if (!c || !f || calme()) return; const moi = ++enCours, d = Math.min(2, devicePixelRatio || 1), L = c.clientWidth || innerWidth, H = c.clientHeight || innerHeight, x = c.getContext('2d'); c.width = L * d; c.height = H * d;
  let l = [], avant = performance.now(), prochain = 0, reste = secondes;
  if (f === 'noel') l = Array.from({ length: 70 }, () => ({ x: au(0, L), y: au(-H * 0.9, H * 0.2), r: au(1.2, 3.4), v: au(34, 78), b: au(0, TAU) }));
  if (f === 'halloween') l = Array.from({ length: 6 }, (_, i) => ({ x: i % 2 ? L + au(20, 200) : -au(20, 200), y: au(H * 0.1, H * 0.4), v: (i % 2 ? -1 : 1) * au(70, 130), r: au(0.7, 1.3), b: au(0, TAU) }));
  const tirer = () => { const px = au(L * 0.12, L * 0.88), py = bas ? au(H * 0.4, H * 0.56) : au(H * 0.08, H * 0.4), k = COULEURS[Math.floor(Math.random() * COULEURS.length)], n = 44, e = au(0.8, 1.35); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + au(-0.05, 0.05), v = au(150, 215) * e * (i % 2 ? 1 : 0.6); l.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, vie: au(1, 1.7), k }); } };
  const image = t => {
    if (moi !== enCours) return; const dt = Math.min(0.05, (t - avant) / 1000); avant = t; reste -= dt; prochain -= dt; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, L, H); const fondu = Math.max(0, Math.min(1, reste + 1.4));
    if (f === 'an') {
      if (prochain <= 0 && reste > 0.6) { tirer(); if (Math.random() < 0.35) tirer(); prochain = au(0.35, 0.85); } x.lineWidth = 2.6; x.lineCap = 'round';
      for (const p of l) { p.t += dt; const fr = Math.exp(-1.9 * dt); p.vx *= fr; p.vy = p.vy * fr + 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; x.globalAlpha = Math.max(0, 1 - p.t / p.vie); x.strokeStyle = p.k; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.075, p.y - p.vy * 0.075); x.stroke(); } l = l.filter(p => p.t < p.vie);
    } else if (f === 'noel') { x.fillStyle = '#fff'; for (const p of l) { p.y += p.v * dt; p.b += dt; if (p.y > H + 6 && reste > 2) { p.y = -8; p.x = au(0, L); } x.globalAlpha = 0.85 * fondu; x.beginPath(); x.arc(p.x + Math.sin(p.b) * 12, p.y, p.r, 0, TAU); x.fill(); }
    } else if (f === 'halloween') { x.fillStyle = '#0d0507'; for (const p of l) { p.x += p.v * dt; p.b += dt * 13; const h = Math.sin(p.b) * 7, y = p.y + Math.sin(p.b / 7) * 26, s = p.r; x.globalAlpha = fondu; x.save(); x.translate(p.x, y); x.scale(s, s); x.beginPath(); x.moveTo(0, 5); x.quadraticCurveTo(-7, 0, -11, 4); x.quadraticCurveTo(-13, -2 - h, -25, -4 - h); x.quadraticCurveTo(-12, -11 - h * 0.6, -4, -5); x.lineTo(-3, -9); x.lineTo(0, -6); x.lineTo(3, -9); x.lineTo(4, -5); x.quadraticCurveTo(12, -11 - h * 0.6, 25, -4 - h); x.quadraticCurveTo(13, -2 - h, 11, 4); x.quadraticCurveTo(7, 0, 0, 5); x.fill(); x.restore(); }
    } else if (f === 'amour') {
      if (prochain <= 0 && reste > 1) { l.push({ x: au(L * 0.08, L * 0.92), y: H * 0.78, v: au(48, 92), r: au(0.8, 2.1), b: au(0, TAU), t: 0, k: ['#ff9fb0', '#ffd0d6', '#ff7f97'][Math.floor(Math.random() * 3)] }); prochain = 0.22; }
      for (const p of l) { p.t += dt; p.y -= p.v * dt; p.b += dt * 1.6; x.globalAlpha = Math.max(0, Math.min(1, p.t * 2) * (1 - p.t / 4.5)) * fondu; x.fillStyle = p.k; x.save(); x.translate(p.x + Math.sin(p.b) * 14, p.y); x.scale(p.r * 1.6, p.r * 1.6); x.beginPath(); x.moveTo(0, 5); x.bezierCurveTo(-6, 0, -5, -6, 0, -3); x.bezierCurveTo(5, -6, 6, 0, 0, 5); x.fill(); x.restore(); } l = l.filter(p => p.t < 4.5);
    }
    x.globalAlpha = 1; if (reste > -1.4) requestAnimationFrame(image); else x.clearRect(0, 0, L, H);
  };
  requestAnimationFrame(image);
}

// ---------- Minuit, le 31 décembre ----------
// Tous les téléphones comptent ensemble, chacun à sa propre horloge. La partie s'arrête, puis reprend toute seule.
export function guetterMinuit(app) {
  let cible = new Date(new Date().getFullYear() + 1, 0, 1).getTime(), pret = false, lance = false;
  const montrer = () => {
    const an = new Date(cible + 12 * 3600e3).getFullYear(), z = document.createElement('div'), j = app.jeu, arret = j && app.ou === 'jeu' && !j.fini && !app.invite && !j.enPause ? j : null; lance = true;
    if (arret) { arret.enPause = true; app.son.taire(); if (app.salon) app.salon.battre(); } if (!app.invite || !app.jeu) app.son.effet('minuit', 1);
    z.id = 'minuit'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', 'Compte à rebours du Nouvel An'); z.innerHTML = '<canvas></canvas><p data-n aria-live="assertive"></p><button class="b" hidden>Continuer</button>'; document.body.append(z); let vu = null, fini = false;
    const n = z.querySelector('[data-n]'), b = z.querySelector('button'), fermer = () => { if (fini) return; fini = true; clearInterval(h); enCours++; z.remove(); if (arret && app.jeu === arret && arret.enPause) { arret.enPause = false; if (app.salon) app.salon.battre(); arret.redire(); } };
    b.onclick = fermer;
    const h = setInterval(() => {
      const r = Math.ceil((cible - Date.now()) / 1000), t = r > 0 ? String(r) : 'fin'; if (t === vu) return; if (t !== 'fin') { vu = t; n.textContent = t; n.classList.remove('bat'); void n.offsetWidth; n.classList.add('bat'); return; }
      vu = t; z.classList.add('fete'); n.innerHTML = `Bonne année<b>${an}</b>`; animer('an', 13, z.querySelector('canvas')); setTimeout(() => { b.hidden = false; }, 3500); setTimeout(fermer, 15500);
    }, 40);
  };
  setInterval(() => {
    const r = cible - Date.now(); if (lance || r > 40000) return; if (r < 1500) { lance = true; return; } if (document.hidden || app.fete() !== 'an') return;
    if (!pret) { pret = true; app.son.preparer(['minuit']); } const avance = app.son.partage && app.son.partage.hote ? 360 : 0; if (r <= 11200) { lance = true; setTimeout(montrer, Math.max(0, r - 10000 - avance)); }
  }, 900);
  app.minuit = s => { cible = Date.now() + s * 1000; pret = lance = false; };   // pour essayer sans attendre le 31 décembre
}
export const avantMinuit = () => { const d = new Date(), r = new Date(d.getFullYear() + 1, 0, 1) - d, m = Math.ceil(r / 60000); return r < 24 * 3600e3 ? (m >= 60 ? `minuit dans ${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}` : `minuit dans ${m}\u00a0min`) : ''; };
