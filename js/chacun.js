// Chacun son téléphone. L'hôte fait tourner la partie et la raconte ; les autres téléphones affichent ce qu'il leur envoie
// (une « vue ») et lui répondent. Chaque vue ne contient que ce que son propriétaire a le droit de savoir.
import { Canal, RELAIS, alea, nouveauCode } from './reseau.js';
import { Jeu, SIGNES, APPELS } from './jeu.js';
import { LIGNES } from './lignes.js';
import { VERSION_MOTEUR } from './moteur.js';
import { MAX } from './roles.js';
import { cleNom } from './son.js';
import { decider, voter } from './cerveau.js';
import { DEFIS, derniers, lireScore, MANCHES, REGLES_DUEL, reussi, scoreIA, tirer } from './defis.js';
import { affiche } from './duel.js';
import { chasser, fermerChasse, tableauDeChasse } from './attente.js';
import { demo, fermerDemo } from './demo.js';
import { detendre, SEUIL, secouer, tendre } from './spectacle.js';
import { ombreLune } from './decor.js';
import { aProposer, retenirSalle, oublierSalle } from './installer.js';
import { prets } from './prenoms.js';
import { animer } from './fetes.js';
import { carte, prendreDavance } from './carte.js';
import { emb } from './emblemes.js';
import { nuitTombe } from './gravure.js';
import { prechargerRoue } from './roue.js';
import { ecrire, lire, ADRESSE } from './stockage.js';
import { signaler, vibrer, finAlerte, PEUT_VIBRER, VIBRATIONS } from './alertes.js';
import { $, $$, esc, dormir, ic, med, ciel, geler, avis, feuille, fermerFeuille, soigner, typo } from './outils.js';

const CONSIGNE = ['Aide le village à réussir.', 'Toi, fais tout rater, sans te faire voir.'];
const POULS = 3000, ABSENT = 12000;
const propre = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
const memeNom = (a, b) => (cleNom(a) || a) === (cleNom(b) || b);

// ---------- Chez l'hôte : la salle ----------
export class Salon {
  constructor(app, { code = nouveauCode(), places = [], mj = false } = {}) { Object.assign(this, { app, code, places, mj, jeu: null, epoque: alea(6), lu: 0, debut: Date.now() }); }
  get adresse() { return ADRESSE + '#r=' + this.code; }
  get noms() { return this.places.map(p => p.nom); }
  get liee() { return !!(this.canal && this.canal.liees); }
  get hote() { return this.places.find(p => p.hote) || null; }
  present(p) { return !!p.hote || !!p.robot || Date.now() - (p.vu || 0) < ABSENT; }
  async ouvrir() {
    const c = await Canal.ouvrir({ code: this.code, hote: true, relais: lire('relais', RELAIS), recu: (x, de, secret) => this.recu(x, de, secret), change: () => this.app.salonBouge() });
    if (this.fermee) return c.fermer(); this.canal = c; this.pouls = setInterval(() => this.battre(), POULS); this.battre();
  }
  fermer() { this.fermee = true; clearInterval(this.pouls); if (this.canal) { this.canal.envoyer({ t: 'fermee' }); this.canal.fermer(); } }
  // L'hôte donne signe de vie, et repère les téléphones qui ne répondent plus.
  battre() {
    if (!this.canal) return; this.canal.envoyer({ t: 'hote', e: this.epoque, pause: !!(this.jeu && this.jeu.enPause) });
    if (this.places.some(p => !p.hote && !p.robot)) ecrire('salle', { code: this.code, range: this.range, mj: this.mj, date: Date.now(), places: this.places.map(p => ({ id: p.id, nom: p.nom, hote: p.hote, robot: p.robot, vib: p.vib })) });
    let bouge = false; for (const p of this.places) { const ici = this.present(p); if (p.ici !== undefined && p.ici !== ici) { bouge = true; if (this.jeu) this.jeu.presence(p, ici); } p.ici = ici; }
    if (bouge) this.app.salonBouge();
  }
  async recu(x, id, secret) {
    const p = this.places.find(q => q.id === id);
    if (x.t === 'heure') return this.canal.envoyer({ t: 'heure', a: x.a, h: performance.now() }, { a: id });   // les téléphones se mettent à l'heure de l'hôte
    if (x.t === 'oreille') { const o = this.app.son.hoteDuSon && this.app.son.positionAmbiance(); if (o) this.canal.envoyer(o, { a: id }); return; }
    if (x.t === 'coucou') return this.accueillir(x, id, p);
    if (x.t === 'qui') return this.canal.envoyer({ t: 'prenoms', l: this.jeu ? this.absents() : prets(this.noms), jeu: this.jeu ? 1 : 0 }, { a: id });   // quelqu'un vient de scanner : quels prénoms sont encore libres ?
    if (!p || !secret) return x.t === 'ici' ? this.canal.envoyer({ t: 'inconnu' }, { a: id }) : null;
    p.vu = Date.now(); if (p.ici === false) this.battre();
    if (x.t === 'ici') { if (x.v !== p.version || x.e !== this.epoque) this.renvoyer(p); }
    else if (x.t === 'score') { if (!this.jeu && Number.isFinite(x.r)) { p.chasse = Math.max(p.chasse ?? 0, Math.min(99, Math.max(0, Math.round(x.r)))); this.diffuser(); this.app.chasseBouge(); } }
    else if (x.t === 'depart') { if (this.jeu) { p.vu = 0; if (this.jeu.fini && !this.jeu.enAttente) { p.parti = true; avis(`${p.nom} a quitté la salle.`); } } else this.places = this.places.filter(q => q !== p);   // parti après la fin : sa place se libère à la partie suivante
      this.battre(); this.diffuser(); this.app.salonBouge(); }
    else if (this.jeu) this.jeu.recevoir(this.places.indexOf(p), x);
  }
  async accueillir(x, id, p) {
    const refuser = (motif, plus) => this.canal.envoyer({ t: 'refus', motif, ...plus }, { a: id }), nom = propre(x.nom);
    if (x.v !== VERSION_MOTEUR) return refuser('version');
    if (!p) {
      if (!nom) return refuser('nom');
      const meme = this.places.find(q => memeNom(q.nom, nom));
      if (meme && (meme.hote || this.present(meme))) return refuser('pris', { absents: this.absents() });
      if (meme) { meme.id = id; p = meme; }   // le même joueur revient, peut-être avec un autre téléphone
      else if (this.jeu) return refuser('commencee', { absents: this.absents() });
      else if (this.places.length >= MAX) return refuser('plein');
      else { p = { id, nom }; this.places.push(p); }
    } else if (nom && !this.jeu && !this.places.some(q => q !== p && memeNom(q.nom, nom))) p.nom = nom;
    await this.canal.partager(id, String(x.pub));
    const nouveau = !p.ici; Object.assign(p, { vu: Date.now(), ici: true, parti: false, vib: !!x.vib });
    this.canal.envoyer({ t: 'bienvenue', pub: this.canal.pub, nom: p.nom, e: this.epoque }, { a: id });
    if (this.jeu) { this.renvoyer(p); if (nouveau) this.jeu.presence(p, true); } else this.diffuser(p);
    this.app.salonBouge(nouveau ? p : null);
  }
  absents() { return this.jeu ? this.places.filter(p => !this.present(p)).map(p => p.nom) : []; }
  // Une vue n'est envoyée que si elle a changé. Le temps et les compteurs ne comptent pas : ils partent en un seul message pour tous.
  montrer(p, vue, force) {
    if (p.hote || p.robot) return; const t = JSON.stringify(vue, (k, v) => (k === 'reste' || k === 'prets' ? undefined : v)); if (!force && t === p.signature) return;
    p.signature = t; p.vue = vue; p.version = ++this.lu; this.renvoyer(p);
  }
  renvoyer(p) {
    if (p.hote || p.robot || !p.vue || !this.canal) return;
    if (p.vue.compte) p.vue.compte.reste = this.jeu && this.jeu.compte ? Math.max(0, this.jeu.compte.reste) : 0;
    this.canal.envoyer({ t: 'vue', e: this.epoque, v: p.version, vue: p.vue }, { a: p.id, secret: 1 });
  }
  // Le classement de la salle d'attente, du meilleur au moins bon.
  chasseurs() { return this.places.filter(p => p.chasse !== undefined).map(p => [p.nom, p.chasse]).sort((a, b) => b[1] - a[1]); }
  diffuser(force) { const h = this.hote; this.places.forEach((p, i) => this.montrer(p, { s: { k: 'salon', id: 'salon', nuit: 0, moment: 'soir' }, moi: i, noms: this.noms, hote: h ? h.nom : '', fete: this.app.fete() || '', chasse: this.chasseurs(), ...(this.mj ? { mj: 1, ...(this.app.reglages.lecteur === 'mj' ? { lu: 1 } : {}) } : {}) }, p === force)); }
}

// Ce que tout le monde peut voir d'une scène publique. Le reste ne quitte jamais le téléphone de l'hôte.
const PUBLIC = ['k', 'nuit', 'moment', 'titre', 'txt', 'voit', 'p', 'role', 'camp', 'cause', 'urne', 'marques', 'votes', 'secs', 'reste', 'silence', 'nuitTombe', 'aube', 'relais', 'dort', 'repos', 'pret', 'cartes', 'gagnant', 'vainqueurs', 'joueurs', 'journal', 'nuits', 'centre', 'rumeur', 'rappel', 'fete', 'ouvre', 'condamne'];
const extraire = (s, l) => Object.fromEntries(l.filter(k => s[k] !== undefined).map(k => [k, s[k]]));

