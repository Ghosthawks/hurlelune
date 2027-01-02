// Les soirées à thème : leurs dates, leur décor, et le compte à rebours du Nouvel An. Les règles des événements sont dans moteur.js.
export const FETES = {
  an: { nom: 'Nouvel An', soir: 'Soirée du Nouvel An', p: 'an', titre: 'La dernière nuit de l’année', txt: 'On a pendu des lampions, et sorti les beaux verres. Quelqu’un n’est pas venu pour trinquer.' },
  halloween: { nom: 'Halloween', soir: 'Soirée d’Halloween', p: 'hw', titre: 'La nuit des morts', txt: 'On a posé des lanternes aux fenêtres. Ce soir, certains masques ne s’enlèvent pas.' },
  noel: { nom: 'Noël', soir: 'Soirée de Noël', p: 'nl', titre: 'La nuit de Noël', txt: 'Le sapin est dressé sur la place. Il y a une assiette de trop, et personne ne sait qui l’a mise.' },
  amour: { nom: 'Saint-Valentin', soir: 'Soirée de la Saint-Valentin', p: 'am', titre: 'La fête des amoureux', txt: 'Il y a des mots doux sous les portes. Certains cœurs ont des griffes.' },
};
// « Selon la date » : le village se décore tout seul, le bon soir.
export function feteDuJour(d = new Date()) {
  const j = (d.getMonth() + 1) * 100 + d.getDate();   // « la dernière nuit de l'année » : le 31 décembre, et jusqu'au matin du 1er janvier
  return j === 1231 || (j === 101 && d.getHours() < 12) ? 'an' : j >= 1201 && j <= 1230 ? 'noel' : j >= 1020 && j <= 1102 ? 'halloween' : j >= 210 && j <= 216 ? 'amour' : null;
}

// ---------- Le décor ----------
// Les mesures sont celles de la gravure du village : on accroche tout aux faîtes des toits.
const TOITS = [[-54, 664], [-14, 692], [56, 670], [137, 698], [193, 650], [257, 690], [339, 672], [414, 692], [444, 664]];
const PENTES = [[24, 713, 56, 670, 88, 713], [112, 731, 137, 698, 162, 731], [172, 708, 193, 650, 214, 708], [228, 727, 257, 690, 286, 727], [306, 715, 339, 672, 372, 715], [-40, 727, -14, 692, 12, 727], [386, 727, 414, 692, 442, 727]];
const suspendre = (creux, pas, dessin) => {   // un fil d'un toit à l'autre, et ce qu'on y accroche
  let fil = `M${TOITS[0].join(' ')}`, l = '', k = 0;
  for (let i = 1; i < TOITS.length; i++) {
    const [x0, y0] = TOITS[i - 1], [x1, y1] = TOITS[i], cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + creux; fil += `Q${cx} ${cy} ${x1} ${y1}`;
    const n = Math.max(2, Math.round((x1 - x0) / pas)); for (let j = 1; j <= n; j++) { const t = (j - 0.5) / n, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1; l += dessin(x.toFixed(1), y.toFixed(1), k++); }
  }
  return `<path class="fil-fete" d="${fil}"/>${l}`;
};
const coeur = (x, y, e, c = 'f1', o = 1) => `<path class="${c}" opacity="${o}" transform="translate(${x} ${y}) scale(${e})" d="M0 5C-6 0-5-6 0-3C5-6 6 0 0 5Z"/>`;
const citrouille = (x, y, e) => `<g transform="translate(${x} ${y}) scale(${e})"><path class="f0" d="M-3-15q-1-6 3-9l3 2q-3 2-2 7z"/><path class="f1" d="M0-16C9-19 18-14 18-3S9 13 0 11C-9 13-18 8-18-3S-9-19 0-16Z"/><path d="M-9-16q-6 12 0 27M9-16q6 12 0 27M0-16v27" fill="none" stroke="#0d0d0f" stroke-width="1.1"/><path fill="#0d0d0f" d="M-11-5l5-6 3 6zM11-5l-5-6-3 6zM-11 1q11 4 22 0q-3 8-7 6l-2-3-2 4-3-1-2-3-2 2q-3-1-4-5z"/></g>`;
const chauveSouris = (x, y, e, r) => `<path class="f0" transform="translate(${x} ${y}) rotate(${r}) scale(${e})" d="M0 4C-3 1-6 1-9 4C-9-1-14-5-22-5C-17-9-8-9-4-5L-3-9L0-6L3-9L4-5C8-9 17-9 22-5C14-5 9-1 9 4C6 1 3 1 0 4Z"/>`;
const DECORS = {
  an: () => suspendre(13, 13, (x, y, k) => `<circle class="f${[1, 3, 2][k % 3]}" cx="${x}" cy="${+y + 3.4}" r="3.1"/>`),
  halloween: () => `${citrouille(20, 768, 1.05)}${citrouille(214, 769, 0.8)}${citrouille(300, 768, 1.15)}${citrouille(328, 772, 0.66)}${chauveSouris(92, 652, 0.95, -10)}${chauveSouris(300, 640, 0.7, 12)}${chauveSouris(160, 634, 0.5, 4)}`,
  noel: () => PENTES.map(([a, b, c, d, e, f]) => `<path class="neige" d="M${a} ${b}L${c} ${d + 2}L${e} ${f}"/>`).join('') + suspendre(15, 15, (x, y, k) => `<circle class="f${(k % 3) + 1}" cx="${x}" cy="${+y + 3.2}" r="2.8"/>`)
    + '<g transform="translate(174 766)"><path fill="#0d0d0f" stroke="#e8e2d2" stroke-width="1.2" d="M0-62L12-42H7L18-25H10L23-4H4V3H-4V-4H-23L-10-25H-18L-7-42H-12Z"/><path d="M-6-44h12M-10-36h18M-8-27h16M-13-18h26M-16-10h31" stroke="#e8e2d2" stroke-width="1" fill="none"/><path class="f1" d="M0-73L2.600-66.500L9.500-66L4.200-61.600L6-55L0-58.700L-6-55L-4.200-61.600L-9.500-66L-2.600-66.500Z"/><circle class="f2" cx="-5" cy="-34" r="2.600"/><circle class="f1" cx="6" cy="-39" r="2.200"/><circle class="f1" cx="-10" cy="-14" r="2.600"/><circle class="f2" cx="9" cy="-18" r="2.600"/><circle class="f3" cx="0" cy="-25" r="2.400"/><circle class="f3" cx="13" cy="-8" r="2.300"/></g>',
  amour: () => suspendre(13, 17, (x, y, k) => coeur(x, +y + 4, 1, `f${(k % 2) + 1}`)) + [[70, 664], [268, 684], [414, 690]].map(([x, y]) => coeur(x + 2, y - 10, 1, 'f1', 0.95) + coeur(x + 9, y - 28, 1.5, 'f1', 0.85) + coeur(x + 2, y - 52, 2.1, 'f1', 0.7)).join(''),
};
export function decorer(f) {
  document.body.dataset.fete = f || ''; const g = document.querySelector('.bourg .fete'); if (!g) return;
  if (g.dataset.f !== (f || '')) { g.dataset.f = f || ''; g.innerHTML = f && DECORS[f] ? DECORS[f]() : ''; }
}

