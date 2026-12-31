// Déroule une partie : affiche chaque scène du moteur, la fait raconter, et transmet les réponses.
import { partie, VERSION_MOTEUR, OPTIONS } from './moteur.js';
import { ROLES, NOMS_DE_NUIT, nomRole, texteDe } from './roles.js';
import { LIGNES } from './lignes.js';
import { ombreLune } from './decor.js';
import { ICONES } from './icones.js';
import { ecrire, oublier, lire } from './stockage.js';
import { $, $$, esc, dormir, ic, med, ciel, geler, feuille, fermerFeuille, feuilleOuverte, demander } from './outils.js';

const RYTHMES = { rapide: { dodo: 1300, apres: 350, leurre: 0.7 }, normal: { dodo: 2800, apres: 700, leurre: 1 }, lent: { dodo: 5000, apres: 1400, leurre: 1.4 } };
const APPELS = { loup: 'hurlement2', flute: 'flute', sorciere: 'potion', corbeau: 'plume', louve: 'hurlement' };   // bruitage joué quand on réveille un rôle, présent ou non
const RELANCE = 35000, TENIR = 400;   // TENIR : temps à garder le doigt sur la lune, pour qu'une main qui passe le téléphone ne déclenche rien
const PATTE = `<svg class="patte" viewBox="0 0 512 512" aria-hidden="true">${ICONES['paw-print']}</svg>`;
const NOCTURNES = ['loups', 'solitaire', 'assassin', 'poison', 'exorcisme', 'curiosite', 'feu', 'rouille'];

export class Jeu {
  constructor(app, cfg, reponses = []) {
    this.app = app; this.son = app.son; this.cfg = cfg; this.reponses = reponses; this.vue = $('#vue'); this.jeton = 0; this.enPause = false; this.fini = false; this.compte = null; this.durees = [];
  }
  get r() { return this.app.reglages; }
  get rythme() { return RYTHMES[this.r.rythme] || RYTHMES.normal; }
  nom(i) { return this.cfg.noms[i]; }