// ---------- Écrans communs à l'hôte et aux joueurs ----------
class JeuPartage extends Jeu {
  peutRevenir() { return -1; }
  // Bulletin de vote sur son propre téléphone. On peut changer d'avis jusqu'au dépouillement.
  ecranVote(s, jeton, { peut, choix, attente, voter, refaire }) {
    const mort = this.moi >= 0 && !this.lien.table()[this.moi].vivant;
    if (!peut || (choix && !refaire)) {
      const txt = !peut ? (this.moi < 0 ? 'Le village vote.' : mort ? 'Les morts ne votent pas.' : 'Tu ne votes pas aujourd’hui.') : choix.length ? (s.election ? `Tu votes pour ${choix[0] === this.moi ? 'toi' : this.nom(choix[0])}.` : `Tu votes contre ${this.nom(choix[0])}.`) : 'Tu votes blanc.';
      const tout = !peut && this.voitTout, p = this.page(tout ? `<h2>${esc(s.titre)}</h2><p class="doux" data-attente>${esc(attente)}</p><div data-tableau>${this.tableau()}</div>${this.mj ? '<div class="bas"><button class="b s" data-clore>Clore le vote</button></div>' : ''}` : `<div class="voit"><h2>${esc(s.titre)}</h2><p>${esc(txt)}</p><p class="doux" data-attente>${esc(attente)}</p></div>${peut ? '<div class="bas"><button class="b s" data-refaire>Changer mon vote</button></div>' : ''}`, tout ? 'acte' : '', { ...s, chrono: 1 });
      const c = $('[data-clore]', p); if (c) c.onclick = () => this.depouiller(); const b = $('[data-refaire]', p); if (b) b.onclick = () => this.ecranVote(s, jeton, { peut, choix, attente, voter, refaire: 1 }); return;
    }
    const sous = {}; for (const [i, v] of Object.entries(s.marques || {})) sous[i] = `+${v} voix du Corbeau`; if (s.capitaine !== null && s.capitaine !== undefined) sous[s.capitaine] = (sous[s.capitaine] ? sous[s.capitaine] + ', ' : '') + 'capitaine'; if (s.election && this.moi >= 0) sous[this.moi] = 'toi';
    const p = this.page(`<h2>${esc(s.election ? 'Qui sera capitaine ?' : 'Qui est condamné ?')}</h2>${s.capitaine === this.moi && this.moi >= 0 ? '<p class="doux">Capitaine, ta voix compte double.</p>' : ''}${this.noms(s.de, { sous, choisis: choix || [], bougies: true })}<div class="bas deux"><button class="b s" data-blanc>${esc(s.blanc)}</button><button class="b" data-ok disabled>${esc(s.ok)}</button></div>`, 'acte', { ...s, chrono: 1 });
    let l = (choix || []).slice(); const ok = $('[data-ok]', p); ok.disabled = !l.length;
    p.onclick = e => { const b = e.target.closest('.nom'); if (!b) return; const i = +b.dataset.i; l = l[0] === i ? [] : [i]; $$('.nom', p).forEach(x => x.setAttribute('aria-pressed', +x.dataset.i === l[0])); ok.disabled = !l.length; this.toucher(s, l); };
    ok.onclick = () => voter(l.slice()); $('[data-blanc]', p).onclick = () => voter([]);
  }
  // Une question posée en secret pendant que le village attend.
  ecranQuestion(s, jeton) { return this.s_choix({ ...s, k: 'choix', dit: null, choix: [{ v: 'non', l: 'Ne rien faire' }, { v: 'oui', l: s.oui }] }, jeton); }
  // La meute choisit en direct : on met à jour ce que veulent les autres sans toucher à sa propre sélection.
  actualiserMeute(s) {
    const u = $('.meute', this.vue); if (u) { u.outerHTML = this.meute(s); soigner($('.meute', this.vue)); }
    const n = this.choixDesLoups(s); $$('.nom', this.vue).forEach(b => { const i = +b.dataset.i, t = n[i]; let m = $('small', b); if (!t) { if (m) m.remove(); return; } if (!m) { m = document.createElement('small'); b.append(m); } m.textContent = t; });
    const a = $('[data-accord]', this.vue); if (a) { a.textContent = typo(this.accordTexte(s)); a.classList.toggle('oui', !!s.accord); }
  }
  place() { return `<div class="vivants sceaux">${this.vivants()}</div>`; }
  // Le duel, chacun sur son téléphone. Phases : 0 l'affiche, 1 la règle, 2 le jeu, 3 le résultat. « l » : ceux qui jouent cette manche, « finis » : ceux dont le score est arrivé.
  async ecranDuel(s, jeton, rendre, bas = '') {
    if (s.phase === 0) return void this.afficheDuel(s);
    if (s.phase === 1) return void this.regleDefi({ ...s, titre: DEFIS[s.jeu].titre, txt: REGLES_DUEL[s.jeu] }, bas);
    if (s.phase === 3) return void this.resultatDuel(s, s.l, s.scores, s.perdus);
    if (!s.joue || s.fait) return void this.attendreDuel(s);
    const v = await this.lancerDefi(s, jeton); if (v === null || jeton !== this.jeton) return; rendre(v); this.attendreDuel(this.duelIci(), v);
  }
  attendreDuel(s, v) { ciel('jour', 'monte'); this.page(`${v === undefined ? (s.fait ? '<h2>C’est joué</h2>' : `<h2>${esc(DEFIS[s.jeu].titre)}</h2>${affiche(s.l.map(i => this.nom(i)))}`) : `<h2>${lireScore(s.jeu, v)}</h2>`}<p data-duel>${esc(this.etatDuel(s, v !== undefined))}</p>`, 'narre duel', s); }
  etatDuel(s, moi) { const l = s.l.filter(i => !s.finis.includes(i) && !(moi && i === this.moi)); return !l.length ? 'Voici le résultat…' : s.finis.length || moi || s.fait ? `On attend ${this.citer(l)}.` : 'Le duel a commencé.'; }
  // La nuit, le maître du jeu et les morts voient toutes les cartes, et ce que chacun est en train de choisir.
  ecranTableau(s) {
    const soir = s.moment === 'soir', mene = this.mj && s.qui && s.qui.length > 0; ciel(soir ? 'crepuscule' : 'nuit', 'cachee');
    const p = this.page(`<h2>${!this.mj ? 'Tu es mort' : soir ? 'Chacun lit sa carte' : 'Le village joue'}</h2>${this.aLire ? `<p class="rappel">À lire à voix haute : « ${esc(this.aLire)} »</p>` : ''}<p class="doux" ${this.mj ? 'data-attente' : ''}>${this.mj ? '' : 'Garde le silence, même si tu vois tout.'}</p><div data-tableau>${this.tableau()}</div>${mene ? `<div class="bas ${soir ? '' : 'deux'}">${soir ? '' : '<button class="b s fin" data-dix>Ajouter 10 s</button>'}<button class="b fin" data-suite>Passer à la suite</button></div>` : ''}`, 'acte', { ...s, main: undefined, chrono: 1 });
    const d = $('[data-dix]', p), n = $('[data-suite]', p); if (d) d.onclick = () => { const c = this.compte; if (!c) return; c.reste += 1e4; c.total += 1e4; this.diffuser(); }; if (n) n.onclick = () => { if (this.compte) this.expirer(); else this.avancer({ temps: {} }); };
  }
}

// ---------- L'hôte ----------
export class JeuHote extends JeuPartage {
  constructor(app, cfg, reponses, salon) {
    super(app, cfg, reponses); app.son.partage = { hote: 1, envoyer: m => salon.canal && salon.canal.envoyer(m), actif: () => app.reglages.sonPartout && salon.liee && salon.places.some(p => !p.hote && !p.robot && salon.present(p)) };
    Object.assign(this, { salon, moi: salon.places.findIndex(p => p.hote), touchesDe: {}, signes: {}, bulletins: {}, prets: new Set() }); salon.jeu = this; }
  sauver() { ecrire('partie', { v: VERSION_MOTEUR, cfg: { noms: this.cfg.noms, compo: this.cfg.compo, opts: this.cfg.opts, graine: this.cfg.graine, contes: this.cfg.contes, defis: this.cfg.defis, robots: this.cfg.robots }, reponses: this.reponses, salon: { code: this.salon.code, places: this.salon.places.map(p => ({ id: p.id, nom: p.nom, hote: p.hote, robot: p.robot, vib: p.vib })) }, date: Date.now() }); }
  get idScene() { return 'e' + this.reponses.length; }
  mortVoitTout(i) { return i >= 0 && this.r.fantomes && !this.etape.done && this.etape.value.k !== 'fin' && !this.lien.table()[i].vivant; }
  get voitTout() { return this.mj || this.mortVoitTout(this.moi); }
  // Où en est chaque joueur, en direct. Un vote secret reste secret, sauf pour le maître du jeu.
  etats(mj = this.mj) {
    const s = this.etape.done ? {} : this.etape.value, secret = this.cfg.opts.vote === 'secret' && !mj;
    return this.cfg.noms.map((_, i) => {
      const la = this.estIA(i) || this.salon.present(this.salon.places[i]);
      if (s.k === 'vague') { const l = this.touchDe(i); return s.scenes[i] ? (l && l.length ? `touche ${this.citer(l)}` : la ? (s.moment === 'soir' ? 'lit sa carte' : 'choisit…') : 'ne répond pas') + (SIGNES[this.signes[i]] ? ` « ${SIGNES[this.signes[i]]} »` : '') : s.qui.includes(i) ? 'a fini' : ''; }
      if (s.k === 'scrutin' && s.votants.includes(i)) { const b = this.bulletins[i]; return !b ? (la ? 'réfléchit…' : 'ne répond pas') : secret && !s.election ? 'a voté' : b.length ? `${s.election ? 'pour' : 'contre'} ${this.nom(b[0])}` : 'vote blanc'; }
      if (s.k === 'duel' && this.duel && this.duel.phase === 2 && this.duel.l.includes(i)) return this.duel.scores[i] !== undefined ? 'a joué' : la ? 'joue…' : 'ne répond pas';
      if (s.k === 'defi' && s.forme === 'tel' && s.qui.includes(i) && this.depart) return s.jeu === 'idee' ? (this.essai && this.essai.choix[i] !== undefined ? 'a choisi' : 'choisit…') : this.scoresDefi[i] === undefined ? 'joue…' : this.scoresDefi[i] ? 'réussi' : 'raté';
      return '';
    });
  }
  // Ce que reçoit un mort. Le récit se limite au jour en cours, pour des messages courts.
  toutPour() { const j = this.lien.journal(), n = this.etape.value.nuit; return { fiches: this.cfg.noms.map((_, i) => Object.fromEntries(Object.entries(this.lien.fiche(i)).filter(([, v]) => v !== null && v !== false && v !== undefined))), etats: this.etats(false), journal: j.filter(e => e.n >= n - 1).slice(-24).map(({ n: a, m, x }) => ({ n: a, m, x })) }; }
  async lancer() { if (!this.reponses.length && this.salon.places.every(p => this.salon.present(p))) return super.lancer(); this.rejouer(this.reponses); this.veiller(); this.attendreTelephones(); }
  // Partie reprise, ou téléphone qui manque au départ : on lui laisse le temps de revenir.
  attendreTelephones() {
    const s = this.etape.value; ciel(s.moment === 'nuit' ? 'nuit' : 'crepuscule', 'monte'); this.enAttente = true;
    const neuve = !this.reponses.length, p = this.page(`<h2>${neuve ? 'Nouvelle partie' : 'La partie reprend'}</h2><p data-qui></p><div class="bas pleine"><button class="b s" data-qr>Montrer le QR code</button><button class="b" data-ok>${neuve ? 'Commencer' : 'Reprendre'}</button></div>`, 'narre', s);
    $('[data-ok]', p).onclick = () => { this.son.ouvrir(); this.enAttente = false; super.lancer(); }; $('[data-qr]', p).onclick = () => this.voirTelephones(); this.quiManque();
  }
  quiManque() { const a = this.salon.absents(), q = $('[data-qui]', this.vue); if (q) q.textContent = typo(a.length ? `On attend : ${a.join(', ')}.` : 'Tous les téléphones sont là.'); }
  quitter() { super.quitter(); this.son.partage = null; clearTimeout(this.accord); this.salon.finie = this.cfg; if (this.salon.jeu === this) { this.salon.jeu = null; this.salon.places = this.salon.places.filter(p => !p.parti); this.salon.diffuser(); } }
  presence(p, ici) {
    if (this.fini && !this.enAttente) return; if (this.enAttente) return this.quiManque();
    if (this.etape.value.moment !== 'nuit') avis(ici ? `${p.nom} est de retour.` : `Le téléphone de ${p.nom} ne répond plus.`, 3500);
    if (this.etape.value.k === 'scrutin') this.compterVotes(); this.progres();
  }