// ---------- Le ciel s'anime quelques secondes, puis se repose ----------
const calme = () => document.documentElement.classList.contains('calme'), TAU = Math.PI * 2, au = (a, b) => a + Math.random() * (b - a);
const COULEURS = ['#e5b64a', '#e5b64a', '#d63426', '#e8e2d2'];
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
    } else if (f === 'noel') { x.fillStyle = document.body.dataset.papier === 'creme' ? '#55504a' : '#f6f2e8'; for (const p of l) { p.y += p.v * dt; p.b += dt; if (p.y > H + 6 && reste > 2) { p.y = -8; p.x = au(0, L); } x.globalAlpha = 0.85 * fondu; x.beginPath(); x.arc(p.x + Math.sin(p.b) * 12, p.y, p.r, 0, TAU); x.fill(); }
    } else if (f === 'halloween') { x.fillStyle = document.body.dataset.papier === 'noir' ? '#e8e2d2' : '#0d0d0f'; for (const p of l) { p.x += p.v * dt; p.b += dt * 13; const h = Math.sin(p.b) * 7, y = p.y + Math.sin(p.b / 7) * 26, s = p.r; x.globalAlpha = fondu; x.save(); x.translate(p.x, y); x.scale(s, s); x.beginPath(); x.moveTo(0, 5); x.quadraticCurveTo(-7, 0, -11, 4); x.quadraticCurveTo(-13, -2 - h, -25, -4 - h); x.quadraticCurveTo(-12, -11 - h * 0.6, -4, -5); x.lineTo(-3, -9); x.lineTo(0, -6); x.lineTo(3, -9); x.lineTo(4, -5); x.quadraticCurveTo(12, -11 - h * 0.6, 25, -4 - h); x.quadraticCurveTo(13, -2 - h, 11, 4); x.quadraticCurveTo(7, 0, 0, 5); x.fill(); x.restore(); }
    } else if (f === 'amour') {
      if (prochain <= 0 && reste > 1) { l.push({ x: au(L * 0.08, L * 0.92), y: H * 0.78, v: au(48, 92), r: au(0.8, 2.1), b: au(0, TAU), t: 0, k: ['#f07f95', '#d63426', '#f07f95'][Math.floor(Math.random() * 3)] }); prochain = 0.22; }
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
