// Déroule une partie : affiche chaque scène du moteur, la fait raconter, et transmet les réponses.
import { partie, VERSION_MOTEUR, OPTIONS } from './moteur.js';
import { ROLES, NOMS_DE_NUIT, nomRole, texteDe, yeuxOuverts } from './roles.js';
import { LIGNES, ABREGE, SUPERFLU, conter } from './lignes.js';
import { ombreLune } from './decor.js';
import { ICONES } from './icones.js';
import { ecrire, oublier, lire } from './stockage.js';
import { FONDS } from './son.js';
import { animer } from './fetes.js';
import { attribuer, listeBadges, annonces, suivreAnnonce } from './badges.js';
import { cielDeFin, corpsDeFin } from './fin.js';
import { final } from './final.js';
import { signaler } from './alertes.js';
import { DEFIS, derniers, images, jouer as jouerDefi, lireScore, MANCHES, scoreIA, tirer } from './defis.js';
import { affiche, classement, face, regle } from './duel.js';
import { decider, voter, avis, direAvis, ecrireAvis } from './cerveau.js';
import { carte, chargerCartes } from './carte.js';
import { emb } from './emblemes.js';
import { ajuster, claquer, defiler, depouiller, detendre, fondArme, frapper, loterie, ordreDesVoix, pouvoir, prechargerArmes, secouer, SEUIL, tendre } from './spectacle.js';
import { nuitTombe, lettres, prechargerNuit } from './gravure.js';
import * as roue from './roue.js';
import { $, $$, esc, corps, dormir, ic, med, ciel, geler, avis as bulle, feuille, fermerFeuille, feuilleOuverte, demander, soigner, typo } from './outils.js';

export const RYTHMES = { rapide: { dodo: 1300, apres: 350, leurre: 0.7 }, normal: { dodo: 2800, apres: 700, leurre: 1 }, lent: { dodo: 5000, apres: 1400, leurre: 1.4 } };
export const APPELS = { loup: 'hurlement2', flute: 'flute', sorciere: 'potion', corbeau: 'plume', louve: 'hurlement' };   // bruitage joué quand on réveille un rôle, présent ou non
const RELANCE = 35000, TENIR = 400;   // TENIR : temps à garder le doigt sur la lune, pour qu'une main qui passe le téléphone ne déclenche rien
const PATTE = `<svg class="patte" viewBox="0 0 512 512" aria-hidden="true">${ICONES['paw-print']}</svg>`;
// Quand le maître du jeu lit lui-même, il parle de lui à la première personne.
const MOI = [['Montre au maître du jeu ', 'Montre-moi '], ['montrez votre proie au maître du jeu', 'montrez-moi votre proie'], ['Si le maître du jeu touche', 'Si je touche'], ['Le maître du jeu te montre', 'Je te montre'], ['Je distribue les cartes. Le maître du jeu fait passer', 'Je distribue les cartes, et je fais passer'], ['Le maître du jeu fait passer', 'Je fais passer'], ['Rendez le téléphone au maître du jeu, et montez le son', 'Rendez-moi le téléphone'], ['il montre au maître du jeu', 'il me montre'], ['Le maître du jeu annonce', 'J’annonce'], ['Le maître du jeu la lui montre', 'Je la lui montre'], ['dites-le au maître du jeu', 'dites-le-moi']];
// Ce que les loups se disent la nuit, d'un doigt : rien à écrire, rien à entendre.
export const SIGNES = ['D’accord', 'Suis mon choix', 'Pas cette personne', 'Elle a un pouvoir', 'On me soupçonne', 'Demain, on s’ignore', 'Demain, vote comme moi'];
// Ce qu'un amoureux relit sur sa carte : avec qui il gagne.
const CAMP_DES_AMOUREUX = { meute: 'Vous gagnez avec la meute.', nous: 'Ton camp, c’est vous deux, seuls contre tous.', seuls: 'Ton camp, c’est vous deux, seuls contre tous.', selon: 'Camps différents ? Gagnez à deux, seuls contre tous.' };

export class Jeu {
  constructor(app, cfg, reponses = []) {
    this.app = app; this.son = app.son; this.cfg = cfg; this.reponses = reponses; this.vue = $('#vue'); this.jeton = 0; this.enPause = false; this.fini = false; this.compte = null; this.durees = [];
  }
  get r() { return this.app.reglages; }
  get rythme() { return RYTHMES[this.r.rythme] || RYTHMES.normal; }
  nom(i) { return this.cfg.noms[i]; }
  citer(l) { const n = l.map(i => this.nom(i)); return n.length > 1 ? `${n.slice(0, -1).join(', ')} et ${n[n.length - 1]}` : n[0] || ''; }

  // ---------- Maître du jeu ----------
  // Il ne joue pas : il garde ce téléphone, voit tout, et mène la partie. Il laisse parler le narrateur, ou il lit lui-même.
  get mj() { return !!(this.cfg.opts && this.cfg.opts.mj); }
  get mjSeul() { return this.mj && this.cfg.opts.nuit !== 'chacun'; }   // les joueurs n'ont pas de téléphone : ils lui montrent leur choix
  get lecture() { return this.mj && this.r.lecteur === 'mj'; }
  get voitTout() { return this.mj; }
  // Qui a les yeux ouverts pendant cette scène, et ce que le maître du jeu doit faire.
  pourMJ(s) {
    if (!this.mjSeul || s.moment !== 'nuit' || !s.qui || !s.qui.length) return ''; const n = `<b>${esc(this.citer(s.qui))}</b>`, p = s.qui.length > 1;
    const x = s.secret ? `Touche l’épaule de ${n}, puis montre cet écran.` : s.k === 'cible' ? `${n} ${p ? 'te montrent leur' : 'te montre son'} choix. Touche ${s.max > 1 ? 'ces noms' : 'ce nom'}.` : s.k === 'choix' ? `Montre cet écran à ${n}, et touche sa réponse.` : `Montre cet écran à ${n}.`;
    return `<p class="mj">${ic('oeil')}<span>${x}${s.guette && s.guette.length ? ` <b>${esc(this.citer(s.guette))}</b> a le droit d’entrouvrir les yeux.` : ''}</span></p>`;
  }
  // Toutes les cartes, ce que chacun est en train de faire, et le récit. Pour le maître du jeu, et pour les morts.
  donnees() { return { table: this.lien.table(), fiches: this.cfg.noms.map((_, i) => this.lien.fiche(i)), etats: this.etats(), journal: this.lien.journal() }; }
  etats() { return []; }
  tableau() {
    const d = this.donnees(), jours = [];
    const ligne = p => {
      const f = d.fiches[p.i], r = ROLES[f.role], x = [r.nom, f.infecte ? 'contaminé' : f.loup && !r.loup ? 'avec les loups' : '', f.amour != null ? `amoureux de ${this.nom(f.amour)}` : '', f.charme ? 'charmé' : '', f.modele != null ? `modèle : ${this.nom(f.modele)}` : '', f.choix != null ? `héritera de ${this.nom(f.choix)}` : '', f.cible != null ? `cible : ${this.nom(f.cible)}` : '', f.gestes ? 'ne parle plus' : ''].filter(Boolean);
      return `<li class="${p.vivant ? '' : 'mort'}">${med(f.role)}<div><b>${esc(p.nom)}${p.capitaine ? ' ' + ic('medaille') : ''}</b><span>${esc(x.join(', '))}</span></div>${p.vivant ? (d.etats[p.i] ? `<em>${esc(d.etats[p.i])}</em>` : '') : '<em>éliminé</em>'}</li>`;
    };
    for (const e of d.journal) { const c = e.n + e.m; if (!jours.length || jours[0].c !== c) jours.unshift({ c, t: e.m === 'soir' ? 'Avant la nuit' : `${e.m === 'nuit' ? 'Nuit' : 'Jour'} ${e.n}`, l: [] }); jours[0].l.push(e.x); }
    return `<ul class="tableau">${d.table.filter(p => p.vivant).map(ligne).join('')}${d.table.filter(p => !p.vivant).map(ligne).join('')}</ul>${jours.length ? `<div class="recit">${jours.map(j => `<h3>${j.t}</h3>${j.l.map(l => `<p>${esc(l)}</p>`).join('')}`).join('')}</div>` : ''}`;
  }
  majTableau() { for (const x of $$('[data-tableau]')) { x.innerHTML = this.tableau(); soigner(x); } }
  voirCartes() { const f = feuille(`<h2>Les cartes</h2><div data-tableau>${this.tableau()}</div><button class="b" data-non>Fermer</button>`); $('[data-non]', f).onclick = () => fermerFeuille(); }
  // Le maître du jeu raconte : le texte s'affiche en grand, et la partie attend qu'il l'ait dit.
  async faireLire(suite, jeton, surMot) {
    const l = suite.map(s => this.son.resoudre(s, this.cfg.noms)).filter(Boolean), dits = l.filter(m => m.texte); for (const m of l) if (m.fx) this.son.effet(m.fx); if (!dits.length) return true;
    let h = ''; l.forEach((m, k) => {
      if (m.pause) { if (m.pause >= 0.8 && h) h += '<br>'; return; } if (!m.texte) return; const s = l.slice(k + 1).find(x => x.texte); let t = m.texte;
      for (const [a, b] of MOI) t = t.replace(a, b);
      if (!m.nom && !s && !/[.!?…]$/.test(t)) t += '.';
      if (m.nom && !/[.!?,:]$/.test(t)) t += !s ? '.' : s.nom ? ',' : /^[A-ZÀ-Ý]/.test(s.texte) ? '.' : s.texte === 'et' ? '' : ','; h += (h && !h.endsWith('<br>') ? ' ' : '') + esc(t);
    });
    const z = $('#souffleur'), id = (this.souffle = {}); z.innerHTML = `<p>${h}</p><button class="b">C’est dit</button>`; soigner(z); z.hidden = false; geler();
    const ok = await new Promise(r => { const v = setInterval(() => { if (jeton !== this.jeton || this.souffle !== id) { clearInterval(v); r(false); } }, 80); $('button', z).onclick = () => { clearInterval(v); r(true); }; });
    if (this.souffle === id) { z.hidden = true; z.innerHTML = ''; this.souffle = null; geler(); } if (ok && surMot) dits.forEach(m => surMot(m.texte, m)); return ok && jeton === this.jeton;
  }
  // Une phrase qui n'arrête pas la partie : elle est dite, ou affichée un instant pour celui qui raconte.
  glisser(id) { if (!this.abreger([id]).length) return; if (this.lecture) bulle([].concat(LIGNES[id])[0], 3500); else this.son.dire([id], { noms: this.cfg.noms }); }

  // ---------- Joueurs IA ----------
  estIA(i) { return i !== undefined && i !== null && !!this.cfg.robots && this.cfg.robots.includes(i); }
  quiJoue(s) { return s.main ?? (['passe', 'parole', 'bulletin'].includes(s.k) ? s.p : ['cible', 'choix', 'carte'].includes(s.k) ? s.acteur ?? (s.secret ? s.p : undefined) : undefined); }
  // La nuit, le téléphone ne passe pas par eux : leur tour se joue d'un coup, sans un mot.
  passerLesIA() {
    let s = this.etape.value, i = this.quiJoue(s);
    if (this.mjSeul && s.k === 'carte' && s.acteur === undefined) i = s.p;
    while (this.estIA(i) && (s.main !== undefined || s.k === 'passe' || s.k === 'bulletin' || (this.mjSeul && s.k === 'carte'))) {
      if (s.k === 'passe') { if (s.conte) this.conteEnReste = [...(this.conteEnReste || []), ...s.conte]; if (s.premier) this.tourOuvert = true; }
      this.noter(s.k === 'bulletin' ? voter(this, i, s) : decider(this, i, s)); if (this.etape.done) return; s = this.etape.value; i = this.mjSeul && s.k === 'carte' && s.acteur === undefined ? s.p : this.quiJoue(s);
    }
  }
  // Le jour, le narrateur parle pour eux.
  async agirPourIA(s, i, jeton) {
    ciel('jour', 'centre'); this.page(`<h2>${esc(s.k === 'parole' ? this.nom(i) : s.titre || this.nom(i))}</h2><p>${esc(s.k === 'parole' ? 'a la parole.' : `${this.nom(i)} réfléchit…`)}</p>`, 'narre', s);
    if (!(await this.dire(s.dit, jeton))) return;
    if (s.k === 'parole') { const a = avis(this, i); $('.narre p', this.vue).textContent = ecrireAvis(this.cfg.noms, i, a); if (await this.dire(direAvis(i, a), jeton) && await this.attendre(700, jeton)) this.repondre(1, jeton); return; }
    if (!(await this.attendre(1600, jeton))) return; const r = decider(this, i, s); if (s.son) { this.son.effet(s.son); if (!(await this.attendre(1300, jeton))) return; } this.repondre(r, jeton);
  }
  // Au début du débat, chacun d'eux dit ce qu'il pense.
  async direLesAvis(s, jeton) {
    const t = this.lien.table(), l = (this.cfg.robots || []).filter(i => t[i].vivant && !t[i].gestes).sort(() => Math.random() - 0.5).slice(0, 4); this.avisDits = []; if (!l.length || s.silence) return true;
    if (s.nuit === 1 && !(await this.dire(['ia_debut', { p: 300 }], jeton))) return false;
    for (const i of l) { const a = avis(this, i); this.avisDits.push(ecrireAvis(this.cfg.noms, i, a)); this.montrerAvis(this.avisDits); if (!(await this.dire(direAvis(i, a), jeton))) return false; }
    return true;
  }
  montrerAvis(l) { const p = $('[data-avis]', this.vue); if (p) { p.innerHTML = l.map(x => `<span>${esc(x)}</span>`).join(''); soigner(p); p.hidden = !l.length; } }