  // ---------- Ce que voit chaque téléphone ----------
  // Un mort reçoit toutes les cartes à chaque geste des vivants : pas plus d'une fois par seconde et demie.
  diffuser(force) {
    if (!this.etape || this.etape.done || this.enAttente) return; const s = this.etape.value, cle = s.k + (s.vague ?? this.idScene), t = performance.now();
    this.salon.places.forEach((p, i) => {
      if (p.hote || p.robot) return;
      if (!force && p.cleVue === cle && t - (p.quandVue || 0) < 1500 && this.mortVoitTout(i)) { this.rattrapage ||= setTimeout(() => { this.rattrapage = 0; if (!this.fini) this.diffuser(); }, 1500); return; }
      p.cleVue = cle; p.quandVue = t; this.salon.montrer(p, this.vueDe(i, p), force);
    });
  }
  compteurs() { if (this.salon.canal) this.salon.canal.envoyer({ t: 'nb', id: this.idScene, votes: this.etape.value.k === 'scrutin' ? this.votesAttendus().length : 0, prets: this.prets.size }); }
  vueDe(i, p) {
    const s = this.etape.value, t = this.lien.table().map(({ fin, ...x }) => x), pub = extraire(s, ['nuit', 'moment']);
    const v = { moi: i, noms: this.cfg.noms, opts: { nuit: 'chacun', eveil: this.cfg.opts.eveil, ...(this.cfg.opts.contamines ? { contamines: true } : {}) }, table: t, fiche: this.reponses.length ? this.lien.fiche(i) : null, partie: this.cfg.graine, fete: this.cfg.opts.fete || '' };
    if (this.lecture) v.lu = 1; if (this.mortVoitTout(i)) v.tout = this.toutPour();
    const chrono = () => (this.compte ? { total: this.compte.total, reste: Math.max(0, this.compte.reste) } : null), attente = (titre, txt) => ({ ...pub, k: 'attente', id: this.idScene, titre, txt });
    if (s.k === 'vague') {
      const x = s.scenes[i];
      if (x) Object.assign(v, { s: this.pourLoup(i, { ...x, son: undefined }), compte: chrono(), vibre: s.moment === 'nuit' || !this.premiereVue ? 'tour' : 'jour', appele: s.dit ? 1 : 0, coup: 'v' + s.vague });
      else v.s = { ...pub, k: 'dort', id: 'd' + s.vague, appel: s.dit ? 1 : 0, fait: s.qui.includes(i), vivant: t[i].vivant };
    } else if (s.k === 'scrutin') {
      const reste = this.votesAttendus().length;
      Object.assign(v, { s: { ...pub, ...extraire(s, ['titre', 'txt', 'ok', 'blanc', 'marques', 'capitaine', 'election']), k: 'scrutin', id: this.idScene, de: s.de.filter(x => s.soi || x !== i), peut: s.votants.includes(i), choix: this.bulletins[i] || null, reste }, compte: chrono(), vibre: s.votants.includes(i) ? 'jour' : 0, coup: this.idScene });
    } else if (s.k === 'leve') {
      if (s.acteur === i) Object.assign(v, { s: { ...pub, ...extraire(s, ['role', 'titre', 'txt', 'oui']), k: 'leve', id: this.idScene }, vibre: 'jour', coup: this.idScene }); else v.s = attente(s.titre, 'On attend sa décision.');
    } else if (s.k === 'defi') {
      const tel = s.forme === 'tel', e = this.essai;
      Object.assign(v, { s: { ...extraire(s, ['nuit', 'moment', 'jeu', 'forme', 'titre', 'txt', 'secs', 'roue']), k: 'defi', id: this.idScene, phase: this.phase || 0, joue: s.qui.includes(i), loup: this.lien.fiche(i).loup ? 1 : 0, depart: tel ? this.depart : 0, graine: s.graine, fait: this.scoresDefi[i] !== undefined, ...(s.jeu === 'idee' && e ? { essai: e.n, comptes: e.comptes, mien: e.choix[i] ?? null } : {}), ...(s.jeu === 'message' && s.ordre[0] === i ? { phrase: s.phrase } : {}) }, compte: s.jeu === 'idee' ? chrono() : null, vibre: s.qui.includes(i) ? 'jour' : 0, coup: this.idScene });
    } else if (s.k === 'duel' && this.duel) {
      Object.assign(v, { s: this.sceneDuel(i), vibre: s.qui.includes(i) ? 'jour' : 0, coup: this.idScene });
    } else if ((s.k === 'cible' || s.k === 'carte') && s.acteur !== undefined) {
      if (s.acteur === i) Object.assign(v, { s: { ...s, dit: undefined, son: undefined, secret: undefined, id: this.idScene }, vibre: 'jour', coup: this.idScene });
      else v.s = attente(s.k === 'carte' ? 'La Servante' : s.titre, `${this.nom(s.acteur)} ${s.k === 'carte' ? 'découvre sa nouvelle carte.' : this.estIA(s.acteur) ? 'réfléchit…' : 'choisit sur son téléphone.'}`);
    } else {
      v.s = { ...extraire(s, PUBLIC), id: this.idScene };
      if (s.k === 'debat') { v.s.avis = this.avisDits || []; v.s.lame = s.lame === i; v.s.prets = this.prets.size; v.s.pret = this.prets.has(i); v.s.vivants = t.filter(x => x.vivant).length; }
      if (s.k === 'parole' && s.p === i) Object.assign(v, { vibre: 'jour', coup: this.idScene });
      if (s.k === 'fin') { v.s.points = this.points; v.s.badges = this.badges; v.s.robots = this.cfg.robots || []; Object.assign(v, { vibre: 'fin', coup: this.idScene }); }
    }
    return v;
  }
  // Un loup voit en direct les noms touchés par les autres loups réveillés avec lui.
  pourLoup(i, x) {
    if (!x.commun) return x; const s = this.etape.value, vises = {}, signes = {};
    for (const w of x.meute) if (w !== i && s.scenes[w] && s.scenes[w].commun) { if (this.touchDe(w)) vises[w] = this.touchDe(w); if (SIGNES[this.signes[w]]) signes[w] = this.signes[w]; }
    return { ...x, vises, signes, monSigne: this.signes[i] ?? null, accord: this.accordTrouve || null };
  }
  touchDe(i) { return (i === this.moi ? this.touches : this.touchesDe[i]) || null; }

  // ---------- Passer le narrateur : la moitié des joueurs le veut, ou l'hôte décide seul ----------
  get passes() { return this.passes_ ||= new Set(); }
  humains() { return this.salon.places.map((p, i) => i).filter(i => !this.salon.places[i].robot && this.salon.present(this.salon.places[i])); }
  besoinPasser() { return Math.floor(this.humains().length / 2) + 1; }
  parler(oui, long) { const avant = this.enParole; if (oui) this.passes.clear(); super.parler(oui, long); if (this.enParole || avant) this.direPasser(); }
  direPasser() { if (this.salon.canal) this.salon.canal.envoyer({ t: 'voix', id: this.idScene, on: this.enParole && this.etape.value.moment !== 'nuit' ? 1 : 0, n: this.passes.size, sur: this.besoinPasser() }); }
  boutonsPasser() { const nuit = this.etape.value.moment === 'nuit', n = this.passes.size; return `${nuit || (this.moi < 0 && !n) ? '' : `<button ${this.moi < 0 ? 'disabled' : `aria-pressed="${this.passes.has(this.moi)}"`}>Passer <b>${n}/${this.besoinPasser()}</b></button>`}<button data-forcer>${nuit ? 'Passer' : 'Forcer'}</button>`; }
  voterPasser(i = this.moi, oui = !this.passes.has(i)) { if (!this.enParole || i < 0) return; if (oui) this.passes.add(i); else this.passes.delete(i); if (this.passes.size >= this.besoinPasser()) return this.passer(); this.majPasser(); this.direPasser(); }
  passer() { super.passer(); this.passes.clear(); this.direPasser(); }

  // ---------- Réponses ----------
  montrer() {
    clearTimeout(this.accord); finAlerte(); Object.assign(this, { touchesDe: {}, signes: {}, bulletins: {}, accordTrouve: null, debatVu: null, clos: false, cloture: false, avisDits: this.etape.value.k === 'debat' && !this.etape.value.dit ? this.avisDits : [], phase: 0, depart: 0, scoresDefi: {}, essai: null, duel: null }); this.prets.clear();
    super.montrer(); this.diffuser(); this.animer(); if (this.etape.value.k !== 'voix') this.premiereVue = true;
  }
  repondre(x, jeton) {
    if (jeton !== this.jeton || this.etape.done) return; const s = this.etape.value;
    if (s.k === 'vague') { const p = s.scenes[this.moi]; if (p) this.avancer({ j: this.moi, id: p.id, r: x }); return; }
    if (s.k === 'leve') return this.trancher(x);
    super.repondre(x, jeton);
  }
  valider(p, r, partiel) {   // une réponse venue d'un autre téléphone est toujours vérifiée
    if (p.k === 'cible') { if (!Array.isArray(r)) return undefined; const l = [...new Set(r)].filter(v => p.de.includes(v)); return l.length !== r.length || l.length > p.max || (!partiel && l.length < p.min) ? undefined : l; }
    if (p.k === 'choix') return p.choix.some(c => c.v === r) ? r : undefined;
    return 1;
  }
  recevoir(i, x) {
    if (this.enAttente || !this.etape || this.etape.done || this.fini) return; if (x.t === 'passe') { if (x.id === this.idScene && this.etape.value.moment !== 'nuit') this.voterPasser(i, !!x.r); return; } const s = this.etape.value, touche = x.t === 'touche';
    if (s.k === 'vague') {
      const p = s.scenes[i]; if (!p || x.id !== p.id) return; if (x.t === 'signe') { if (p.commun && (x.r === null || SIGNES[x.r])) { this.signes[i] = x.r; this.meuteBouge(); } return; } if (!touche && x.t !== 'rep') return; const r = this.valider(p, x.r, touche); if (r === undefined) return;
      if (touche) { this.touchesDe[i] = r.length >= Math.max(1, p.min) ? r : null; if (p.commun) this.meuteBouge(); return; }
      if (p.commun) return; return this.avancer({ j: i, id: p.id, r });
    }
    if (x.id !== this.idScene) return;
    if (s.k === 'scrutin') {
      if (!s.votants.includes(i) || !Array.isArray(x.r)) return; const r = x.r.filter(v => s.de.includes(v) && (s.soi || v !== i)).slice(0, 1);
      if (touche) this.touchesDe[i] = r; else if (x.t === 'rep') {
        const deja = this.bulletins[i];   // chaque téléphone renvoie son vote tant que la scène dure : un bulletin déjà reçu ne relance pas la clôture
        if (deja && deja.length === r.length && deja[0] === r[0]) { delete this.touchesDe[i]; if (!this.cloture) this.compterVotes(); } else this.voter(i, r);
      } return;
    }
    if (s.k === 'debat') { if (x.t === 'pret' && this.lien.table()[i].vivant) { if (x.r) this.prets.add(i); else this.prets.delete(i); this.voirPrets(); } else if (x.t === 'rasoir' && s.lame === i) super.repondre(s.secs ? `barbier:${this.debatVu ? this.debatVu.reste : s.secs}` : 'barbier', this.jeton); return; }
    if (x.t !== 'rep') return;
    if (s.k === 'defi') { if (!this.depart || !s.qui.includes(i) || !Number.isFinite(x.r)) return; if (s.jeu === 'idee') this.choisirImage(i, x.r); else if (this.scoresDefi[i] === undefined) this.noterScore(i, x.r); return; }
    if (s.k === 'duel') { if (Array.isArray(x.r) && this.duel && x.r[0] === this.duel.m && Number.isFinite(x.r[1])) this.noterDuel(i, Math.max(0, Math.round(x.r[1]))); return; }
    if (s.k === 'leve' && s.acteur === i) return this.trancher(x.r === 'oui' ? 'oui' : 'non');
    if (s.k === 'parole' && s.p === i) return super.repondre(1, this.jeton);
    if ((s.k === 'cible' || s.k === 'carte') && s.acteur === i) { const r = this.valider(s, x.r); if (r === undefined) return; const j = this.jeton; if (!s.son) return super.repondre(r, j); this.son.taire(); this.son.effet(s.son); this.attendre(1300, j).then(o => o && super.repondre(r, j)); }
  }

