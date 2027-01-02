// Les cartes qu'on voit dans le jeu. <h-carte> est la carte entière, qui tourne dans la main.
import { dessiner, charger, calme, adresses } from './holo.js';
import { CARTES, ENCRES } from './cartes.js';
import { EPITAPHES } from './epitaphes.js';

const actives = new Set(), borner = (a, b, x) => Math.max(a, Math.min(b, x)), nuit = () => document.body.dataset.papier === 'nuit', immobile = () => calme() || nuit() || allure.lente;
// D'où l'on regarde : le doigt, ou la main qui penche le téléphone.
export const regard = { x: 0, y: 0, vu: -1e9, doigt: -1e9, base: null };
addEventListener('pointermove', e => { regard.y = (e.clientX / innerWidth - .5) * 2; regard.x = (e.clientY / innerHeight - .5) * 2; regard.vu = regard.doigt = performance.now(); }, { passive: true });
addEventListener('pointerdown', e => { regard.y = (e.clientX / innerWidth - .5) * 2; regard.x = (e.clientY / innerHeight - .5) * 2; regard.vu = regard.doigt = performance.now(); }, { passive: true });
addEventListener('deviceorientation', e => { if (e.gamma === null || e.beta === null) return; const b = regard.base = regard.base || { g: e.gamma, b: e.beta }; b.g += (e.gamma - b.g) * .012; b.b += (e.beta - b.b) * .012; const y = borner(-1, 1, (e.gamma - b.g) / 17), x = borner(-1, 1, (e.beta - b.b) / 20); if (Math.abs(y - regard.y) + Math.abs(x - regard.x) > .02) { regard.y += (y - regard.y) * .3; regard.x += (x - regard.x) * .3; regard.vu = performance.now(); } });

export const lunes = id => (CARTES[id] ? CARTES[id].encres.map(n => { const [a, b, c] = ENCRES[n]; return `<i style="--a:${a};--b:${b};--c:${c}"></i>`; }).join('') : '');
export const titreCarte = id => (CARTES[id] ? CARTES[id].art + CARTES[id].nom : '');
// Un téléphone qui peine reçoit des cartes un peu moins fines, puis immobiles : mieux vaut un jeu fluide.
export const allure = { k: 2.5, lente: false, fixe: false }; let avant = 0, pas = 16, vus = 0;
function mesurer(t) {
  const d = t - avant; avant = t; if (allure.fixe || d > 400 || d <= 0) { vus = 0; return; } pas += (d - pas) * .08; if (++vus < 45 || pas < 38) return;
  if (allure.k > 1.15) { allure.k = Math.max(1.1, allure.k * .78); pas = 16; } else if (pas > 70) allure.lente = true; vus = 0;
}
const taille = (c, l, h) => { const k = Math.min(allure.k, devicePixelRatio || 1), L = Math.max(2, Math.round(l * k)), H = Math.max(2, Math.round(h * k)); if (c.width !== L || c.height !== H) { c.width = L; c.height = H; return true; } return false; };
const retour = x => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2), doux = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Une seule horloge pour toutes les cartes. Elle s'arrête quand il n'y en a plus à l'écran.
let image = 0;
function battre(t) { image = 0; mesurer(t); if (!document.hidden) for (const c of actives) c.battre(t); if (actives.size) image = requestAnimationFrame(battre); }
const suivre = c => { actives.add(c); if (!image) image = requestAnimationFrame(battre); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && actives.size && !image) image = requestAnimationFrame(battre); });