  // ---------- Déroulement ----------
  async lancer() {
    if (this.cfg.opts.defis !== false) roue.prechargerRoue();
    this.rejouer(this.reponses);
    this.sauver(); this.veiller();
    chargerCartes(Object.keys(this.cfg.compo).filter(k => this.cfg.compo[k]), true).catch(() => {}); prechargerNuit(); prechargerArmes();
    this.son.preparer(['volets', 'hurlement', 'hurlement2', 'aube', 'mort', 'cloche', 'gong', 'potion', 'flute', 'plume', 'grogne', 'tocsin', 'fusil', 'suspense', 'verdict', 'revele', 'coeur', 'toc']);
    const s = this.etape.value;
    if (this.reponses.length && s && s.moment === 'nuit' && s.main === undefined && ['cible', 'choix', 'info'].includes(s.k) && !this.mj) this.reprendreLaNuit(); else this.montrer();
  }
  // Partie reprise en pleine nuit : on n'affiche pas un secret à celui qui vient de rallumer le téléphone.
  reprendreLaNuit() {
    const jeton = ++this.jeton; ciel('nuit', 'centre'); this.son.ambiance(this.fond(this.etape.value));
    const p = this.page('<h2>La nuit reprend</h2><p>Pose le téléphone au centre, puis fermez tous les yeux. Le narrateur rappellera le bon joueur.</p><div class="bas pleine"><button class="b" data-ok>Reprendre la nuit</button></div>', 'narre', { moment: 'nuit', nuit: this.etape.value.nuit });
    $('[data-ok]', p).onclick = async () => { this.son.ouvrir(); this.page('', 'noir', { moment: 'nuit', nuit: this.etape.value.nuit }); if (await this.attendre(4000, jeton)) this.montrer(); };
  }
  rejouer(reponses) {
    this.lien = {}; this.it = partie({ ...this.cfg, opts: { ...OPTIONS, ...this.cfg.opts }, lien: this.lien });
    this.reponses = []; this.scenes = []; this.etape = this.it.next();
    for (const x of reponses) { if (this.etape.done) break; this.scenes.push(this.etape.value); this.reponses.push(x); this.etape = this.it.next(x); }
  }
  noter(x) { this.scenes.push(this.etape.value); this.reponses.push(x); this.etape = this.it.next(x); }
  repondre(x, jeton) {
    if (jeton !== this.jeton || this.etape.done) return;
    this.noter(x);
    if (this.etape.done) return this.terminer();
    this.sauver(); this.montrer();
  }
  sauver() { ecrire('partie', { v: VERSION_MOTEUR, cfg: { noms: this.cfg.noms, compo: this.cfg.compo, opts: this.cfg.opts, graine: this.cfg.graine, contes: this.cfg.contes, defis: this.cfg.defis, robots: this.cfg.robots }, reponses: this.reponses, date: Date.now() }); }
  terminer() { this.quitter(); this.app.aller('accueil'); }
  quitter() { this.jeton++; this.recit = null; this.enParole = false; this.majPasser(); detendre(); this.souffler(); this.fini = true; this.son.taire(); this.son.ambiance(null); clearInterval(this.horloge); this.arreterCompte(); this.dormirTelephone(); $('#legende').textContent = ''; $('#ombre').setAttribute('d', ''); }

  // Revient au dernier vrai choix, sans jamais passer du jour à la nuit.
  peutRevenir() {
    const s = this.etape.value; let i = this.scenes.length - 1;
    if (s.main !== undefined && !['cible', 'choix', 'rendre'].includes(s.k)) return -1;   // une réponse déjà lue ne se rejoue pas
    for (; i >= 0; i--) {
      const x = this.scenes[i];
      if (s.main !== undefined) {   // tour dans le noir : on ne corrige que ses propres choix, tant qu'on a le téléphone
        if (x.main !== s.main || x.passage !== s.passage || x.nuit !== s.nuit || !['cible', 'choix'].includes(x.k)) return -1;
        return i;
      }
      if (x.main !== undefined || x.k === 'passe') return -1;
      if (s.moment !== x.moment || s.nuit !== x.nuit) return -1;
      if (this.mjSeul && s.moment === 'nuit') { if (['cible', 'choix'].includes(x.k)) return i; continue; }
      if (s.moment === 'nuit' && x.role !== s.role) return -1;
      if (x.k === 'duel') return -1;   // un duel perdu ne se rejoue pas
      if (['cible', 'choix', 'vote', 'bulletin', 'debat'].includes(x.k)) return i;
      if (s.moment === 'nuit' && x.k === 'info') return -1;   // on ne rejoue pas une carte déjà vue
    }
    return -1;
  }
  revenir() { const i = this.peutRevenir(); if (i < 0) return; this.rejouer(this.reponses.slice(0, i)); this.sauver(); this.montrer(); }

  // Le fond sonore du moment. « Surprise » en change chaque nuit.
  fond(s) { const a = this.r.ambiance, k = (this.cfg.graine >>> 3) + s.nuit; return a === 'aucune' ? null : s.moment === 'jour' ? (k % 2 ? 'jour' : 'jour2') : a === 'hasard' ? FONDS[k % FONDS.length] : a; }