  // ---------- Les joueurs IA prennent un temps humain, puis jouent comme les autres ----------
  async plusTard(ms, f) { while (ms > 0) { await new Promise(r => setTimeout(r, 100)); if (this.fini) return; if (!this.enPause && !this.enAttente) ms -= 100; } return f(); }
  animer() {
    const s = this.etape.value; if (s.k !== 'vague' || !this.cfg.robots) return; this.pensees ||= new Map();
    for (const i of Object.keys(s.scenes).map(Number)) {
      const x = s.scenes[i]; if (!this.estIA(i) || this.pensees.get(i) === x.id) continue; this.pensees.set(i, x.id);
      this.plusTard((x.k === 'carte' ? 700 : x.commun ? 2200 : 1400) + Math.random() * 3200, () => { const y = this.sceneDe(i, x.id); if (!y) return; if (y.commun) return this.loupIA(i, x.id); this.avancer({ j: i, id: x.id, r: decider(this, i, y) }); });
    }
  }
  sceneDe(i, id) { const s = this.etape.done ? null : this.etape.value; return s && s.k === 'vague' && s.scenes[i] && s.scenes[i].id === id ? s.scenes[i] : null; }
  // Un loup IA se range à l'avis des loups humains ; entre eux, ils suivent le premier qui a choisi.
  loupIA(i, id) {
    const y = this.sceneDe(i, id); if (!y) return; const dit = y.meute.filter(w => w !== i && this.touchDe(w)), humains = dit.filter(w => !this.estIA(w)), l = (humains.length ? humains : dit.filter(w => w < i || !this.touchDe(i))).map(w => this.touchDe(w));
    const n = {}; for (const t of l) n[t.join()] = (n[t.join()] || 0) + 1; const mieux = Object.keys(n).sort((a, b) => n[b] - n[a])[0], r = mieux ? mieux.split(',').map(Number) : this.touchDe(i) || decider(this, i, y);
    if (String(this.touchDe(i)) === String(r)) return; this.touchesDe[i] = r; this.signes[i] = humains.length ? 0 : 1; this.meuteBouge();
  }

  // ---------- Une vague : plusieurs joueurs en même temps ----------
  s_vague(s) {
    if (s.scenes[this.moi]) signaler(this.app, 'tour', !!s.dit);
    this.aLire = ''; if (s.dit) this.appelerRole(s);
    if (s.secs) { this.compter('vague', s.secs + (s.dit ? 2 : 0)); this.compte.muet = !!s.dit && !s.scenes[this.moi]; /* un tic-tac dirait que ce rôle est encore en vie */ if (s.conte && !this.lecture) this.conter(s.conte); }
    this.monEcran();
  }
  // « La Voyante ouvre les yeux. » Son téléphone vibre au même moment. Le maître du jeu qui raconte lui-même lit la phrase sur son écran.
  appelerRole(s) {
    if (APPELS[s.role]) this.son.effet(APPELS[s.role], 0.45); const suite = this.abreger(s.dit);
    if (this.lecture) { this.aLire = suite.map(d => (typeof d === 'string' ? [].concat(LIGNES[d])[0] : '')).filter(Boolean).join(' '); return; }
    if (suite.length) this.appel = this.plusTard(APPELS[s.role] ? 700 : 250, () => this.son.dire(suite, { noms: this.cfg.noms, texte: t => this.legende(t) }));   // l'appel est toujours dit en entier, même si le joueur a déjà fini
  }
  monEcran() { const s = this.etape.value, p = s.scenes[this.moi], jeton = ++this.jeton; this.touches = null; window.scrollTo(0, 0); if (p) this['s_' + p.k](this.pourLoup(this.moi, p), jeton); else this.s_dort(s, jeton); }
  avancer(x) {
    const avant = this.etape.value; this.noter(x); if (this.etape.done) return this.terminer();
    this.sauver(); const s = this.etape.value; if (x.j !== undefined) delete this.touchesDe[x.j];
    if (s.k !== 'vague' || s.vague !== avant.vague) return this.finDeVague();
    this.diffuser(); this.animer(); const a = avant.scenes[this.moi], b = s.scenes[this.moi]; if ((a && a.id) !== (b && b.id)) this.monEcran(); else this.progres();
  }
  // On laisse le conteur finir sa phrase avant de passer à la suite.
  async finDeVague() { const jeton = ++this.jeton; this.arreterCompte(); if (this.moi >= 0 || this.etape.value.moment === 'nuit') this.s_dort({ ...this.etape.value, scenes: {}, qui: [] }, jeton); this.diffuser(); if (this.appel) { await Promise.race([this.appel, dormir(9000)]); this.appel = null; if (jeton !== this.jeton) return; } for (let k = 0; k < 30 && this.son.parle; k++) if (!(await this.attendre(100, jeton))) return; if (await this.attendre(300, jeton)) this.montrer(); }
  s_dort(s, jeton) {
    if (s.dit || s.dort) return this.sommeil(s);
    if (this.voitTout) { this.ecranTableau(s); return this.progres(); }
    const soir = s.moment === 'soir', joue = this.moi >= 0; ciel(soir ? 'crepuscule' : 'nuit', 'centre');
    const p = this.page(`<h2>${soir ? (joue ? 'C’est vu' : 'Les cartes') : joue ? 'C’est noté' : 'Le village dort'}</h2><p class="doux" data-attente></p>${soir ? '<button class="b t passer" data-suite hidden>Continuer sans attendre</button>' : ''}`, 'narre', s);
    const b = $('[data-suite]', p); if (b) { b.onclick = () => this.avancer({ temps: {} }); this.attendre(9000, jeton).then(o => { if (o) b.hidden = false; }); }
    this.progres();
  }
  progres() {
    if (this.voitTout) this.majTableau();
    const s = this.etape.value, a = $('[data-attente]', this.vue); if (!a) return;
    if (s.k === 'scrutin') { a.textContent = this.attenteVotes(); return; }
    const l = s.k === 'vague' ? Object.keys(s.scenes).map(Number) : []; if (!l.length) { a.textContent = s.moment === 'nuit' && this.moi >= 0 ? 'Referme les yeux.' : ''; return; }
    a.textContent = s.moment === 'soir' ? typo(`On attend : ${l.map(i => this.nom(i)).join(', ')}.`) : `${this.moi >= 0 ? 'Referme les yeux. ' : ''}On attend encore ${l.length} joueur${l.length > 1 ? 's' : ''}.`;
  }
  toucher(s) { if (s.commun) this.meuteBouge(); }
  signer(s, k) { this.signes[this.moi] = k; this.meuteBouge(); }
  // Quand tous les loups touchent le même nom, la proie est choisie.
  meuteBouge() {
    const s = this.etape.value; if (s.k !== 'vague') return; const loups = Object.keys(s.scenes).map(Number).filter(i => s.scenes[i].commun); if (!loups.length) return;
    const x = s.scenes[loups[0]], cle = l => (l && l.length === x.min ? l.slice().sort((a, b) => a - b).join() : null), c = cle(this.touchDe(loups[0]));
    clearTimeout(this.accord); this.accordTrouve = c && loups.length === x.meute.length && loups.every(i => cle(this.touchDe(i)) === c) ? this.touchDe(loups[0]).slice() : null;
    this.diffuser(); if (this.voitTout) this.majTableau(); if (s.scenes[this.moi] && s.scenes[this.moi].commun) this.actualiserMeute(this.pourLoup(this.moi, s.scenes[this.moi]));
    if (!this.accordTrouve && this.cfg.robots) for (const i of loups) if (this.estIA(i) && this.touchDe(i)) this.plusTard(600 + Math.random() * 700, () => this.loupIA(i, s.scenes[i].id));
    if (this.accordTrouve) { const r = this.accordTrouve, n = s.vague; this.accord = setTimeout(() => { for (const i of loups) { const e = this.etape.value; if (this.enPause || e.k !== 'vague' || e.vague !== n || !e.scenes[i] || !e.scenes[i].commun) return; this.avancer({ j: i, id: e.scenes[i].id, r }); } }, 1500); }
  }
  expirer() {
    const s = this.etape.value;
    if (s.k === 'vague') { const t = {}; for (const i of Object.keys(s.scenes)) { const l = this.touchDe(+i); if (l && l.length) t[i] = l; } this.arreterCompte(); this.touches = null; return this.avancer({ temps: t }); }
    if (s.k === 'scrutin') { this.arreterCompte(); return this.depouiller(); }
    if (s.k === 'defi') return this.arreterCompte();
    super.expirer();
  }

  // ---------- Vote ----------
  async s_scrutin(s, jeton) {
    ciel('jour', 'coin'); if (s.votants.includes(this.moi)) signaler(this.app, 'jour'); this.monVote();
    if (!(await this.dire(s.dit, jeton))) return; if (this.clos) return; const id = this.idScene;
    for (const i of this.cfg.robots || []) if (s.votants.includes(i)) this.plusTard(1500 + Math.random() * 5500, () => { if (this.idScene !== id || this.clos) return; const u = {}; for (const l of Object.values(this.bulletins)) if (l.length) u[l[0]] = (u[l[0]] || 0) + 1; this.voter(i, voter(this, i, s, u)); });
    this.compter('scrutin', s.secs); this.monVote(); this.diffuser();
  }
  votesAttendus() { const s = this.etape.value; return s.votants.filter(i => !this.bulletins[i] && this.salon.present(this.salon.places[i])); }
  attenteVotes() { const n = this.votesAttendus().length; return n ? `On attend encore ${n} vote${n > 1 ? 's' : ''}.` : 'Tout le monde a voté.'; }
  monVote() { const s = this.etape.value; this.ecranVote({ ...s, de: s.de.filter(x => s.soi || x !== this.moi) }, this.jeton, { peut: s.votants.includes(this.moi), choix: this.bulletins[this.moi], attente: this.attenteVotes(), voter: l => this.voter(this.moi, l) }); }
  voter(i, l) { if (this.clos) return; this.bulletins[i] = l; delete this.touchesDe[i]; if (i === this.moi) this.monVote(); else this.progres(); this.diffuser(); this.compteurs(); this.compterVotes(); }
  compterVotes() { clearTimeout(this.accord); this.cloture = false; if (!this.clos && !this.votesAttendus().length && Object.keys(this.bulletins).length) { this.cloture = true; this.accord = setTimeout(() => { this.cloture = false; if (!this.votesAttendus().length && !this.enPause) this.depouiller(); }, 1200); } }
  async depouiller() {
    const s = this.etape.value; if (this.clos || s.k !== 'scrutin') return; this.clos = true; const r = {};
    for (const i of s.votants) { const l = this.bulletins[i] || this.touchesDe[i]; if (l) r[i] = l.slice(); }   // un nom touché sans valider compte quand même
    for (let k = 0; k < 50 && this.son.parle; k++) await new Promise(o => setTimeout(o, 100));   // le narrateur finit sa phrase
    if (this.etape.value === s && !this.fini) super.repondre(r, this.jeton);
  }