class Carte extends HTMLElement {
  connectedCallback() {
    if (!this.bloc) {
      const id = this.id_ = this.dataset.carte, nom = this.dataset.nom ?? titreCarte(id), n = nom.length; this.rx = this.ry = this.vy = this.vx = 0; this.mort = this.hasAttribute('mort') ? 1 : 0; this.dos = this.hasAttribute('dos'); this.cible = this.dos ? 180 : 0; this.ry = this.cible; this.naissance = performance.now(); this.dernier = 0;
      this.innerHTML = `<i class="hc-sol"></i><div class="hc-bloc"><i class="hc-t"></i><i class="hc-t"></i><i class="hc-t"></i><i class="hc-t"></i><canvas class="hc-recto"></canvas><canvas class="hc-verso"></canvas>${nom ? `<span class="hc-plaque${n > 22 ? ' tres-long' : n > 15 ? ' long' : ''}"><span class="lunes">${lunes(id)}</span><span></span></span>` : ''}<span class="hc-epitaphe"></span></div>`;
      this.bloc = this.querySelector('.hc-bloc'); this.recto = this.querySelector('.hc-recto'); this.verso = this.querySelector('.hc-verso'); const p = this.querySelector('.hc-plaque > span:last-child'); if (p) p.textContent = nom; this.querySelector('.hc-epitaphe').textContent = this.dataset.epitaphe ?? EPITAPHES[id] ?? ''; this.classList.toggle('morte', !!this.mort); this.setAttribute('role', 'img'); if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', this.dos ? 'Carte retournée' : nom);
      if (!this.hasAttribute('inerte')) this.brancher();
    }
    charger([]).then(() => { this.pretDos = true; }); this.chargement = charger(CARTES[this.id_] ? [this.id_] : [], this.mort || this.hasAttribute('mortelle')).then(() => { this.pret = true; }); suivre(this);
  }
  disconnectedCallback() { actives.delete(this); }
  brancher() {   // glisser la fait tourner, et elle retombe toujours sur une face
    this.addEventListener('pointerdown', e => { if (!e.isPrimary || this.tour) return; this.main = { x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, loin: 0 }; try { this.setPointerCapture(e.pointerId); } catch { /* rien */ } });
    this.addEventListener('pointermove', e => { const m = this.main; if (!m) return; const k = 190 / this.clientWidth, dx = (e.clientX - m.x) * k, dy = (e.clientY - m.y) * k; m.v = dx / Math.max(1, e.timeStamp - m.t) * .6 + m.v * .4; m.loin += Math.abs(dx) + Math.abs(dy); m.x = e.clientX; m.y = e.clientY; m.t = e.timeStamp; this.ry += dx; this.rx = borner(-34, 34, this.rx - dy * .5); });
    const fin = e => { const m = this.main; if (!m) return; this.main = null; const v = e.timeStamp - m.t > 90 ? 0 : m.v, vise = this.ry + v * 260; this.cible = m.loin < 7 && e.type === 'pointerup' ? Math.round(this.ry / 180) * 180 + 180 : Math.round(vise / 180) * 180; this.vy = v * 14; };
    this.addEventListener('pointerup', fin); this.addEventListener('pointercancel', fin); this.addEventListener('contextmenu', e => e.preventDefault());
  }
  // retourner vers le recto (vrai) ou le dos, comme on retourne une carte sur la table
  async tourner(recto = true, duree = 850) { if (!this.pret) await Promise.race([this.chargement, new Promise(r => setTimeout(r, 1500))]); const a = this.ry, b = Math.round(a / 360) * 360 + (recto ? 0 : 180), fin = () => { this.ry = this.cible = b; this.tour = null; this.dos = !recto; this.setAttribute('aria-label', recto ? this.dataset.nom || titreCarte(this.id_) : 'Carte retournée'); }; if (calme()) { fin(); return; } return new Promise(r => { this.tour = { a, b: b === a ? a - 360 : b, t: performance.now(), duree, fin: () => { fin(); r(); } }; }); }
  // les fils sont coupés : la marionnette s'écroule, et sa tombe monte devant elle
  mourir(duree = 1250) { if (this.mort) return Promise.resolve(); this.classList.add('morte'); if (calme()) { this.mort = 1; this.sale = true; return Promise.resolve(); } return new Promise(r => { this.chute = { t: performance.now(), duree, fin: r }; }); }
  changer(id) { this.id_ = id; this.pret = false; this.sale = true; return charger([id]).then(() => { if (this.id_ === id) this.pret = true; }); }
  battre(t) {
    if (!this.pretDos || (!this.offsetParent && getComputedStyle(this).position !== 'fixed')) return; const fige = this.hasAttribute('fige') || immobile(), s = (t - this.naissance) / 1000; let rx = this.rx, ry = this.ry, secousse = '';
    if (this.tour) { const x = Math.min(1, (t - this.tour.t) / this.tour.duree), e = x < .5 ? doux(x) : 1 - (1 - doux(x)) * (1 - .12 * Math.sin((x - .5) * Math.PI * 2)); this.ry = ry = this.tour.a + (this.tour.b - this.tour.a) * e; secousse = ` scale(${(1 + .12 * Math.sin(Math.PI * x)).toFixed(3)})`; if (x >= 1) this.tour.fin(); }
    else if (!this.main) { const a = (this.cible - this.ry) * .09, b = -this.rx * .09; this.vy = (this.vy + a) * .74; this.vx = (this.vx + b) * .74; this.ry += this.vy; this.rx += this.vx; if (Math.abs(this.cible - this.ry) < .02 && Math.abs(this.vy) < .02) { this.ry = this.cible; this.vy = 0; } rx = this.rx; ry = this.ry; }
    const vu = t - regard.vu < 1400; if (!fige && !this.main) { ry += vu ? regard.y * 13 : Math.sin(s * .85) * 6.5; rx += vu ? -regard.x * 8 : Math.sin(s * .6) * 3; }
    this.bx = (this.bx ?? rx) + (rx - (this.bx ?? rx)) * (fige ? 1 : .16); this.by = (this.by ?? ry) + (ry - (this.by ?? ry)) * (fige || this.tour || this.main ? 1 : .16); if (fige || this.tour || this.main) this.bx = rx; rx = this.bx; ry = this.by;
    if (this.chute) { const x = Math.min(1, (t - this.chute.t) / this.chute.duree); this.mort = x; if (x < .5) secousse += ` translate(${(Math.sin(t / 17) * 3 * (1 - x * 2)).toFixed(1)}px, ${(Math.cos(t / 13) * 3 * (1 - x * 2)).toFixed(1)}px)`; if (x >= 1) { const f = this.chute.fin; this.chute = null; f(); } }
    this.bloc.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)${secousse}`;
    const face = Math.cos(ry * Math.PI / 180) > 0, c = face ? this.recto : this.verso, l = this.clientWidth, neuve = taille(c, l * 1.3478, l * 1.3478 * 410 / 310); if (neuve) this.sale = true;
    const cle = [face, rx.toFixed(1), ry.toFixed(1)].join(), bouge = cle !== this.cle || this.chute || this.parler; if (!this.sale && !bouge && (fige || !face || t - this.dernier < 32)) return; if (!this.sale && !this.main && !this.tour && t - this.dernier < 32) return;
    const ok = face && !this.pret ? false : face ? dessiner(c, { id: CARTES[this.id_] ? this.id_ : 'dos', t: s, calme: fige, rx, ry, ryTete: ((ry + 540) % 360 - 180) * 1.1, mort: this.mort, regard: !fige && t - regard.doigt < 1400 ? this.yeux() : null, bouche: this.parler ? borner(0, 1, this.parler() * 1.5) : undefined }) : dessiner(c, { id: 'dos', t: 0, calme: true, rx: -rx, ry: ry - 180 });
    if (ok) { this.cle = cle; this.sale = false; this.dernier = t; }
  }
  // les yeux du personnage suivent le doigt
  yeux() { const r = this.getBoundingClientRect(), x = (regard.y + 1) / 2 * innerWidth, y = (regard.x + 1) / 2 * innerHeight; return [borner(-1, 1, (x - r.x - r.width / 2) / (r.width * .8)), borner(-1, 1, (y - r.y - r.height * .36) / (r.height * .8))]; }
}

if (!customElements.get('h-carte')) customElements.define('h-carte', Carte);
// o : { nom, dos, mort, mortelle, fige, inerte, mordue, epitaphe }
export const carte = (id, o = {}) => `<h-carte data-carte="${id}"${o.nom !== undefined ? ` data-nom="${String(o.nom).replace(/"/g, '&quot;')}"` : ''}${o.epitaphe !== undefined ? ` data-epitaphe="${String(o.epitaphe).replace(/"/g, '&quot;')}"` : ''}${['dos', 'mort', 'mortelle', 'fige', 'inerte', 'mordue'].filter(k => o[k]).map(k => ' ' + k).join('')}></h-carte>`;
export { charger as chargerCartes };
// Dans la salle d'attente, le téléphone prend toutes les gravures d'avance, sans se presser : aucune carte ne se fera attendre.
let pris = false;
export async function prendreDavance() {
  const c = navigator.connection; if (pris || !('caches' in window) || (c && (c.saveData || /2g|3g/.test(c.effectiveType || '')))) return; pris = true;
  for (const u of adresses()) { if (document.hidden) await new Promise(r => setTimeout(r, 4000)); try { if (!(await caches.match(u))) await (await fetch(u)).arrayBuffer(); } catch { return; } await new Promise(r => setTimeout(r, 60)); }
}