  // ---------- Temps et voix ----------
  async attendre(ms, jeton) { let reste = ms; while (reste > 0) { if (jeton !== this.jeton) return false; if (this.recit && this.recit.saute && this.recit.jeton === jeton) return true; await dormir(Math.min(100, reste)); if (!this.enPause) reste -= 100; } return jeton === this.jeton; }
  // Les sous-titres remplacent le texte de la scène quand le narrateur parle, sinon ils s'affichent en bas dans le noir.
  legende(t) {
    const p = $('[data-legende]', this.vue), voir = this.r.sousTitres && t; if (t) t = typo(t);
    if (p) { p.textContent = voir ? t : typo(p.dataset.legende); $('#legende').textContent = ''; } else $('#legende').textContent = voir && $('.noir', this.vue) ? t : '';
  }
  // ---------- Passer le narrateur ----------
  // Sur un seul téléphone, celui qui le tient passe. Sur plusieurs, les joueurs votent, et l'hôte peut forcer (voir chacun.js).
  // La nuit, seul celui qui mène peut couper un récit : les autres ont les yeux fermés.
  peutPasser() { const s = this.etape && !this.etape.done && this.etape.value; return !!s && !this.lecture && !this.fini && (s.moment !== 'nuit' || (s.k === 'voix' && !s.dort)); }
  parler(oui, long = true) { this.enParole = oui && long && this.peutPasser(); this.majPasser(); }
  majPasser() {
    let z = $('#passer'); if (!this.enParole) { if (z) z.remove(); return; }
    if (!z) { z = document.createElement('div'); z.id = 'passer'; corps.append(z); z.onclick = e => { const b = e.target.closest('button'); if (b) (b.dataset.forcer !== undefined ? this.passer() : this.voterPasser()); }; }
    const h = this.boutonsPasser(); if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; }
  }
  boutonsPasser() { return '<button data-forcer>Passer</button>'; }
  voterPasser() { this.passer(); }
  // La phrase s'arrête net, et la scène continue comme si tout avait été dit.
  passer() {
    const r = this.recit, a = this.annonce; this.enParole = false; this.majPasser(); if (r && r.jeton === this.jeton) r.saute = true;
    if (a && a.jeton === this.jeton) { a.saute = true; this.son.taire(); }
  }
  // Le narrateur explique une chose une seule fois, pour toujours. Ensuite il va droit au but : la phrase courte, ou rien du tout.
  abreger(suite) {
    const mode = this.r.consignes; if (mode === 'completes' || this.entier) { this.entier = false; return suite; } const sus = lire('appris', []), su = new Set(sus), neufs = new Set(), l = [], direct = mode === 'directes'; let saute = false;
    for (const d of suite) {
      const a = typeof d === 'string' && ABREGE[d];
      if (direct && SUPERFLU.has(d)) { saute = true; continue; }
      if (a && (direct || su.has(a.sujet))) { const court = mode === 'conteur' ? conter(d) : a.court; if (court) { l.push(court); saute = false; } else if (d === 'carte') { l.push({ p: 700 }); saute = true; } else saute = true; continue; }   // « carte » laisse un silence : la carte se retourne
      if (d && d.p && saute) continue;   // le silence qui suivait une phrase sautée part avec elle
      if (a) neufs.add(a.sujet); saute = false; l.push(d);
    }
    if (neufs.size) ecrire('appris', [...sus, ...neufs]); return l;
  }
  async dire(suite, jeton, surMot) {
    if (!suite || !suite.length) return true;
    this.dernierDit = suite; suite = this.abreger(suite); if (!suite.length) return jeton === this.jeton;   // « répéter » redonne toute l'explication
    if (this.mjSeul) suite = suite.map(d => (typeof d === 'string' && LIGNES['mj_' + d] ? 'mj_' + d : d));
    if (this.lecture) return this.faireLire(suite, jeton, surMot);
    const annonce = this.annonce = { jeton }; let ok; if (this.recit && this.recit.jeton === jeton && this.recit.saute) { this.annonce = null; return true; }
    this.parler(true, suite.reduce((n, d) => n + (typeof d === 'string' ? [].concat(LIGNES[d] || '')[0].length : 0), 0) > 38);
    this.suiteDite = suite;
    do { if (annonce.encore) suite = this.dernierDit; annonce.encore = false; ok = await this.son.dire(suite, { noms: this.cfg.noms, texte: (t, m) => { if (jeton !== this.jeton) return; this.legende(t); if (surMot) surMot(t, m); } }); } while (!ok && annonce.encore && jeton === this.jeton && this.annonce === annonce);
    if (annonce.saute) ok = true; if (jeton === this.jeton) this.parler(false);
    if (this.annonce === annonce) this.annonce = null;
    if (jeton === this.jeton) this.legende('');
    return ok && jeton === this.jeton;
  }
  // Scène racontée sans rien toucher : on passe à la suite tout seul.
  // saute : ce qu'il faut montrer quand même si on passe la phrase.
  async raconter(s, jeton, { fx, avant = 0, apres, surMot, fxFin, saute } = {}) {
    const r = this.recit = { jeton, saute: false };
    if (fx) { this.son.effet(fx); if (!(await this.attendre(avant, jeton))) return; }
    if (!(await this.dire(s.dit, jeton, surMot))) return;
    if (r.saute && saute) { r.saute = false; if (!(await saute())) return; } else if (fxFin) this.son.effet(fxFin, 0.8);
    if (await this.attendre(apres ?? this.rythme.apres, jeton)) this.repondre(1, jeton);
  }
  async appeler(s, jeton) {   // réveille un rôle, puis relance si personne ne touche l'écran
    if (s.main !== undefined) return;   // tour dans le noir : pas un mot, pas un bruit pendant qu'un joueur lit
    if (s.moment === 'nuit' && !this.debutAppel) this.debutAppel = Date.now();
    if (s.dit && s.role && APPELS[s.role] && !s.jour) { this.son.effet(APPELS[s.role], 0.55); if (!(await this.attendre(900, jeton))) return; }
    if (!(await this.dire(s.dit, jeton))) return;
    if (s.moment !== 'nuit' || this.mj) return;
    for (;;) { if (!(await this.attendre(RELANCE, jeton))) return; if (!(await this.dire(['relance'], jeton))) return; }
  }
  async veiller() { try { if ('wakeLock' in navigator && !this.verrou) { this.verrou = await navigator.wakeLock.request('screen'); this.verrou.addEventListener('release', () => { this.verrou = null; }); } } catch { /* refusé */ } }
  dormirTelephone() { try { if (this.verrou) this.verrou.release(); } catch { /* rien */ } this.verrou = null; }

  bruit(nom, gain) { return this.son.effet(nom, gain); }
  souffler() { const z = $('#souffleur'); this.souffle = null; if (z && !z.hidden) { z.hidden = true; z.innerHTML = ''; } }

  // ---------- Affichage ----------
  montrer() {
    if (this.cfg.robots && this.cfg.robots.length) { this.passerLesIA(); if (this.etape.done) return this.terminer(); this.sauver(); }
    const s = this.etape.value, jeton = ++this.jeton, tenu = s.main !== undefined && this.compte && this.compte.i === s.main;
    clearInterval(this.horloge); this.touches = null; this.recit = null; this.enParole = false; this.tendu = false; this.majPasser(); detendre(); this.legende(''); $('#ombre').setAttribute('d', ''); if ($('#feuille [data-tableau]')) this.majTableau(); else fermerFeuille(true); this.souffler();
    if (!tenu) { this.arreterCompte(); this.son.taire(); }
    const nuit = s.moment === 'nuit';
    this.son.ambiance(this.fond(s));
    window.scrollTo(0, 0);
    if (s.main !== undefined && !tenu) this.attendreMain(s.main, s, () => { this.compter(s.main, s.secs); this.montrer(); }, jeton);   // partie reprise au milieu d'un passage
    else if (s.main === undefined && s.k !== 'passe' && this.estIA(this.quiJoue(s))) this.agirPourIA(s, this.quiJoue(s), jeton);
    else this['s_' + s.k](s, jeton);
    this.vue.focus({ preventScroll: true });
  }
  page(html, classe = '', s) {
    const etat = !s || s.moment === 'soir' ? '' : s.moment === 'nuit' ? `Nuit ${s.nuit}` : `Jour ${s.nuit}`;
    this.vue.onclick = this.vue.oninput = null; geler();   // plus rien ne reste du dernier menu
    const tenu = s && (s.main !== undefined || s.chrono) && this.compte, recul = (tenu || (this.mjSeul && s && s.moment === 'nuit' && s.k !== 'dodo')) && s.k !== 'rendre' && this.peutRevenir() >= 0;
    this.vue.innerHTML = `<div class="haut">${recul ? `<button class="rond recul" data-a="revenir" aria-label="Revenir au choix précédent">${ic('retour')}</button>` : `<span>${etat}</span>`}${tenu ? '<b class="chrono" data-chrono role="timer" aria-label="Secondes restantes"></b>' : ''}<div class="boutons">${this.voitTout ? `<button class="rond" data-a="voir" aria-label="Voir toutes les cartes">${ic('oeil')}</button>` : ''}${this.boutonHaut()}</div></div>${tenu ? '<div class="fil" aria-hidden="true"><i data-fil></i></div>' : ''}<section class="jeu ${classe}">${html}</section>`; soigner(this.vue);
    const haut = $('[data-a="pause"]', this.vue), oeil = $('[data-a="voir"]', this.vue); if (haut) haut.onclick = () => this.pause(); if (oeil) oeil.onclick = () => this.voirCartes();
    if (recul) $('[data-a="revenir"]', this.vue).onclick = () => this.revenir();
    if (tenu) this.dessinerCompte();
    if (/narre|mortel|fin/.test(classe) && !/passe/.test(classe)) lettres($('.jeu > h2', this.vue));
    return $('.jeu', this.vue);
  }
  boutonHaut() { return `<button class="rond" data-a="pause" aria-label="Pause">${ic('pause')}</button>`; }
  noms(ids, { choisis = [], sous = {}, bloques = [], serre = false, bougies = false } = {}) {
    const tous = [...ids, ...bloques.map(b => b.i)].sort((a, b) => a - b);
    const beaucoup = tous.length > 12 || (tous.length > 8 && innerHeight < (serre ? 900 : 760));   // une grande table doit tenir sans défiler : le temps est compté
    const forme = tous.length < 6 ? 'une' : !beaucoup ? '' : tous.every(i => this.nom(i).length <= 9) ? 'dense trois' : 'dense';
    return `<div class="noms ${forme}${bougies ? ' bougies' : ''}">${tous.map(i => { const b = bloques.find(x => x.i === i); return `<button class="nom" data-i="${i}" aria-pressed="${choisis.includes(i)}" ${b ? 'disabled' : ''}>${bougies ? `${emb(this.cfg.noms, i)}<span>${esc(this.nom(i))}</span>` : esc(this.nom(i))}${b ? `<small>${esc(b.l)}</small>` : sous[i] ? `<small>${esc(sous[i])}</small>` : ''}</button>`; }).join('')}</div>`;
  }

  // Chaque rôle est appelé à voix haute : le même écran sombre partout, du coucher au réveil. Il ne change jamais, pour que rien ne bouge devant des yeux fermés.
  sommeil(s) {
    ciel('nuit', 'cachee'); if (this.voitTout) { if (!this.mj && $('.jeu [data-tableau]', this.vue)) return this.majTableau(); this.ecranTableau(s); if (this.progres) this.progres(); return; }
    if ($('[data-sommeil]', this.vue)) return; const mort = (this.lien.table()[this.moi] || {}).vivant === false;
    this.page(`<div class="voit" data-sommeil><p class="doux">${this.moi < 0 ? 'Le village dort.' : mort ? 'Tu es mort. Garde le silence.' : 'Ferme les yeux. Ton téléphone vibre quand c’est à toi.'}</p></div>`, '', { ...s, main: undefined });
  }
  // Un texte long, affiché ou sous-titré, ne doit pas se perdre sur le village : la lune remonte.
  long(s) { return s.titre.length > 17 || s.txt.length > 60 || (this.r.sousTitres && (s.dit || []).some(d => typeof d === 'string' && [].concat(LIGNES[d] || '').some(t => t.length > 85))); }
  // Narration seule
  async s_voix(s, jeton) {
    const jour = s.moment === 'jour', recit = `<p data-legende="${esc(s.txt)}">${esc(s.txt)}</p>`;
    if (s.nuitTombe) { ciel('nuit', 'centre'); nuitTombe(); this.page(`<h2>${esc(s.titre)}</h2>${recit}`, 'narre', s); return this.raconter(s, jeton, { fx: 'volets', avant: 900, fxFin: 'hurlement', apres: 2600 + this.rythme.apres }); }
    if (s.aube) { ciel('aube', 'centre'); this.page(`<h2>${esc(s.titre)}</h2>${recit}`, 'narre', s); return this.raconter(s, jeton, { fx: 'aube', avant: 2300, apres: 1200 }); }
    if (s.dort) { this.aLire = ''; this.sommeil(s); return this.raconter(s, jeton, { apres: this.rythme.dodo / 2 }); }   // le temps de refermer les yeux avant l'appel suivant
    if (s.relais) { ciel('nuit', 'centre'); this.page(`<h2>${esc(s.titre)}</h2>${recit}`, 'narre', s); return this.raconter(s, jeton, { apres: s.repos ? 3200 + this.rythme.apres : 500 }); }
    if (s.condamne) return this.nommer(s, jeton);
    ciel(jour ? 'jour' : 'crepuscule', s.voit ? 'haut' : this.long(s) ? 'monte' : 'centre');
    const p = this.page(`${s.voit ? carte(s.voit, { inerte: 1 }) : ''}<h2>${esc(s.titre)}</h2>${recit}${s.pret ? '<div class="bas pleine"><button class="b" data-ok>Commencer la nuit</button></div>' : '<button class="b t passer" data-ok>Continuer</button>'}`, 'narre', s);
    $('[data-ok]', p).onclick = () => { this.son.ouvrir(); this.repondre(1, jeton); };
    if (s.pret) return this.dire(s.dit, jeton);
    if (s.fete) animer(s.fete, s.ouvre ? 6 : 4);
    const fx = s.fete && (s.ouvre || s.evenement === 'chiens') ? ['fete_' + s.fete, 2600] : s.defi ? [s.defi === 'gagne' ? 'reussi' : 'rate', 1100] : s.ours ? ['grogne', 2400] : s.tocsin ? ['tocsin', 2600] : s.evenement === 'lune' ? ['hurlement', 1800] : s.evenement ? ['gong', 900] : s.esprits ? ['flute', 1500] : [];
    return this.raconter(s, jeton, { fx: fx[0], avant: fx[1], apres: 1100 + this.rythme.apres });
  }

  // Découverte d'une carte, à l'abri des regards
  s_carte(s, jeton) {
    ciel(s.moment === 'jour' ? 'jour' : 'crepuscule', 'cachee');
    const p = this.page(`<h2>${esc(this.nom(s.p))}</h2><p>${s.encore ? 'Voici ta nouvelle carte.' : s.main !== undefined ? 'Voici ta carte. Ne la montre à personne.' : 'Prends le téléphone, à l’abri des regards.'}</p>${this.fenetre(s, s.p)}<p class="doux" data-aide>Garde le doigt sur l’anneau pour regarder.</p><div class="bas"><button class="b" data-ok disabled>${s.encore || s.main !== undefined ? 'C’est vu' : 'C’est vu, au suivant'}</button></div>`, 'tour', s);
    this.brancherFenetre(p, () => { $('[data-ok]', p).disabled = false; });
    $('[data-ok]', p).onclick = () => this.repondre(1, jeton);
    this.dire(s.dit, jeton);
  }
  fenetre(f, i) {
    const r = ROLES[f.role], lignes = [];
    if (f.infecte) lignes.push('Tu as été contaminé : tu joues avec les loups.');
    else if (f.loup && !r.loup) lignes.push('Tu joues maintenant avec les loups.');
    if (f.amour !== null && f.amour !== undefined && this.jourAtteint()) lignes.push(`Tu es amoureux de ${this.nom(f.amour)}. ${CAMP_DES_AMOUREUX[f.couple] || ''}`.trim());
    if (f.charme) lignes.push('Tu es sous le charme de la flûte.');
    if (f.modele !== null && f.modele !== undefined && this.jourAtteint()) lignes.push(`Ton modèle : ${this.nom(f.modele)}.`);
    if (f.choix !== null && f.choix !== undefined) lignes.push(`Tu hériteras de ${this.nom(f.choix)}.`);
    if (f.cible !== null && f.cible !== undefined) lignes.push(`Ta cible : ${this.nom(f.cible)}.`);
    if (f.connus && f.connus.length) lignes.push(`${f.connus.length > 1 ? 'Les loups' : 'Le loup'} : ${f.connus.map(x => this.nom(x)).join(', ')}.`);
    if (f.gestes) lignes.push('Tu ne parles plus que par gestes.');
    if (f.cote) lignes.push(`Tu habites la rive ${f.cote}.`);
    return `<div class="fenetre" role="button" tabindex="0" aria-label="Volets fermés. Maintiens pour voir la carte de ${esc(this.nom(i))}."><i class="chambranle"></i><div class="vg"><i></i><i></i><i></i></div><div class="vd"><i></i><i></i><i></i></div><i class="anneau"></i><div class="macarte">${carte(f.role, { inerte: 1 })}<div><p>${esc(texteDe(f.role, this.cfg.opts))}</p>${lignes.length ? `<p class="secret">${lignes.map(l => `<span>${esc(l)}</span>`).join(' ')}</p>` : ''}${f.surnom !== null && f.surnom !== undefined ? `<p class="surnom">Ton nom de nuit : <b>${esc(NOMS_DE_NUIT[f.surnom])}</b></p>` : ''}</div></div></div>`;
  }
  jourAtteint() { return this.etape.value.nuit > 0; }
  brancherFenetre(p, vue) {
    const f = $('.fenetre', p), m = $('.macarte', f); let quand = 0, qui = null;
    // Tant qu'on tient l'anneau, l'écran devient noir et la carte avance, entière, au-dessus du doigt : rien ne la coupe et rien ne la cache.
    const placer = e => {
      const r = f.getBoundingClientRect(), a = $('.anneau', f).getBoundingClientRect(), doigt = e && e.clientY ? e.clientY : a.top + a.height * 0.65, c = m.firstElementChild, t = m.lastElementChild;
      m.style.paddingTop = m.style.paddingBottom = ''; m.classList.remove('serree'); const s = getComputedStyle(m), dessus = doigt - 46 - parseFloat(s.paddingTop), sous = m.clientHeight - doigt - 56 - parseFloat(s.paddingBottom), haut = dessus > 250 || dessus >= sous;
      if (haut) m.style.paddingBottom = `${m.clientHeight - doigt + 46}px`; else m.style.paddingTop = `${doigt + 56}px`;
      const large = () => Math.floor(Math.max(96, Math.min(300, innerWidth * 0.76, ((haut ? dessus : sous) - t.offsetHeight - parseFloat(s.rowGap)) / 1.4348))); let l = large(); if (l < 170) { m.classList.add('serree'); l = large(); }   // beaucoup à lire sur un petit écran : le texte se serre pour laisser sa place à la carte
      m.style.setProperty('--lc', `${l}px`); m.style.setProperty('--dy', `${Math.round(r.top + r.height / 2 - c.offsetTop - c.offsetHeight / 2)}px`); m.style.setProperty('--de', Math.min(0.9, r.height * 0.8 / c.offsetHeight).toFixed(2));
    };
    const garder = () => { if (m.parentNode !== document.body) return; if (f.isConnected) requestAnimationFrame(garder); else m.remove(); };   // l'écran a changé sous le doigt : la carte ne reste pas
    const ouvrir = e => {
      if (e) { if (qui !== null && f.classList.contains('ouverte')) return; qui = e.pointerId; e.preventDefault(); try { f.setPointerCapture(e.pointerId); } catch { /* rien */ } } f.classList.remove('claque', 'ouvrant'); f.classList.add('ouverte'); document.body.append(m); placer(e); garder();
      quand = Date.now(); clearTimeout(this.vu); this.vu = setTimeout(() => { if (f.classList.contains('ouverte')) vue(); }, 700);
    };
    const fermer = e => { if (e && e.pointerId !== undefined) { if (e.pointerId !== qui) return; qui = null; } if (f.classList.contains('ouverte')) { f.append(m); f.classList.remove('ouverte'); f.classList.add('ouvrant'); setTimeout(() => f.classList.remove('ouvrant'), 170); setTimeout(() => { if (!f.classList.contains('ouverte')) f.classList.add('claque'); }, 290); setTimeout(() => f.classList.remove('claque'), 640); } if (quand && Date.now() - quand > 450) vue(); };
    f.onpointerdown = ouvrir; f.onpointerup = fermer; f.onpointercancel = fermer; f.onlostpointercapture = fermer; f.oncontextmenu = e => e.preventDefault();
    f.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); ouvrir(); } }; f.onkeyup = fermer; f.onblur = fermer;
  }

  // ---------- Le tour dans le noir ----------
  // Le narrateur dit un prénom. Celui qui reçoit le téléphone garde le doigt sur la lune : son temps commence.
  s_passe(s, jeton) {
    if (this.conteEnReste && s.conte) { s = { ...s, conte: [...this.conteEnReste, ...s.conte] }; this.conteEnReste = null; }
    if (this.tourOuvert) { this.tourOuvert = false; if (!s.premier) s = { ...s, premier: true, dit: s.passage ? ['passe1', ...s.dit] : s.dit }; }
    this.attendreMain(s.p, s, () => { this.compter(s.p, s.secs); if (s.conte) this.conter(s.conte); this.repondre(1, jeton); }, jeton);
    (async () => {
      if (!(await this.dire(s.dit, jeton))) return;
      for (;;) { if (!(await this.attendre(11000, jeton)) || !(await this.dire(['passe_relance', { n: s.p }], jeton))) return; }
    })();
  }
  attendreMain(i, s, suite, jeton) {
    const soir = s.moment === 'soir', reprise = s.k !== 'passe'; ciel(soir ? 'crepuscule' : 'nuit', 'tenue');
    const p = this.page(`<button class="doigt" data-doigt aria-label="Le téléphone est pour ${esc(this.nom(i))}. Garde le doigt ici."><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"/></svg></button><p>${reprise || s.premier ? 'Le téléphone est pour' : 'Passe le téléphone à'}</p><h2>${esc(this.nom(i))}</h2><p class="doux">Quand tu l’as en main, garde le doigt sur la lune.</p>`, 'narre passe', s);
    const b = $('[data-doigt]', p); let minuterie = 0;
    const lacher = this.lacherLune = () => { clearTimeout(minuterie); minuterie = 0; b.classList.remove('tenu'); };
    const poser = e => { if (e) e.preventDefault(); if (minuterie || this.enPause || jeton !== this.jeton) return; b.classList.add('tenu'); minuterie = setTimeout(() => { minuterie = 0; if (jeton === this.jeton && !this.enPause) suite(); }, TENIR); };
    b.onpointerdown = e => { if (e.isPrimary) poser(e); else lacher(); }; b.onpointerup = b.onpointercancel = b.onpointerleave = lacher; b.oncontextmenu = e => e.preventDefault();
    b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) poser(e); }; b.onkeyup = b.onblur = lacher;
  }
  // Un seul chronomètre par passage : il ne s'arrête ni quand on a fini, ni quand on change d'écran.
  compter(i, secs) {
    clearInterval(this.tictac); const c = this.compte = { i, total: secs * 1000, reste: secs * 1000, s: secs }; let avant = performance.now();
    this.tictac = setInterval(() => {
      const t = performance.now(), d = t - avant; avant = t;
      if (this.compte !== c || this.enPause) return;
      c.reste -= d; const x = Math.max(0, Math.ceil(c.reste / 1000));
      if (x !== c.s) { c.s = x; if (x <= 3 && x > 0 && !c.muet) this.son.effet('tic', 0.7); }
      this.dessinerCompte();
      if (c.phrases && c.phrases.length && c.reste <= c.phrases[0][1]) this.son.dire([c.phrases.shift()[0]], { noms: this.cfg.noms });
      if (c.reste <= 0) this.expirer();
    }, 100);
  }
  dessinerCompte() { const c = this.compte, n = $('[data-chrono]', this.vue), f = $('[data-fil]', this.vue); if (!c) return; if (n && n.textContent !== String(c.s)) n.textContent = c.s; if (f) f.style.transform = `scaleX(${Math.max(0, c.reste / c.total).toFixed(4)})`; }
  arreterCompte() { clearInterval(this.tictac); this.compte = null; }
  // Le temps est écoulé pour tout le monde au même instant, choix fait ou pas.
  expirer() {
    const i = this.compte.i; this.arreterCompte();
    if (this.touches && this.etape.value.auto) this.noter(this.touches);   // le nom déjà touché compte
    this.touches = null;
    while (!this.etape.done && this.etape.value.main === i) this.noter(this.etape.value.k === 'rendre' ? 1 : 'temps');
    if (this.etape.done) return this.terminer();
    this.sauver(); this.montrer();
  }
  // Le conte continue d'un joueur à l'autre, à intervalles réguliers. Il ne dépend jamais de ce qui se passe à l'écran.
  conter(ids) {
    for (const id of ids) { const c = +id.slice(1).split('_')[0]; if (c !== this.dernierConte) { this.dernierConte = c; ecrire('contes', [...lire('contes', []).filter(x => x !== c), c]); } }   // pour ne pas le raconter deux soirs de suite
    const c = this.compte; c.phrases = ids.map((id, k) => [id, c.total - 900 - (k * (c.total - 1500)) / ids.length]);
  }
  // On a fini avant la fin : on garde le téléphone, et on peut relire sa carte.
  s_rendre(s, jeton) {
    const soir = s.moment === 'soir'; ciel(soir ? 'crepuscule' : 'nuit', 'cachee');
    const p = this.page(`<p class="note"><b>${soir ? 'C’est vu.' : 'C’est noté.'}</b> Garde le téléphone jusqu’${s.vers === null ? 'au signal du narrateur' : 'au prénom suivant'}.</p>${this.fenetre(this.lien.fiche(s.main), s.main)}<p class="doux">Garde le doigt sur l’anneau pour relire ta carte.</p>${this.peutRevenir() >= 0 ? '<div class="bas"><button class="b s" data-r>Je me suis trompé</button></div>' : ''}`, 'tour attente', s);
    this.brancherFenetre(p, () => {});
    const r = $('[data-r]', p); if (r) r.onclick = () => { if (jeton === this.jeton) this.revenir(); };
  }

  // En plein jour, un secret ne s'affiche que dans la bonne main.
  enSecret(s, jeton, suite) {
    ciel('jour', 'cachee');
    const g = this.page(`<div class="voit"><p>Passe le téléphone à</p><h2 class="geant">${esc(this.nom(s.p))}</h2><p class="doux">À l’abri des regards.</p></div><div class="bas"><button class="b" data-moi>C’est moi</button></div>`, '', s);
    $('[data-moi]', g).onclick = () => { this.son.taire(); this.legende(''); suite(); }; return this.dire(s.dit, jeton);
  }

  // ---------- Mini-jeux du matin ----------
  // La roue tire le mini-jeu. Elle s'arrête au même endroit sur tous les téléphones, et seul celui de l'hôte fait entendre ses petits coups de bois.
  dessinerRoue(s) { ciel('jour', 'cachee'); const p = this.page(`<div class="enseigne"><h2 class="tirage" aria-live="polite">Quel jeu ce matin ?</h2></div>${roue.html()}`, 'acte tire', s); roue.dessiner($('.foire', p), s); return p; }
  async tournerRoue(s, jeton) {
    if (!$('.foire', this.vue)) this.dessinerRoue(s); const z = $('.foire', this.vue); await Promise.race([z.prete, dormir(1500)]); if (jeton !== this.jeton || !z.isConnected) return false;
    const r = roue.lancer(z, s, { calme: this.r.calme, son: this.muet ? null : c => this.son.tocs(c) }); if (!(await this.attendre(r.ms, jeton))) { r.arreter(); return false; }
    z.classList.add('tiree'); const t = $('.tirage', this.vue); if (t) { t.textContent = typo(s.titre); lettres(t, { toujours: true }); } return this.attendre(1700, jeton);
  }
  async tirerAuSort(s, jeton) { this.dessinerRoue(s); return (await this.dire(s.intro, jeton)) && (await this.attendre(this.r.calme ? 0 : 700, jeton)) && (await this.tournerRoue(s, jeton)); }
  // Avec deux gros boutons en bas, la lune s'efface : sur un petit écran, la règle doit se lire en entier sans défiler.
  regleDefi(s, bas = '') {
    const serre = /class="bas/.test(bas), x = `<img class="objet" src="${roue.vignette(s.jeu)}" alt="" width="132" height="132"><h2>${esc(s.titre)}</h2><p class="regle">${esc(s.txt)}</p>`;
    ciel('jour', serre ? 'cachee' : 'monte'); return this.page(serre ? `<div class="voit">${x}</div>${bas}` : x + bas, serre ? '' : 'narre', s);
  }
  retenirDefi(s) { ecrire('defis', [...lire('defis', []).filter(x => x !== s.jeu), s.jeu]); }   // pour ne pas retomber tout de suite sur le même
  // Autour de la table : le narrateur explique, le village joue, et ce téléphone compte les réussites.
  async s_defi(s, jeton) {
    this.retenirDefi(s); const jacques = s.forme === 'erreurs'; if (!(await this.tirerAuSort(s, jeton))) return;
    const p = this.regleDefi(s, `<div class="bas pleine">${jacques ? '' : '<button class="b" data-go>C’est parti</button>'}<button class="b t fin" data-passer>Passer ce jeu</button></div>`);
    $('[data-passer]', p).onclick = () => { this.son.taire(); this.repondre({ passe: 1 }, jeton); };
    const suite = { tours: () => this.defiTours(s, jeton), groupe: () => this.defiGroupe(s, jeton), erreurs: () => this.defiErreurs(s, jeton) }[s.forme];
    const go = $('[data-go]', p); if (go) go.onclick = () => { this.son.taire(); this.legende(''); suite(); };
    this.dire(s.dit, jeton).then(o => { if (o && jacques) suite(); });
  }
  // Chacun son tour : réussi, ou raté. On s'arrête dès que le résultat est certain.
  defiTours(s, jeton) {
    const file = Array.from({ length: s.tours }, () => s.ordre).flat(); let k = 0, n = 0;
    const montrer = () => {
      if (n >= s.besoin || n + file.length - k < s.besoin) return this.repondre({ n }, jeton);
      ciel('jour', 'cachee'); const p = this.page(`<div class="voit"><p>${k + 1} sur ${file.length}</p><h2 class="geant">${esc(this.nom(file[k]))}</h2><p>${esc(s.txt)}</p><p class="doux">${n} réussite${n > 1 ? 's' : ''}. Il en faut ${s.besoin}.</p></div><div class="bas deux"><button class="b s" data-r="0">Raté</button><button class="b" data-r="1">Réussi</button></div>`, '', s);
      p.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; n += +b.dataset.r; k++; montrer(); };
    };
    montrer();
  }
  defiGroupe(s, jeton) {
    const premier = this.nom(s.ordre[0]), dernier = this.nom(s.ordre[s.ordre.length - 1]);
    const juger = (titre, txt) => { ciel('jour', 'cachee'); const p = this.page(`<div class="voit"><h2>${esc(titre)}</h2><p>${esc(txt)}</p></div><div class="bas deux"><button class="b s" data-r="0">Raté</button><button class="b" data-r="1">Réussi</button></div>`, '', s); p.onclick = e => { const b = e.target.closest('[data-r]'); if (b) this.repondre({ n: +b.dataset.r }, jeton); }; };
    if (s.jeu !== 'message') return juger(s.titre, s.txt);
    const chaine = () => { ciel('jour', 'cachee'); const p = this.page(`<div class="voit"><h2>Chuchotez</h2><p>${esc(premier)} commence. ${esc(dernier)} termine, et dit la phrase à voix haute.</p></div><div class="bas"><button class="b" data-ok>Voir la vraie phrase</button></div>`, '', s); $('[data-ok]', p).onclick = () => juger(`« ${s.phrase} »`, 'C’était la même phrase, à un ou deux mots près ?'); };
    this.lirePhrase(s, jeton, chaine);
  }
  lirePhrase(s, jeton, suite) { this.enSecret({ ...s, p: s.ordre[0], dit: null }, jeton, () => { ciel('jour', 'cachee'); const p = this.page(`<div class="voit"><h2>« ${esc(s.phrase)} »</h2><p class="doux">Retiens-la, puis chuchote-la à ton voisin.</p></div><div class="bas"><button class="b" data-ok>C’est retenu</button></div>`, '', s); $('[data-ok]', p).onclick = suite; }); }
  defiErreurs(s, jeton) {
    ciel('jour', 'coin'); const rates = new Set(), q = this.page(`<h2>Qui s’est trompé ?</h2>${this.noms(s.qui)}<div class="bas"><p data-n></p><button class="b" data-ok>Valider</button></div>`, 'acte', s), maj = () => { const n = s.sur - rates.size; $('[data-n]', q).textContent = `${n} sans faute. Il en faut ${s.besoin}.`; }; maj();
    q.onclick = e => { const b = e.target.closest('.nom'); if (!b) return; const i = +b.dataset.i; if (rates.has(i)) rates.delete(i); else rates.add(i); b.setAttribute('aria-pressed', rates.has(i)); maj(); };
    $('[data-ok]', q).onclick = () => this.repondre({ n: s.sur - rates.size }, jeton);
  }
  // Sur les téléphones : trois, deux, un, et tout le monde joue en même temps.
  async decompte(s, jeton) { ciel('jour', 'cachee'); const p = this.page('<div class="decompte"></div>', 'acte plein', s), d = $('.decompte', p); for (const n of [3, 2, 1]) { d.textContent = n; d.classList.remove('bat'); void d.offsetWidth; d.classList.add('bat'); if (!(await this.attendre(600, jeton))) return null; } return p; }
  async lancerDefi(s, jeton) {
    const p = await this.decompte(s, jeton); if (!p) return null;
    const v = await jouerDefi(s.jeu, p, { graine: s.graine, med, son: (n, x) => this.son.effet(n, x, true), stop: () => jeton !== this.jeton }); return jeton === this.jeton ? v : null;
  }

  // ---------- Le duel : deux votes de suite à égalité ----------
  afficheDuel(s) { ciel('jour', 'monte'); return this.page(`<h2>${esc(s.titre)}</h2>${affiche(s.qui.map(i => this.nom(i)))}<p data-legende=""></p>`, 'narre duel', s); }
  resultatDuel(s, l, scores, perdus) { ciel('jour', 'monte'); return this.page(`<h2>${perdus.length > 1 ? 'Égalité' : esc(s.titre)}</h2>${classement(s.jeu, l, scores, perdus, i => this.nom(i))}<p data-legende=""></p>`, 'narre duel', s); }
  // Un seul téléphone pour tous. Ceux qui finissent derniers ensemble recommencent, entre eux.
  async s_duel(s, jeton) {
    const gens = s.qui.filter(i => !this.estIA(i)), tous = {}, hasard = l => this.repondre({ p: tirer(l), s: tous, sort: 1 }, jeton); let l = s.qui.slice();
    this.afficheDuel(s); if (!(await this.dire(s.dit, jeton))) return;
    if (gens.length) {
      const r = regle(s.jeu, s.face, gens.map(i => this.nom(i)), s.qui.filter(i => this.estIA(i)).map(i => this.nom(i))), p = this.regleDefi({ ...s, ...r }, '<div class="bas pleine"><button class="b" data-go>C’est parti</button><button class="b t fin" data-sort>Tirer au sort</button></div>');
      const va = await new Promise(o => { $('[data-go]', p).onclick = () => o(1); $('[data-sort]', p).onclick = () => o(0); this.dire(r.dit, jeton); }); this.son.taire(); this.legende(''); if (jeton !== this.jeton) return; if (!va) return hasard(l);
    }
    for (let m = 0; m < MANCHES && l.length > 1; m++) {
      if (m && !(await this.dire(['du_encore'], jeton))) return; const x = s.face ? await this.mancheFace(s, l, jeton) : await this.manche(s, l, m, jeton); if (!x || jeton !== this.jeton) return;
      Object.assign(tous, x.scores); const avant = l; l = x.perdus; if (s.face) continue;
      this.resultatDuel(s, avant, x.scores, l); this.son.effet('gong', 0.7); if (!(await this.attendre(l.length > 1 ? 1500 : 3000, jeton))) return;
    }
    if (l.length > 1) return hasard(l); this.repondre({ p: l[0], s: tous }, jeton);
  }
  // À deux : le joueur est en bas, et l'IA, s'il y en a une, en haut.
  async mancheFace(s, l, jeton) {
    const o = this.estIA(l[1]) ? [l[1], l[0]] : l; if (this.estIA(o[1])) { const scores = { [l[0]]: scoreIA(s.jeu), [l[1]]: scoreIA(s.jeu) }, perdus = derniers(s.jeu, l, scores); this.resultatDuel(s, l, scores, perdus); return (await this.attendre(2600, jeton)) ? { scores, perdus } : null; }   // deux IA : on regarde
    const r = await face($('.jeu', this.vue), { jeu: s.jeu, noms: o.map(i => this.nom(i)), ia: o.map(i => this.estIA(i)), son: (n, x) => this.son.effet(n, x, true), stop: () => jeton !== this.jeton });
    const scores = {}; r.s.forEach((v, k) => { if (v !== undefined) scores[o[k]] = v; }); return { scores, perdus: r.perdu === null ? l : [o[r.perdu]] };
  }
  // À trois ou plus : le téléphone passe de main en main. Personne ne voit la même partie que le précédent.
  async manche(s, l, m, jeton) {
    const scores = {}; for (const i of l) if (this.estIA(i)) scores[i] = scoreIA(s.jeu);
    for (const i of l) {
      if (this.estIA(i)) continue; ciel('jour', 'cachee'); const g = this.page(`<div class="voit"><p>${this.mjSeul ? 'Donne' : 'Passe'} le téléphone à</p><h2 class="geant">${esc(this.nom(i))}</h2><p class="doux">${esc(DEFIS[s.jeu].titre)}</p></div><div class="bas"><button class="b" data-moi>C’est moi</button></div>`, '', s);
      await new Promise(o => { $('[data-moi]', g).onclick = o; }); if (jeton !== this.jeton) return null; const v = await this.lancerDefi({ ...s, graine: s.graine + i * 131 + m * 7919 }, jeton); if (v === null) return null;
      scores[i] = v; ciel('jour', 'centre'); this.page(`<h2>${lireScore(s.jeu, v)}</h2><p>${esc(this.nom(i))}</p>`, 'narre', s); if (!(await this.attendre(1700, jeton))) return null;
    }
    return { scores, perdus: derniers(s.jeu, l, scores) };
  }

  // « Tous la même idée » : six images, on choisit celle que les autres vont choisir.
  ecranImages(s, choisir) {
    ciel('jour', 'cachee'); const l = images(s.graine), n = s.comptes, p = this.page(`<h2>${n ? 'Dernier essai' : 'Tous la même idée'}</h2><p>${n ? 'Voici ce que tout le monde vient de choisir.' : 'Choisis l’image que les autres vont choisir.'}</p><div class="grille six">${l.map((x, i) => `<button data-i="${i}" aria-pressed="${s.mien === i}">${carte(x, { inerte: 1, fige: 1 })}${n ? `<b>${n[i] || 0}</b>` : ''}</button>`).join('')}</div>`, 'acte', { ...s, chrono: 1 });
    p.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; $$('[data-i]', p).forEach(x => x.setAttribute('aria-pressed', x === b)); choisir(+b.dataset.i); };
  }

  // Quelqu'un choisit un ou plusieurs joueurs
  s_cible(s, jeton, ouvert) {
    if (s.secret && s.p !== undefined && !ouvert && !this.mjSeul) return this.enSecret(s, jeton, () => this.s_cible({ ...s, dit: null }, jeton, true));
    const nuit = s.moment === 'nuit'; ciel(nuit ? 'nuit' : 'jour', nuit ? 'cachee' : 'coin');
    const table = this.lien.table(); let choisis = [];
    const sous = {}; if (!nuit) for (const p of table) if (p.capitaine) sous[p.i] = 'capitaine';
    Object.assign(sous, this.choixDesLoups(s));
    const ia = this.iaReveillee(s), p = this.page(`${nuit ? pouvoir(s.role) : ''}<div class="qui">${s.role ? med(s.role) : ''}<h2>${esc(s.titre)}</h2></div>${ia ? '' : this.pourMJ(s)}${s.commun && s.max === 1 && !yeuxOuverts(this.cfg.opts) ? '' : `<p>${esc(s.txt)}</p>`}${s.meute && s.meute.length > 1 && !this.mjSeul ? this.meute(s) : ''}${s.commun ? `<div class="puces defile signes" role="group" aria-label="Message secret à la meute">${SIGNES.map((t, k) => `<button class="puce" data-signe="${k}" aria-pressed="${s.monSigne === k}">${t}</button>`).join('')}</div>` : ''}${this.noms(s.de, { sous, bloques: s.bloque ? [s.bloque] : [], serre: !!s.commun })}${s.commun ? `<div class="bas"><p class="accord${s.accord ? ' oui' : ''}" data-accord aria-live="polite">${esc(this.accordTexte(s))}</p></div>` : `<div class="bas ${s.sans ? 'deux' : ''}">${s.sans ? `<button class="b s" data-sans>${esc(s.sans)}</button>` : ''}<button class="b" data-ok disabled>${esc(s.ok || 'Valider')}</button></div>`}`, 'acte', s);
    const ok = $('[data-ok]', p) || document.createElement('button');
    const maj = () => {
      this.touches = s.auto && choisis.length >= Math.max(1, s.min) && choisis.length <= s.max ? choisis.slice() : null;
      $$('.nom', p).forEach(b => { const i = +b.dataset.i; b.setAttribute('aria-pressed', choisis.includes(i)); b.classList.toggle('voisin', !!(s.voisins && choisis.length && this.voisins(choisis[0], table).includes(i))); });
      ok.disabled = choisis.length < Math.max(1, s.min) || choisis.length > s.max;
      if (s.max > 1) ok.textContent = `${s.ok}${choisis.length ? ` (${choisis.length})` : ''}`;
    };
    p.onclick = e => {
      const g = e.target.closest('[data-signe]'); if (g) { const k = g.getAttribute('aria-pressed') === 'true' ? null : +g.dataset.signe; $$('[data-signe]', p).forEach(x => x.setAttribute('aria-pressed', +x.dataset.signe === k)); return this.signer(s, k); }
      const b = e.target.closest('.nom'); if (!b || b.disabled) return; const i = +b.dataset.i;
      if (choisis.includes(i)) choisis = choisis.filter(x => x !== i); else choisis = s.max === 1 ? [i] : [...choisis, i].slice(-s.max);
      maj(); this.toucher(s, this.touches);
    };
    ok.onclick = async () => { const r = choisis.slice(); p.onclick = null; p.inert = true; if (s.son) { this.son.taire(); this.son.effet(s.son); if (!(await this.attendre(1300, jeton))) return; } this.repondre(r, jeton); };
    if (s.sans) $('[data-sans]', p).onclick = () => this.repondre([], jeton);
    if (ia) this.choixDeIA(p, s, jeton, decider(this, s.qui[0], s));
    this.appeler(s, jeton);
  }
  toucher() { /* envoyé en direct dans le jeu à plusieurs téléphones */ }
  signer() { /* idem */ }
  accordTexte(s) { return s.accord ? `Vous êtes d’accord : ${s.accord.map(i => this.nom(i)).join(' et ')}.` : 'La proie est choisie quand vous touchez tous le même nom.'; }
  choixDesLoups(s) { const n = {}, r = {}; for (const [, l] of [...(s.propositions || []), ...Object.entries(s.vises || {})]) for (const i of l) n[i] = (n[i] || 0) + 1; for (const i in n) r[i] = n[i] > 1 ? `${n[i]} loups` : '1 loup'; return r; }
  // Chaque loup lit ici qui chasse avec lui, et ce que les autres ont proposé.
  meute(s) {
    const autres = s.meute.filter(i => i !== s.moi), dit = new Map([...(s.propositions || []), ...Object.entries(s.vises || {}).map(([i, l]) => [+i, l])]);
    if (s.moi === undefined) return `<p class="doux">Votre meute : ${esc(s.meute.map(i => this.nom(i)).join(', '))}</p>`;
    const serre = autres.length > 2;   // une grande meute tient sur deux colonnes
    return `<ul class="meute ${serre ? 'serre' : ''}">${autres.map(i => `<li>${PATTE}<b>${esc(this.nom(i))}</b> <span>${dit.has(i) ? 'veut ' + esc(dit.get(i).map(x => this.nom(x)).join(' et ')) : serre ? '…' : 'n’a pas encore choisi'}</span>${s.signes && SIGNES[s.signes[i]] ? `<q>${SIGNES[s.signes[i]]}</q>` : ''}</li>`).join('')}</ul>`;
  }
  voisins(i, table) { const n = table.length, v = pas => { for (let k = 1; k < n; k++) { const p = table[(((i + pas * k) % n) + n) % n]; if (p.vivant && p.i !== i) return p.i; } return -1; }; return [v(-1), v(1)]; }

  s_choix(s, jeton) {
    ciel({ nuit: 'nuit', soir: 'crepuscule' }[s.moment] || 'jour', s.moment === 'jour' ? 'coin' : 'cachee');   // jamais un écran plus clair que les autres
    const ia = this.iaReveillee(s), p = this.page(`${s.moment === 'nuit' ? pouvoir(s.role) : ''}<div class="qui">${s.role ? med(s.role) : ''}<h2>${esc(s.titre)}</h2></div>${ia ? '' : this.pourMJ(s)}<p>${esc(s.txt)}</p>${s.note ? `<p class="doux">${esc(s.note)}</p>` : ''}${s.cartes ? `<div class="deuxcartes">${s.cartes.map(c => carte(c, { inerte: 1 })).join('')}</div>` : ''}<div class="bas choix">${s.choix.map((c, i) => `<button class="b ${s.cartes || s.choix.length > 2 || i === s.choix.length - 1 && c.v !== 'non' && c.v !== 'aucun' ? '' : 's'} ${c.v === 'non' || c.v === 'aucun' ? 's' : ''}" data-v="${esc(c.v)}">${esc(c.l)}${c.s ? `<small>${esc(c.s)}</small>` : ''}</button>`).join('')}</div>`, 'acte', s);
    p.onclick = e => { const b = e.target.closest('[data-v]'); if (b) this.repondre(b.dataset.v, jeton); };
    if (ia) this.choixDeIA(p, s, jeton, decider(this, s.qui[0], s));
    this.appeler(s, jeton);
  }
  s_info(s, jeton) {
    ciel({ nuit: 'nuit', soir: 'crepuscule' }[s.moment] || 'jour', 'cachee');
    const p = this.page(`${s.moment === 'nuit' ? pouvoir(s.role) : ''}${this.iaReveillee(s) ? '' : this.pourMJ(s)}<div class="voit${(s.txt || '').length > 84 ? ' long' : ''}">${s.voit || s.role ? carte(s.voit || s.role, { inerte: 1, mordue: s.mordu }) : ''}<h2>${esc(s.titre)}</h2>${s.liste ? `<ul>${s.liste.map(i => `<li>${esc(this.nom(i))}</li>`).join('')}</ul>` : ''}${s.mordu === undefined || !s.voit ? `<p>${esc(s.txt)}</p>` : `<p>${esc(nomRole(s.voit))}</p><p class="${s.mordu ? 'mordu' : 'doux'}">${s.mordu ? 'Contaminé : ce joueur est devenu loup.' : 'Pas contaminé.'}</p>`}</div><div class="bas"><button class="b" data-ok>${this.mjSeul ? 'C’est vu' : 'C’est compris'}</button></div>`, '', s);
    $('[data-ok]', p).onclick = () => this.repondre(1, jeton);
    this.appeler(s, jeton);
  }
  // Avec un maître du jeu, un joueur IA appelé la nuit répond tout de suite : son choix est déjà coché.
  iaReveillee(s) { return this.mjSeul && s.moment === 'nuit' && !!s.qui && s.qui.length > 0 && s.qui.every(i => this.estIA(i)); }
  choixDeIA(p, s, jeton, r) {
    const quoi = Array.isArray(r) ? (r.length ? this.citer(r) : (s.sans || 'personne').toLowerCase()) : s.choix.find(c => c.v === r).l;
    const n = document.createElement('p'); n.className = 'mj'; n.innerHTML = `${ic('oeil')}<span><b>${esc(this.citer(s.qui))}</b> ${s.qui.length > 1 ? 'sont des joueurs IA. Leur' : 'est un joueur IA. Son'} choix : <b>${esc(quoi)}</b></span>`; $('.qui', p).after(soigner(n));
    $$('.nom', p).forEach(b => { b.setAttribute('aria-pressed', r.includes(+b.dataset.i)); b.disabled = !r.includes(+b.dataset.i); });
    const b = $('.bas', p); b.className = 'bas'; b.innerHTML = '<button class="b" data-suite>Continuer</button>'; p.onclick = e => { if (e.target.closest('[data-suite]')) this.repondre(r, jeton); };
  }

  // Le narrateur appelle quelqu'un qui n'est plus là, ou parle à un nom de nuit : personne ne touche l'écran
  async s_leurre(s, jeton) {
    if (this.mjSeul) return this.faireSemblant(s, jeton);
    ciel('nuit', 'centre'); this.page('', 'noir', s);
    if (s.role && APPELS[s.role]) { this.son.effet(APPELS[s.role], 0.55); if (!(await this.attendre(900, jeton))) return; }
    if (!(await this.dire(s.dit, jeton))) return;
    const vrai = this.durees.length ? this.durees.reduce((a, b) => a + b, 0) / this.durees.length : 9000;   // aussi long qu'un vrai appel de cette table
    const ms = s.ms ?? Math.max(5000, Math.min(24000, vrai)) * (0.75 + Math.random() * 0.5);
    if (await this.attendre(ms, jeton)) this.repondre(1, jeton);
  }
  // Le maître du jeu touche une épaule, ou attend devant un rôle qui n'est plus là, pour que personne ne devine rien.
  async faireSemblant(s, jeton) {
    const l = s.qui || [], n = this.citer(l), txt = s.secret ? (l.length ? `Touche l’épaule de ${n}.` : 'Personne n’est concerné. Fais quand même le tour de la table.') : l.length ? `${n} ${l.length > 1 ? 'ouvrent' : 'ouvre'} les yeux.` : 'Personne ne répond : ce rôle n’est plus là. Attends un peu, comme si quelqu’un jouait.';
    ciel('nuit', 'cachee'); const p = this.page(`<div class="voit">${s.role ? carte(s.role, { inerte: 1 }) : ''}<h2>${esc(s.titre || (ROLES[s.role].pas ? 'Les ' + ROLES[s.role].pluriel : nomRole(s.role)))}</h2><p>${esc(txt)}</p></div><div class="bas"><button class="b" data-ok>Continuer</button></div>`, '', s);
    $('[data-ok]', p).onclick = () => this.repondre(1, jeton);
    if (s.role && APPELS[s.role]) { this.son.effet(APPELS[s.role], 0.55); if (!(await this.attendre(900, jeton))) return; } await this.dire(s.dit, jeton);
  }
  async s_dodo(s, jeton) {
    if (this.debutAppel) { this.durees = [...this.durees, Date.now() - this.debutAppel].slice(-8); this.debutAppel = 0; }
    ciel('nuit', 'centre');
    const p = this.page(`${this.peutRevenir() >= 0 ? '<button class="b t" data-r style="color:var(--doux)">Je me suis trompé</button>' : ''}`, 'noir', s);
    const b = $('[data-r]', p); if (b) b.onclick = () => this.revenir();
    if (!(await this.dire(s.dit, jeton))) return;
    if (await this.attendre(this.mjSeul ? 900 : this.rythme.dodo, jeton)) this.repondre(1, jeton);
  }

  // Le village condamne quelqu'un : les fourches se lèvent quand son nom tombe.
  ecranDuNom(s) { ciel('deuil', 'cachee'); this.defile = null; return this.page(`${fondArme('vote')}<div class="loterie" aria-hidden="true">${emb(this.cfg.noms, Math.max(0, this.cfg.noms.indexOf(s.titre)))}</div><p class="sentence">${s.txt.startsWith('Condamné par le D') ? 'Le Dictateur condamne' : s.txt.startsWith('Le duel') ? 'Le duel condamne' : 'Le village condamne'}</p><h2 class="victime" data-victime aria-live="polite"></h2>`, 'chute', s); }
  tomber(p, i, cause, texte = this.nom(i)) { const h = $('[data-victime]', p); if (!h || h.dataset.dit) return; claquer(h, texte); frapper(p, cause); const z = $('.loterie', p); if (z) z.classList.add('pose'); if (this.defile) { this.defile.poser(i); this.defile = null; } if (i === this.moi && cause !== 'sentence') signaler(this.app, 'mort'); else secouer(this.app, cause === 'sentence' ? 'vote' : 'mort'); }
  // Le coup part en même temps que le prénom.
  avecCoup(dit, i) { if (this.lecture) return dit; const k = dit.findIndex(d => d && d.n === i); return k < 0 ? dit : [...dit.slice(0, k), { fx: 'verdict', t: 0.1 }, ...dit.slice(k)]; }
  nommer(s, jeton) {
    const qui = (s.dit.find(d => d && d.n !== undefined) || {}).n, p = this.ecranDuNom(s), tombe = () => this.tomber(p, qui, 'sentence');
    return this.raconter({ ...s, dit: this.avecCoup(s.dit, qui) }, jeton, { fx: 'suspense', avant: 1100, apres: 2000 + this.rythme.apres, surMot: (t, m) => { if (m && m.nom) tombe(); }, saute: async () => { tombe(); return this.attendre(1500, jeton); } });
  }

  // Une mort est annoncée : les emblèmes défilent, le nom tombe, puis la carte se retourne.
  ecranMort(s, texte, moi = '', titre = this.nom(s.p)) {
    const connu = ['vote', 'depart'].includes(s.cause); ciel(s.cause === 'depart' ? 'crepuscule' : 'deuil', 'cachee');
    const p = this.page(`${s.cause === 'depart' ? '' : fondArme(s.cause)}${connu ? '' : loterie()}<h2 class="victime" data-victime aria-live="polite"></h2>${this.carteDuMort(s)}<p class="verdict">${esc(texte)}</p>${moi}`, `mortel ${connu ? 'connu' : 'attend'}`, s);
    this.defile = connu ? null : defiler(p, this.cfg.noms, this.lien.table().filter(x => x.vivant || x.i === s.p).map(x => x.i)); if (connu) { const h = $('[data-victime]', p); h.textContent = titre; ajuster(h); h.dataset.dit = 1; h.classList.add('dit'); const a = $('.arme', p); if (a) a.classList.add('la'); } return p;
  }
  s_mort(s, jeton) {
    const texte = s.role ? nomRole(s.role) : s.camp ? (s.camp === 'loups' ? 'C’était un loup-garou' : 'Ce n’était pas un loup-garou') : 'Sa carte reste secrète';
    const p = this.ecranMort(s, texte), connu = !p.classList.contains('attend'), n = s.dit.findIndex(d => d && d.n === s.p), apresNom = s.dit.slice(n + 1); let vu = false;
    const tombe = () => { this.tomber(p, s.p, s.cause); p.classList.remove('attend'); if (!vu && !apresNom.length) { vu = true; this.attendre(1000, jeton).then(o => { if (o) this.montrerMort(p, s); }); } }, montre = calme => { if (!vu) { vu = true; return this.montrerMort(p, s, calme); } };
    this.raconter({ ...s, dit: connu ? s.dit : this.avecCoup(s.dit, s.p) }, jeton, {
      fx: s.cause === 'balle' || connu && s.cause !== 'depart' ? null : s.cause === 'depart' ? 'volets' : 'suspense', avant: 700, apres: 2300 + this.rythme.apres,
      surMot: (t, m) => { if (m && m.nom) { tombe(); if (apresNom.length && this.suiteDite && !this.suiteDite.includes('carte') && s.dit.includes('carte')) this.attendre(900, jeton).then(o => { if (o) montre(); }); } else if (p.dataset.nomme) montre(); if (m && m.nom) p.dataset.nomme = 1; },
      saute: async () => { tombe(); montre(true); return this.attendre(2600, jeton); },
    });
  }
  // Une carte face cachée. Son rôle, ou seulement son camp, ou rien du tout.
  carteDuMort(s) { const q = s.role || (s.camp ? (s.camp === 'loups' ? 'loup' : 'villageois') : 'dos'); return carte(q, { dos: 1, inerte: 1, mortelle: s.cause === 'depart' ? 0 : 1, ...(s.role ? {} : s.camp ? { nom: s.camp === 'loups' ? 'Un loup-garou' : 'Pas un loup', epitaphe: s.camp === 'loups' ? 'Un loup de moins.' : 'Un innocent de moins.' } : { nom: '' }) }); }
  // Elle se retourne, le personnage est encore vivant, puis ses fils sont coupés.
  async montrerMort(p, s, calme) { const c = $('h-carte', p), v = $('.verdict', p); if (!c) return; if (s.role || s.camp) { this.bruit('revele', .9); await c.tourner(true); if (!c.isConnected) return; v.classList.add('vue'); if (s.cause !== 'depart') { if (!calme) await dormir(260); if (c.isConnected) { this.bruit('cloche', .6); c.mourir(); } } } else v.classList.add('vue'); }

  // Débat chronométré : la lune décroît avec le temps
  async s_debat(s, jeton) {
    ciel('jour', s.rappel ? 'monte' : 'centre');
    const total = s.secs; let reste = s.reste ?? total, marche = true, lance = false; const dit = new Set();
    const p = this.page(`<div class="temps" ${total ? '' : 'hidden'} aria-hidden="true">${this.duree(reste)}</div>${s.rappel ? `<p class="rappel">${esc(s.rappel)}</p>` : ''}<p class="rappel avis" data-avis hidden></p><div class="vivants sceaux">${this.vivants()}</div><div class="bas"><button class="b" data-vote>Passer au vote</button><div class="deux">${total ? '<button class="b s fin" data-stop>Arrêter le temps</button><button class="b s fin" data-plus>Ajouter 30 s</button>' : ''}</div>${s.barbier ? `<button class="b t fin" data-barbier>${ic('rasoir')} Le Barbier agit</button>` : ''}</div>`, 'cadran', s);
    const aff = $('.temps', p), ombre = $('#ombre');
    const dessiner = () => { aff.textContent = this.duree(reste); this.resteDebat = reste; this.tempsDebat(reste, marche && lance); if (total) ombre.setAttribute('d', ombreLune(Math.max(0, Math.min(1, reste / total)))); if (total) this.tension(s, reste, total, marche && lance); };
    const partir = x => { clearInterval(this.horloge); this.repondre(x, jeton); };
    $('[data-vote]', p).onclick = () => partir(1);
    if (s.barbier) $('[data-barbier]', p).onclick = () => partir(total ? `barbier:${reste}` : 'barbier');
    if (total) {
      $('[data-stop]', p).onclick = e => { marche = !marche; e.target.textContent = marche ? 'Arrêter le temps' : 'Reprendre le temps'; this.tempsDebat(reste, marche && lance); };
      $('[data-plus]', p).onclick = () => { reste += 30; for (const x of [60, 30, 10]) if (reste > x) dit.delete(x); dessiner(); };
    }
    dessiner();
    if (!s.dit) this.montrerAvis(this.avisDits || []); else if (!(await this.dire(s.dit, jeton)) || !(await this.direLesAvis(s, jeton))) return;   // le débat reprend : chacun a déjà donné son avis
    if (!total) return;
    lance = true; this.tempsDebat(reste, marche);
    this.horloge = setInterval(() => {
      if (jeton !== this.jeton) return clearInterval(this.horloge);
      if (!marche || this.enPause) return;
      reste--; dessiner();
      const annonce = (x, l) => { if (reste === x && !dit.has(x)) { dit.add(x); this.glisser(l); } };
      if (total >= 180) annonce(Math.round(total / 2), 'moitie');
      if (total > 60) annonce(60, 'r60');
      if (total > 30) annonce(30, 'r30');
      annonce(10, 'r10');
      if (reste <= 5 && reste > 0) this.son.effet('tic'); this.battre(reste, total);
      if (reste <= 0) { clearInterval(this.horloge); this.son.effet('gong'); secouer(this.app, 'vote'); (async () => { if (await this.attendre(700, jeton) && await this.dire(['debat_fin'], jeton) && await this.attendre(500, jeton)) this.repondre(1, jeton); })(); }
    }, 1000);
  }
  // Les trente dernières secondes : la musique change, la lune rougit, le cœur bat, puis s'emballe.
  tension(s, reste, total, marche) { const q = tendre(marche ? reste : SEUIL + 1, total); if (q > 0 !== !!this.tendu) { this.tendu = q > 0; if (!this.muet && this.r.ambiance !== 'aucune') this.son.ambiance(this.tendu ? 'tension' : this.fond(s), this.tendu ? 1 : 1.6); } }
  battre(reste, total) { if (!this.tendu || reste <= 0) return; const q = 1 - reste / SEUIL; this.son.effet('coeur', .35 + .65 * q); if (reste <= 10) { setTimeout(() => { if (this.tendu && !this.enPause) this.son.effet('coeur', .5 + .4 * q); }, 500); } if (reste <= 10) secouer(this.app, 'coeur'); }
  tempsDebat() { /* partagé dans le jeu à plusieurs téléphones */ }
  duree(s) { return `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`; }
  vivants() {
    const t = this.lien.table(), un = p => `<span class="${p.vivant ? '' : 'mort'}">${emb(this.cfg.noms, p.i, p.vivant ? '' : 'brise')}${esc(p.nom)}${p.capitaine ? ' ' + ic('medaille') : ''}${p.vivant && p.gestes ? ' ' + ic('geste') : ''}</span>`;
    if (!t[0].cote) return t.map(un).join('');
    return ['gauche', 'droite'].map(c => `<div style="flex-basis:100%"><span class="doux">Rive ${c}</span></div>${t.filter(p => p.cote === c).map(un).join('')}`).join('');
  }
  async s_parole(s, jeton) {
    ciel('jour', 'centre'); let reste = s.secs;
    const p = this.page(`<div class="temps mots">${esc(this.nom(s.p))}</div><p>À toi la parole.</p><div class="bas"><button class="b" data-ok>Suivant</button></div>`, 'cadran', s);
    $('[data-ok]', p).onclick = () => { clearInterval(this.horloge); this.repondre(1, jeton); };
    if (!(await this.dire(s.dit, jeton))) return;
    this.horloge = setInterval(() => {
      if (jeton !== this.jeton) return clearInterval(this.horloge);
      if (this.enPause) return;
      reste--; $('#ombre').setAttribute('d', ombreLune(Math.max(0, reste / s.secs)));
      if (reste <= 3 && reste > 0) this.son.effet('tic');
      if (reste <= 0) { clearInterval(this.horloge); this.son.effet('gong', 0.6); this.attendre(700, jeton).then(o => o && this.repondre(1, jeton)); }
    }, 1000);
  }

  // Vote à main levée : on indique le résultat
  s_vote(s, jeton) {
    ciel('jour', 'coin'); let choisi = null;
    const sous = {}; for (const [i, v] of Object.entries(s.marques || {})) sous[i] = `+${v} voix du Corbeau`;
    for (const i of s.muets) sous[i] = (sous[i] ? sous[i] + ', ' : '') + 'ne vote pas';
    if (s.capitaine !== null) sous[s.capitaine] = (sous[s.capitaine] ? sous[s.capitaine] + ', ' : '') + 'capitaine, compte double';
    const p = this.page(`<h2>Qui est condamné ?</h2>${this.noms(s.de, { sous, bougies: true })}<div class="bas"><div class="deux"><button class="b s" data-v="egalite">Égalité</button><button class="b s" data-v="personne">Personne</button></div><button class="b" data-ok disabled>Condamner</button></div>`, 'acte', s);
    const ok = $('[data-ok]', p);
    p.onclick = e => {
      const v = e.target.closest('[data-v]'); if (v) return this.repondre(v.dataset.v, jeton);
      const b = e.target.closest('.nom'); if (!b) return; choisi = choisi === +b.dataset.i ? null : +b.dataset.i;
      $$('.nom', p).forEach(x => x.setAttribute('aria-pressed', +x.dataset.i === choisi)); ok.disabled = choisi === null; ok.textContent = choisi === null ? 'Condamner' : `Condamner ${this.nom(choisi)}`;
    };
    ok.onclick = () => this.repondre([choisi], jeton);
    // Les joueurs IA ne pointent personne du doigt : le narrateur annonce leur vote, à compter avec les autres.
    this.dire(s.dit, jeton).then(async o => {
      const t = this.lien.table(), l = (this.cfg.robots || []).filter(i => t[i].vivant && !s.muets.includes(i)); if (!o || !l.length) return; const dits = [];
      const z = document.createElement('p'); z.className = 'rappel avis'; $('.noms', p).before(z);
      for (const i of l) { const v = voter(this, i, s)[0]; dits.push(v === undefined ? `${this.nom(i)} vote blanc.` : `${this.nom(i)} vote contre ${this.nom(v)}.`); z.innerHTML = dits.map(x => `<span>${esc(x)}</span>`).join(''); if (!(await this.dire(['ia_vote0', { n: i }, ...(v === undefined ? ['ia_blanc'] : ['ia_vote', { n: v }]), { p: 200 }], jeton))) return; }
    });
  }
  s_bulletin(s, jeton) {
    ciel('jour', 'cachee');
    let p = this.page(`<div class="voit"><p>Passe le téléphone à</p><h2 class="geant">${esc(this.nom(s.p))}</h2>${s.double ? '<p class="doux">Capitaine : sa voix compte double.</p>' : ''}</div><div class="bas"><button class="b" data-moi>C’est moi, je vote</button></div>`, '', s);
    $('[data-moi]', p).onclick = () => {
      let choisi = null; this.son.taire(); this.legende('');
      p = this.page(`<h2>${esc(this.nom(s.p))}, ton vote</h2>${this.noms(s.de, { bougies: true })}<div class="bas deux"><button class="b s" data-blanc>Voter blanc</button><button class="b" data-ok disabled>Voter</button></div>`, 'acte', s);
      const ok = $('[data-ok]', p);
      p.onclick = e => { const b = e.target.closest('.nom'); if (!b) return; choisi = choisi === +b.dataset.i ? null : +b.dataset.i; $$('.nom', p).forEach(x => x.setAttribute('aria-pressed', +x.dataset.i === choisi)); ok.disabled = choisi === null; };
      ok.onclick = () => this.repondre([choisi], jeton); $('[data-blanc]', p).onclick = () => this.repondre([], jeton);
    };
    this.dire(s.dit, jeton);
  }
  // Les voix tombent une par une. L'ordre des joueurs ne dit rien : c'est celui de la table.
  async s_scores(s, jeton) {
    ciel('jour', 'coin'); const voix = ordreDesVoix(s.urne, s.votes, s.marques), l = Object.keys(s.urne).map(Number).sort((a, b) => a - b), r = this.recit = { jeton, saute: false };
    const p = this.page(`<h2>Dépouillement</h2>${voix.length ? `<div class="bulletin" aria-hidden="true"></div><div class="barres ${l.length > 7 ? 'serrees' : ''}">${l.map(i => `<div data-rang="${i}">${emb(this.cfg.noms, i)}<span>${esc(this.nom(i))}</span><i class="batons" aria-hidden="true"></i><b></b></div>`).join('')}</div>` : '<p>Que des bulletins blancs.</p>'}`, 'acte depouille', s);
    const parole = this.dire(s.dit, jeton), va = () => jeton === this.jeton && !r.saute; if (!(await this.attendre(voix.length ? 700 : 1800, jeton))) return;
    if (voix.length) {
      const son = (dernier, q) => { if (!this.muet || !this.son.coupe) this.bruit(dernier && voix.length > 2 ? 'gong' : 'toc', dernier ? .8 : .45 + .4 * q); if (dernier) secouer(this.app, 'vote'); };
      if (voix.length > 2) this.bruit('suspense', .5); const fini = await depouiller(p, { voix, noms: this.cfg.noms, va, son }); if (jeton !== this.jeton) return; if (!fini) this.finirDepouillement(p, s.urne);
      this.quiContreQui(p, s);
    }
    await parole; if (jeton !== this.jeton || this.muet) return; r.saute = false; if (await this.attendre((s.votes && voix.length ? 2600 + Math.min(2600, voix.length * 220) : 1700) + this.rythme.apres, jeton)) this.repondre(1, jeton);
  }
  finirDepouillement(p, urne) { const max = Math.max(...Object.values(urne)); $('.bulletin', p).classList.add('fini'); for (const [i, v] of Object.entries(urne)) { const r = $(`[data-rang="${i}"]`, p); $('b', r).textContent = v; r.classList.toggle('tete', v === max); $('.batons', r).innerHTML = Array.from({ length: Math.ceil(v / 5) }, (_, g) => `<svg viewBox="0 0 30 24">${Array.from({ length: Math.min(5, v - g * 5) }, (_, t) => `<path d="${t === 4 ? 'M0 20L29 5' : `M${4 + t * 7} 2q1.8 10 0 20`}"/>`).join('')}</svg>`).join(''); } p.classList.add('compte'); }
  // Une fois tout compté, chacun peut lire qui a voté contre qui.
  quiContreQui(p, s) { if (s.votes) for (const r of $$('[data-rang]', p)) { const l = Object.entries(s.votes).filter(x => x[1] === +r.dataset.rang).map(x => this.nom(+x[0])); if (l.length) r.insertAdjacentHTML('beforeend', `<small>${esc(l.join(', '))}</small>`); } const b = $('.bulletin', p), m = Object.values(s.marques || {}).length; if (b) { b.classList.add('fini'); b.innerHTML = m ? '<em>Les voix du Corbeau sont comprises.</em>' : ''; } }

  // Fin de partie
  async s_fin(s, jeton) {
    this.fini = true; this.cloturer(s);   // avant tout le reste : les invités reçoivent les badges et les scores avec la fin
    this.son.taire(); if (!this.muet) this.son.ambiance(null); this.bruit(s.gagnant === 'village' || s.gagnant === 'amoureux' ? 'victoire_village' : s.gagnant === 'loups' || s.gagnant === 'aucun' ? 'victoire_loups' : 'victoire_solo');
    await final(s, { app: this.app, va: () => jeton === this.jeton }); if (jeton !== this.jeton) return;
    ciel(cielDeFin(s.gagnant), 'coin'); animer(this.app.fete(), 10);
    const robots = s.robots || this.cfg.robots, tous = s.badges || this.badges || {}, badges = listeBadges(s, tous);
    const p = this.page(corpsDeFin(s, { robots, points: s.points || this.points, badges: tous, gains: this.gains, moi: this.moi ?? -1 }) + this.basDeFin(), 'fin', s); this.finAffichee(p);
    const haut = $('.boutons', this.vue); if (haut) haut.hidden = true;
    const sur = (q, f) => { const b = $(q, p); if (b) b.onclick = f; };
    sur('[data-encore]', () => { this.quitter(); this.app.demarrer(this.cfg.noms, this.cfg.compo); });
    sur('[data-cartes]', () => { this.quitter(); this.app.aller('cartes'); });
    sur('[data-accueil]', () => { this.quitter(); this.app.aller('accueil'); });
    suivreAnnonce(p, this.son); const dit = [...(s.dit || [])], mot = dit[dit.length - 1] === 'merci' ? dit.splice(-1) : [];
    const a = this.lecture || this.muet ? [] : annonces(badges), voix = a.length > 0 && this.son.prete(a);   // sans leur piste, on n'annonce rien : les badges restent à l'écran
    if (await this.attendre(500, jeton)) this.dire([...dit, ...((await voix) ? a : []), ...mot], jeton);
  }

  // Ce que le moteur ne sait pas : qui est capitaine à la fin, et qui a brillé ou triché aux mini-jeux.
  bilanDesJeux() { const c = this.lien.table().find(p => p.capitaine); return { capitaine: c ? c.i : null, jeux: this.adresses, sabotages: this.sabotages }; }
  cloturer(s) { oublier('partie'); this.badges = attribuer(s, this.cfg.robots, this.bilanDesJeux()); this.points = this.app.compterPoints(s, this.cfg); this.gains = this.app.noterPartie(s, this.cfg, this.badges, this.points, this.moi); }
  get aLaFin() { return !!this.etape && !this.etape.done && this.etape.value.k === 'fin'; }
  finAffichee() { /* chez un invité, la suite s'annonce en bas */ }
  basDeFin() { return '<div class="bas"><button class="b" data-encore>Rejouer avec les mêmes</button><div class="deux"><button class="b s fin" data-cartes>Changer les cartes</button><button class="b s fin" data-accueil>Accueil</button></div></div>'; }

  // ---------- Pause ----------
  boutonsDePause() { return ''; }
  pause(auto) {
    if (this.fini || (feuilleOuverte() && this.enPause)) return;
    if (this.lacherLune) this.lacherLune();
    this.enPause = true; this.son.suspendre(); clearTimeout(this.vu);
    const s = this.etape.value, jour = s.moment === 'jour', i = jour ? this.peutRevenir() : -1;
    feuille(`<h2>${auto ? 'La partie t’attend' : 'Pause'}</h2><button class="b" data-x="reprendre">Reprendre</button><button class="b s" data-x="repeter">Répéter la dernière phrase</button>${jour && !this.mj ? '<button class="b s" data-x="carte">Relire ma carte en secret</button>' : ''}${s.k === 'debat' ? '<button class="b s" data-x="part">Un joueur doit partir</button>' : ''}${i >= 0 ? '<button class="b s" data-x="revenir">Corriger le dernier choix</button>' : ''}${this.boutonsDePause()}
      <label class="reglage volume"><b>Voix</b><input type="range" min="0" max="1.6" step=".05" value="${this.r.volVoix}" data-vol="volVoix"></label><label class="reglage volume"><b>Ambiance</b><input type="range" min="0" max="2" step=".05" value="${this.r.volAmb}" data-vol="volAmb"></label>
      ${this.app.reglagesTel()}<div class="deux"><button class="b s fin" data-x="neuve">Nouvelle partie</button><button class="b s fin" data-x="quitter">Quitter</button></div>`, {
      fermer: () => this.reprendre(),
      brancher: f => {
        f.oninput = e => { const v = e.target.dataset.vol; if (v) this.app.regler(v, +e.target.value); };
        f.onclick = async e => {
          if (this.app.toucherReglage(e)) return; const x = e.target.closest('[data-x]'); if (!x) return; const a = x.dataset.x;
          if (a === 'reprendre') return fermerFeuille();
          if (a === 'repeter') { fermerFeuille(true); await this.reprendre(); return this.redire(); }
          if (a === 'carte') return this.relire();
          if (a === 'part') return this.quiPart();
          if (a === 'telephones') return this.voirTelephones();
          if (a === 'revenir') { fermerFeuille(true); await this.reprendre(); return this.revenir(); }
          const partir = async () => { this.enPause = false; await this.son.reprendre(); this.quitter(); };
          if (a === 'neuve') return this.app.nouvellePartie(this.enBref(), { quitter: partir, annuler: () => this.pause() });
          if (a === 'quitter') { if (await demander('Quitter la partie ?', 'Elle reste enregistrée. Depuis l’accueil, tu pourras la reprendre ou en commencer une autre.', 'Quitter la partie', 'Continuer à jouer')) { await partir(); this.app.aller('accueil'); } else this.pause(); }
        };
      },
    });
  }
  enBref() { return { cfg: this.cfg }; }   // de quoi refaire la même table
  async reprendre() { this.enPause = false; await this.son.ouvrir(); this.veiller(); }
  // Quelqu'un doit rentrer chez lui : il quitte le village pour de bon, et le débat reprend sans lui.
  quiPart() {
    const v = this.lien.table().filter(p => p.vivant && !this.estIA(p.i));
    feuille(`<h2>Qui doit partir ?</h2><p class="grand">Ce joueur quitte la partie pour de bon. On retourne sa carte, sans dernier tir ni vengeance, et le débat reprend.</p><div class="noms">${v.map(p => `<button class="nom" data-i="${p.i}">${esc(p.nom)}</button>`).join('')}</div><button class="b danger" data-oui disabled>Choisis un joueur</button><button class="b s" data-non>Annuler</button>`, {
      fermer: () => this.reprendre(),
      brancher: f => {
        let i = null; f.onclick = async e => {
          if (e.target.closest('[data-non]')) return fermerFeuille(); const b = e.target.closest('[data-i]'), o = $('[data-oui]', f);
          if (b) { i = +b.dataset.i; $$('[data-i]', f).forEach(x => x.setAttribute('aria-pressed', x === b)); o.disabled = false; o.textContent = `${this.nom(i)} quitte la partie`; return; }
          if (e.target.closest('[data-oui]') && i !== null) { fermerFeuille(true); await this.reprendre(); this.repondre(`depart:${i}:${this.resteDebat || 0}`, this.jeton); }
        };
      },
    });
  }
  redire() {
    const s = this.etape.value;
    if (['voix', 'mort', 'leurre', 'dodo', 'scores', 'passe'].includes(s.k)) { this.entier = true; return this.montrer(); }
    if (this.annonce && this.annonce.jeton === this.jeton) { this.annonce.encore = true; return this.son.taire(); }   // l'annonce n'est pas finie : elle reprend du début, et la suite (chronomètre, boutons) l'attend toujours
    const d = this.dernierDit; if (d) { this.entier = true; this.dire(d, this.jeton); }   // débat, vote, choix : on répète sans toucher au temps
  }
  relire() {
    const v = this.lien.table().filter(p => p.vivant);
    feuille(`<h2>Relire ma carte</h2><p class="grand">Prends le téléphone à l’abri des regards, puis touche ton nom.</p><div class="noms">${v.map(p => `<button class="nom" data-i="${p.i}">${esc(p.nom)}</button>`).join('')}</div><button class="b s" data-non>Retour</button>`, {
      fermer: () => this.reprendre(),
      brancher: f => {
        f.onclick = e => {
          if (e.target.closest('[data-non]')) return fermerFeuille();
          const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i;
          const g = feuille(`<div class="tour" style="display:grid;justify-items:center"><h2>${esc(this.nom(i))}</h2>${this.fenetre(this.lien.fiche(i), i)}<p class="doux">Garde le doigt sur l’anneau pour regarder.</p></div><button class="b" data-fini>C’est vu</button>`, { fermer: () => this.reprendre() });
          this.brancherFenetre(g, () => {}); $('[data-fini]', g).onclick = () => fermerFeuille();
        };
      },
    });
  }
}


// Les nuits n'ont pas changé depuis la version 8 : une partie commencée avant une mise à jour se reprend. Avant la version 10, c'est le capitaine qui tranchait les égalités.
export function partieEnCours() {
  const p = lire('partie', null); if (!p || ![8, 9, 10, VERSION_MOTEUR].includes(p.v) || !p.cfg || !p.cfg.noms) return null;
  return p.v < 10 ? { ...p, cfg: { ...p.cfg, opts: { egalite: 'capitaine', ...p.cfg.opts } } } : p;
}