  // ---------- Une seule personne agit en plein jour ----------
  s_cible(s, jeton, ouvert) {
    if (s.acteur === undefined || ouvert) return super.s_cible(s, jeton, ouvert);
    if (s.acteur === this.moi) { signaler(this.app, 'jour'); return super.s_cible({ ...s, secret: 0 }, jeton, true); }
    return this.s_attente(s, jeton, `${this.nom(s.acteur)} choisit sur son téléphone.`, () => super.s_cible(s, jeton));
  }
  // ---------- Mini-jeu : la règle partout, puis le départ au même instant. Chaque téléphone mesure son propre score. ----------
  async tournerRoue(s, jeton) { this.phase = 1; this.diffuser(); const o = await super.tournerRoue(s, jeton); if (o) { this.phase = 2; this.diffuser(); } return o; }
  async s_defi(s, jeton) {
    if (s.forme !== 'tel') return super.s_defi(s, jeton);
    this.retenirDefi(s); if (!(await this.tirerAuSort(s, jeton))) return; this.regleDefi(this.regleSecrete(s, this.moi), '<button class="b t passer" data-passer>Passer ce jeu</button>'); $('[data-passer]', this.vue).onclick = () => { this.son.taire(); super.repondre({ passe: 1 }, jeton); };
    if (!(await this.dire(s.dit, jeton)) || !(await this.attendre(500, jeton))) return;
    this.depart = 1; if (s.jeu === 'idee') return this.jouerImages(s, jeton);
    this.diffuser(); this.glisser('defi_go'); this.attendre((s.secs + 5) * 1000, jeton).then(o => { if (o) this.finirDefi(s, jeton); });
    for (const i of this.cfg.robots || []) if (s.qui.includes(i)) this.attendre(4000 + Math.random() * (s.secs - 4) * 800, jeton).then(o => { if (o) this.noterScore(i, Math.random() < (this.lien.fiche(i).loup ? 0.3 : 0.8) ? 'oui' : 'non'); });
    if (!s.qui.includes(this.moi)) return this.attendreDefi(s); const v = await this.lancerDefi(s, jeton); if (v === null || jeton !== this.jeton) return; this.attendreDefi(s, v); this.noterScore(this.moi, v);
  }
  regleSecrete(s, i) { return i >= 0 && s.qui.includes(i) ? { ...s, txt: `${s.txt} ${CONSIGNE[this.lien.fiche(i).loup ? 1 : 0]}` } : s; }
  // « On a un message chuchoté » : la phrase s'affiche sur le téléphone du premier, pas sur celui qui raconte.
  lirePhrase(s, jeton, suite) { if (s.ordre[0] !== this.moi) return suite(); ciel('jour', 'cachee'); const p = this.page(`<div class="voit"><h2>« ${esc(s.phrase)} »</h2><p class="doux">Retiens-la, puis chuchote-la à ton voisin.</p></div><div class="bas"><button class="b" data-ok>C’est retenu</button></div>`, '', s); $('[data-ok]', p).onclick = suite; }
  attendreDefi(s, v) { if (this.voitTout) { ciel('jour', 'coin'); return void this.page(`<h2>${esc(s.titre)}</h2><p class="doux">Il faut ${s.besoin} réussite${s.besoin > 1 ? 's' : ''} sur ${s.sur}.</p><div data-tableau>${this.tableau()}</div>`, 'acte', { ...s, chrono: s.jeu === 'idee' }); } ciel('jour', 'centre'); this.page(`<h2>${v === undefined ? esc(s.titre) : reussi(s.jeu, v) ? 'Réussi' : 'Raté'}</h2><p>${v === undefined ? 'Les autres jouent.' : `${esc(lireScore(s.jeu, v))}. Toi seul le sais. On attend les autres.`}</p>`, 'narre', s); }
  noterScore(i, v) {
    const s = this.etape.value; if (s.k !== 'defi' || this.scoresDefi[i] !== undefined) return; this.scoresDefi[i] = v === 'oui' || (v !== 'non' && reussi(s.jeu, v)) ? 1 : 0; { const a = ((this.adresses ||= {})[i] ||= [0, 0]); a[1]++; a[0] += this.scoresDefi[i]; } this.diffuser(); if (this.voitTout) this.majTableau(); const jeton = this.jeton;
    if (s.qui.every(j => this.scoresDefi[j] !== undefined || !this.salon.present(this.salon.places[j]))) this.attendre(1200, jeton).then(o => { if (o) this.finirDefi(s, jeton); });
  }
  finirDefi(s, jeton, n = Object.values(this.scoresDefi).reduce((a, x) => a + x, 0)) { if (this.clos || jeton !== this.jeton) return; this.clos = true; if (n < s.besoin && s.jeu !== 'idee') for (const i of s.qui) if (this.scoresDefi[i] === 0 && this.lien.fiche(i).loup) (this.sabotages ||= {})[i] = (this.sabotages[i] || 0) + 1; this.son.effet('gong', 0.7); super.repondre({ n }, jeton); }
  // Deux essais : après le premier, tout le monde voit combien ont choisi chaque image, jamais qui.
  async jouerImages(s, jeton) {
    for (const n of [1, 2]) {
      this.essai = { n, comptes: n === 1 ? null : this.compterImages(), choix: {} }; this.compter('images', n === 1 ? 10 : 12); this.diffuser(); if (s.qui.includes(this.moi)) this.ecranImages({ ...s, comptes: this.essai.comptes, mien: null }, k => this.choisirImage(this.moi, k)); else this.attendreDefi(s);
      if (n === 2) this.glisser('defi_idee2');
      const e = this.essai, tete = e.comptes ? e.comptes.indexOf(Math.max(...e.comptes)) : Math.floor(Math.random() * 3);
      for (const i of this.cfg.robots || []) if (s.qui.includes(i)) this.attendre(2000 + Math.random() * 5000, jeton).then(o => { if (o && this.essai === e) this.choisirImage(i, Math.random() < (this.lien.fiche(i).loup ? 0.25 : 0.85) ? tete : Math.floor(Math.random() * 6)); });
      const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (!(await this.attendre(200, jeton))) return; if (!this.compte || s.qui.every(j => e.choix[j] !== undefined || !this.salon.present(this.salon.places[j]))) break; }
      this.arreterCompte(); if (!(await this.attendre(600, jeton))) return; if (Math.max(...this.compterImages()) >= s.besoin) break;
    }
    this.finirDefi(s, jeton, Math.max(...this.compterImages()));
  }
  choisirImage(i, k) { if (!this.essai || k < 0 || k > 5) return; this.essai.choix[i] = Math.floor(k); if (this.voitTout) this.majTableau(); }
  compterImages() { const r = [0, 0, 0, 0, 0, 0]; for (const k of Object.values(this.essai.choix)) r[k]++; return r; }
  // ---------- Le duel : ceux qui sont à égalité jouent au même instant, chacun sur son téléphone. Les autres attendent le résultat. ----------
  sceneDuel(i) { const s = this.etape.value, { m, phase, l, scores, perdus } = this.duel; return { ...extraire(s, ['nuit', 'moment', 'titre', 'jeu', 'secs', 'qui']), k: 'duel', id: this.idScene, m, phase, l, graine: s.graine + m * 7919, joue: l.includes(i), fait: scores[i] !== undefined, finis: l.filter(j => scores[j] !== undefined), ...(phase === 3 ? { scores, perdus } : {}) }; }
  duelIci() { return this.sceneDuel(this.moi); }
  phaseDuel(phase, jeton, plus = {}) {
    Object.assign(this.duel, { phase, ...plus }); this.diffuser(); if (this.voitTout) this.majTableau();
    this.ecranDuel(this.sceneDuel(this.moi), jeton, v => this.noterDuel(this.moi, v), '<button class="b t passer" data-passer>Tirer au sort</button>'); const b = $('[data-passer]', this.vue); if (b) b.onclick = () => { this.son.taire(); super.repondre({ p: tirer(this.duel.l), s: this.duel.tous, sort: 1 }, jeton); };
  }
  noterDuel(i, v) { const d = this.duel; if (!d || d.phase !== 2 || !d.l.includes(i) || d.scores[i] !== undefined) return; d.scores[i] = v; this.diffuser(); if (this.voitTout) this.majTableau(); const q = $('[data-duel]', this.vue); if (q) q.textContent = typo(this.etatDuel(this.duelIci(), d.scores[this.moi] !== undefined)); }
  async s_duel(s, jeton) {
    const d = this.duel = { m: 0, phase: 0, l: s.qui.slice(), scores: {}, tous: {}, perdus: [] }; if (s.qui.includes(this.moi)) signaler(this.app, 'jour');
    this.phaseDuel(0, jeton); if (!(await this.dire(s.dit, jeton))) return;
    for (; d.m < MANCHES && d.l.length > 1; d.m++) {
      this.phaseDuel(1, jeton, { scores: {} }); if (!(await this.dire(d.m ? ['du_encore'] : ['du_' + s.jeu], jeton)) || !(await this.attendre(500, jeton))) return;
      this.phaseDuel(2, jeton); for (const i of d.l) if (this.estIA(i)) { const v = scoreIA(s.jeu); this.attendre(2200 + ({ lune: 2500 + Math.random() * 3500, porte: 6000 }[s.jeu] ?? v), jeton).then(o => { if (o) this.noterDuel(i, v); }); }   // elle finit quand un joueur aurait fini
      const absent = i => !this.estIA(i) && !this.salon.present(this.salon.places[i]);   // un téléphone éteint n'empêche pas de finir : il perd
      for (let t = 0; t < (s.secs + 6) * 1000 && !d.l.every(i => d.scores[i] !== undefined || absent(i)); t += 200) if (!(await this.attendre(200, jeton))) return;
      if (!(await this.attendre(1100, jeton))) return; for (const i of d.l) d.scores[i] ??= null; Object.assign(d.tous, d.scores); const perdus = derniers(s.jeu, d.l, d.scores), personne = perdus.every(i => d.scores[i] === null);
      this.son.effet('gong', 0.7); this.phaseDuel(3, jeton, { perdus }); if (!(await this.attendre(perdus.length > 1 ? 2000 : 3400, jeton))) return; d.l = perdus; if (personne) break;
    }
    super.repondre(d.l.length > 1 ? { p: tirer(d.l), s: d.tous, sort: 1 } : { p: d.l[0], s: d.tous }, jeton);
  }
  s_carte(s, jeton) { if (s.acteur === undefined || s.acteur === this.moi) return super.s_carte(s, jeton); return this.s_attente({ ...s, titre: 'La Servante' }, jeton, `${this.nom(s.acteur)} découvre sa nouvelle carte.`, () => super.s_carte(s, jeton)); }
  montrerAvis(l) { super.montrerAvis(l); this.diffuser(); }
  async s_attente(s, jeton, txt, ici) {
    ciel('jour', 'centre'); const p = this.page(`<h2>${esc(s.titre)}</h2><p>${esc(txt)}</p>${ici ? '<button class="b t passer" data-ici hidden>Le faire sur ce téléphone</button>' : ''}`, 'narre', s), b = $('[data-ici]', p);
    if (b) b.onclick = () => { this.son.taire(); this.legende(''); ici(); };
    if (await this.dire(s.dit, jeton) && b && await this.attendre(this.salon.present(this.salon.places[s.acteur]) ? 15000 : 1500, jeton)) b.hidden = false;
  }
  // Le Châtelain et la Servante répondent en secret. S'ils ne sont plus là, on attend quand même, pour ne rien trahir.
  async s_leve(s, jeton) {
    this.pretATrancher = 0; this.decision = null; if (s.acteur === this.moi) { signaler(this.app, 'jour'); this.ecranQuestion(s, jeton); } else this.s_attente({ ...s, dit: null }, jeton, 'On attend sa décision.');
    if (!(await this.dire(s.dit, jeton))) return; const mini = 3000 + Math.random() * 3500;
    if (!(await this.attendre(mini, jeton))) return; if (this.estIA(s.acteur)) return super.repondre(decider(this, s.acteur, s), jeton); if (this.decision) return super.repondre(this.decision, jeton); if (s.acteur === null) return super.repondre('non', jeton);
    this.pretATrancher = 1; if (await this.attendre(s.secs * 1000 - mini + 1500, jeton)) super.repondre(this.decision || 'non', jeton);
  }
  trancher(x) { this.decision = x === 'oui' ? 'oui' : 'non'; if (this.pretATrancher) return super.repondre(this.decision, this.jeton); if (this.etape.value.acteur === this.moi) this.s_attente({ ...this.etape.value, dit: null }, this.jeton, 'C’est noté.'); }

  // ---------- Débat ----------
  s_debat(s, jeton) { const r = super.s_debat({ ...s, barbier: s.lame !== null && s.lame === this.moi }, jeton); this.voirPrets(); return r; }
  tempsDebat(reste, marche) { const d = this.debatVu; this.debatVu = { reste, marche }; if (this.salon.canal && (!d || d.marche !== marche || Math.abs(d.reste - reste) > 1 || reste % 15 === 0)) this.salon.canal.envoyer({ t: 'temps', id: this.idScene, reste, marche }); }
  voirPrets() {
    const s = this.etape.value; if (s.k !== 'debat') return; const v = this.lien.table().filter(p => p.vivant && p.i !== this.moi && this.salon.present(this.salon.places[p.i])), b = $('[data-vote]', this.vue);
    if (b && this.prets.size) b.innerHTML = `Passer au vote <small>${this.prets.size} sur ${v.length} prêt${this.prets.size > 1 ? 's' : ''}</small>`; else if (b) b.textContent = 'Passer au vote';
    if (this.debatVu) { this.diffuser(); this.compteurs(); }
  }

  // ---------- Pause ----------
  pause(auto) { super.pause(auto); this.salon.battre(); }
  async reprendre() { await super.reprendre(); this.salon.battre(); this.diffuser(true); }
  boutonsDePause() { return '<button class="b s" data-x="telephones">Voir les téléphones et le QR code</button>'; }
  enBref() { return { cfg: this.cfg, salon: { code: this.salon.code, places: this.salon.places } }; }
  voirTelephones() {
    const l = this.salon.places; feuille(`<h2>Les téléphones</h2><div class="qr">${this.app.dessinerQR(this.salon.adresse)}</div><p class="code">${this.salon.code.slice(0, 4)} ${this.salon.code.slice(4)}</p><p class="grand">Un joueur a perdu la partie ? Il scanne ce code et tape le même prénom.</p><div class="vivants">${l.map(p => `<span class="${this.salon.present(p) ? '' : 'absent'}">${esc(p.nom)}${this.salon.present(p) ? '' : ' (absent)'}</span>`).join('')}</div><button class="b" data-non>Fermer</button>`, { fermer: () => { if (this.enPause) this.reprendre(); }, brancher: f => { $('[data-non]', f).onclick = () => fermerFeuille(); } });
  }
  relire() { if (this.moi < 0) return avis('Chacun peut relire sa carte sur son téléphone.'); const g = feuille(`<div class="tour" style="display:grid;justify-items:center"><h2>Ma carte</h2>${this.fenetre(this.lien.fiche(this.moi), this.moi)}<p class="doux">Garde le doigt sur l’anneau pour regarder.</p></div><button class="b" data-fini>C’est vu</button>`, { fermer: () => this.reprendre() }); this.brancherFenetre(g, () => {}); $('[data-fini]', g).onclick = () => fermerFeuille(); }
}