  // ---------- Déroulement ----------
  async lancer() {
    this.rejouer(this.reponses);
    this.sauver(); this.veiller();
    this.son.preparer(['volets', 'hurlement', 'hurlement2', 'aube', 'mort', 'cloche', 'coeur', 'gong', 'potion', 'flute', 'plume', 'grogne', 'tocsin', 'fusil']);
    const s = this.etape.value;
    if (this.reponses.length && s && s.moment === 'nuit' && s.main === undefined && ['cible', 'choix', 'info'].includes(s.k)) this.reprendreLaNuit(); else this.montrer();
  }
  // Partie reprise en pleine nuit : on n'affiche pas un secret à celui qui vient de rallumer le téléphone.
  reprendreLaNuit() {
    const jeton = ++this.jeton; ciel('nuit', 'centre'); this.son.ambiance(this.r.ambiance === 'aucune' ? null : this.r.ambiance);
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
  sauver() { ecrire('partie', { v: VERSION_MOTEUR, cfg: { noms: this.cfg.noms, compo: this.cfg.compo, opts: this.cfg.opts, graine: this.cfg.graine, contes: this.cfg.contes }, reponses: this.reponses, date: Date.now() }); }
  terminer() { this.quitter(); this.app.aller('accueil'); }
  quitter() { this.jeton++; this.fini = true; this.son.taire(); this.son.ambiance(null); clearInterval(this.horloge); this.arreterCompte(); this.dormirTelephone(); $('#legende').textContent = ''; $('#ombre').setAttribute('d', ''); }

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
      if (s.moment === 'nuit' && x.role !== s.role) return -1;
      if (['cible', 'choix', 'vote', 'bulletin', 'debat'].includes(x.k)) return i;
      if (s.moment === 'nuit' && x.k === 'info') return -1;   // on ne rejoue pas une carte déjà vue
    }
    return -1;
  }
  revenir() { const i = this.peutRevenir(); if (i < 0) return; this.rejouer(this.reponses.slice(0, i)); this.sauver(); this.montrer(); }

  // ---------- Temps et voix ----------
  async attendre(ms, jeton) { let reste = ms; while (reste > 0) { if (jeton !== this.jeton) return false; await dormir(Math.min(100, reste)); if (!this.enPause) reste -= 100; } return jeton === this.jeton; }
  // Les sous-titres remplacent le texte de la scène quand le narrateur parle, sinon ils s'affichent en bas dans le noir.
  legende(t) {
    const p = $('[data-legende]', this.vue), voir = this.r.sousTitres && t;
    if (p) { p.textContent = voir ? t : p.dataset.legende; $('#legende').textContent = ''; } else $('#legende').textContent = voir && $('.noir', this.vue) ? t : '';
  }
  async dire(suite, jeton, surMot) {
    if (!suite || !suite.length) return true;
    this.dernierDit = suite;
    const ok = await this.son.dire(suite, { noms: this.cfg.noms, texte: (t, m) => { if (jeton !== this.jeton) return; this.legende(t); if (surMot) surMot(t, m); } });
    if (jeton === this.jeton) this.legende('');
    return ok && jeton === this.jeton;
  }
  // Scène racontée sans rien toucher : on passe à la suite tout seul.
  async raconter(s, jeton, { fx, avant = 0, apres, surMot, fxFin } = {}) {
    if (fx) { this.son.effet(fx); if (!(await this.attendre(avant, jeton))) return; }
    if (!(await this.dire(s.dit, jeton, surMot))) return;
    if (fxFin) this.son.effet(fxFin, 0.8);
    if (await this.attendre(apres ?? this.rythme.apres, jeton)) this.repondre(1, jeton);
  }
  async appeler(s, jeton) {   // réveille un rôle, puis relance si personne ne touche l'écran
    if (s.main !== undefined) return;   // tour dans le noir : pas un mot, pas un bruit pendant qu'un joueur lit
    if (s.moment === 'nuit' && !this.debutAppel) this.debutAppel = Date.now();
    if (s.dit && s.role && APPELS[s.role] && !s.jour) { this.son.effet(APPELS[s.role], 0.55); if (!(await this.attendre(900, jeton))) return; }
    if (!(await this.dire(s.dit, jeton))) return;
    if (s.moment !== 'nuit') return;
    for (;;) { if (!(await this.attendre(RELANCE, jeton))) return; if (!(await this.dire(['relance'], jeton))) return; }
  }
  async veiller() { try { if ('wakeLock' in navigator && !this.verrou) { this.verrou = await navigator.wakeLock.request('screen'); this.verrou.addEventListener('release', () => { this.verrou = null; }); } } catch { /* refusé */ } }
  dormirTelephone() { try { if (this.verrou) this.verrou.release(); } catch { /* rien */ } this.verrou = null; }

  // ---------- Affichage ----------
  montrer() {
    const s = this.etape.value, jeton = ++this.jeton, tenu = s.main !== undefined && this.compte && this.compte.i === s.main;
    clearInterval(this.horloge); this.touches = null; this.legende(''); $('#ombre').setAttribute('d', ''); fermerFeuille(true);
    if (!tenu) { this.arreterCompte(); this.son.taire(); }
    const nuit = s.moment === 'nuit';
    this.son.ambiance(this.r.ambiance === 'aucune' ? null : nuit || s.moment === 'soir' ? this.r.ambiance : 'jour');
    window.scrollTo(0, 0);
    if (s.main !== undefined && !tenu) this.attendreMain(s.main, s, () => { this.compter(s.main, s.secs); this.montrer(); }, jeton);   // partie reprise au milieu d'un passage
    else this['s_' + s.k](s, jeton);
    this.vue.focus({ preventScroll: true });
  }
  page(html, classe = '', s) {
    const etat = !s || s.moment === 'soir' ? '' : s.moment === 'nuit' ? `Nuit ${s.nuit}` : `Jour ${s.nuit}`;
    this.vue.onclick = this.vue.oninput = null; geler();   // plus rien ne reste du dernier menu
    const tenu = s && s.main !== undefined && this.compte, recul = tenu && s.k !== 'rendre' && this.peutRevenir() >= 0;
    this.vue.innerHTML = `<div class="haut">${recul ? `<button class="rond recul" data-a="revenir" aria-label="Revenir au choix précédent">${ic('retour')}</button>` : `<span>${etat}</span>`}${tenu ? '<b class="chrono" data-chrono role="timer"></b>' : ''}<button class="rond" data-a="pause" aria-label="Pause">${ic('pause')}</button></div>${tenu ? '<div class="fil" aria-hidden="true"><i data-fil></i></div>' : ''}<section class="jeu ${classe}">${html}</section>`;
    $('[data-a="pause"]', this.vue).onclick = () => this.pause();
    if (recul) $('[data-a="revenir"]', this.vue).onclick = () => this.revenir();
    if (tenu) this.dessinerCompte();
    return $('.jeu', this.vue);
  }
  noms(ids, { choisis = [], sous = {}, bloques = [] } = {}) {
    const tous = [...ids, ...bloques.map(b => b.i)].sort((a, b) => a - b);
    const forme = tous.length < 6 ? 'une' : tous.length > 16 && tous.every(i => this.nom(i).length <= 9) ? 'dense trois' : tous.length > 12 ? 'dense' : '';   // une grande table doit tenir sans défiler : le temps est compté
    return `<div class="noms ${forme}">${tous.map(i => { const b = bloques.find(x => x.i === i); return `<button class="nom" data-i="${i}" aria-pressed="${choisis.includes(i)}" ${b ? 'disabled' : ''}>${esc(this.nom(i))}${b ? `<small>${esc(b.l)}</small>` : sous[i] ? `<small>${esc(sous[i])}</small>` : ''}</button>`; }).join('')}</div>`;
  }

  // Un texte long, affiché ou sous-titré, ne doit pas se perdre sur le village : la lune remonte.
  long(s) { return s.titre.length > 17 || s.txt.length > 60 || (this.r.sousTitres && (s.dit || []).some(d => typeof d === 'string' && [].concat(LIGNES[d] || '').some(t => t.length > 85))); }
  // Narration seule
  async s_voix(s, jeton) {
    const jour = s.moment === 'jour', recit = `<p data-legende="${esc(s.txt)}">${esc(s.txt)}</p>`;
    if (s.nuitTombe) { ciel('nuit', 'centre'); this.page(`<h2>${esc(s.titre)}</h2>${recit}`, 'narre', s); return this.raconter(s, jeton, { fx: 'volets', avant: 900, fxFin: 'hurlement', apres: 2600 + this.rythme.apres }); }
    if (s.aube) { ciel('aube', 'centre'); this.page(`<h2>${esc(s.titre)}</h2>${recit}`, 'narre', s); return this.raconter(s, jeton, { fx: 'aube', avant: 2300, apres: 1200 }); }
    if (s.relais) { ciel('nuit', 'centre'); this.page(`<h2>${esc(s.titre)}</h2>${recit}`, 'narre', s); return this.raconter(s, jeton, { apres: s.repos ? 3200 + this.rythme.apres : 500 }); }
    ciel(jour ? 'jour' : 'crepuscule', s.voit ? 'haut' : this.long(s) ? 'monte' : 'centre');
    const p = this.page(`${s.voit ? med(s.voit) : ''}<h2>${esc(s.titre)}</h2>${recit}${s.pret ? '<div class="bas pleine"><button class="b" data-ok>Commencer la nuit</button></div>' : '<button class="b t passer" data-ok>Continuer</button>'}`, 'narre', s);
    $('[data-ok]', p).onclick = () => { this.son.ouvrir(); this.repondre(1, jeton); };
    if (s.pret) return this.dire(s.dit, jeton);
    const fx = s.ours ? ['grogne', 2400] : s.tocsin ? ['tocsin', 2600] : s.condamne ? ['cloche', 900] : s.evenement === 'lune' ? ['hurlement', 1800] : s.evenement ? ['gong', 900] : s.esprits ? ['flute', 1500] : [];
    return this.raconter(s, jeton, { fx: fx[0], avant: fx[1], apres: 1100 + this.rythme.apres });
  }

  // Découverte d'une carte, à l'abri des regards
  s_carte(s, jeton) {
    ciel(s.moment === 'jour' ? 'jour' : 'crepuscule', 'cachee');
    const p = this.page(`<h2>${esc(this.nom(s.p))}</h2><p>${s.encore ? 'Voici ta nouvelle carte.' : s.main !== undefined ? 'Voici ta carte. Ne la montre à personne.' : 'Prends le téléphone, à l’abri des regards.'}</p>${this.fenetre(s, s.p)}<p class="doux" data-aide>Garde le doigt sur les volets pour les ouvrir.</p><div class="bas"><button class="b" data-ok disabled>${s.encore || s.main !== undefined ? 'C’est vu' : 'C’est vu, au suivant'}</button></div>`, 'tour', s);
    this.brancherFenetre(p, () => { $('[data-ok]', p).disabled = false; });
    $('[data-ok]', p).onclick = () => this.repondre(1, jeton);
    this.dire(s.dit, jeton);
  }
  fenetre(f, i) {
    const r = ROLES[f.role], lignes = [];
    if (f.infecte) lignes.push('Tu as été contaminé : tu joues avec les loups.');
    else if (f.loup && !r.loup) lignes.push('Tu joues maintenant avec les loups.');
    if (f.amour !== null && f.amour !== undefined && this.jourAtteint()) lignes.push(`Tu es amoureux de ${this.nom(f.amour)}.`);
    if (f.charme) lignes.push('Tu es sous le charme de la flûte.');
    if (f.modele !== null && f.modele !== undefined && this.jourAtteint()) lignes.push(`Ton modèle : ${this.nom(f.modele)}.`);
    if (f.choix !== null && f.choix !== undefined) lignes.push(`Tu hériteras de ${this.nom(f.choix)}.`);
    if (f.cible !== null && f.cible !== undefined) lignes.push(`Ta cible : ${this.nom(f.cible)}.`);
    if (f.connus && f.connus.length) lignes.push(`${f.connus.length > 1 ? 'Les loups' : 'Le loup'} : ${f.connus.map(x => this.nom(x)).join(', ')}.`);
    if (f.gestes) lignes.push('Tu ne parles plus que par gestes.');
    if (f.cote) lignes.push(`Tu habites la rive ${f.cote}.`);
    const c = 'M50 88C20 66 6 50 6 32A22 22 0 0 1 50 24A22 22 0 0 1 94 32C94 50 80 66 50 88Z';
    return `<div class="fenetre" role="button" tabindex="0" aria-label="Volets fermés. Maintiens pour voir la carte de ${esc(this.nom(i))}."><div class="dedans">${med(f.role)}<h3>${esc(r.nom)}</h3><p>${esc(texteDe(f.role, this.cfg.opts.nuit || OPTIONS.nuit))}</p>${lignes.map(l => `<p class="secret">${esc(l)}</p>`).join('')}${f.surnom !== null && f.surnom !== undefined ? `<div class="surnom">Ton nom de nuit<b>${esc(NOMS_DE_NUIT[f.surnom])}</b></div>` : ''}</div><div class="vg"><svg viewBox="0 0 100 94"><path d="${c}"/></svg></div><div class="vd"><svg viewBox="0 0 100 94"><path d="${c}"/></svg></div></div>`;
  }
  jourAtteint() { return this.etape.value.nuit > 0; }
  brancherFenetre(p, vue) {
    const f = $('.fenetre', p); let quand = 0;
    const ouvrir = e => { if (e) { e.preventDefault(); try { f.setPointerCapture(e.pointerId); } catch { /* rien */ } } f.classList.add('ouverte'); quand = Date.now(); clearTimeout(this.vu); this.vu = setTimeout(() => { if (f.classList.contains('ouverte')) vue(); }, 700); };
    const fermer = () => { f.classList.remove('ouverte'); if (quand && Date.now() - quand > 450) vue(); };
    f.onpointerdown = ouvrir; f.onpointerup = fermer; f.onpointercancel = fermer; f.onlostpointercapture = fermer; f.oncontextmenu = e => e.preventDefault();
    f.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); ouvrir(); } }; f.onkeyup = fermer; f.onblur = fermer;
  }

  // ---------- Le tour dans le noir ----------
  // Le narrateur dit un prénom. Celui qui reçoit le téléphone garde le doigt sur la lune : son temps commence.
  s_passe(s, jeton) {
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
      if (x !== c.s) { c.s = x; if (x <= 3 && x > 0) this.son.effet('tic', 0.7); }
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
    const p = this.page(`<p class="note"><b>${soir ? 'C’est vu.' : 'C’est noté.'}</b> Garde le téléphone jusqu’${s.vers === null ? 'au signal du narrateur' : 'au prénom suivant'}.</p>${this.fenetre(this.lien.fiche(s.main), s.main)}<p class="doux">Garde le doigt sur les volets pour relire ta carte.</p>${this.peutRevenir() >= 0 ? '<div class="bas"><button class="b s" data-r>Je me suis trompé</button></div>' : ''}`, 'tour attente', s);
    this.brancherFenetre(p, () => {});
    const r = $('[data-r]', p); if (r) r.onclick = () => { if (jeton === this.jeton) this.revenir(); };
  }

  // Quelqu'un choisit un ou plusieurs joueurs
  s_cible(s, jeton, ouvert) {
    if (s.secret && s.p !== undefined && !ouvert) {   // en plein jour, les noms ne s'affichent que dans la bonne main
      ciel('jour', 'cachee');
      const g = this.page(`<div class="voit"><p>Passe le téléphone à</p><h2 class="geant">${esc(this.nom(s.p))}</h2><p class="doux">À l’abri des regards.</p></div><div class="bas"><button class="b" data-moi>C’est moi</button></div>`, '', s);
      $('[data-moi]', g).onclick = () => { this.son.taire(); this.legende(''); this.s_cible({ ...s, dit: null }, jeton, true); };
      return this.dire(s.dit, jeton);
    }
    const nuit = s.moment === 'nuit'; ciel(nuit ? 'nuit' : 'jour', nuit ? 'cachee' : 'coin');
    const table = this.lien.table(); let choisis = [];
    const sous = {}; if (!nuit) for (const p of table) if (p.capitaine) sous[p.i] = 'capitaine';
    for (const [, l] of s.propositions || []) for (const i of l) { const q = s.propositions.filter(x => x[1].includes(i)).length; sous[i] = q > 1 ? `${q} loups l’ont choisi` : '1 loup l’a choisi'; }
    const p = this.page(`<div class="qui">${s.role ? med(s.role) : ''}<h2>${esc(s.titre)}</h2></div><p>${esc(s.txt)}</p>${s.meute && s.meute.length > 1 ? this.meute(s) : ''}${this.noms(s.de, { sous, bloques: s.bloque ? [s.bloque] : [] })}<div class="bas ${s.sans ? 'deux' : ''}">${s.sans ? `<button class="b s" data-sans>${esc(s.sans)}</button>` : ''}<button class="b" data-ok disabled>${esc(s.ok || 'Valider')}</button></div>`, 'acte', s);
    const ok = $('[data-ok]', p);
    const maj = () => {
      this.touches = s.auto && choisis.length >= Math.max(1, s.min) && choisis.length <= s.max ? choisis.slice() : null;
      $$('.nom', p).forEach(b => { const i = +b.dataset.i; b.setAttribute('aria-pressed', choisis.includes(i)); b.classList.toggle('voisin', !!(s.voisins && choisis.length && this.voisins(choisis[0], table).includes(i))); });
      ok.disabled = choisis.length < Math.max(1, s.min) || choisis.length > s.max;
      if (s.max > 1) ok.textContent = `${s.ok}${choisis.length ? ` (${choisis.length})` : ''}`;
    };
    p.onclick = e => {
      const b = e.target.closest('.nom'); if (!b || b.disabled) return; const i = +b.dataset.i;
      if (choisis.includes(i)) choisis = choisis.filter(x => x !== i); else choisis = s.max === 1 ? [i] : [...choisis, i].slice(-s.max);
      maj();
    };
    ok.onclick = async () => { const r = choisis.slice(); p.onclick = null; p.inert = true; if (s.son) { this.son.taire(); this.son.effet(s.son); if (!(await this.attendre(1300, jeton))) return; } this.repondre(r, jeton); };
    if (s.sans) $('[data-sans]', p).onclick = () => this.repondre([], jeton);
    this.appeler(s, jeton);
  }
  // Les loups ne se réveillent pas ensemble : chacun lit ici qui chasse avec lui, et ce que les autres ont proposé.
  meute(s) {
    const autres = s.meute.filter(i => i !== s.moi), dit = new Map(s.propositions || []);
    if (s.moi === undefined) return `<p class="doux">Votre meute : ${esc(s.meute.map(i => this.nom(i)).join(', '))}</p>`;
    return `<ul class="meute">${autres.map(i => `<li>${PATTE}<b>${esc(this.nom(i))}</b> <span>${dit.has(i) ? 'veut ' + esc(dit.get(i).map(x => this.nom(x)).join(' et ')) : 'n’a pas encore choisi'}</span></li>`).join('')}</ul>`;
  }
  voisins(i, table) { const n = table.length, v = pas => { for (let k = 1; k < n; k++) { const p = table[(((i + pas * k) % n) + n) % n]; if (p.vivant && p.i !== i) return p.i; } return -1; }; return [v(-1), v(1)]; }

  s_choix(s, jeton) {
    ciel({ nuit: 'nuit', soir: 'crepuscule' }[s.moment] || 'jour', s.moment === 'jour' ? 'coin' : 'cachee');   // jamais un écran plus clair que les autres
    const p = this.page(`<div class="qui">${s.role ? med(s.role) : ''}<h2>${esc(s.titre)}</h2></div><p>${esc(s.txt)}</p>${s.cartes ? `<div class="deuxcartes">${s.cartes.map(c => `<div>${med(c)}<b>${esc(ROLES[c].nom)}</b></div>`).join('')}</div>` : ''}<div class="bas choix">${s.choix.map((c, i) => `<button class="b ${s.cartes || s.choix.length > 2 || i === s.choix.length - 1 && c.v !== 'non' && c.v !== 'aucun' ? '' : 's'} ${c.v === 'non' || c.v === 'aucun' ? 's' : ''}" data-v="${esc(c.v)}">${esc(c.l)}${c.s ? `<small>${esc(c.s)}</small>` : ''}</button>`).join('')}</div>`, 'acte', s);
    p.onclick = e => { const b = e.target.closest('[data-v]'); if (b) this.repondre(b.dataset.v, jeton); };
    this.appeler(s, jeton);
  }
  s_info(s, jeton) {
    ciel({ nuit: 'nuit', soir: 'crepuscule' }[s.moment] || 'jour', 'cachee');
    const p = this.page(`<div class="voit">${s.voit ? med(s.voit) : s.role ? med(s.role) : ''}<h2>${esc(s.titre)}</h2>${s.liste ? `<ul>${s.liste.map(i => `<li>${esc(this.nom(i))}</li>`).join('')}</ul>` : ''}<p>${esc(s.txt)}</p></div><div class="bas"><button class="b" data-ok>C’est compris</button></div>`, '', s);
    $('[data-ok]', p).onclick = () => this.repondre(1, jeton);
    this.appeler(s, jeton);
  }

  // Le narrateur appelle quelqu'un qui n'est plus là, ou parle à un nom de nuit : personne ne touche l'écran
  async s_leurre(s, jeton) {
    ciel('nuit', 'centre'); this.page('', 'noir', s);
    if (s.role && APPELS[s.role]) { this.son.effet(APPELS[s.role], 0.55); if (!(await this.attendre(900, jeton))) return; }
    if (!(await this.dire(s.dit, jeton))) return;
    const vrai = this.durees.length ? this.durees.reduce((a, b) => a + b, 0) / this.durees.length : 9000;   // aussi long qu'un vrai appel de cette table
    const ms = s.ms ?? Math.max(5000, Math.min(24000, vrai)) * (0.75 + Math.random() * 0.5);
    if (await this.attendre(ms, jeton)) this.repondre(1, jeton);
  }
  async s_dodo(s, jeton) {
    if (this.debutAppel) { this.durees = [...this.durees, Date.now() - this.debutAppel].slice(-8); this.debutAppel = 0; }
    ciel('nuit', 'centre');
    const p = this.page(`${this.peutRevenir() >= 0 ? '<button class="b t" data-r style="color:var(--doux)">Je me suis trompé</button>' : ''}`, 'noir', s);
    const b = $('[data-r]', p); if (b) b.onclick = () => this.revenir();
    if (!(await this.dire(s.dit, jeton))) return;
    if (await this.attendre(this.rythme.dodo, jeton)) this.repondre(1, jeton);
  }

  // Une mort est annoncée, puis la carte se retourne
  s_mort(s, jeton) {
    ciel('sang', 'cachee');
    const texte = s.role ? nomRole(s.role) : s.camp ? (s.camp === 'loups' ? 'C’était un loup-garou' : 'Ce n’était pas un loup-garou') : 'Sa carte reste secrète';
    const p = this.page(`<h2>${esc(this.nom(s.p))}</h2><div class="carte">${s.role ? med(s.role) : s.camp ? med(s.camp === 'loups' ? 'loup' : 'villageois') : ''}<b>${esc(texte)}</b></div>`, 'mortel', s);
    const c = $('.carte', p), n = s.dit.findIndex(d => d && d.n === s.p);
    let k = -1;
    try { if (navigator.vibrate) navigator.vibrate(120); } catch { /* rien */ }
    this.raconter(s, jeton, { fx: s.cause === 'balle' ? null : 'mort', avant: 900, apres: 1500 + this.rythme.apres, surMot: () => { k++; if (k > n) c.classList.add('vue'); } }).then(() => {});
  }

  // Débat chronométré : la lune décroît avec le temps
  async s_debat(s, jeton) {
    ciel('jour', 'centre');
    const total = s.secs; let reste = s.reste ?? total, marche = true; const dit = new Set();
    const p = this.page(`<div class="temps" ${total ? '' : 'hidden'} aria-hidden="true">${this.duree(reste)}</div><div class="vivants">${this.vivants()}</div><div class="bas"><button class="b" data-vote>Passer au vote</button><div class="deux">${total ? '<button class="b s fin" data-stop>Arrêter le temps</button><button class="b s fin" data-plus>Ajouter 30 s</button>' : ''}</div>${s.barbier ? `<button class="b t fin" data-barbier>${ic('rasoir')} Le Barbier agit</button>` : ''}</div>`, 'cadran', s);
    const aff = $('.temps', p), ombre = $('#ombre');
    const dessiner = () => { aff.textContent = this.duree(reste); if (total) ombre.setAttribute('d', ombreLune(Math.max(0, Math.min(1, reste / total)))); };
    const partir = x => { clearInterval(this.horloge); this.repondre(x, jeton); };
    $('[data-vote]', p).onclick = () => partir(1);
    if (s.barbier) $('[data-barbier]', p).onclick = () => partir(total ? `barbier:${reste}` : 'barbier');
    if (total) {
      $('[data-stop]', p).onclick = e => { marche = !marche; e.target.textContent = marche ? 'Arrêter le temps' : 'Reprendre le temps'; };
      $('[data-plus]', p).onclick = () => { reste += 30; for (const x of [60, 30, 10]) if (reste > x) dit.delete(x); dessiner(); };
    }
    dessiner();
    if (s.dit && !(await this.dire(s.dit, jeton))) return;
    if (!total) return;
    this.horloge = setInterval(() => {
      if (jeton !== this.jeton) return clearInterval(this.horloge);
      if (!marche || this.enPause) return;
      reste--; dessiner();
      const annonce = (x, l) => { if (reste === x && !dit.has(x)) { dit.add(x); this.dire([l], jeton); } };
      if (total >= 180) annonce(Math.round(total / 2), 'moitie');
      if (total > 60) annonce(60, 'r60');
      if (total > 30) annonce(30, 'r30');
      annonce(10, 'r10');
      if (reste <= 5 && reste > 0) this.son.effet('tic');
      if (reste <= 0) { clearInterval(this.horloge); this.son.effet('gong'); (async () => { if (await this.attendre(700, jeton) && await this.dire(['debat_fin'], jeton) && await this.attendre(500, jeton)) this.repondre(1, jeton); })(); }
    }, 1000);
  }
  duree(s) { return `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`; }
  vivants() {
    const t = this.lien.table(), un = p => `<span class="${p.vivant ? '' : 'mort'}">${esc(p.nom)}${p.capitaine ? ' ' + ic('medaille') : ''}${p.vivant && p.gestes ? ' ' + ic('geste') : ''}</span>`;
    if (!t[0].cote) return t.map(un).join('');
    return ['gauche', 'droite'].map(c => `<div style="flex-basis:100%"><span class="doux">Rive ${c}</span></div>${t.filter(p => p.cote === c).map(un).join('')}`).join('');
  }
  async s_parole(s, jeton) {
    ciel('jour', 'centre'); let reste = s.secs;
    const p = this.page(`<div class="temps" style="font-size:clamp(3rem,15vw,4.4rem);line-height:1">${esc(this.nom(s.p))}</div><p>À toi la parole.</p><div class="bas"><button class="b" data-ok>Suivant</button></div>`, 'cadran', s);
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
    const p = this.page(`<h2 style="font-size:2.9rem">Qui est condamné ?</h2>${this.noms(s.de, { sous })}<div class="bas"><div class="deux"><button class="b s" data-v="egalite">Égalité</button><button class="b s" data-v="personne">Personne</button></div><button class="b" data-ok disabled>Condamner</button></div>`, 'acte', s);
    const ok = $('[data-ok]', p);
    p.onclick = e => {
      const v = e.target.closest('[data-v]'); if (v) return this.repondre(v.dataset.v, jeton);
      const b = e.target.closest('.nom'); if (!b) return; choisi = choisi === +b.dataset.i ? null : +b.dataset.i;
      $$('.nom', p).forEach(x => x.setAttribute('aria-pressed', +x.dataset.i === choisi)); ok.disabled = choisi === null; ok.textContent = choisi === null ? 'Condamner' : `Condamner ${this.nom(choisi)}`;
    };
    ok.onclick = () => this.repondre([choisi], jeton);
    this.dire(s.dit, jeton);
  }
  s_bulletin(s, jeton) {
    ciel('jour', 'cachee');
    let p = this.page(`<div class="voit"><p>Passe le téléphone à</p><h2 class="geant">${esc(this.nom(s.p))}</h2>${s.double ? '<p class="doux">Capitaine : sa voix compte double.</p>' : ''}</div><div class="bas"><button class="b" data-moi>C’est moi, je vote</button></div>`, '', s);
    $('[data-moi]', p).onclick = () => {
      let choisi = null; this.son.taire(); this.legende('');
      p = this.page(`<h2 style="font-size:2.7rem">${esc(this.nom(s.p))}, ton vote</h2>${this.noms(s.de)}<div class="bas deux"><button class="b s" data-blanc>Voter blanc</button><button class="b" data-ok disabled>Voter</button></div>`, 'acte', s);
      const ok = $('[data-ok]', p);
      p.onclick = e => { const b = e.target.closest('.nom'); if (!b) return; choisi = choisi === +b.dataset.i ? null : +b.dataset.i; $$('.nom', p).forEach(x => x.setAttribute('aria-pressed', +x.dataset.i === choisi)); ok.disabled = choisi === null; };
      ok.onclick = () => this.repondre([choisi], jeton); $('[data-blanc]', p).onclick = () => this.repondre([], jeton);
    };
    this.dire(s.dit, jeton);
  }
  s_scores(s, jeton) {
    ciel('jour', 'coin');
    const l = Object.entries(s.urne).map(([i, v]) => [+i, v]).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...l.map(x => x[1]));
    const p = this.page(`<h2 style="font-size:2.9rem">Dépouillement</h2><div class="barres">${l.map(([i, v], k) => `<div><span>${esc(this.nom(i))}</span><i style="width:${(v / max) * 100}%;animation-delay:${k * 90}ms"></i><b>${v}</b></div>`).join('') || '<p>Que des bulletins blancs.</p>'}</div>${Object.keys(s.marques || {}).length ? '<p class="doux">Les voix du Corbeau sont comprises.</p>' : ''}<button class="b t passer" data-ok>Continuer</button>`, 'acte', s);
    $('[data-ok]', p).onclick = () => this.repondre(1, jeton);
    this.raconter(s, jeton, { apres: 2600 + this.rythme.apres });
  }

  // Fin de partie
  async s_fin(s, jeton) {
    const T = { village: 'Le village gagne', loups: 'Les loups gagnent', amoureux: 'Les amoureux gagnent', solitaire: 'Le Loup solitaire gagne', flute: 'Le Joueur de flûte gagne', assassin: 'L’Assassin gagne', sectaire: 'Le Sectaire gagne', ange: 'L’Ange gagne', aucun: 'Personne n’a survécu' };
    ciel(s.gagnant === 'village' ? 'aube' : s.gagnant === 'loups' || s.gagnant === 'aucun' ? 'sang' : 'crepuscule', 'coin'); oublier('partie'); this.fini = true;
    this.app.noterPartie(s, this.cfg);
    const jours = []; for (const e of s.journal) { const c = `${e.n}${e.m}`; if (!jours.length || jours[jours.length - 1].c !== c) jours.push({ c, t: e.m === 'soir' ? 'Avant la nuit' : e.m === 'nuit' ? `Nuit ${e.n}` : `Jour ${e.n}`, l: [] }); jours[jours.length - 1].l.push(e.x); }
    const g = new Set(s.vainqueurs), detail = p => [p.role !== p.carte ? `carte de départ : ${ROLES[p.carte].nom}` : '', p.infecte ? 'contaminé' : p.loup && !ROLES[p.role].loup ? 'passé chez les loups' : '', p.amour !== null ? `amoureux de ${s.joueurs[p.amour].nom}` : '', p.contrat ? 'contrat rempli' : '', p.vivant ? 'en vie' : p.fin ? (['vote', 'bouc'].includes(p.fin.cause) ? `condamné le jour ${p.fin.n}` : NOCTURNES.includes(p.fin.cause) ? `mort la nuit ${p.fin.n}` : `mort le jour ${p.fin.n}`) : ''].filter(Boolean).join(', ');
    const nez = s.joueurs.filter(j => j.flair && j.flair[0]).sort((a, b) => b.flair[0] / b.flair[1] - a.flair[0] / a.flair[1] || b.flair[0] - a.flair[0])[0];
    const p = this.page(`<h2>${T[s.gagnant]}</h2>${s.vainqueurs.length ? `<p class="gagnants">${esc(s.vainqueurs.map(i => s.joueurs[i].nom).join(', '))}</p>` : ''}${nez ? `<p>Meilleur flair : <b>${esc(nez.nom)}</b>, ${nez.flair[0]} ${nez.flair[0] > 1 ? 'soupçons justes' : 'soupçon juste'} sur ${nez.flair[1]}.</p>` : ''}<ul>${s.joueurs.slice().sort((a, b) => g.has(b.i) - g.has(a.i)).map(j => `<li class="j ${g.has(j.i) ? 'g' : ''}">${med(j.role)}<div><b>${esc(j.nom)}</b>, ${esc(nomRole(j.role, false))}<br><small>${esc(detail(j))}</small></div></li>`).join('')}</ul><details><summary>Lire le récit de la partie</summary><div class="recit">${jours.map(x => `<h3>${x.t}</h3>${x.l.map(l => `<p>${esc(l)}</p>`).join('')}`).join('')}</div></details><div class="bas"><button class="b" data-encore>Rejouer avec les mêmes</button><div class="deux"><button class="b s fin" data-cartes>Changer les cartes</button><button class="b s fin" data-accueil>Accueil</button></div></div>`, 'fin', s);
    $('[data-a="pause"]', this.vue).hidden = true;
    $('[data-encore]', p).onclick = () => { this.quitter(); this.app.demarrer(this.cfg.noms, this.cfg.compo); };
    $('[data-cartes]', p).onclick = () => { this.quitter(); this.app.aller('cartes'); };
    $('[data-accueil]', p).onclick = () => { this.quitter(); this.app.aller('accueil'); };
    this.son.ambiance(null); this.son.effet(s.gagnant === 'village' || s.gagnant === 'amoureux' ? 'victoire_village' : s.gagnant === 'loups' || s.gagnant === 'aucun' ? 'victoire_loups' : 'victoire_solo');
    if (await this.attendre(2600, jeton)) this.dire(s.dit, jeton);
  }

  // ---------- Pause ----------
  pause(auto) {
    if (this.fini || (feuilleOuverte() && this.enPause)) return;
    if (this.lacherLune) this.lacherLune();
    this.enPause = true; this.son.suspendre(); clearTimeout(this.vu);
    const s = this.etape.value, jour = s.moment === 'jour', i = jour ? this.peutRevenir() : -1;
    feuille(`<h2>${auto ? 'La partie t’attend' : 'Pause'}</h2><button class="b" data-x="reprendre">Reprendre</button><button class="b s" data-x="repeter">Répéter la dernière phrase</button>${jour ? '<button class="b s" data-x="carte">Relire ma carte en secret</button>' : ''}${i >= 0 ? '<button class="b s" data-x="revenir">Corriger le dernier choix</button>' : ''}
      <label class="reglage"><b>Voix</b><input type="range" min="0" max="1.6" step=".05" value="${this.r.volVoix}" data-vol="volVoix"></label><label class="reglage"><b>Ambiance</b><input type="range" min="0" max="2" step=".05" value="${this.r.volAmb}" data-vol="volAmb"></label>
      <button class="b t" data-x="quitter">Quitter la partie</button>`, {
      fermer: () => this.reprendre(),
      brancher: f => {
        f.oninput = e => { const v = e.target.dataset.vol; if (v) this.app.regler(v, +e.target.value); };
        f.onclick = async e => {
          const x = e.target.closest('[data-x]'); if (!x) return; const a = x.dataset.x;
          if (a === 'reprendre') return fermerFeuille();
          if (a === 'repeter') { fermerFeuille(true); await this.reprendre(); return this.redire(); }
          if (a === 'carte') return this.relire();
          if (a === 'revenir') { fermerFeuille(true); await this.reprendre(); return this.revenir(); }
          if (a === 'quitter') { if (await demander('Quitter la partie ?', 'Elle reste enregistrée : tu pourras la reprendre depuis l’accueil.', 'Quitter', 'Continuer à jouer')) { this.enPause = false; await this.son.reprendre(); this.quitter(); this.app.aller('accueil'); } else this.pause(); }
        };
      },
    });
  }
  async reprendre() { this.enPause = false; await this.son.ouvrir(); this.veiller(); }
  redire() {
    const s = this.etape.value;
    if (['voix', 'mort', 'leurre', 'dodo', 'scores', 'passe'].includes(s.k)) return this.montrer();
    const d = this.dernierDit; if (d) this.dire(d, this.jeton);   // débat, vote, choix : on répète sans toucher au temps
  }
  relire() {
    const v = this.lien.table().filter(p => p.vivant);
    feuille(`<h2>Relire ma carte</h2><p class="grand">Prends le téléphone à l’abri des regards, puis touche ton nom.</p><div class="noms">${v.map(p => `<button class="nom" data-i="${p.i}">${esc(p.nom)}</button>`).join('')}</div><button class="b s" data-non>Retour</button>`, {
      fermer: () => this.reprendre(),
      brancher: f => {
        f.onclick = e => {
          if (e.target.closest('[data-non]')) return fermerFeuille();
          const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i;
          const g = feuille(`<div class="tour" style="display:grid;justify-items:center"><h2>${esc(this.nom(i))}</h2>${this.fenetre(this.lien.fiche(i), i)}<p class="doux">Garde le doigt sur les volets pour les ouvrir.</p></div><button class="b" data-fini>C’est vu</button>`, { fermer: () => this.reprendre() });
          this.brancherFenetre(g, () => {}); $('[data-fini]', g).onclick = () => fermerFeuille();
        };
      },
    });
  }
}

export function partieEnCours() { const p = lire('partie', null); return p && p.v === VERSION_MOTEUR && p.cfg && p.cfg.noms ? p : null; }