// ---------- Chez un joueur : la liaison avec l'hôte ----------
const session = () => { try { return JSON.parse(sessionStorage.getItem('hurlelune:invite')); } catch { return null; } };
export const inviteEnCours = () => { const g = session(); return g && g.entre && Date.now() - g.date < 12 * 3600e3 ? g : null; };
export const ancienInvite = code => { const g = lire('invite', null); return g && g.code === code && Date.now() - g.date < 12 * 3600e3 ? g : null; };
// Avant d'entrer : les prénoms que l'hôte attend encore. On demande, on écoute une réponse, puis on raccroche. Sans réponse, on écrit son prénom, comme d'habitude.
export async function demanderPrenoms(code, trouve) {
  let fini = false, c = null, k = 0, h = 0; const raccrocher = () => { if (fini) return; fini = true; clearInterval(h); if (c) c.fermer(); }, demander = () => { if (c && !fini && c.liees) c.envoyer({ t: 'qui' }); };
  try { c = await Canal.ouvrir({ code, id: alea(12), relais: lire('relais', RELAIS), recu: x => { if (fini || x.t !== 'prenoms') return; raccrocher(); trouve(x); }, change: demander }); if (fini) c.fermer(); else h = setInterval(() => { if (++k > 12) raccrocher(); else demander(); }, 1500); } catch { /* pas de liaison : tant pis */ }
  return raccrocher;
}
export class Invite {
  constructor(app, code, garde) { Object.assign(this, { app, code, id: (garde && garde.id) || alea(12), nom: (garde && garde.nom) || '', v: 0, entre: false, entendu: 0, enVol: null }); }
  garder(entre) { const g = { code: this.code, id: this.id, nom: this.nom, entre, date: Date.now() }; try { sessionStorage.setItem('hurlelune:invite', JSON.stringify(g)); } catch { /* rien */ } if (entre) ecrire('invite', g); }
  get liee() { return !!(this.canal && this.canal.liees); }
  async entrer(nom) {
    this.nom = propre(nom); this.debut = Date.now(); this.refuse = null; this.demande = true; this.prendreLaMain();
    if (!this.canal) { this.canal = await Canal.ouvrir({ code: this.code, id: this.id, relais: lire('relais', RELAIS), recu: (x, de, s) => this.recu(x, de, s), change: () => { if (this.demande && !this.entre) this.saluer(); this.app.inviteBouge(); } }); if (this.ferme) return this.canal.fermer(); this.pouls = setInterval(() => this.battre(), POULS); }
    this.saluer();
  }
  // Le même joueur a ouvert la partie ailleurs sur ce téléphone (la page, puis l'appli) : la dernière ouverte garde la place, l'autre se retire sans quitter la partie.
  prendreLaMain() {
    if (!this.fil && 'BroadcastChannel' in window) { this.moi = alea(6); this.fil = new BroadcastChannel('hurlelune-place'); this.fil.onmessage = e => { if (e.data && e.data.id === this.id && e.data.qui !== this.moi && !this.ferme) this.ceder(); }; }
    if (this.fil) this.fil.postMessage({ id: this.id, qui: this.moi });
  }
  ceder() { this.arreter(); this.app.placePrise(); }
  arreter() { this.ferme = true; this.entre = false; const son = this.app.son; son.taire(); son.ambiance(null); son.partage = null; clearInterval(this.pouls); if (this.fil) { this.fil.close(); this.fil = null; } try { sessionStorage.removeItem('hurlelune:invite'); } catch { /* rien */ } if (this.canal) this.canal.fermer(); }
  saluer() { this.canal.envoyer({ t: 'coucou', nom: this.nom, pub: this.canal.pub, vib: PEUT_VIBRER, v: VERSION_MOTEUR }); }
  battre() {
    const t = Date.now(); if (this.demande && !this.entre) { this.saluer(); if (t - this.debut > 12000) this.app.inviteBouge(); }
    if (this.entre) { this.canal.envoyer({ t: 'ici', v: this.v, e: this.epoque }, { secret: 1 }); if ((this.mesures || []).length < 10 || (this.tours = (this.tours || 0) + 1) % 4 === 0) this.demanderHeure(); }
    if (this.enVol && t - this.enVol.t > 1500) { this.enVol.t = t; this.canal.envoyer(this.enVol.x, { secret: 1 }); }
    const perdue = this.entre && t - this.entendu > ABSENT; if (perdue !== !!this.perdue) { this.perdue = perdue; if (perdue) this.canal.reveiller(); this.app.inviteBouge(); }
  }
  // L'horloge de l'hôte. Chaque aller-retour dit entre quelles limites se trouve le décalage : on prend le milieu de ce que toutes les mesures permettent.
  demanderHeure() { this.canal.envoyer({ t: 'heure', a: performance.now() }); }
  rafale() { for (let k = 0; k < 14; k++) setTimeout(() => { if (!this.ferme && this.canal) this.demanderHeure(); }, 150 + k * 190); }
  mettreALHeure(x) {
    const n = performance.now(), rtt = n - x.a; if (!(rtt >= 0 && rtt < 4000)) return; this.mesures = [...(this.mesures || []).filter(m => n - m.t < 90000), { t: n, rtt, bas: x.h - n, haut: x.h - x.a }].slice(-40);
    const bas = Math.max(...this.mesures.map(m => m.bas)), haut = Math.min(...this.mesures.map(m => m.haut)); this.decalage = (bas + haut) / 2;
    if (bas > haut + 15) { this.mesures = this.mesures.slice(-1); this.rafale(); }   // les mesures se contredisent : le téléphone s'est endormi, on recommence
  }
  // La voix, la musique et les bruitages jouent aussi ici, à la même heure que chez l'hôte.
  async ecouter(noms, lu, fete) {
    const son = this.app.son; son.partage = { heure: () => this.decalage ?? null }; if (son.coupe) return; const cle = noms.join() + (lu ? '/lu' : '') + '/' + (fete || ''); if (this.prets === cle) return; this.prets = cle;
    this.rafale();
    await son.ouvrir(); son.preparer(['volets', 'hurlement', 'hurlement2', 'aube', 'cloche', 'gong', 'reussi', 'rate', 'suspense', 'verdict', 'revele', 'coeur', 'toc']); if (fete) son.preparer(['fete_' + fete, 'minuit']); if ((lu || await son.charger(son.narrateur, null, noms, false, fete)) && !this.ferme) this.dire({ t: 'oreille' });   // si le maître du jeu raconte lui-même, inutile de télécharger la voix
  }
  async recu(x, de, secret) {
    if (x.t === 'son') { if (this.entre) this.app.son.recevoirSon(x); return; } if (x.t === 'heure') return this.mettreALHeure(x);
    this.entendu = Date.now(); if (this.perdue) { this.perdue = false; this.app.inviteBouge(); }
    if (x.t === 'bienvenue') { await this.canal.partager('hote', String(x.pub)); this.entre = true; this.demande = false; this.nom = x.nom; this.eHote = x.e; this.garder(true); retenirSalle(this.code, this.id, this.nom); this.app.inviteBouge(); }
    else if (x.t === 'refus' && !this.entre) { this.demande = false; this.refuse = x; this.app.inviteBouge(); }
    else if ((x.t === 'inconnu' || (x.t === 'hote' && x.e !== this.eHote)) && this.entre) { this.entre = false; this.demande = true; this.debut = Date.now(); this.saluer(); }   // l'hôte a rechargé sa page : on refait connaissance
    else if (x.t === 'fermee') { oublierSalle(); this.app.salleFermee(); }
    else if (x.t === 'hote') { if (this.pause !== !!x.pause) { this.pause = !!x.pause; this.app.inviteBouge(); } }
    else if (x.t === 'vibre') { if (!this.app.jeu || this.app.jeu.etape.value.k === 'salon') { vibrer(this.app, 'tour'); avis(PEUT_VIBRER ? 'Deux coups forts : ce sera ton signal, la nuit.' : 'Ce téléphone ne vibre pas. Écoute le narrateur : il appellera ton rôle.', 4500); } }
    else if (x.t === 'temps') { if (this.app.jeu && this.app.jeu.temps) this.app.jeu.temps(x); }
    else if (x.t === 'voix') { if (this.app.jeu && this.app.jeu.voix) this.app.jeu.voix(x); }
    else if (x.t === 'nb') { if (this.app.jeu && this.app.jeu.compteurs) this.app.jeu.compteurs(x); }
    else if (x.t === 'vue' && secret) { if (x.e === this.epoque && x.v <= this.v) return; this.epoque = x.e; this.v = x.v; if (this.enVol && x.vue.s.id !== this.enVol.x.id) this.enVol = null; this.app.vueRecue(x.vue); this.ecouter(x.vue.noms, x.vue.lu, x.vue.fete); }
  }
  // Une réponse est renvoyée tant que l'hôte n'est pas passé à la suite.
  repondre(id, r) { this.enVol = { x: { t: 'rep', id, r }, t: Date.now() }; this.canal.envoyer(this.enVol.x, { secret: 1 }); }
  dire(x) { this.canal.envoyer(x, { secret: 1 }); }
  reveiller() { if (this.canal) { this.canal.reveiller(); setTimeout(() => this.battre(), 700); } }
  partir() { if (this.ferme) return; oublierSalle(); if (this.canal && this.entre) this.dire({ t: 'depart' }); this.arreter(); }
}

// ---------- L'écran d'un joueur ----------
export class JeuInvite extends JeuPartage {
  constructor(app, invite) { super(app, { noms: [], opts: { nuit: 'chacun' } }, []); Object.assign(this, { invite, moi: -1, muet: true, coups: new Set() }); this.etape = { value: { k: 'salon', nuit: 0, moment: 'soir' }, done: false }; this.lien = { table: () => [], fiche: () => null }; }
  get voitTout() { return !!(this.v && this.v.tout); }
  donnees() { return { table: this.v.table, ...this.v.tout }; }
  sauver() { /* tout est chez l'hôte */ }
  boutonHaut() { return `<button class="rond" data-a="pause" aria-label="Ma carte et options">${ic('carte')}</button>`; }
  quitter() { fermerChasse(); super.quitter(); this.invite.partir(); this.app.inviteFini(); }
  ranger() { this.jeton++; this.fini = true; this.arreterCompte(); clearInterval(this.horloge); this.dormirTelephone(); }
  autrePartie(vue) { return !!vue.partie && !!this.partie && vue.partie !== this.partie; }
  recevoir(vue) {
    const a = this.v, s = vue.s; this.v = vue; this.moi = vue.moi; if (vue.partie) this.partie = vue.partie; if (s.k === 'salon') this.coups.clear();   // si la partie reprend, le téléphone vibre de nouveau
    this.cfg = { noms: vue.noms, opts: vue.opts || { nuit: 'chacun' } }; this.lien = { table: () => vue.table || [], fiche: () => vue.fiche }; this.etape = { value: s, done: false };
    if (!a || a.partie !== vue.partie || a.s.id !== s.id || a.s.k !== s.k) { this.veiller(); return this.montrer(); }
    this.regler(vue.compte); if (vue.tout) this.majTableau();
    if (s.commun) return this.actualiserMeute(s);
    if (s.k === 'scrutin') { if (!s.peut || s.choix) { if (JSON.stringify(a.s.choix) !== JSON.stringify(s.choix)) this.montrerVote(s); else { const q = $('[data-attente]', this.vue); if (q) q.textContent = this.attenteVotes(s); } } else if (!a.compte !== !vue.compte) this.montrerVote(s); return; }
    if (s.k === 'debat') { this.montrerAvis(s.avis || []); return this.voirPrets(s); }
    if (s.k === 'duel') { if (s.phase !== a.s.phase || s.m !== a.s.m) return this.montrer(); const q = $('[data-duel]', this.vue); if (q) q.textContent = typo(this.etatDuel(s, s.fait)); return; }
    if (s.k === 'salon' || (s.k === 'defi' && (s.phase !== a.s.phase || (s.depart && !a.s.depart) || s.essai !== a.s.essai))) this.montrer();
  }
  montrer() {
    const s = this.etape.value, jeton = ++this.jeton; finAlerte(); if (s.k !== 'salon') { fermerChasse(); fermerDemo(); if (this.app.fermerBulle) this.app.fermerBulle(); } clearInterval(this.horloge); this.touches = null; this.temps = null; $('#ombre').setAttribute('d', ''); if (this.voitTout && $('#feuille [data-tableau]')) this.majTableau(); else fermerFeuille(true); window.scrollTo(0, 0); this.legende(''); detendre(); this.recit = null; const q = this.son; q.surNom = q.surFin = q.surArret = null; this.majPasser();
    this.regler(this.v && this.v.compte); if (this.v && this.v.vibre && !this.coups.has(this.v.coup)) { this.coups.add(this.v.coup); signaler(this.app, this.v.vibre, !!this.v.appele); }
    this['s_' + s.k](s, jeton); this.vue.focus({ preventScroll: true });
  }
  regler(c) { if (!c) return this.arreterCompte(); if (this.compte && Math.abs(this.compte.reste - c.reste) < 900) return; this.arreterCompte(); this.compter('moi', c.total / 1000); this.compte.reste = c.reste; }
  expirer() { this.arreterCompte(); if (this.v && this.v.s.main !== undefined) this.s_dort({ ...this.v.s, fait: true }, ++this.jeton); }   // l'hôte compte aussi : c'est lui qui décide
  repondre(x, jeton) {
    if (jeton !== this.jeton) return; const s = this.etape.value; this.invite.repondre(s.id, x); const j = ++this.jeton;
    if (s.main !== undefined) return this.s_dort({ ...s, fait: true }, j); this.s_attente({ ...s, titre: 'C’est noté', txt: '' }, j);
  }
  toucher(s, l) { this.invite.dire({ t: 'touche', id: s.id, r: l || [] }); }
  signer(s, k) { this.invite.dire({ t: 'signe', id: s.id, r: k }); }
  get nomIci() { return this.v && this.v.moi >= 0 ? this.v.noms[this.v.moi] : ''; }
  async dire() { return true; }   // c'est l'hôte qui fait parler tous les téléphones
  // Quand le prénom est dit chez l'hôte. Sans nouvelles, on montre quand même, un peu plus tard.
  quandNom(i, faire, jeton) { const c = cleNom(this.nom(i)); let fait = false; const f = () => { if (fait || jeton !== this.jeton) return; fait = true; this.son.surNom = this.son.surArret = null; faire(); }; this.son.surNom = x => { if (x === c) f(); }; this.son.surArret = f; this.attendre(this.v && this.v.lu ? 3200 : this.invite.decalage == null ? 4200 : 8500, jeton).then(o => { if (o) f(); }); }
  // « Passer » : on vote, l'hôte compte. L'annonce peut arriver un peu avant l'écran auquel elle se rapporte.
  voix(x) { this.voixDite = x.on ? { ...x, moi: this.voixDite && this.voixDite.id === x.id && x.n > 0 && this.voixDite.moi } : null; this.majPasser(); }
  majPasser() { this.enParole = !!this.voixDite && !this.fini && this.etape.value.id === this.voixDite.id; super.majPasser(); }
  boutonsPasser() { const v = this.voixDite; return `<button aria-pressed="${!!v.moi}">Passer <b>${v.n}/${v.sur}</b></button>`; }
  voterPasser() { const v = this.voixDite; if (!v) return; v.moi = !v.moi; this.invite.dire({ t: 'passe', id: v.id, r: v.moi ? 1 : 0 }); v.n = Math.max(0, v.n + (v.moi ? 1 : -1)); this.majPasser(); }
  bruit() { /* idem */ }

  scores() { return tableauDeChasse(this.v ? this.v.noms : [], this.v && this.v.chasse, this.nomIci) || '<p class="doux">Personne n’a encore chassé. À toi de commencer.</p>'; }

  // ---------- Écrans ----------
  s_salon(s) {
    dispatchEvent(new Event('hurlelune-scores'));
    prendreDavance(); prechargerRoue(); if (!this.app.demoOuverte) ciel('crepuscule', 'haut'); const h = this.v ? this.v.hote : '';
    const p = this.page(`<h2>Tu es dans la partie</h2><p>${h ? `${esc(h)} va distribuer les cartes.` : this.v && this.v.mj ? 'Le maître du jeu va distribuer les cartes.' : 'La partie va commencer.'} Garde cette page ouverte.</p>${this.nomIci ? `<button class="b t changer" data-changer>Tu n’es pas ${esc(this.nomIci)} ?</button>` : ''}<div class="vivants sceaux">${(this.v ? this.v.noms : []).map((n, i, l) => `<span>${emb(l, i)}${esc(n)}</span>`).join('')}</div><div class="encart-chasse"><b>En attendant : la chasse</b><div data-chasse>${this.scores()}</div><div class="deux"><button class="b fin" data-chasser>Jouer</button><button class="b s fin" data-demo>Voir la démo</button></div></div>${aProposer() ? `<button class="b s fin installer" data-installer>${ic('telephone')} Installer l’appli</button>` : ''}<div class="bloc vibre"><p>${PEUT_VIBRER ? 'Force de la vibration, la nuit' : 'Ce téléphone ne sait pas vibrer depuis une page web. Il fera un cri de chouette : monte le son.'}</p><div class="puces centre" role="radiogroup" aria-label="Force du signal">${VIBRATIONS.map(([v, n]) => `<button class="puce" role="radio" aria-checked="${this.r.vibration === v}" data-vib="${v}">${PEUT_VIBRER ? n : n.replace('douce', 'doux').replace('Normale', 'Normal').replace('Forte', 'Fort').replace('Aucune', 'Aucun')}</button>`).join('')}</div></div>`, 'narre attendre', s);
    this.app.proposerNotifs(); p.onclick = async e => { if (e.target.closest('[data-demo]')) return demo(this.app); if (e.target.closest('[data-chasser]')) { this.son.ouvrir(); this.son.preparer(['toc', 'tic', 'gong']); return chasser({ son: (n, g) => this.son.effet(n, g, true), fini: r => { ecrire('chasse', Math.max(lire('chasse', 0), r)); this.invite.dire({ t: 'score', r }); }, classement: () => this.scores() }); } if (e.target.closest('[data-installer]')) return this.app.installer(); if (e.target.closest('[data-changer]')) return this.app.changerPrenom(); const b = e.target.closest('[data-vib]'); if (!b) return; this.app.regler('vibration', b.dataset.vib); $$('[data-vib]', p).forEach(x => x.setAttribute('aria-checked', x === b)); if (b.dataset.vib === 'aucune') return avis('Aucun signal : pense à regarder ton écran.', 3000); if (!PEUT_VIBRER) await this.son.ouvrir(); vibrer(this.app, 'tour'); avis(PEUT_VIBRER ? 'Rien senti ? Choisis plus fort, ou active la vibration dans les réglages du téléphone.' : 'Rien entendu ? Monte le son et enlève le mode silencieux.', 4200); };
  }
  s_dort(s) {
    if (s.appel) return this.sommeil(s); if (this.voitTout && s.moment === 'nuit') return this.ecranTableau(s);
    const soir = s.moment === 'soir', vivant = s.vivant !== false; ciel(soir ? 'crepuscule' : 'nuit', soir ? 'centre' : 'cachee');
    this.page(soir ? '<h2>C’est vu</h2><p>On attend les autres.</p>' : `<div class="voit"><h2>${!vivant ? 'Tu es mort' : s.fait ? 'C’est noté' : 'La nuit continue'}</h2><p class="doux">${vivant ? 'Referme les yeux.' : 'Garde le silence. Tu peux regarder.'}</p></div>`, soir ? 'narre' : '', { ...s, main: undefined });
  }
  s_attente(s) { ciel(s.moment === 'nuit' ? 'nuit' : 'jour', 'centre'); this.page(`<h2>${esc(s.titre)}</h2><p>${esc(s.txt || '')}</p>`, 'narre', { ...s, main: undefined }); }
  s_voix(s, jeton) {
    if (s.condamne) { const p = this.ecranDuNom(s), i = this.cfg.noms.indexOf(s.titre); return this.quandNom(i, () => this.tomber(p, i, 'sentence'), jeton); }
    if (s.dort) return this.sommeil(s); if (s.fete) animer(s.fete, s.ouvre ? 6 : 4); const nuit = s.nuitTombe || s.relais; ciel(nuit ? 'nuit' : s.aube ? 'aube' : s.moment === 'soir' ? 'crepuscule' : 'jour', s.nuitTombe ? 'centre' : nuit ? 'cachee' : s.voit ? 'haut' : 'monte');
    if (s.nuitTombe) { nuitTombe(); this.page(`<h2>${esc(s.titre)}</h2><p>${esc(s.txt)}</p>`, 'narre', s); }   // la même chute de la nuit que chez l'hôte
    else if (nuit) this.page(`<div class="voit"><h2>${esc(s.titre)}</h2><p class="doux">${esc(s.txt)}</p></div>`, '', s);
    else this.page(`${s.voit ? carte(s.voit, { inerte: 1 }) : ''}<h2>${esc(s.titre)}</h2><p>${esc(s.pret ? 'Garde ton téléphone en main. La nuit va tomber.' : s.txt)}</p>${s.moment === 'jour' && !s.aube ? this.place() : ''}`, 'narre', s);
    this.dire(s.dit, jeton);
  }
  s_mort(s, jeton) {
    const moi = s.p === this.moi, part = s.cause === 'depart', texte = s.role ? this.titreDe(s.role) : s.camp ? (s.camp === 'loups' ? 'C’était un loup-garou' : 'Ce n’était pas un loup-garou') : 'Sa carte reste secrète', titre = moi ? (part ? 'Au revoir' : 'Tu es mort') : this.nom(s.p);
    const p = this.ecranMort(s, texte, moi ? `<p class="adieu">${part ? 'Tu quittes la partie. Tu peux fermer cette page.' : 'Garde le silence jusqu’à la fin.'}</p>` : '', titre), connu = !p.classList.contains('attend');
    this.quandNom(s.p, () => { this.tomber(p, s.p, s.cause, titre); p.classList.remove('attend'); this.attendre(connu ? 700 : 1300, jeton).then(o => { if (o) this.montrerMort(p, s); }); }, jeton);
  }
  s_debat(s) {
    ciel('jour', s.rappel ? 'monte' : 'centre'); const total = s.secs, vivant = (this.lien.table()[this.moi] || {}).vivant; let reste = s.reste ?? total, marche = false;
    const p = this.page(`<div class="temps" ${total ? '' : 'hidden'}>${this.duree(reste || 0)}</div>${s.rappel ? `<p class="rappel">${esc(s.rappel)}</p>` : ''}<p class="rappel avis" data-avis hidden></p>${this.place()}<div class="bas">${vivant ? '<button class="b" data-pret aria-pressed="false"></button>' : '<p>Tu es mort : garde le silence.</p>'}${s.lame ? `<button class="b s fin" data-rasoir>${ic('rasoir')} Sortir mon rasoir</button>` : ''}</div>`, 'cadran', s), aff = $('.temps', p);
    const dessiner = () => { aff.textContent = this.duree(Math.max(0, reste)); if (tendre(marche ? reste : SEUIL + 1, total || 0) && reste <= 10 && reste > 0) secouer(this.app, 'coeur'); if (total) $('#ombre').setAttribute('d', ombreLune(Math.max(0, Math.min(1, reste / total)))); };
    this.temps = x => { if (x.id !== this.etape.value.id) return; reste = x.reste; marche = x.marche; if (total) dessiner(); };
    if (total) { dessiner(); this.horloge = setInterval(() => { if (marche && !this.invite.pause && reste > 0) { reste--; dessiner(); } }, 1000); }
    const b = $('[data-pret]', p); if (b) b.onclick = () => { this.monPret = !this.monPret; this.invite.dire({ t: 'pret', id: s.id, r: this.monPret }); this.voirPrets(this.etape.value); };
    const r = $('[data-rasoir]', p); if (r) r.onclick = () => { this.invite.dire({ t: 'rasoir', id: s.id }); r.disabled = true; };
    this.monPret = !!s.pret; this.montrerAvis(s.avis || []); this.voirPrets(s); this.dire(s.dit, this.jeton);
  }
  voirPrets(s) { const b = $('[data-pret]', this.vue); if (!b) return; b.setAttribute('aria-pressed', !!this.monPret); b.classList.toggle('s', !!this.monPret); b.innerHTML = `${this.monPret ? 'Je suis prêt' : 'Je suis prêt à voter'}${s.prets ? ` <small>${s.prets} sur ${s.vivants}</small>` : ''}`; }
  // Mini-jeu : la règle, puis la partie dès que l'hôte donne le départ. Un loup lit ici qu'il doit saboter.
  async s_defi(s, jeton) {
    if (s.phase === 0) return void this.dessinerRoue(s); if (s.phase === 1) return void this.tournerRoue(s, jeton);
    const consigne = s.joue ? ' ' + CONSIGNE[s.loup] : '';
    if (s.phrase) { ciel('jour', 'cachee'); return this.page(`<div class="voit"><p>Toi seul lis cette phrase. Chuchote-la à ton voisin.</p><h2>« ${esc(s.phrase)} »</h2></div>`, '', s); }
    if (s.forme !== 'tel' || !s.joue || !s.depart) return this.regleDefi({ ...s, txt: s.txt + consigne });
    if (s.jeu === 'idee') return this.ecranImages(s, k => this.invite.repondre(s.id, k));
    if (s.fait) return this.apresDefi(s); const v = await this.lancerDefi(s, jeton); if (v === null || jeton !== this.jeton) return; this.invite.repondre(s.id, v); this.v = { ...this.v, s: { ...this.v.s, fait: true } }; this.apresDefi(s, v);
  }
  apresDefi(s, v) { ciel('jour', 'centre'); this.page(`<h2>${v === undefined ? esc(s.titre) : reussi(s.jeu, v) ? 'Réussi' : 'Raté'}</h2><p>${v === undefined ? '' : `${esc(lireScore(s.jeu, v))}. Toi seul le sais. `}On attend les autres.</p>`, 'narre', s); }
  duelIci() { return this.etape.value; }
  s_duel(s, jeton) { return this.ecranDuel(s, jeton, v => this.invite.repondre(s.id, [s.m, v])); }
  s_parole(s, jeton) {
    ciel('jour', 'centre'); const moi = s.p === this.moi, p = this.page(`<div class="temps mots">${moi ? 'À toi' : esc(this.nom(s.p))}</div><p>${moi ? 'Tu as la parole.' : 'a la parole.'}</p>${moi ? '<div class="bas"><button class="b" data-ok>J’ai fini</button></div>' : ''}`, 'cadran', s);
    const b = $('[data-ok]', p); if (b) b.onclick = () => this.repondre(1, jeton);
  }
  compteurs(x) {
    const s = this.etape.value; if (!s || s.id !== x.id) return;
    if (s.k === 'scrutin') { s.reste = x.votes; const q = $('[data-attente]', this.vue); if (q) q.textContent = this.attenteVotes(s); } else if (s.k === 'debat') { s.prets = x.prets; this.voirPrets(s); }
  }
  attenteVotes(s) { return s.reste ? `On attend encore ${s.reste} vote${s.reste > 1 ? 's' : ''}.` : 'Tout le monde a voté.'; }
  s_scrutin(s) { ciel('jour', 'coin'); this.montrerVote(s); }
  montrerVote(s) { const jeton = ++this.jeton; this.ecranVote(s, jeton, { peut: s.peut, choix: s.choix, attente: this.attenteVotes(s), voter: l => { this.invite.repondre(s.id, l); this.etape.value = { ...s, choix: l }; this.v = { ...this.v, s: this.etape.value }; this.montrerVote(this.etape.value); } }); }
  s_leve(s, jeton) { ciel('jour', 'coin'); this.ecranQuestion(s, jeton); }
  async raconter(s, jeton) { await this.dire(s.dit, jeton); }   // c'est l'hôte qui passe à la suite
  titreDe(r) { return this.app.nomRole(r); }
  cloturer(s) { if (lire('derniereFin', 0) === this.v.partie) return; ecrire('derniereFin', this.v.partie); this.gains = this.app.noterPartie(s, { ...this.cfg, robots: s.robots || [] }, s.badges, s.points, this.moi); }
  // ---------- La fin : l'écran reste tant que le joueur le lit. Rien ne le chasse, sauf la nuit d'une nouvelle partie. ----------
  basDeFin() { return '<div class="bas"><p data-suite aria-live="polite"></p><button class="b rouge" data-rejoindre hidden></button><button class="b s fin" data-accueil>Retour au menu</button></div>'; }
  s_fin(s, jeton) { super.s_fin(s, jeton); this.fini = false; }
  finAffichee(p) { $('[data-rejoindre]', p).onclick = () => this.app.jouerLaSuite(); this.majSuite(); }
  // L'hôte est passé à autre chose : on garde sa vue de côté, et on propose d'y aller. Une nouvelle partie attend que chacun ait lu sa carte ; si la nuit tombe sans nous, on y va.
  retenir(vue) {
    const neuve = this.autrePartie(vue); if (!this.aLaFin || (!neuve && vue.s.k === 'fin') || (neuve && vue.s.moment !== 'soir')) return false;
    const deja = this.apres && this.apres.partie === vue.partie; this.apres = vue; if (neuve && !deja) signaler(this.app, 'jour'); this.majSuite(); return true;
  }
  salleFermee() { this.apres = null; this.fermee = true; this.majSuite(); }
  majSuite() {
    const t = $('[data-suite]', this.vue), b = $('[data-rejoindre]', this.vue), v = this.apres; if (!t) return; const neuve = !!v && v.s.k !== 'salon';
    t.textContent = typo(this.fermee ? 'L’hôte a fermé la salle.' : neuve ? 'La partie suivante commence. On t’attend !' : v ? `${v.hote || 'Le maître du jeu'} prépare la partie suivante.` : 'Reste autant que tu veux. La partie est gardée.');
    b.hidden = !v; b.textContent = neuve ? 'Jouer' : 'Retourner dans la salle';
  }

  // ---------- Options ----------
  pause(auto) {
    if (auto) return; const f = this.v && this.v.fiche;
    feuille(`<h2>${esc(this.v ? this.v.noms[this.moi] || '' : '')}</h2>${f ? `<div class="tour" style="display:grid;justify-items:center">${this.fenetre(f, this.moi)}<p class="doux">Garde le doigt sur l’anneau pour relire ta carte.</p></div>` : ''}<button class="b" data-x="fermer">Fermer</button><button class="b s" data-x="son">${this.son.coupe ? 'Remettre le son sur ce téléphone' : 'Couper le son sur ce téléphone'}</button>${this.son.coupe ? '' : `<div class="reglage"><b>Recaler le son</b><span>Si ce téléphone parle après les autres, touche « plus tôt ».</span><div class="deux"><button class="b s fin" data-x="tot">Plus tôt</button><button class="b s fin" data-x="tard">Plus tard</button></div></div>`}${this.app.reglagesTel()}<button class="b t" data-x="quitter">Quitter la partie</button>`, {
      brancher: g => {
        if (f) this.brancherFenetre(g, () => {});
        g.addEventListener('click', async e => {
          if (this.app.toucherReglage(e)) return; const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
          if (x === 'fermer') return fermerFeuille();
          if (x === 'son') { b.disabled = true; await this.basculerSon(); return fermerFeuille(); }
          if (x === 'tot' || x === 'tard') { this.son.recalage += x === 'tot' ? -30 : 30; ecrire('recalage', this.son.recalage); return avis(this.son.recalage ? `Décalage : ${this.son.recalage > 0 ? '+' : '−'}${Math.abs(this.son.recalage)} millisecondes, dès la prochaine phrase.` : 'Aucun décalage.', 2200); }
          if (x === 'quitter') { if (b.dataset.sur) { this.quitter(); return this.app.aller('accueil'); } b.dataset.sur = 1; b.classList.remove('t'); b.classList.add('danger'); b.textContent = typo('Quitter vraiment ? Touche encore'); geler(); }
        });
      },
    });
  }
  async basculerSon() {
    const son = this.son; son.coupe = !son.coupe; ecrire('sonCoupe', son.coupe); if (son.coupe) { son.jeton++; son.couper(); son.ambiance(null); return avis('Ce téléphone se tait.'); }
    avis('Le son revient à la prochaine phrase.'); this.invite.prets = null; await this.invite.ecouter(this.cfg.noms, this.v && this.v.lu, this.v && this.v.fete);
  }
}
