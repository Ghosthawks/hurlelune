// Menus, préparation de la partie, réglages et palmarès.
import { melange, melanges, memesCartes, nbLoups } from './melanges.js';
import { ROLES, ORDRE, FAMILLES, STYLES, composer, verifier, equilibre, cartesNecessaires, totalCartes, texteDe, yeuxOuverts, nomRole, MIN, MAX } from './roles.js';
import { LIGNES, REGLES, ABREGE } from './lignes.js';
import { OPTIONS } from './moteur.js';
import { CONTES } from './contes.js';
import { monter, battre, arrivee, fermer, ouvrir, lettres, entendre, prechargerNuit, oublierTitre } from './gravure.js';
import { carte, lunes, titreCarte, chargerCartes } from './carte.js';
import { grandsVolets, volets, plonger, arriver } from './ouverture.js';
import { ombreLune } from './decor.js';
import { CARTES, RARETES } from './cartes.js';
import { adresses as imagesDesCartes } from './holo.js';
import { Son, NARRATEURS, ECHOS, TONS, AMBIANCES, FONDS, cleNom } from './son.js';
import { Jeu, partieEnCours } from './jeu.js';
import { cielDeFin, corpsDeFin, garderPartie, heure, lignesDeScores, lignesDesParties, oublierParties, partieGardee } from './fin.js';
import { BADGES, meilleurFlair, statistiques } from './badges.js';
import { album, CATEGORIES, COLLECTION, compter, medaille, nomBadge, ranger, total } from './collection.js';
import { Salon, Invite, JeuHote, JeuInvite, inviteEnCours, ancienInvite, demanderPrenoms } from './chacun.js';
import { habitues, garderHabitues, retenirPrenoms, prets, lireListe } from './prenoms.js';
import { PEUT_VIBRER, PEUT_NOTIFIER, VIBRATIONS, vibrer, notifsPermises, demanderNotifs, effacerNotifs } from './alertes.js';
import { NOMS_IA } from './cerveau.js';
import { DEFIS } from './defis.js';
import { FETES, feteDuJour, decorer, animer, eteindre, guetterMinuit, avantMinuit } from './fetes.js';
import { lireCode } from './reseau.js';
import { demo } from './demo.js';
import { chasser, tableauDeChasse } from './attente.js';
import { installee, aProposer, enUnBouton, demanderInstallation, vientDInstaller, suivre, etapes, listeEtapes, retenirSalle, salleRetenue, IOS } from './installer.js';
import { PEUT_SCANNER, scanner } from './scanner.js';
import { dessinerQR } from './qr.js';
import { lire, ecrire, oublier, ADRESSE } from './stockage.js';
import { $, $$, esc, ic, med, ciel, gel, geler, mini, avis, feuille, fermerFeuille, feuilleOuverte, demander, soigner, typo, papier } from './outils.js';

// Ce que raconte le narrateur : du strict minimum à tout, à chaque fois.
const PAROLES = {
  directes: ['Direct', 'Le strict minimum, sans aucune explication. Pour une table qui connaît le jeu.'], courtes: ['Normal', 'Il explique chaque chose une fois, pour toujours. Ensuite, il va droit au but.'],
  conteur: ['Conteur', 'Il soigne l’ambiance à chaque phrase, sans répéter les explications.'], completes: ['Bavard', 'Il dit tout, à chaque partie : l’ambiance et les explications.'],
};
const REGLAGES = { voix: 'homme', echo: 'non', ton: 'normal', ambiance: 'hasard', rythme: 'normal', volVoix: 1, volAmb: 0.8, sousTitres: true, delai: 20, sonPartout: true, lecteur: 'voix', fantomes: true, vibration: 'forte', notifs: false, theme: 'jeu', calme: false, musique: true, ...OPTIONS, fete: 'auto' };
// La page elle-même vient peut-être de la mémoire d'une autre version : on ajoute ce qui lui manque.
for (const [id, t] of [['lien', 'p'], ['souffleur', 'div'], ['bulle', 'div'], ['couche', 'div']]) if (!$('#' + id)) { const e = document.createElement(t); e.id = id; e.hidden = id === 'souffleur' || id === 'bulle'; document.body.append(e); }
const vue = $('#vue');

const MOINS = matchMedia('(prefers-reduced-motion: reduce)');
// Un réglage gardé par une version plus ancienne peut nommer une voix ou une ambiance qui n'existe plus : on revient alors à celle d'origine.
function reglagesGardes() {
  const g = lire('reglages', {}), r = { ...REGLAGES }; for (const k of Object.keys(REGLAGES)) if (g && typeof g[k] === typeof REGLAGES[k]) r[k] = g[k];
  if (!NARRATEURS[r.voix]) r.voix = REGLAGES.voix; if (!(r.echo in ECHOS)) r.echo = 'non'; if (!(r.ton in TONS)) r.ton = 'normal'; if (!PAROLES[r.consignes]) r.consignes = 'courtes'; if (!AMBIANCES[r.ambiance]) r.ambiance = REGLAGES.ambiance; r.calme = lire('calme', MOINS.matches); return r;   // sans choix de sa part, on suit le réglage du téléphone
}
// La V3 suit les retours de la première grande soirée : chaque rôle est appelé, le narrateur va droit au but, le téléphone vibre fort. Une seule fois : ensuite, chacun garde ses choix.
if (!lire('v3', false)) {
  const g = lire('reglages', null); if (g) ecrire('reglages', { ...g, nuit: 'appels', eveil: 'appels', contes: false, consignes: 'courtes', ...(g.vibration === 'aucune' ? {} : { vibration: 'forte' }) });
  if (lire('palmares', []).length) ecrire('appris', [...new Set(Object.values(ABREGE).map(a => a.sujet))].filter(s => s !== 'appele1' && !/_on1$|^defi_/.test(s)));   // cette table a déjà entendu le tuto : il ne reste que les nouveautés
  ecrire('v3', true);
}
const app = {
  son: new Son(), jeu: null, ou: null, gel, pile: ['accueil'], essai: 0, salon: null, invite: null, codeLu: null, dessinerQR, nomRole,
  reglages: reglagesGardes(),
  mj: lire('mj', false),   // un maître du jeu mène la partie avec ce seul téléphone
  ia: lire('ia', []), joueurs: lire('joueurs', []).slice(0, MAX), compo: lire('compo', null), style: lire('style', 'classique'),
  melange: lire('melange', ''),   // le dernier mélange tout prêt choisi, même si on a changé des cartes depuis

  regler(cle, v) {
    this.reglages[cle] = v; ecrire('reglages', this.reglages);
    if (cle === 'volVoix') this.son.volumes.voix = v; if (cle === 'volAmb') { this.son.volumes.amb = v; this.son.volumes.fx = Math.min(1.2, v * 1.15); }
    if (cle === 'musique') this.son.ouvrir().then(() => this.musique()); if (cle === 'theme') this.habiller(); if (cle === 'calme') { ecrire('calme', v); document.documentElement.classList.toggle('calme', v); } if (cle === 'fete') { this.decorer(); animer(this.fete(), 5); if (this.salon) this.salon.diffuser(); } if (cle === 'voix') this.son.choisir(v); else if (cle === 'echo' || cle === 'ton') this.son.timbre(this.reglages.echo, this.reglages.ton); else this.son.regler();
  },
  // « Comme le jeu » : menus et nuits sombres, journées claires. La nuit reste toujours noire, pour que personne ne soit éclairé.
  // Les couleurs changent d'un coup : une transition laisserait un instant du texte sombre sur un fond sombre.
  habiller() { const h = document.documentElement; h.classList.add('sans-transition'); document.body.dataset.theme = this.reglages.theme; h.classList.toggle('calme', this.reglages.calme); papier(); void document.body.offsetHeight; requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove('sans-transition'))); peindreBarre(); },
  // La fête du soir. Chez un joueur invité, c'est l'hôte qui choisit.
  fete() { const f = this.invite && this.feteHote !== undefined ? this.feteHote : this.reglages.fete; return f === 'auto' ? feteDuJour() : FETES[f] ? f : null; },
  decorer() { decorer(this.fete()); peindreBarre(); },
  // Ce qui ne concerne que ce téléphone. Ces réglages s'ouvrent aussi pendant une partie.
  reglagesTel() { return `<details class="plus"><summary>Réglages de ce téléphone</summary>${telephone()}</details>`; },
  toucherReglage(e) {
    const c = e.target.closest('[data-cle]'), b = e.target.closest('[data-bascule]'); if (!c && !b) return false;
    if (b) { if (b.dataset.bascule === 'notifs') this.basculerNotifs(b); else basculer(b); return true; }
    this.regler(c.dataset.cle, JSON.parse(c.dataset.val)); $$('[data-cle]', c.parentNode).forEach(x => x.setAttribute('aria-checked', x === c)); if (c.dataset.cle === 'vibration') this.son.ouvrir().then(() => vibrer(this, 'tour')); return true;
  },
  async basculerNotifs(b) {
    const oui = !this.reglages.notifs; if (oui && !(await demanderNotifs())) { avis('Ton navigateur bloque les notifications. Autorise-les dans ses réglages, puis réessaie.', 5000); this.regler('notifs', false); } else this.regler('notifs', oui);
    if (b) b.setAttribute('aria-checked', this.reglages.notifs); return this.reglages.notifs;
  },
  // La bulle en haut à droite : elle ne se montre qu'une seule fois.
  proposerNotifs() {
    if (!PEUT_NOTIFIER || this.reglages.notifs || Notification.permission === 'denied' || lire('bulle', 0)) return; ecrire('bulle', Date.now());
    const u = $('#bulle'); u.innerHTML = '<p><b>Être prévenu quand c’est à toi ?</b> Même si ton téléphone est verrouillé.</p><div><button class="b fin" data-oui>Oui</button><button class="b s fin" data-non>Non merci</button></div>';
    const fermer = this.fermerBulle = () => { this.fermerBulle = null; u.classList.remove('vu'); setTimeout(() => { u.hidden = true; u.innerHTML = ''; }, 300); }; u.hidden = false; setTimeout(() => u.classList.add('vu'), 60);
    u.onclick = async e => { if (e.target.closest('[data-non]')) { fermer(); avis('Tu peux changer d’avis dans les réglages.'); } else if (e.target.closest('[data-oui]')) { fermer(); if (await this.basculerNotifs()) avis('C’est activé. Tu peux changer d’avis dans les réglages.', 3200); } };
  },
  garder() { if (!this.salon) { ecrire('joueurs', this.joueurs); this.ia = this.ia.filter(n => this.joueurs.includes(n)); ecrire('ia', this.ia); } ecrire('compo', this.compo); ecrire('style', this.style); ecrire('melange', this.melange); },
  accorder(force) {   // la composition suit le nombre de joueurs
    const n = this.joueurs.length; if (n < MIN) return; const avant = this.compo ? totalCartes(this.compo) - (this.compo.voleur ? 2 : 0) : n;
    // Un mélange tout prêt suit la table : le même, avec les cartes prévues pour ce nombre de joueurs. S'il n'existe pas à cette taille, ses cartes restent et des villageois complètent.
    const suite = avant !== n && this.melange && memesCartes(this.compo, (melange(avant, this.melange) || {}).compo) && melange(n, this.melange); if (suite) { this.compo = { ...suite.compo }; return this.garder(); }
    const change = this.compo && totalCartes(this.compo) !== cartesNecessaires(this.compo, n);
    if (force || !this.compo || (change && this.style !== 'perso')) this.compo = composer(n, this.style === 'perso' ? 'classique' : this.style);
    else if (verifier(this.compo, n).length) { this.completer(); if (verifier(this.compo, n).length) { if (this.style === 'perso') { this.style = 'classique'; this.melange = ''; } this.compo = composer(n, this.style); } }
    this.garder();
  },
  completer() { const { villageois, ...c } = this.compo, m = cartesNecessaires(c, this.joueurs.length) - totalCartes(c); this.compo = m > 0 ? { ...c, villageois: m } : c; },

  // L'historique du téléphone suit la pile des écrans : revenir à l'accueil ne laisse rien derrière soi.
  empiler(ou) { const n = this.pile.push(ou) - 1; history.pushState({ ou, n }, ''); },
  aller(ou, retour) {
    const avantOu = this.ou, recule = retour && avantOu && avantOu !== 'accueil' && avantOu !== 'jeu';
    const k = this.pile.lastIndexOf(ou);
    if (!retour && k >= 0 && k < this.pile.length - 1) return history.go(k - this.pile.length + 1);
    if (this.invite && !this.jeu && ou !== 'rejoindre') { this.invite.partir(); this.inviteFini(); }
    if (this.fermerBulle) this.fermerBulle(); this.essai++; this.ou = ou; this.son.taire(); fermerFeuille(true); $('#legende').textContent = '';
    if (!retour) { if (this.pile[this.pile.length - 1] === 'jeu') { this.pile[this.pile.length - 1] = ou; history.replaceState({ ou, n: this.pile.length - 1 }, ''); } else this.empiler(ou); }
    ciel('crepuscule', ou === 'accueil' ? 'accueil' : 'coin'); window.scrollTo(0, 0); this.decorer(); if (ou === 'accueil') setTimeout(() => { if (this.ou === 'accueil') animer(this.fete(), 7, undefined, true); }, 500); else eteindre();
    this.etatLien(); geler(); vue.oninput = null; document.title = TITRES[ou] ? `${TITRES[ou]} · Hurlelune` : TITRE; VUES[ou](); $('#ombre').setAttribute('d', ombreLune(PHASES[ou] ?? 1)); if (ou !== 'accueil') arriver(recule); this.musique(); vue.focus({ preventScroll: true });
  },
  // La musique des menus : seulement quand personne d'autre n'est relié, et jamais quand l'écran est éteint.
  musique() { const s = this.son; if (!s.ctx || s.ctx.state !== 'running' || this.ou === 'jeu') return; const oui = this.reglages.musique && !s.coupe && !this.invite && !this.salon && !['rejoindre', 'salon'].includes(this.ou) && !document.hidden; s.ambiance(oui ? 'village' : null, 2.6); },
  entrerEnJeu() { if (this.fermerBulle) this.fermerBulle(); if (this.pile[this.pile.length - 1] !== 'jeu') this.empiler('jeu'); this.ou = 'jeu'; document.title = 'La partie · Hurlelune'; },
  // Les contes que cette table n'a pas encore entendus passent en premier.
  contes() {
    const f = this.fete(), lus = lire('contes', []), t = CONTES.map((_, i) => i).filter(i => !CONTES[i].fete || CONTES[i].fete === f).sort(() => Math.random() - 0.5);
    return t.sort((a, b) => !!CONTES[b].fete - !!CONTES[a].fete || lus.indexOf(a) - lus.indexOf(b));   // le conte de la fête ouvre la veillée
  },
  // Les mini-jeux pas encore joués passent en premier, un peu sur les écrans, un peu autour de la table.
  defis() {
    const vus = lire('defis', []), l = Object.keys(DEFIS).sort(() => Math.random() - 0.5).sort((a, b) => vus.indexOf(a) - vus.indexOf(b)), tel = l.filter(k => DEFIS[k].forme === 'tel'), table = l.filter(k => DEFIS[k].forme !== 'tel'), r = [];
    while (tel.length || table.length) r.push((table.length && (!tel.length || Math.random() < 0.45) ? table : tel).shift()); return r;
  },
  // La chasse de la salle d'attente, vue par l'hôte. Il peut jouer aussi.
  chasseBouge() {
    dispatchEvent(new Event('hurlelune-scores')); const z = $('[data-chasse-hote]', vue), s = this.salon; if (!z || !s) return; const l = s.chasseurs(); z.innerHTML = l.length ? `<div class="encart-chasse"><b>La chasse, en attendant</b>${tableauDeChasse(s.noms, l, s.hote && s.hote.nom)}${s.hote ? '<button class="b s fin" data-chasser>Jouer aussi</button>' : ''}</div>` : ''; soigner(z);
    const b = $('[data-chasser]', z); if (b) b.onclick = e => { e.stopPropagation(); this.son.ouvrir(); chasser({ son: (n, g) => this.son.effet(n, g, true), fini: r => { const h = s.hote; if (h) { h.chasse = Math.max(h.chasse ?? 0, r); ecrire('chasse', Math.max(lire('chasse', 0), r)); s.diffuser(); } this.chasseBouge(); }, classement: () => tableauDeChasse(s.noms, s.chasseurs(), s.hote && s.hote.nom) }); };
  },
  async demarrer(noms, compo, sur = this.neuve) {
    if (this.salon) {   // la table a pu changer depuis la dernière partie
      noms = this.salon.noms; this.joueurs = noms.slice(); if (!noms.every(Boolean)) { avis('Écris ton prénom avant de commencer.'); return this.aller('salon'); }
      if (noms.length < MIN) { avis(`Il faut au moins ${MIN} joueurs.`); return this.aller('salon'); } if (verifier(compo, noms.length).length) { this.accorder(); avis('Le nombre de joueurs a changé : vérifie les cartes.'); return this.aller('cartes'); }
    }
    if (partieEnCours() && !sur && !(await demander('Commencer une nouvelle partie ?', 'La partie en cours n’est pas finie. Elle sera perdue.', 'Nouvelle partie', 'Annuler', true))) return;
    const mj = this.salon ? !!this.salon.mj : this.mj, lu = mj && this.reglages.lecteur === 'mj';   // s'il raconte lui-même, pas de voix à charger
    const essai = ++this.essai, p = feuille('<h2>Le narrateur s’installe</h2><p class="grand">La première fois, le téléphone garde sa voix en mémoire. Ensuite, le jeu marche sans internet.</p><div class="charge"><i></i></div>', { verrou: true });
    await this.son.ouvrir(); this.appliquer();
    const ok = lu || await this.son.charger(this.reglages.voix, x => { const b = $('.charge i', p); if (b) b.style.width = `${Math.round(x * 100)}%`; }, noms, mj && !this.salon, this.fete());
    if (essai !== this.essai) return;   // on a changé d'avis pendant le chargement
    fermerFeuille(true);
    if (!ok) avis('Voix du narrateur indisponible : le téléphone lira les textes.', 4500);
    const opts = {}; for (const k of Object.keys(OPTIONS)) opts[k] = this.reglages[k]; if (this.salon) Object.assign(opts, { nuit: 'chacun', temps: this.reglages.delai, sorciere: 'voit', assis: !!this.salon.range, mj }); else Object.assign(opts, mj ? { nuit: 'appels', mj } : { mj }); opts.fete = this.fete() || ''; opts.contamines = this.reglages.contamines && seTrahit(compo).length > 0;
    retenirPrenoms(noms.filter((n, i) => !(this.salon ? this.salon.places[i].robot : this.ia.includes(n))));   // la prochaine fois, il suffira de les toucher
    const robots = noms.map((n, i) => i).filter(i => (this.salon ? this.salon.places[i].robot : this.ia.includes(noms[i]))); if (robots.length && opts.nuit === 'appels' && !mj) opts.nuit = 'tour';
    const cfg = { noms: noms.slice(), compo: { ...compo }, opts, graine: crypto.getRandomValues(new Uint32Array(1))[0], contes: this.contes(), defis: this.defis(), robots };
    chargerCartes(Object.keys(compo).filter(k => compo[k]), true); prechargerNuit();   // les cartes de la partie, prêtes avant qu'on les retourne
    await fermer(); if (essai !== this.essai) return ouvrir(true);
    this.jeu = this.salon ? new JeuHote(this, cfg, [], this.salon) : new Jeu(this, cfg);
    this.neuve = false; this.entrerEnJeu(); this.jeu.lancer(); ouvrir();
  },
  // Une autre partie, même si la précédente n'est pas finie. d : celle qu'on quitte. quitter : elle est encore à l'écran. annuler : on y retourne.
  nouvellePartie(d = this.derniere(), { quitter, annuler } = {}) {
    if (!d) return this.aller(this.salon ? 'salon' : 'mode'); const noms = d.salon && this.salon && this.salon.code === d.salon.code ? this.salon.noms : d.cfg.noms, n = noms.length, suite = async f => { fermerFeuille(true); if (quitter) await quitter(); f(); };
    feuille(`<h2>Nouvelle partie</h2><p class="grand">${esc(n > 4 ? `Avec ${noms.slice(0, 3).join(', ')} et ${n - 3} autres ?` : `Avec ${noms.slice(0, -1).join(', ')} et ${noms[n - 1]} ?`)}${quitter || partieEnCours() ? ' La partie en cours sera perdue.' : ''}</p><button class="b" data-n="memes">Rejouer avec les mêmes</button><button class="b s" data-n="table">Changer les joueurs ou les cartes</button>${quitter ? '' : '<button class="b s" data-n="mode">Changer de façon de jouer</button>'}<button class="b t" data-n="non">${quitter ? 'Continuer à jouer' : 'Annuler'}</button>`, {
      fermer: annuler, brancher: f => { f.onclick = e => {
        const b = e.target.closest('[data-n]'); if (!b) return; const x = b.dataset.n; if (x === 'non') return fermerFeuille();
        suite(() => { if (x !== 'mode') this.remettreLaTable(d); if (x === 'memes') return this.demarrer(d.cfg.noms, this.compo, true); this.neuve = true; this.aller(x === 'mode' ? 'mode' : d.salon ? 'salon' : 'joueurs'); });
      }; },
    });
  },
  // La dernière partie : celle qui est enregistrée, ou celle qui vient de finir. Si une salle est ouverte, seules ses parties comptent.
  derniere() { const p = partieEnCours(), s = this.salon; return !s || (p && p.salon && p.salon.code === s.code) ? p : s.finie ? { cfg: s.finie, salon: { code: s.code, places: s.places } } : null; },
  // Les mêmes joueurs et les mêmes cartes qu'à cette partie, prêts à rejouer.
  remettreLaTable({ cfg, salon }) {
    const mj = !!cfg.opts.mj; if (salon) { if (!this.salon || this.salon.code !== salon.code) this.retrouverSalle(salon, cfg.opts); this.joueurs = this.salon.noms; }
    else { this.fermerSalon(); this.mj = mj; ecrire('mj', mj); this.joueurs = cfg.noms.slice(); this.ia = (cfg.robots || []).map(i => cfg.noms[i]); }
    this.compo = { ...cfg.compo }; this.accorder();
  },
  async reprendrePartie() {
    const p = partieEnCours(); if (!p) return this.aller('accueil');
    const essai = ++this.essai, f = feuille('<h2>Le narrateur revient</h2><div class="charge"><i></i></div>', { verrou: true });
    const mj = !!p.cfg.opts.mj, lu = mj && this.reglages.lecteur === 'mj'; if (!p.salon) { this.mj = mj; ecrire('mj', mj); }
    await this.son.ouvrir(); this.appliquer(); if (!lu) await this.son.charger(this.reglages.voix, x => { const b = $('.charge i', f); if (b) b.style.width = `${Math.round(x * 100)}%`; }, p.cfg.noms, mj && !p.salon, p.cfg.opts.fete); if (essai !== this.essai) return; fermerFeuille(true);
    this.neuve = false; if (p.salon) this.retrouverSalle(p.salon, p.cfg.opts); else this.fermerSalon();
    try { this.jeu = p.salon ? new JeuHote(this, p.cfg, p.reponses, this.salon) : new Jeu(this, p.cfg, p.reponses); this.entrerEnJeu(); await this.jeu.lancer(); } catch (e) { console.error(e); oublier('partie'); avis('Cette partie ne peut plus être reprise. Lances-en une nouvelle.'); this.aller('accueil'); }
  },
  // ---------- Chacun son téléphone : côté hôte ----------
  ouvrirSalon() {
    if (this.salon) return this.salon; this.tableAvant = this.joueurs.slice(); const g = salleRecente(3600e3), s = this.salon = new Salon(this, g || { places: [{ id: 'hote', nom: lire('monNom', ''), hote: 1 }] }); if (g) s.range = g.range; this.joueurs = s.noms;
    s.ouvrir().catch(e => { console.error(e); avis('Ce navigateur ne sait pas relier les téléphones. Ouvre Hurlelune dans Chrome ou Safari.', 6000); }); return s;
  },
  // La salle d'une partie enregistrée. Si elle est restée ouverte, les téléphones y sont encore : on les garde. Sinon on la rouvre avec le même code, et ils s'y reconnectent tout seuls.
  retrouverSalle({ code, places }, { mj, assis }) {
    const s = this.salon; if (!s || s.code !== code) { this.fermerSalon(); this.salon = new Salon(this, { code, places, mj: !!mj }); this.salon.range = !!assis; this.salon.ouvrir(); return; }
    const avant = s.places; s.mj = !!mj; s.places = places.map(q => { const x = avant.find(y => y.id === q.id) || avant.find(y => cleNom(y.nom) === cleNom(q.nom)); return x ? Object.assign(x, { nom: q.nom }) : { ...q }; });
    for (const x of avant) if (!s.places.includes(x) && s.canal) s.canal.envoyer({ t: 'fermee' }, { a: x.id });   // arrivé entre-temps : il n'est pas dans cette partie
  },
  fermerSalon() { if (!this.salon) return; this.salon.fermer(); this.salon = null; oublier('salle'); this.joueurs = this.tableAvant || lire('joueurs', []); },
  salonBouge(p) {
    if (!this.salon) return; this.etatLien(); const avant = this.joueurs.length, enJeu = this.jeu && this.ou === 'jeu'; if (!enJeu) { this.joueurs = this.salon.noms; this.accorder(); if (p) { avis(`${p.nom} est là.`); if (this.ou === 'salon') setTimeout(() => { if (this.ou === 'salon') this.proposerNotifs(); }, 1500); } }
    if (this.ou === 'salon') majSalon(); else if (['cartes', 'veillee'].includes(this.ou) && avant !== this.joueurs.length) { if (this.joueurs.length < MIN) return this.aller('salon'); const y = window.scrollY; VUES[this.ou](); window.scrollTo(0, y); }
  },
  // ---------- Chacun son téléphone : côté joueur ----------
  async entrerSalle(nom, garde) {
    if (this.finPrets) this.finPrets(); this.finPrets = null; const z = $('[data-prets]', vue); if (z) z.hidden = true;
    if (this.invite) this.invite.partir(); ecrire('monNom', nom); this.invite = new Invite(this, this.codeLu, garde || ancienInvite(this.codeLu));
    try { await this.invite.entrer(nom); } catch (e) { console.error(e); this.invite = null; avis('Ce navigateur ne sait pas rejoindre la partie. Ouvre ce lien dans Chrome ou Safari.', 6000); } this.inviteBouge();
  },
  // Mauvais prénom touché : on rend la place et on recommence.
  changerPrenom() { const j = this.jeu, code = this.invite && this.invite.code; if (j) j.quitter(); if (this.invite) this.invite.partir(); this.inviteFini(); oublier('invite'); oublier('monNom'); this.codeLu = code; this.aller('rejoindre'); },
  // deja : on avait prévenu le joueur, son téléphone ne vibre pas une deuxième fois.
  vueRecue(vue, deja) {
    if (vue.fete !== undefined && vue.fete !== this.feteHote) { this.feteHote = vue.fete; this.decorer(); }
    if (!deja && this.jeu instanceof JeuInvite && this.jeu.retenir(vue)) return this.inviteBouge();   // il lit encore la fin de la partie
    if (this.jeu instanceof JeuInvite && this.jeu.autrePartie(vue)) { this.jeu.ranger(); this.jeu = null; }   // une nouvelle partie commence : rien ne reste de la précédente
    if (!(this.jeu instanceof JeuInvite)) { this.jeu = new JeuInvite(this, this.invite); if (deja) this.jeu.coups.add(vue.coup); fermerFeuille(true); this.entrerEnJeu(); } this.jeu.recevoir(vue); this.inviteBouge();
  },
  jouerLaSuite() { const j = this.jeu, v = j && j.apres; if (!v) return; j.ranger(); this.jeu = null; this.vueRecue(v, true); },
  inviteBouge() { this.etatLien(); if (this.ou === 'rejoindre') majRejoindre(); },
  inviteFini() { this.invite = null; this.jeu = null; this.feteHote = undefined; this.decorer(); this.etatLien(); },
  etatLien() {
    const i = this.invite, s = this.salon, enJeu = this.ou === 'jeu' && this.jeu && !this.jeu.fini && !this.jeu.aLaFin, t = !enJeu ? '' : i ? (i.perdue || !i.liee ? 'Connexion perdue. On réessaie…' : i.pause ? 'La partie est en pause.' : '') : s && !s.liee ? 'Connexion perdue. On réessaie…' : '';
    const l = $('#lien'); if (l.textContent !== t) l.textContent = t;
  },
  placePrise() { const j = this.jeu; this.invite = null; if (j) { this.jeu = null; j.ranger(); } this.inviteFini(); this.aller('accueil'); avis('Ta partie continue dans l’autre fenêtre de Hurlelune.', 6000); },
  salleFermee() {
    if (!this.invite) return; const j = this.jeu; if (j && j.aLaFin) { this.invite.arreter(); this.invite = null; j.salleFermee(); return this.etatLien(); }   // il lit encore la fin : on ne le chasse pas
    if (j) j.quitter(); else { this.invite.partir(); this.inviteFini(); } avis('L’hôte a fermé la partie.', 4000); this.aller('accueil');
  },

  appliquer() { this.son.choisir(this.reglages.voix); this.son.timbre(this.reglages.echo, this.reglages.ton); this.son.volumes.voix = this.reglages.volVoix; this.son.volumes.amb = this.reglages.volAmb; this.son.volumes.fx = Math.min(1.2, this.reglages.volAmb * 1.15); this.son.regler(); },
  // Un prénom que personne ne porte déjà à table.
  nomIA() { const l = NOMS_IA.filter(n => !this.joueurs.some(j => cleNom(j) === cleNom(n))); return l[Math.floor(Math.random() * l.length)] || `Joueur ${this.joueurs.length + 1}`; },
  // ---------- Scores de la soirée ----------
  // On les remet à zéro après douze heures sans jouer. Les joueurs IA ne marquent rien.
  soiree() { const e = lire('soiree', null); return e && Date.now() - e.date < 12 * 3600e3 ? e : { parties: 0, joueurs: {} }; },
  classement(plus = {}) { return Object.entries(this.soiree().joueurs).map(([c, x]) => ({ n: x.n, p: x.p, g: plus[c] || 0 })).sort((a, b) => b.p - a.p || b.g - a.g); },
  compterPoints(s, cfg) {
    const e = this.soiree(), nez = meilleurFlair(s, cfg.robots), plus = {};
    if (e.derniere !== cfg.graine) {
      for (const p of s.joueurs) { if ((cfg.robots || []).includes(p.i)) continue; const c = cleNom(p.nom) || p.nom, x = e.joueurs[c] ||= { p: 0 }, g = (s.vainqueurs.includes(p.i) ? 3 : 0) + (p.vivant ? 1 : 0) + (nez && nez.i === p.i ? 1 : 0); x.n = p.nom; x.p += g; plus[c] = g; }
      e.parties++; e.date = Date.now(); e.derniere = cfg.graine; ecrire('soiree', e);
    }
    return { parties: e.parties, l: this.classement(plus) };
  },
  noterPartie(s, cfg = {}, badges = {}, points = null, moi = null) {
    if (!Number.isInteger(moi)) moi = -1;   // un seul téléphone pour tous : personne en particulier (null >= 0 est vrai)
    const d = Date.now(), h = lire('palmares', []); h.unshift({ d, g: s.gagnant, n: s.nuits, j: s.joueurs.filter(p => !(cfg.robots || []).includes(p.i)).map(p => ({ n: p.nom, r: p.role, v: s.vainqueurs.includes(p.i) ? 1 : 0, s: p.vivant ? 1 : 0, l: p.loup ? 1 : 0, ...(badges[p.i] ? { b: badges[p.i] } : {}) })) });
    h[0].t = s.joueurs.length; ecrire('palmares', h.slice(0, 200)); garderPartie(d, s, { robots: cfg.robots || [], points, badges, moi: moi >= 0 ? moi : null });
    const gains = {}; for (const p of s.joueurs) if (!(cfg.robots || []).includes(p.i)) gains[p.i] = ranger(h, p.nom, cleDe, p.i === moi ? { chasse: lire('chasse', 0) } : {});
    if (moi >= 0) ecrire('moi', s.joueurs[moi].nom); return gains;
  },
};

const cleDe = n => cleNom(n) || n;
// Un volet se déroule sous la carte : la Voyante voit-elle ceux qui sont devenus loups ? On le choisit à chaque partie.
const phraseVolet = enrage => (app.reglages.contamines ? (enrage ? 'En regardant un joueur, elle apprend aussi s’il a été mordu. Plus dur pour les loups.' : 'En regardant le Maudit, elle apprend aussi s’il est devenu loup.') : enrage ? 'Elle ne voit que la carte. Un joueur mordu lui paraît innocent.' : 'Elle ne voit que la carte du Maudit, sans savoir s’il a changé de camp.');
const voletVoyante = (enrage, neuf) => `<div class="volet${neuf ? ' neuf' : ''}"><div>${choixDe('contamines', 'La Voyante voit-elle les contaminés ?', phraseVolet(enrage), [[false, 'Non'], [true, 'Oui']])}</div></div>`;
// Il s'est peut-être déroulé derrière les boutons du bas : la page remonte juste ce qu'il faut.
const montrerVolet = () => { const v = $('.volet', vue), b = $('.bas', vue); if (!v || !b) return; const d = v.getBoundingClientRect().top + $('.reglage', v).offsetHeight + 24 - b.getBoundingClientRect().top; if (d > 0) window.scrollBy({ top: d, behavior: app.reglages.calme ? 'auto' : 'smooth' }); };
// Ceux qui peuvent devenir loups en gardant leur carte, quand une Voyante est là pour les regarder.
const seTrahit = c => (c.voyante ? ['enrage', 'maudit'].filter(r => c[r]) : []);
// La salle survit à une page rechargée : les téléphones s'y reconnectent tout seuls.
const salleRecente = ms => { const g = lire('salle', null); return g && g.code && Date.now() - g.date < ms ? g : null; };
// La lune du coin se remplit à mesure que la partie se prépare.
const PHASES = { mode: .3, rejoindre: .3, joueurs: .55, salon: .55, cartes: .8, veillee: 1 };
const TITRE = document.title, TITRES = { mode: 'Comment jouer', salon: 'La salle', rejoindre: 'Rejoindre', joueurs: 'La table', cartes: 'Les cartes', veillee: 'La partie', guide: 'Les rôles', regles: 'Règles', palmares: 'Palmarès', partie: 'Une partie', badges: 'La collection', installer: 'L’appli', reglages: 'Réglages', credits: 'Crédits' };
const entete = (t, a = 'retour') => `<header class="entete"><button class="rond" data-a="${a}" aria-label="Retour">${ic('retour')}</button><h1>${t}</h1></header>`;
// La barre du navigateur prend la couleur du ciel.
const peindreBarre = () => { const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.body).getPropertyValue('--fond').trim(); };
// Trois façons de jouer. Une formule règle tout d'un coup ; le détail reste derrière un bouton.
const FORMULES = {
  rapide: { nom: 'Rapide', duree: 'Débats de 2 minutes', txt: 'On va droit au but.', r: { rythme: 'rapide', debat: 120, delai: 15, temps: 8, indices: 'premier', defis: false, evenements: false, contes: false, parole: 0, egalite: 'aussitot' } },
  classique: { nom: 'Classique', duree: 'Débats de 3 minutes', txt: 'Un indice, et des mini-jeux le matin.', r: { rythme: 'normal', debat: 180, delai: 20, temps: 10, indices: 'premier', defis: true, evenements: false, contes: false, parole: 0, egalite: 'duel' } },
  longue: { nom: 'Longue', duree: 'Débats de 5 minutes', txt: 'Un imprévu chaque matin, et le temps de mentir.', r: { rythme: 'normal', debat: 300, delai: 30, temps: 15, indices: 'toujours', defis: true, evenements: true, contes: true, parole: 0, egalite: 'duel' } },
};
const formule = () => Object.keys(FORMULES).find(k => Object.entries(FORMULES[k].r).every(([c, v]) => app.reglages[c] === v)) || null;
const inter = (cle, t, d) => `<div class="reglage"><button class="inter" role="switch" aria-checked="${!!app.reglages[cle]}" data-bascule="${cle}"><div><b>${t}</b><span>${d}</span></div><i></i></button></div>`;
const choixDe = (cle, t, d, l) => `<div class="reglage" role="radiogroup" aria-label="${t}"><b>${t}</b>${d ? `<span>${d}</span>` : ''}<div class="puces">${l.map(([v, n]) => `<button class="puce" role="radio" aria-checked="${app.reglages[cle] === v}" data-cle="${cle}" data-val='${JSON.stringify(v)}'>${n}</button>`).join('')}</div></div>`;
// À quoi sert le téléphone de l'hôte pendant la partie.
const PLACES = { joue: ['Je joue', 'Tu reçois une carte, comme les autres.'], mj: ['Maître du jeu', 'Tu ne joues pas. Tu vois toutes les cartes et chaque choix en direct, et tu mènes la partie.'], pose: ['Posé sur la table', 'Personne ne joue sur ce téléphone. Il raconte, au milieu de la table.'] };
const place = s => (s.mj ? 'mj' : s.hote ? 'joue' : 'pose');
const quiRaconte = () => choixDe('lecteur', 'Qui raconte ?', app.reglages.lecteur === 'mj' ? 'Le texte s’affiche sur ton écran, et c’est toi qui le lis. La partie avance quand tu touches « C’est dit ».' : 'Le narrateur parle, toi tu mènes la partie.', [['voix', 'Le narrateur'], ['mj', 'Moi, à voix haute']]);
// Ce qui arrive quand le vote finit à égalité, selon le réglage.
const phraseEgalite = () => ({
  duel: 'La première fois, personne ne meurt. Si le vote suivant finit encore à égalité, un mini-jeu départage les joueurs : le perdant est condamné.', aussitot: 'Un mini-jeu départage les joueurs à égalité : le perdant est condamné.',
  capitaine: app.reglages.capitaine ? 'Le capitaine choisit le condamné parmi les joueurs à égalité.' : 'Personne ne meurt, même si ça se répète.',
}[app.reglages.egalite] + (app.compo && app.compo.bouc ? ' Mais si le Bouc émissaire est encore là, c’est lui qui meurt.' : ''));
// Un réglage touché ailleurs que dans la page des réglages : on redessine l'écran sans bouger.
// Un joueur IA ne peut pas ouvrir les yeux ni prendre le téléphone : avec lui, un téléphone seul passe toujours de main en main.
const iaIci = () => !app.salon && !app.mj && app.joueurs.some(n => app.ia.includes(n));
const choisirCle = e => { const c = e.target.closest('[data-cle]'); if (!c) return false; app.regler(c.dataset.cle, JSON.parse(c.dataset.val)); if (app.salon) app.salon.diffuser(); const y = window.scrollY; VUES[app.ou](); window.scrollTo(0, y); return true; };
const telephone = () => `${choixDe('theme', 'Couleurs', 'La nuit, l’écran reste toujours noir.', [['jeu', 'Comme le jeu'], ['clair', 'Mode clair'], ['nuit', 'Mode nuit']])}
  ${inter('calme', 'Moins d’animations', MOINS.matches ? 'Ton téléphone demande moins d’animations. Coupe ce réglage pour voir bouger les cartes.' : 'Les cartes, le loup et les titres ne bougent plus.')}
  ${choixDe('vibration', PEUT_VIBRER ? 'Vibration' : 'Signal', PEUT_VIBRER ? 'Quand c’est à toi, la nuit. Touche une force pour l’essayer.' : 'Ce téléphone ne sait pas vibrer depuis une page web. Il fait un cri de chouette.', VIBRATIONS)}
  ${PEUT_NOTIFIER ? `<div class="reglage"><button class="inter" role="switch" aria-checked="${!!(app.reglages.notifs && notifsPermises())}" data-bascule="notifs"><div><b>Notifications</b><span>Ton téléphone te prévient quand c’est à toi, même s’il est verrouillé.</span></div><i></i></button></div>` : '<div class="reglage"><b>Notifications</b><span>Ce navigateur ne les permet pas. Sur iPhone, ajoute d’abord Hurlelune à l’écran d’accueil, puis ouvre le jeu depuis son icône.</span></div>'}`;
// Sa façon de parler. Une explication n'est donnée qu'une fois, pour toujours, sauf au bavard. Un bouton les remet toutes à zéro, pour une table de débutants.
const narrateur = () => { const c = app.reglages.consignes, su = lire('appris', []).length; return `${choixDe('consignes', 'Sa façon de parler', PAROLES[c][1], Object.entries(PAROLES).map(([k, x]) => [k, x[0]]))}${su && (c === 'courtes' || c === 'conteur') ? '<button class="b s fin" data-a="reexpliquer">Réécouter les explications</button>' : ''}`; };
const timbre = () => `${choixDe('echo', 'Écho', '', [['non', 'Sans écho'], ['leger', 'Léger'], ['caverne', 'Caverne']])}
  ${choixDe('ton', 'Ton', '', [['grave', 'Plus grave'], ['normal', 'Normal'], ['vif', 'Plus vif']])}`;
const reexpliquer = b => { ecrire('appris', []); b.disabled = true; b.textContent = 'Il expliquera tout à la prochaine partie'; };
const basculer = b => { app.regler(b.dataset.bascule, !app.reglages[b.dataset.bascule]); b.setAttribute('aria-checked', app.reglages[b.dataset.bascule]); };
// Certains réglages changent le texte des autres. On garde la page où elle est, et le bouton qu'on vient de toucher.
const redessiner = celui => { const y = window.scrollY; VUES[app.ou](); window.scrollTo(0, y); const b = $$('[data-cle], [data-bascule]', vue).find(celui); if (b) b.focus({ preventScroll: true }); };
const brancherReglages = refaire => {
  vue.onclick = async e => {
    const b = e.target.closest('[data-bascule]'), c = e.target.closest('[data-cle]');
    if (b && b.dataset.bascule === 'notifs') return app.basculerNotifs(b); if (b) { basculer(b); return b.dataset.bascule === 'capitaine' ? redessiner(x => x.dataset.bascule === 'capitaine') : undefined; }
    if (c) {
      app.regler(c.dataset.cle, JSON.parse(c.dataset.val)); $$('[data-cle]', c.parentNode).forEach(x => x.setAttribute('aria-checked', x === c));
      if (['voix', 'echo', 'ton', 'consignes'].includes(c.dataset.cle)) essayerVoix(c.dataset.cle); if (c.dataset.cle === 'ambiance') essayerAmbiance(); if (c.dataset.cle === 'vibration') { await app.son.ouvrir(); vibrer(app, 'tour'); }
      if (['nuit', 'temps', 'sorciere', 'eveil', 'indices', 'lecteur', 'consignes', 'egalite'].includes(c.dataset.cle)) redessiner(x => x.dataset.cle === c.dataset.cle && x.dataset.val === c.dataset.val);
      return;
    }
    const a = e.target.closest('[data-a]'); if (a && a.dataset.a === 'reexpliquer') return reexpliquer(a); if (a) refaire(a.dataset.a, a);
  };
};
// Chaque réglage de la voix s'écoute aussitôt. La façon de parler change aussi la phrase.
const EXTRAIT = { directes: 'b_nuit', courtes: 'b_nuit1', conteur: 'nuit', completes: 'nuit1' };
async function essayerVoix(cle = 'voix') {
  const v = app.reglages.voix, dit = [cle === 'consignes' ? EXTRAIT[app.reglages.consignes] : 'nuit']; await app.son.ouvrir(); app.appliquer(); if (cle === 'voix') avis('La voix arrive…', 1500);
  await app.son.charger(v); if (app.reglages.voix === v && !(app.jeu && app.ou === 'jeu')) app.son.dire(dit);
}
// Durée de la première nuit, passages compris : autant le savoir avant de choisir.
function dureeNuit() {
  const n = app.joueurs.length, t = app.reglages.temps, main = 4, second = Math.max(8, Math.round(t * 0.7)) + main, sorciere = app.compo.sorciere && app.reglages.sorciere === 'voit';
  const min = s => { const m = Math.max(1, Math.round(s / 30) / 2); return `${String(m).replace('.5', ',5')} min`; };
  const plus = n * (t + main) + 45 + (sorciere || app.compo.cupidon ? n * second + 8 : 0);
  return `Le même pour tous, pouvoir ou non. À ${n} joueurs, la première nuit dure environ ${min(plus)}. Les suivantes sont plus courtes.`;
}
// L'étiquette d'un mélange tout prêt : son nom, sa phrase, et toutes ses cartes d'un coup d'œil, les loups en premier.
function etiquette(m, oui) {
  const k = nbLoups(m.compo), v = m.compo.villageois || 0, l = ORDRE.filter(r => m.compo[r] && r !== 'villageois').sort((a, b) => !!ROLES[b].loup - !!ROLES[a].loup), dire = (q, t) => (q ? `${q} ${t}${q > 1 && !t.endsWith('s') ? 's' : ''}` : '');
  const lu = `${m.nom}. ${m.txt} ${l.map(r => `${m.compo[r] > 1 ? m.compo[r] + ' ' : ''}${ROLES[r].nom}`).join(', ')}${v ? `, ${dire(v, 'villageois')}` : ''}.`;
  return `<button class="melange" role="radio" aria-checked="${oui}" data-melange="${m.id}" aria-label="${esc(typo(lu))}"><span class="eventail" style="--n:${Math.min(l.length, 7)}">${l.slice(0, 7).map((r, i) => `<span style="--i:${i}">${mini(r, m.compo[r])}</span>`).join('')}</span><b>${esc(m.nom)}</b><span>${esc(m.txt)}</span>${l.length > 7 ? `<span class="bande">${l.slice(7).map(r => mini(r, m.compo[r])).join('')}</span>` : ''}<small>${[dire(k, 'loup'), dire(v, 'villageois')].filter(Boolean).join(', ')}</small></button>`;
}
// Une composition conseillée est équilibrée ; si on la retouche, la jauge part de là.
function jauge(c, n) {
  const cap = app.reglages.capitaine, brut = equilibre(c, cap), m = melange(n, app.melange), st = app.style === 'perso' ? app.deStyle : app.style; if (!m && (!STYLES[st] || st === 'chaos')) return brut;
  const b = equilibre(m ? m.compo : composer(n, st), cap); return brut - (Math.abs(b) > 4 ? b - Math.sign(b) * 4 : 0);
}
let finAmbiance;
async function essayerAmbiance() { await app.son.ouvrir(); app.appliquer(); clearTimeout(finAmbiance); app.son.ambiance(app.reglages.ambiance === 'hasard' ? FONDS[Math.floor(Math.random() * FONDS.length)] : app.reglages.ambiance, 0.6); finAmbiance = setTimeout(() => { if (app.ou !== 'jeu') { app.son.ambiance(null); app.musique(); } }, 7000); }

// Sur l'accueil, la lune, le loup et le village gardent leurs proportions, et prennent la place qui reste entre le titre et les boutons.
function placerLune() {
  const t = $('.fronton h1', vue), b = $('.rue', vue), s = document.body.style; for (const x of ['--d-accueil', '--y-accueil', '--k-accueil']) s.removeProperty(x); if (!t || !b) return;
  const T = t.getBoundingClientRect(), B = b.getBoundingClientRect(), y0 = window.scrollY, haut = T.top + y0 + T.height * .8, bas = B.top + y0 + B.height * .36, place = bas - haut, k = Math.max(.3, Math.min(1.3, place / 544));   // 544 : de la cime de la lune au pied des maisons
  if (B.top - T.bottom < 40) return s.setProperty('--y-accueil', '-400px');   // très grand texte : les boutons d'abord, et la page défile
  const libre = Math.max(0, place - 544 * k); s.setProperty('--k-accueil', k.toFixed(4)); s.setProperty('--d-accueil', `${(280 * k).toFixed(1)}px`); s.setProperty('--y-accueil', `${(haut + libre + 140 * k).toFixed(1)}px`);
  s.setProperty('--sous-titre', `${Math.max(0, (T.bottom + y0 + 4 - (haut + libre + 140 * k - 448 * k)) / (896 * k) * 100).toFixed(1)}%`);   // les anneaux de la lune commencent sous le titre
}
// On touche le loup : il hurle, et la lune tremble. C'est aussi la façon la plus simple de vérifier le son avant de jouer.
let hurle = -1e9;
async function hurler() {
  if (performance.now() - hurle < 2500 || !(await app.son.ouvrir())) return; hurle = performance.now(); app.appliquer(); app.son.hurler();
}
addEventListener('resize', () => { if (app.ou === 'accueil') placerLune(); });
// La lune part avec la page : elle ne passe jamais derrière un bouton qu'on fait défiler.
addEventListener('scroll', () => document.body.style.setProperty('--defile', `${-Math.min(260, Math.max(0, window.scrollY))}px`), { passive: true });
// Un petit bruit sous le doigt, sur ce téléphone seulement, et jamais pendant une partie.
const toucher = (nom, v = .7) => { if (app.ou !== 'jeu' && app.son.ctx && !app.son.coupe) app.son.effet(nom, v, true); };
addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (!b || app.ou === 'jeu' || b.disabled) return; if (b.matches('.puce, .coche, .inter, .rond, .melange, .essai')) toucher('clic'); else if (b.matches('.b, .formule, .lignes button')) toucher('papier', .8); });
// « Jouer » : la gueule du loup se referme sur l'écran, et s'ouvre sur la suite.
// La toute première fois, la démo montre d'abord comment on joue. Un toucher la passe.
async function gueule() { if (!lire('demoVue', false) && !lire('palmares', []).length) { ecrire('demoVue', true); await demo(app); } geler(); toucher('croc', .9); await fermer(210); app.aller('mode'); ouvrir(); }
// La table vue d'en haut : une bougie s'allume pour chaque joueur.
const tableRonde = n => `<div class="ronde${n !== app.nAvant ? ' neuve' : ''}" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 - (i / Math.max(n, 1)) * Math.PI * 2; return `<span class="bougie${i === n - 1 ? ' derniere' : ''}" style="--f:${i};left:${(50 + 42 * Math.cos(a)).toFixed(1)}%;top:${(50 + 40 * Math.sin(a)).toFixed(1)}%;z-index:${Math.round(50 + 40 * Math.sin(a))}"><u></u></span>`; }).join('')}<p><b>${(app.nAvant = n) || 'Personne'}</b><span>${n ? `joueur${n > 1 ? 's' : ''}` : 'à table'}</span></p></div>`;
const phase = f => `<svg class="phase" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/><path d="${ombreLune(f)}"/></svg>`;
// Les trois meilleurs, debout sur leur souche.
const podium = l => { const t = l.filter(x => x.v).slice(0, 3); return t.length < 2 ? '' : `<ol class="podium">${[1, 0, 2].map(i => { const x = t[i]; return x ? `<li class="p${i + 1}"><button data-joueur="${esc(x.n)}"><b>${esc(x.n)}</b><span>${x.v} victoire${x.v > 1 ? 's' : ''}</span><i>${i + 1}</i></button></li>` : ''; }).join('')}</ol>`; };
const OPTIONS_FETE = [['auto', 'Selon la date'], ['', 'Aucun'], ...Object.entries(FETES).map(([k, f]) => [k, f.nom])];
const reglageFete = () => choixDe('fete', 'Thème de la soirée', 'Le village se décore. Le narrateur a un conte et un mot pour la fête, et un événement spécial arrive le deuxième jour.', OPTIONS_FETE);
function choisirFete() { feuille(`<h2>Soirée à thème</h2>${reglageFete()}<button class="b" data-ok>C’est bon</button>`, { fermer: () => { if (app.ou === 'accueil') VUES.accueil(); }, brancher: f => { f.onclick = e => { if (e.target.closest('[data-ok]')) return fermerFeuille(); app.toucherReglage(e); }; } }); }
const VUES = {
  accueil() {
    app.neuve = false; clearInterval(app.defileCartes); const p = partieEnCours(), d = app.derniere(), f = app.fete(), quand = f === 'an' ? avantMinuit() : '', vitrine = ORDRE.slice().sort(() => Math.random() - .5);
    const maison = (i, a, v, t, dedans) => `<button class="maison m-${v}" data-a="${a}" style="--i:${i}"><span class="logis"><span class="baie">${dedans}</span><i class="bg"></i><i class="bd"></i></span><span class="nom-rue">${t}</span></button>`, icone = v => `<img src="img/v-${v}.webp" alt="" width="46" height="46">`;
    vue.innerHTML = `<div class="accueil"><header class="fronton"><p class="sous">Le loup-garou raconté à voix haute</p><h1>Hurlelune</h1></header>
      <button class="loup" data-loup aria-label="Faire hurler le loup"></button>
      <nav class="portes" aria-label="Menu"><div class="rue">${maison(0, 'guide', 'roles', 'Rôles', `<span data-vitrine>${mini(vitrine[0])}</span>`)}${maison(1, 'regles', 'regles', 'Règles', icone('livre'))}${maison(2, 'palmares', 'palmares', 'Palmarès', icone('coupe'))}${maison(3, 'reglages', 'reglages', 'Réglages', icone('rouage'))}</div>
        <div class="quai">${p ? '<button class="b rouge large" data-a="reprise">Reprendre la partie</button>' : ''}${d ? `<button class="b${p ? ' s' : ' rouge'}" data-a="neuve">Nouvelle partie</button>` : app.salon ? `<button class="b${p ? ' s' : ' rouge'}" data-a="salon">Retourner dans la salle</button>` : '<button class="b rouge jouer" data-a="mode">Jouer</button>'}${app.salon ? (d ? '<button class="b s" data-a="salon">La salle</button>' : '') : '<button class="b s rejoindre" data-a="rejoindre" aria-label="Rejoindre une partie"><img src="img/v-telephone.webp" alt="" width="34" height="34">Rejoindre</button>'}</div>
        <div class="pied">${f ? `<button class="essai" data-soir>${FETES[f].soir}${quand ? `, ${quand}` : ''}</button>` : ''}<button class="discret" data-a="installer">${ic(aProposer() ? 'telephone' : 'partager')} ${aProposer() ? 'Installer l’appli' : 'Partager l’appli'}</button></div></nav></div>`;
    vue.onclick = e => {
      if (e.target.closest('[data-soir]')) return choisirFete(); if (e.target.closest('[data-loup]')) return hurler(); const a = e.target.closest('[data-a]'); if (!a) return; const x = a.dataset.a; app.son.ouvrir();
      if (x === 'rejoindre') app.codeLu = null; if (x === 'reprise') return app.reprendrePartie(); if (x === 'neuve') return app.nouvellePartie();
      if (a.classList.contains('maison')) { geler(); toucher('volet'); return plonger(a, () => app.aller(x)); } if (x === 'mode') return gueule(); app.aller(x);
    };
    // Dans la fenêtre des rôles, les cartes défilent une à une.
    let k = 0; app.defileCartes = setInterval(() => { const z = $('[data-vitrine]', vue); if (!z) return clearInterval(app.defileCartes); if (document.hidden || app.reglages.calme) return; k = (k + 1) % vitrine.length; const a = z.lastElementChild; z.insertAdjacentHTML('beforeend', mini(vitrine[k])); setTimeout(() => a.remove(), 420); }, 2600);
    placerLune(); if (volets.fermes) return; $('.accueil', vue).classList.add('leve'); oublierTitre(); lettres($('h1', vue), { toujours: true, d: 60 }); arrivee();
  },

  // ---------- Un téléphone, ou plusieurs ----------
  mode() {
    const main = ORDRE.filter(r => r !== 'villageois').sort(() => Math.random() - .5).slice(0, 5);
    vue.innerHTML = `${entete('Comment jouer')}<div class="formules">
      <button class="formule grande" data-a="chacun"><span class="eventail" style="--n:5">${main.map((r, i) => `<span style="--i:${i}">${mini(r)}</span>`).join('')}</span><b>Chacun son téléphone</b><span>Les autres scannent ton QR code. Chacun voit sa carte, joue et vote sur son écran.</span></button>
      <button class="formule" data-a="seul"><img src="img/v-seul.webp" alt="" width="104" height="104"><b>Un seul téléphone</b><span>Au centre de la table, ou de main en main.</span></button>
      <button class="formule" data-a="mj"><img src="img/v-oeil.webp" alt="" width="104" height="104"><b>Un maître du jeu</b><span>Il ne joue pas : il voit toutes les cartes et mène la partie.</span></button></div>
      <button class="b t" data-a="rejoindre">Rejoindre une partie</button>`;
    vue.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; app.son.ouvrir(); const x = a.dataset.a; if (x === 'retour') return history.back(); if (x === 'chacun') { app.ouvrirSalon(); return app.aller('salon'); } if (x === 'seul' || x === 'mj') { app.fermerSalon(); app.mj = x === 'mj'; ecrire('mj', app.mj); return app.aller('joueurs'); } app.codeLu = null; app.aller('rejoindre'); };
  },
  // L'hôte affiche le QR code, et voit arriver les joueurs.
  salon() {
    const s = app.salon; if (!s) return app.aller('mode', true); const h = s.hote;
    const premier = h && !lire('monNom', ''), champ = h ? `<label class="bloc"><b>Ton prénom</b><input type="text" name="moi" placeholder="Prénom" maxlength="18" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(h.nom)}"></label>${h.nom ? '' : `<div data-mien>${puces(prets(s.noms), '')}</div>`}` : '';   // la première fois, on demande d'abord le prénom
    vue.innerHTML = `${entete('La salle')}${premier ? champ : ''}<p>Les autres ouvrent l’appareil photo de leur téléphone et visent ce code.</p>
      <div class="qr">${dessinerQR(s.adresse)}</div><p class="code" aria-label="Code de la partie">${s.code.slice(0, 4)} ${s.code.slice(4)}</p>
      ${premier ? '' : champ}
      <div class="bloc"><h2>Autour de la table</h2><p class="doux">Mets les prénoms dans l’ordre où vous êtes assis : fais-les glisser, ou touche-les.</p><ol class="table" data-liste></ol><button class="b s fin" data-a="ia">${ic('plus')} Ajouter un joueur IA</button><button class="b s fin" data-a="vibrer" hidden>${ic('telephone')} Faire vibrer tous les téléphones</button></div>
      <div data-chasse-hote></div>${navigator.share || navigator.clipboard ? `<button class="b s fin" data-a="partager">${ic('partager')} Envoyer le lien</button>` : ''}
      ${inter('defis', 'Mini-jeux du matin', 'Une roue tire un petit jeu au hasard. Si le village réussit, il gagne un indice. Les loups sabotent en secret.')}
      <div class="reglage" role="radiogroup" aria-label="Ce téléphone"><b>Ce téléphone</b><span>${PLACES[place(s)][1]}</span><div class="puces">${Object.entries(PLACES).map(([k, [n]]) => `<button class="puce" role="radio" aria-checked="${place(s) === k}" data-place="${k}">${n}</button>`).join('')}</div></div>
      ${s.mj ? quiRaconte() : ''}
      <button class="b t" data-a="fermer">Fermer la salle</button>
      <div class="bas"><p data-combien aria-live="polite"></p><button class="b" data-a="cartes" disabled>Choisir les cartes</button></div>`;
    const c = $('[name="moi"]', vue); if (c) c.oninput = () => { h.nom = c.value.replace(/\s+/g, ' ').trimStart().slice(0, 18); ecrire('monNom', h.nom.trim()); app.joueurs = s.noms; clearTimeout(app.frappe); app.frappe = setTimeout(() => s.diffuser(), 600); majSalon(); };
    vue.onclick = async e => {
      if (e.target.closest('[data-liste-prenoms]')) return modifierPrenoms(); const mien = e.target.closest('[data-pret]'); if (mien && c) { c.value = mien.dataset.pret; c.oninput(); const z = $('[data-mien]', vue); if (z) z.remove(); geler(); return; }
      const x = e.target.closest('[data-oter]'); if (x) { const p = s.places[+x.dataset.oter]; if (p.hote) return; s.canal && s.canal.envoyer({ t: 'fermee' }, { a: p.id }); s.places.splice(+x.dataset.oter, 1); geler(); s.diffuser(); return app.salonBouge(); }
      const son = e.target.closest('[data-son]'); if (son) return prononcer(s.places[+son.dataset.son].nom);
      const pd = e.target.closest('[data-place-de]'); if (pd) return ficheDePlace(s, +pd.dataset.placeDe);
      const bas = e.target.closest('[data-bascule]'); if (bas) return basculer(bas); if (choisirCle(e)) return;
      const pl = e.target.closest('[data-place]'); if (pl) {
        const x = pl.dataset.place, y = window.scrollY; s.mj = x === 'mj'; if (x !== 'joue' && h) { app.monPlace = h; s.places = s.places.filter(p => p !== h); } else if (x === 'joue' && !h) s.places.unshift(app.monPlace || { id: 'hote', nom: lire('monNom', ''), hote: 1 });
        app.joueurs = s.noms; s.diffuser(); VUES.salon(); return window.scrollTo(0, y);
      }
      const a = e.target.closest('[data-a]'); if (!a) return; const q = a.dataset.a;
      if (q === 'retour') return history.back();
      if (q === 'partager') { const lien = { title: 'Hurlelune', text: 'Rejoins la partie de loup-garou :', url: s.adresse }; try { if (navigator.share) await navigator.share(lien); else { await navigator.clipboard.writeText(s.adresse); avis('Lien copié.'); } } catch { /* annulé */ } return; }
      if (q === 'ia') { if (s.places.length >= MAX) return avis(`${MAX} joueurs au maximum.`); const nom = app.nomIA(); s.places.push({ id: 'ia-' + nom, nom, robot: 1 }); app.joueurs = s.noms; geler(); s.diffuser(); return app.salonBouge(); }
      if (q === 'vibrer') { s.canal && s.canal.envoyer({ t: 'vibre' }); if (h) vibrer(app, 'tour'); return avis('Chacun doit sentir deux coups forts. Sinon, il faut activer la vibration dans les réglages du téléphone.', 6000); }
      if (q === 'fermer') { if (s.places.length < 2 || await demander('Fermer la salle ?', 'Les autres téléphones seront renvoyés à l’accueil.', 'Fermer la salle', 'Annuler', true)) { app.fermerSalon(); app.aller('mode'); } return; }
      if (q === 'cartes') { if (h) h.nom = h.nom.trim(); app.joueurs = s.noms; app.accorder(); return app.aller('cartes'); }
    };
    majSalon(); app.chasseBouge();
  },
  // L'appli : l'installer, et la faire passer à quelqu'un.
  installer() {
    const lien = ADRESSE + '#appli', p = aProposer(), t = !p && !installee();
    vue.innerHTML = `${entete('L’appli')}<div class="appli"><img src="icones/icone-192.png" alt="" width="84" height="84"><p>${vientDInstaller() ? '<b>C’est installé.</b> Hurlelune est sur ton écran d’accueil.' : installee() ? '<b>Hurlelune est installé.</b> Tu y joues en ce moment.' : t ? 'Hurlelune s’installe depuis un téléphone. Vise ce code avec le tien.' : 'Mets Hurlelune sur ton écran d’accueil. Le jeu s’ouvre en plein écran, comme une vraie appli. C’est gratuit, sans compte et sans magasin d’applis.'}</p></div>
      ${p ? (enUnBouton() ? `<button class="b" data-installer>${ic('telephone')} Installer Hurlelune</button>` : `<div class="bloc"><h2>Trois gestes</h2>${listeEtapes()}</div>${copier()}`) : ''}
      <div class="bloc"><h2>${t ? 'À scanner' : 'La passer à quelqu’un'}</h2><p>${t ? 'Avec l’appareil photo de ton téléphone. La page s’ouvre et te propose de l’installer.' : 'Avec l’appareil photo de son téléphone. La page s’ouvre et lui propose de l’installer.'}</p><div class="qr petit">${dessinerQR(lien, 'QR code pour installer Hurlelune')}</div>${navigator.share || navigator.clipboard ? `<button class="b s fin" data-a="partager">${ic('partager')} Envoyer le lien</button>` : ''}</div>`;
    vue.onclick = async e => { if (e.target.closest('[data-installer]')) return installer(); if (e.target.closest('[data-copier]')) return copierLien(lien); const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'retour') return app.pile.length > 1 ? history.back() : app.aller('accueil'); if (a.dataset.a === 'partager') { try { if (navigator.share) await navigator.share({ title: 'Hurlelune', text: 'Le loup-garou raconté à voix haute. Installe-le ici :', url: lien }); else copierLien(lien); } catch { /* annulé */ } } };
  },
  // Un joueur a scanné le code : il donne son prénom.
  rejoindre() {
    const c = app.codeLu, g = c && ancienInvite(c), r = !c && lire('invite', null), der = r && Date.now() - r.date < 6 * 3600e3 ? r : null;   // parti au menu, il peut revenir sans scanner
    vue.innerHTML = `${entete('Rejoindre')}${der ? '<button class="b rouge" data-revenir>Retourner dans la dernière salle</button>' : ''}${!c && PEUT_SCANNER ? `<button class="scan" data-scan><img src="img/v-telephone.webp" alt="" width="128" height="128"><b>Scanner le QR code</b><span>Il est affiché sur l’autre téléphone.</span></button><p class="doux">Ou écris le code affiché sous le QR code :</p>` : ''}<form class="bloc">${c ? '' : '<input type="text" name="code" placeholder="Code de la partie" aria-label="Code de la partie" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false">'}
      <input type="text" name="nom" placeholder="Ton prénom" aria-label="Ton prénom" maxlength="18" autocomplete="off" autocapitalize="words" enterkeyhint="go" value="${esc((g && g.nom) || lire('monNom', ''))}"><button class="b${!c && PEUT_SCANNER ? ' s' : ''}">Entrer dans la partie</button></form>
      <p data-etat aria-live="polite"></p><div class="noms une" data-absents></div><div class="bloc" data-prets hidden></div><div data-proposer>${proposer()}</div><p class="doux">Garde cette page ouverte pendant toute la partie, et mets tes autres applications en silencieux.</p>`;
    const f = $('form', vue), entrer = nom => { const code = c || lireCode(f.code.value); if (!code) { $('[data-etat]', vue).textContent = 'Ce code n’est pas complet : il a huit lettres et chiffres.'; return; } if (!nom.trim()) return f.nom.focus(); app.codeLu = code; app.son.ouvrir(); if (!PEUT_VIBRER) app.son.preparer(['chouette']); app.entrerSalle(nom.trim()); };
    f.onsubmit = e => { e.preventDefault(); entrer(f.nom.value); }; vue.onclick = e => { if (e.target.closest('[data-installer]')) return installer(); if (e.target.closest('[data-scan]')) return lireQR(); if (e.target.closest('[data-revenir]')) { app.son.ouvrir(); app.codeLu = der.code; VUES.rejoindre(); return app.entrerSalle(der.nom, der); } const j = e.target.closest('[data-je]'); if (j) { f.nom.value = j.dataset.je; return entrer(j.dataset.je); } if (e.target.closest('[data-a="retour"]')) { if (app.invite) { app.invite.partir(); app.inviteFini(); } history.back(); } };
    majRejoindre();
    if (app.finPrets) app.finPrets(); app.finPrets = null;
    const choisir = (l, jeu, recu) => {   // on touche son prénom, et on entre
      const z = $('[data-prets]', vue); if (!z || app.ou !== 'rejoindre' || app.codeLu !== c || app.invite) return; if (recu && !z.hidden) geler(); z.hidden = !l.length;
      z.innerHTML = `<p class="grand">${jeu ? 'La partie a commencé. Si tu jouais déjà, touche ton prénom.' : 'Ou touche ton prénom :'}</p><div class="puces">${l.slice(0, 40).map(n => `<button class="puce" data-je="${esc(n)}">${esc(n)}</button>`).join('')}</div>`; soigner(z);
    };
    if (c && !app.invite) demanderPrenoms(c, x => { if (Array.isArray(x.l)) choisir(x.l, x.jeu, 1); }).then(f => { if (app.ou === 'rejoindre' && app.codeLu === c && !app.invite) app.finPrets = f; else f(); });
  },

  // ---------- 1. Les joueurs ----------
  joueurs() {
    const tables = lire('tables', []), n = app.joueurs.length;
    vue.innerHTML = `${entete("La table")}
      ${tableRonde(n)}
      <p>Ajoute les joueurs dans l’ordre où ils sont assis, en tournant vers la gauche.${app.mj ? ' Ne te compte pas : tu es le maître du jeu.' : ''}</p>
      <form class="ajout"><input type="text" name="nom" placeholder="Prénom" aria-label="Prénom" maxlength="400" autocomplete="off" autocapitalize="words" enterkeyhint="done"><button class="b">Ajouter</button></form>
      ${puces(prets(app.joueurs), 'Touche-les dans l’ordre où vous êtes assis.', true)}
      ${tables.length ? `<div class="puces defile">${tables.map((t, i) => `<button class="puce" data-table="${i}">${esc(t.nom)}</button>`).join('')}</div>` : ''}
      <ol class="table">${app.joueurs.map((j, i) => rangee(j, i)).join('')}</ol>
      ${n ? `<button class="b s fin" data-a="ia">${ic('plus')} Ajouter un joueur IA</button>` : ''}
      ${n > 10 && !app.mj && (app.reglages.nuit === 'tour' || iaIci()) ? `<p class="rappel">À ${n}, passer le téléphone de main en main est long. « Chacun son téléphone » ou « Un maître du jeu » iront bien plus vite.</p>` : ''}
      ${n ? inter('defis', 'Mini-jeux du matin', 'Une roue tire un petit jeu au hasard. Si le village réussit, il gagne un indice. Les loups sabotent en secret.') : ''}
      ${n && app.mj ? quiRaconte() : ''}
      ${n ? '' : '<p class="doux">Pas envie d’écrire les prénoms ?</p><button class="b s fin" data-a="anonymes">Créer des joueurs numérotés</button>'}
      <div class="bas">${n && n < MIN ? `<p>Encore ${MIN - n} joueur${MIN - n > 1 ? 's' : ''} au minimum</p>` : ''}${n >= MIN ? '<div class="cote"><button class="b t fin" data-a="garder">Enregistrer</button><button class="b t fin" data-a="vider">Vider la table</button></div>' : ''}<button class="b" data-a="cartes" ${n < MIN ? 'disabled' : ''}>Choisir les cartes</button></div>`;
    const f = $('form', vue);
    f.onsubmit = e => {
      e.preventDefault(); const c = f.nom, l = c.value.split(/[,;\n]+/).map(x => x.trim().slice(0, 18)).filter(Boolean); if (!l.length) return;
      for (const x of l) {
        if (app.joueurs.length >= MAX) { avis(`${MAX} joueurs au maximum.`); break; }
        if (app.joueurs.some(j => cleNom(j) === cleNom(x) && cleNom(x))) { avis(`${x} est déjà à table. Ajoute une initiale.`); continue; }
        app.joueurs.push(x);
      }
      app.garder(); VUES.joueurs(); $('input', vue).focus();
    };
    f.nom.onpaste = e => { const t = (e.clipboardData && e.clipboardData.getData('text')) || ''; if (/[\r\n\t]/.test(t.trim())) { e.preventDefault(); f.nom.value = [f.nom.value.trim(), t.trim().replace(/[\r\n\t]+/g, ', ')].filter(Boolean).join(', ').slice(0, 400); } };
    vue.onclick = async e => {
      if (e.target.closest('[data-liste-prenoms]')) return modifierPrenoms(); if (e.target.closest('[data-tous]')) { app.joueurs.push(...prets(app.joueurs)); app.garder(); geler(); return VUES.joueurs(); } const h = e.target.closest('[data-pret]'); if (h) { if (app.joueurs.length >= MAX) return avis(`${MAX} joueurs au maximum.`); app.joueurs.push(h.dataset.pret); app.garder(); const y = window.scrollY; VUES.joueurs(); window.scrollTo(0, y); return; }
      const t = e.target.closest('[data-table]'); if (t) { app.joueurs = tables[+t.dataset.table].joueurs.slice(0, MAX); app.garder(); return VUES.joueurs(); }
      const x = e.target.closest('[data-oter]'); if (x) { app.joueurs.splice(+x.dataset.oter, 1); app.garder(); geler(); return VUES.joueurs(); }
      const s = e.target.closest('[data-son]'); if (s) return prononcer(app.joueurs[+s.dataset.son]);
      const j = e.target.closest('[data-fiche]'); if (j) return ficheJoueur(+j.dataset.fiche);
      const bas = e.target.closest('[data-bascule]'); if (bas) return basculer(bas); if (choisirCle(e)) return;
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'retour') return history.back();
      if (a.dataset.a === 'cartes') { app.accorder(); return app.aller('cartes'); }
      if (a.dataset.a === 'ia') { if (n >= MAX) return avis(`${MAX} joueurs au maximum.`); const nom = app.nomIA(); app.joueurs.push(nom); app.ia.push(nom); app.garder(); geler(); return VUES.joueurs(); }
      if (a.dataset.a === 'garder') return garderTable();
      if (a.dataset.a === 'vider') { const avant = [app.joueurs, app.ia]; if (!(await demander('Vider la table ?', 'Les prénoms restent dans la liste : tu pourras les toucher dans l’ordre où vous êtes assis.', 'Vider la table', 'Annuler'))) return; retenirPrenoms(avant[0].filter(x => !avant[1].includes(x))); app.joueurs = []; app.ia = []; app.garder(); geler(); window.scrollTo(0, 0); return VUES.joueurs(); }
      if (a.dataset.a === 'anonymes') return anonymes();
    };
    glisser($('.table', vue), (de, v) => { const [x] = app.joueurs.splice(de, 1); app.joueurs.splice(v, 0, x); app.garder(); const y = window.scrollY; VUES.joueurs(); window.scrollTo(0, y); });
    // Les prénoms absents des pistes du narrateur sont signalés dès que son répertoire est lu.
    const rep = NARRATEURS[app.reglages.voix].piste + '-noms';
    if (n && !app.son.pistes[rep]) app.son.prenoms(rep).then(() => { if (app.ou === 'joueurs') $$('.table li', vue).forEach((li, i) => { const x = $('small', li); if (x && app.joueurs[i] && !app.ia.includes(app.joueurs[i])) x.textContent = SOURCE[app.son.sourceNom(app.joueurs[i])]; }); }).catch(() => {});
  },

  // ---------- 2. Les cartes ----------
  cartes() {
    const n = app.joueurs.length; if (n < MIN) return app.aller(app.salon ? 'salon' : 'joueurs', true);
    if (!app.compo) app.accorder();
    const l = melanges(n), c = app.compo, choisi = l.find(m => memesCartes(m.compo, c)), pb = verifier(c, n), eq = jauge(c, n), total = totalCartes(c), besoin = cartesNecessaires(c, n);
    const avisEq = Math.abs(eq) <= 4 ? 'Partie équilibrée' : eq > 0 ? (eq > 9 ? 'Village très favorisé' : 'Village un peu favorisé') : (eq < -9 ? 'Loups très favorisés' : 'Loups un peu favorisés');
    const traitres = seTrahit(c), sous = traitres.length ? (c[app.volet] && (app.volet === 'voyante' || traitres.includes(app.volet)) ? app.volet : traitres[0]) : null;   // le volet se déroule sous la carte qu'on vient d'ajouter
    const ligne = id => {
      const r = ROLES[id], q = c[id] || 0;
      return `<div class="role${q ? ' prise' : ''}"><button class="info" data-role="${id}">${mini(id)}<span><b>${esc(r.pas ? r.pluriel : r.nom)}</b><span class="c">${esc(r.court)}</span></span></button>${id === 'villageois' ? `<span class="auto">${q}</span>` : r.max > 1 && !r.pas ? `<div class="pas"><button class="rond" data-m="${id}" aria-label="${esc(r.nom)} : un de moins" ${q ? '' : 'disabled'}>${ic('moins')}</button><span>${q}</span><button class="rond" data-p="${id}" aria-label="${esc(r.nom)} : un de plus" ${q >= r.max ? 'disabled' : ''}>${ic('plus')}</button></div>` : `<button class="coche" role="checkbox" aria-checked="${!!q}" aria-label="${esc(r.nom)}" data-c="${id}">${q ? ic('coche') : ic('plus')}</button>`}</div>${id === sous ? voletVoyante(traitres.includes('enrage'), app.voletNeuf) : ''}`;
    };
    const groupe = (t, l) => `<div class="famille"><h3>${t}</h3>${l.map(ligne).join('')}</div>`;
    vue.innerHTML = `${entete('Les cartes')}
      <div class="bloc melanges"><h2>Dix mélanges pour ${n} joueurs</h2><div class="defile" role="radiogroup" aria-label="Mélanges tout prêts pour ${n} joueurs">${l.map(m => etiquette(m, m === choisi)).join('')}${Object.keys(STYLES).map(k => `<button class="melange simple" role="radio" aria-checked="${!choisi && app.style === k}" data-style="${k}"><b>${STYLES[k].nom}</b><span>${STYLES[k].detail}</span></button>`).join('')}</div></div>
      <p class="doux compo">${choisi ? `Mélange choisi : ${esc(choisi.nom)}` : app.style === 'perso' || !STYLES[app.style] ? `Ta composition${melange(n, app.melange) ? `, à partir de « ${esc(melange(n, app.melange).nom)} »` : ' personnelle'}` : `${STYLES[app.style].nom} : ${STYLES[app.style].detail.replace(/^./, x => x.toLowerCase()).replace(/\.$/, '')}`}</p>
      ${choisi ? '' : `<div class="choisies">${ORDRE.filter(r => c[r]).map(r => mini(r, c[r])).join('')}</div>`}
      <div class="balance" aria-label="Équilibre"><div class="rail"><i style="left:${Math.max(3, Math.min(97, 50 + eq * 2.6))}%"></i></div><div><span>Loups</span><strong>${avisEq}</strong><span>Village</span></div></div>
      ${groupe('La meute', ORDRE.filter(r => ROLES[r].camp === 'loups'))}
      ${Object.entries(FAMILLES).map(([f, t]) => groupe(t, ORDRE.filter(r => ROLES[r].fam === f))).join('')}
      ${groupe('Seuls contre tous', ORDRE.filter(r => ROLES[r].camp === 'solo'))}
      <div class="bas"><p class="${pb.length ? 'alerte' : ''}">${pb.length ? esc(pb[0]) : `${total} cartes pour ${n} joueurs${besoin > n ? ', dont 2 au milieu pour le Voleur' : ''}`}</p><button class="b t fin" data-a="veillee" ${pb.length ? 'disabled' : ''}>Régler la partie</button><button class="b" data-a="partir" ${pb.length ? 'disabled' : ''}>Distribuer les cartes</button></div>`;
    const d = $('.defile', vue), marque = $('[aria-checked="true"]', d); if (app.ouMelanges === undefined || app.ouMelanges.n !== n) app.ouMelanges = { n, x: marque && choisi ? marque.offsetLeft - 20 : 0 };   // à l'arrivée, l'étiquette choisie est visible ; ensuite, la rangée reste où le doigt l'a laissée
    d.scrollLeft = app.ouMelanges.x; d.onscroll = () => { app.ouMelanges.x = d.scrollLeft; }; if (app.voletNeuf) setTimeout(montrerVolet, 60); app.voletNeuf = false;
    const changer = (id, q) => {
      const haut = () => $('.famille', vue).offsetTop, y = window.scrollY - haut(), avant = sous; if (app.style !== 'perso') app.deStyle = app.style; app.style = 'perso'; if (q > 0) app.compo[id] = q; else delete app.compo[id];
      if (id === 'chaperon' && q && !app.compo.chasseur) { app.compo.chasseur = 1; avis('Le Chasseur est ajouté : le Chaperon rouge en a besoin.'); }
      if (id === 'medecin' && q && !app.compo.enrage && !app.compo.maudit) { app.compo.maudit = 1; avis('Le Maudit est ajouté : sans personne à contaminer, le Médecin n’aurait rien à trouver.', 4200); }
      if (q > 0 && ['voyante', 'enrage', 'maudit'].includes(id)) app.volet = id; app.voletNeuf = !avant || app.volet !== avant; app.completer(); app.garder(); VUES.cartes(); window.scrollTo(0, y + haut());   // ce qui change au-dessus ne fait pas sauter la liste sous le doigt
    };
    vue.onclick = e => {
      const g = e.target.closest('.melange'); if (g) {
        const y = window.scrollY; app.volet = null; app.voletNeuf = false;
        if (g.dataset.melange) { const m = l.find(x => x.id === g.dataset.melange); app.melange = m.id; app.style = 'perso'; app.compo = { ...m.compo }; app.garder(); } else { app.melange = ''; app.style = g.dataset.style; app.accorder(true); }
        VUES.cartes(); window.scrollTo(0, y); const r = $('.defile', vue), x = $('[aria-checked="true"]', r); if (!x) return;
        x.focus({ preventScroll: true }); const a = x.offsetLeft - 20, b = x.offsetLeft + x.offsetWidth + 20 - r.clientWidth, v = r.scrollLeft > a ? a : Math.max(r.scrollLeft, b); if (v !== r.scrollLeft) r.scrollTo({ left: v, behavior: app.reglages.calme ? 'auto' : 'smooth' }); return;   // l'étiquette touchée se montre en entier
      }
      if (e.target.closest('.volet')) { if (app.toucherReglage(e)) $('.volet span', vue).textContent = typo(phraseVolet(traitres.includes('enrage'))); return; }
      const m = e.target.closest('[data-m]'); if (m) return changer(m.dataset.m, (c[m.dataset.m] || 0) - 1);
      const p = e.target.closest('[data-p]'); if (p) return changer(p.dataset.p, (c[p.dataset.p] || 0) + 1);
      const k = e.target.closest('[data-c]'); if (k) return changer(k.dataset.c, c[k.dataset.c] ? 0 : ROLES[k.dataset.c].pas || 1);
      const r = e.target.closest('[data-role]'); if (r) return ficheRole(r.dataset.role, $$('[data-role]', vue).map(b => b.dataset.role));
      const a = e.target.closest('[data-a]'); if (a) { if (a.dataset.a === 'retour') history.back(); else if (a.dataset.a === 'partir') app.demarrer(app.joueurs, app.compo); else app.aller('veillee'); }
    };
  },

  // ---------- 3. La veillée ----------
  veillee() {
    if (app.joueurs.length < MIN || !app.compo || verifier(app.compo, app.joueurs.length).length) return app.aller(app.salon ? 'salon' : 'joueurs', true);
    const plusieurs = !!app.salon, mj = plusieurs ? !!app.salon.mj : app.mj, ia = iaIci(), tour = !plusieurs && !mj && (ia || app.reglages.nuit === 'tour'), eveil = app.reglages.eveil;
    const chapitre = (t, x) => `<section class="famille regle-de"><h2>${t}</h2>${x}</section>`;
    const f = formule(), voix = mj && app.reglages.lecteur === 'mj' || Object.keys(NARRATEURS).length < 2 ? '' : choixDe('voix', 'Le narrateur', 'Touche une voix pour l’écouter.', Object.entries(NARRATEURS).map(([k, v]) => [k, v.nom]));
    vue.innerHTML = `${entete('La partie')}
      <div class="trois-formules" role="radiogroup" aria-label="Durée de la partie">${Object.entries(FORMULES).map(([k, x], i) => `<button role="radio" aria-checked="${f === k}" data-a="formule" data-formule="${k}"><i class="fl${i}" aria-hidden="true"></i><span><b>${x.nom}</b><em>${x.duree}</em><small>${x.txt}</small></span></button>`).join('')}</div>${f ? '' : '<p class="doux">Tu as tes propres réglages. Une formule les remplace.</p>'}
      ${voix}
      <details class="plus tous" ${app.toutOuvert ? 'open' : ''}><summary>Tous les réglages</summary>
      ${chapitre('La nuit', `${mj ? quiRaconte() : ''}
      ${plusieurs ? choixDe('eveil', 'Pendant la nuit', eveil === 'appels' ? 'Le narrateur appelle chaque rôle. Ton téléphone vibre, tu ouvres les yeux et tu joues. Ceux qui ont le même rôle se voient et se concertent.' : 'Tous les téléphones vibrent en même temps. Chacun joue sur son écran, puis referme les yeux. C’est le plus rapide.', [['appels', 'Chaque rôle est appelé'], ['ensemble', 'Tous en même temps']]) + choixDe('delai', 'Temps pour choisir', eveil === 'appels' ? 'Pour chaque rôle. Les loups ont au moins 30 secondes pour s’entendre.' : 'La nuit s’arrête plus tôt si tout le monde a fini.', [[10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s'], [45, '45 s']]) : mj ? '' : ia ? '<div class="reglage"><b>Pendant la nuit</b><span>Avec un joueur IA, le téléphone passe de main en main dans le noir. Chacun le garde le même temps.</span></div>' : choixDe('nuit', 'Pendant la nuit', tour ? 'Le téléphone passe de main en main dans le noir. Chacun le garde le même temps : impossible de savoir qui a un pouvoir.' : 'Le téléphone reste au centre. Le narrateur appelle chaque rôle, qui vient le prendre sans bruit.', [['appels', 'Au centre de la table'], ['tour', 'De main en main']])}
      ${tour ? choixDe('temps', 'Temps par joueur', dureeNuit(), [[8, '8 s'], [10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s']]) : ''}`)}
      ${chapitre('Le jour', `${choixDe('debat', 'Durée du débat', '', [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min'], [420, '7 min'], [600, '10 min'], [0, 'Libre']])}
      ${choixDe('indices', 'Indice du matin', 'Une piste très floue, pour lancer les accusations. Elle ne prouve rien.', [['premier', 'Le premier matin'], ['toujours', 'Chaque matin'], ['jamais', 'Jamais']])}
      ${app.reglages.indices === 'jamais' ? '' : inter('defis', 'Mini-jeux du matin', 'Une roue tire un petit jeu au hasard. Si le village réussit, il gagne un indice. Les loups sabotent en secret.')}
      ${choixDe('revele', 'Quand quelqu’un meurt', '', [['role', 'Montrer sa carte'], ['camp', 'Loup ou pas loup'], ['rien', 'Ne rien dire']])}
      ${choixDe('egalite', 'En cas d’égalité au vote', phraseEgalite(), [['duel', 'Un duel si ça se répète'], ['aussitot', 'Un duel tout de suite'], ['capitaine', app.reglages.capitaine ? 'Le capitaine tranche' : 'Personne ne meurt']])}`)}
      ${chapitre('Et aussi', `${reglageFete()}
      ${plusieurs ? choixDe('vote', 'Vote', 'Chacun vote sur son téléphone.', [['main', 'On voit qui vote quoi'], ['secret', 'Secret']]) : choixDe('vote', 'Vote', '', [['main', 'À main levée'], ['secret', 'Secret, sur le téléphone']])}
      ${tour && app.compo.sorciere ? choixDe('sorciere', 'La Sorcière', app.reglages.sorciere === 'voit' ? 'Elle joue une fois, au second tour, juste après les loups. Elle sait qui est attaqué.' : 'Elle joue au premier tour, sans savoir qui est attaqué.', [['voit', 'Après les loups'], ['aveugle', 'À l’aveugle']]) : ''}
      ${tour || (plusieurs && eveil !== 'appels') ? inter('rumeur', 'Rumeur du matin', 'Dès la deuxième nuit, chacun note qui il soupçonne. Au réveil, le narrateur annonce le nom le plus cité.') : ''}
      ${inter('capitaine', 'Élire un capitaine', 'Sa voix compte double.')}
      ${inter('evenements', 'Événements du matin', 'Dès le deuxième jour, un imprévu change les règles de la journée.')}
      ${choixDe('parole', 'Tour de parole', 'Avant le débat, le narrateur donne la parole à chacun.', [[0, 'Non'], [15, '15 s'], [30, '30 s'], [45, '45 s']])}
      ${tour || (plusieurs && eveil !== 'appels') ? inter('contes', 'Contes de la nuit', plusieurs ? 'Pendant que chacun joue, le narrateur raconte une histoire.' : 'Pendant que le téléphone passe, le narrateur raconte une histoire.') : ''}
      ${choixDe('ambiance', 'Ambiance de nuit', plusieurs ? 'Elle couvre aussi le bruit des vibrations.' : 'Elle couvre aussi le bruit des doigts sur l’écran.', Object.entries(AMBIANCES))}
      ${choixDe('rythme', 'Rythme du récit', tour || plusieurs ? '' : 'Et le temps laissé pour reposer le téléphone et fermer les yeux.', [['rapide', 'Rapide'], ['normal', 'Normal'], ['lent', 'Lent']])}
      ${plusieurs ? inter('sonPartout', 'Son sur tous les téléphones', 'La voix, la musique et les bruitages jouent partout au même instant. Sinon, seul ce téléphone fait du bruit.') : ''}
      ${plusieurs ? inter('fantomes', 'Écran des morts', 'Un joueur éliminé voit toutes les cartes et tout ce qui se passe, sur son téléphone. À lui de garder le silence.') : ''}
      ${inter('sousTitres', 'Sous-titres', 'Affiche aussi ce que dit le narrateur.')}`)}
      ${chapitre('Le narrateur', `${mj && app.reglages.lecteur === 'mj' ? '' : timbre()}
      ${narrateur()}`)}
      </details><div class="bas"><button class="b" data-a="partir">Distribuer les cartes</button></div>`;
    $('.tous', vue).ontoggle = e => { app.toutOuvert = e.target.open; };
    brancherReglages((a, b) => { if (a === 'retour') history.back(); else if (a === 'formule') { toucher('papier'); Object.assign(app.reglages, FORMULES[b.dataset.formule].r); app.regler('rythme', app.reglages.rythme); if (app.salon) app.salon.diffuser(); const y = window.scrollY; VUES.veillee(); window.scrollTo(0, y); } else { app.son.ambiance(null); app.demarrer(app.joueurs, app.compo); } });
  },

  // ---------- Personnages, règles ----------
  guide() {
    const l = [['La meute', ORDRE.filter(r => ROLES[r].camp === 'loups')], ...Object.entries(FAMILLES).map(([f, t]) => [t, ORDRE.filter(r => ROLES[r].fam === f)]), ['Seuls contre tous', ORDRE.filter(r => ROLES[r].camp === 'solo')]], court = ['Meute', 'Simples', 'Savoir', 'Protection', 'Riposte', 'Vote', 'Changeants', 'Seuls'];
    vue.innerHTML = `${entete('Les rôles')}<nav class="onglets defile" aria-label="Familles">${l.map(([t], i) => `<button class="puce" data-vers="${i}" aria-label="${t}">${court[i]}</button>`).join('')}</nav>
      ${l.map(([t, ids], i) => `<section class="famille galerie" data-rang="${i}"><h2>${t}</h2><div>${ids.map((id, k) => `<button class="vignette" data-role="${id}" style="--i:${i ? 0 : k}">${mini(id)}<span>${esc(ROLES[id].pas ? ROLES[id].pluriel : ROLES[id].nom)}</span></button>`).join('')}</div></section>`).join('')}`;
    const suite = $$('[data-role]', vue).map(b => b.dataset.role), onglets = $$('[data-vers]', vue), marquer = i => onglets.forEach((b, k) => { const oui = k === i; if (oui && b.getAttribute('aria-current') !== 'true') { const z = b.parentNode; z.scrollTo({ left: b.offsetLeft - z.clientWidth / 2 + b.offsetWidth / 2, behavior: app.reglages.calme ? 'auto' : 'smooth' }); } b.setAttribute('aria-current', oui); });
    marquer(0); const suivi = () => { if (app.ou !== 'guide') return removeEventListener('scroll', suivi); let i = 0; $$('.galerie', vue).forEach((g, k) => { if (g.getBoundingClientRect().top < 190) i = k; }); if (innerHeight + scrollY > document.documentElement.scrollHeight - 30) i = l.length - 1; marquer(i); }; addEventListener('scroll', suivi, { passive: true });
    vue.onclick = e => { const r = e.target.closest('[data-role]'); if (r) { toucher('papier'); return ficheRole(r.dataset.role, suite); } const v = e.target.closest('[data-vers]'); if (v) { const g = $(`[data-rang="${v.dataset.vers}"]`, vue); return window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - 128, behavior: app.reglages.calme ? 'auto' : 'smooth' }); } if (e.target.closest('[data-a]')) history.back(); };
  },
  regles() {
    const plusieurs = !!app.salon, mj = !plusieurs && app.mj, tour = !plusieurs && !mj && (iaIci() || app.reglages.nuit === 'tour'), appele = plusieurs && app.reglages.eveil === 'appels', L = REGLES[appele ? 'appele' : plusieurs ? 'chacun' : mj ? 'mj' : tour ? 'tour' : 'appels'];
    const TEMPS = 'Quand le temps s’arrête, le nom que tu as touché est retenu. Si tu n’as rien touché, ton pouvoir n’est pas perdu : il attend la nuit suivante. Seuls Cupidon, l’Enfant sauvage, l’Héritier et le Voleur sont obligés de choisir. Pour eux, le hasard décide.';
    const plus = [`En cas d’égalité au vote : ${phraseEgalite().replace(/^./, x => x.toLowerCase())}`, 'Deux amoureux de camps différents n’ont plus qu’un camp : eux deux. Ils gagnent s’ils restent les deux derniers en vie.', ...(plusieurs ? ['Si les loups ne sont pas d’accord quand le temps s’arrête, le hasard choisit entre leurs propositions.', 'La Sorcière joue juste après les loups : elle sauve, elle empoisonne, ou elle ne fait rien.', TEMPS, 'Un téléphone s’est éteint ? Rouvre la page, ou scanne encore le code et tape le même prénom.']
      : tour ? ['Si les loups ne sont pas d’accord, ils revotent au second tour, seulement entre les joueurs déjà choisis. S’il y a encore égalité, le dernier loup tranche.', 'La Sorcière joue une seule fois par nuit, après les loups : elle sauve, elle empoisonne, ou elle ne fait rien.', 'Le premier à prendre le téléphone est tiré au hasard chaque nuit, puis on suit la table. L’ordre des prénoms ne dit rien des rôles.', TEMPS]
      : mj ? ['Quand quelqu’un doit apprendre un secret (les amoureux, un héritage, une morsure), le maître du jeu fait le tour de la table et touche son épaule.', 'Quand un rôle n’est plus là, le narrateur l’appelle quand même. Le maître du jeu attend un peu, pour que personne ne devine rien.', 'Le bouton avec l’œil montre toutes les cartes et le récit de la partie. Ne laisse personne regarder ton écran.']
      : ['Avec Cupidon, le Loup enragé, le Maudit, l’Héritier ou le Joueur de flûte, chaque carte porte un nom de nuit. Le narrateur s’en sert pour parler à quelqu’un devant tout le monde, sans dire qui c’est.'])];
    vue.innerHTML = `${entete('Règles')}<ol class="recit-lune">${L.map((r, i) => `<li data-i="${i}">${phase(1 - Math.abs(i / (L.length - 1) * 2 - 1))}<p>${esc(LIGNES[r])}</p></li>`).join('')}</ol><div class="famille"><h2>Dans les détails</h2><div class="texte-long">${plus.map(t => `<p>${t}</p>`).join('')}</div></div><div class="bas"><button class="b s fin" data-a="demo">Voir la démo de 30 secondes</button><button class="b" data-a="ecouter">Écouter les règles</button></div>`;
    let lecture = false;
    vue.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'retour') return history.back(); if (a.dataset.a === 'demo') { lecture = false; await demo(app); return app.musique(); }
      if (lecture) { lecture = false; app.son.taire(); a.textContent = 'Écouter les règles'; $$('.dite', vue).forEach(x => x.classList.remove('dite')); return; }
      lecture = true; a.textContent = 'Arrêter'; await app.son.ouvrir(); app.appliquer(); await app.son.charger(app.reglages.voix);
      for (let i = 0; i < L.length && lecture && app.ou === 'regles'; i++) { $$('.recit-lune li', vue).forEach((p, k) => { p.classList.toggle('dite', k === i); if (k === i) p.scrollIntoView({ block: 'center', behavior: app.reglages.calme ? 'auto' : 'smooth' }); }); if (!(await app.son.dire([L[i], { p: 350 }]))) break; }
      lecture = false; if (app.ou === 'regles') { a.textContent = 'Écouter les règles'; $$('.dite', vue).forEach(x => x.classList.remove('dite')); }
    };
  },

  // ---------- Palmarès ----------
  palmares() {
    const h = lire('palmares', []), q = {}, camps = {}; const C = { village: 'Le village', loups: 'Les loups', amoureux: 'Les amoureux', solitaire: 'Le Loup solitaire', flute: 'Le Joueur de flûte', assassin: 'L’Assassin', sectaire: 'Le Sectaire', ange: 'L’Ange', aucun: 'Personne' };
    for (const p of h) { camps[p.g] = (camps[p.g] || 0) + 1; for (const j of p.j) { const c = cleNom(j.n) || j.n, x = q[c] ||= { n: j.n, p: 0, v: 0, l: 0 }; x.p++; x.v += j.v; x.l += j.l; } }
    const l = Object.values(q).sort((a, b) => b.v - a.v || b.v / b.p - a.v / a.p);
    const soir = app.classement(), parties = app.soiree().parties;
    const moiCle = cleDe(lire('moi', '') || lire('monNom', '')), miens = Object.entries(album(moiCle)).filter(([id]) => COLLECTION[id]).sort((x, y) => y[1][1] - x[1][1]);
    vue.innerHTML = `${entete('Palmarès')}<button class="vers-album" data-a="badges"><span class="rang-sceaux">${(miens.length ? miens.slice(0, 4).map(([id, [n]]) => medaille(id, { n })) : ['solo', 'menteur', 'chef', 'flair'].map(id => medaille(id, { vide: 1 }))).join('')}</span><b>La collection</b><span>${miens.length ? `${miens.length} badges sur ${total}` : `${total} badges à gagner`}</span></button>${soir.length ? `<div class="famille"><h3>Ce soir</h3><p class="doux">${parties} partie${parties > 1 ? 's' : ''}. Une victoire : 3 points. Rester en vie : 1. Meilleur flair : 1.</p>${lignesDeScores(soir)}<button class="b s fin" data-a="zero">Remettre les scores à zéro</button></div>` : ''}${h.length ? `<p>${h.length} partie${h.length > 1 ? 's' : ''} jouée${h.length > 1 ? 's' : ''} sur ce téléphone.</p>
      ${podium(l)}<div class="famille"><h3>Les parties</h3>${lignesDesParties(app.toutesLesParties ? h : h.slice(0, 5))}${h.length > 5 && !app.toutesLesParties ? `<button class="b s fin" data-a="toutes">Voir les ${h.length} parties</button>` : ''}</div>
      <div class="famille"><h3>Tous les joueurs</h3><div class="lignes">${l.slice(0, 40).map(x => `<button data-joueur="${esc(x.n)}"><span><strong>${esc(x.n)}</strong> <span class="doux">${x.p} partie${x.p > 1 ? 's' : ''}${x.l ? `, ${x.l} fois loup` : ''}</span></span><b>${x.v} victoire${x.v > 1 ? 's' : ''}</b>${ic('avant')}</button>`).join('')}</div></div>
      <div class="famille"><h3>Les camps</h3><div class="lignes">${Object.entries(camps).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${C[k]}</span><b>${v}</b></div>`).join('')}</div></div>
      <button class="b t" data-a="effacer">Effacer le palmarès</button>` : '<p>Aucune partie terminée pour l’instant. Les victoires de chacun s’afficheront ici.</p><button class="b" data-a="mode">Lancer une partie</button>'}`;
    vue.onclick = async e => { const q = e.target.closest('[data-partie]'); if (q) { app.partieLue = +q.dataset.partie; return app.aller('partie'); } const j = e.target.closest('[data-joueur]'); if (j) return ficheStats(j.dataset.joueur); const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'retour') { app.toutesLesParties = false; return history.back(); } if (a.dataset.a === 'toutes') { const y = window.scrollY; app.toutesLesParties = true; VUES.palmares(); return window.scrollTo(0, y); } if (a.dataset.a === 'badges') return app.aller('badges'); if (a.dataset.a === 'mode') return app.aller(app.salon ? 'salon' : 'mode'); if (a.dataset.a === 'zero') { if (await demander('Remettre les scores à zéro ?', 'Les points de la soirée seront effacés. Le reste du palmarès est gardé.', 'Effacer les points', 'Annuler', true)) { oublier('soiree'); VUES.palmares(); } return; } if (await demander('Effacer le palmarès ?', 'Toutes les parties enregistrées sur ce téléphone seront perdues.', 'Effacer le palmarès', 'Annuler', true)) { oublierParties(); VUES.palmares(); } };
  },
  // Une partie de l'historique, rouverte comme le jour où elle a fini.
  partie() {
    const p = app.partieLue && partieGardee(app.partieLue); if (!p) return VUES.palmares(); ciel(cielDeFin(p.s.gagnant), 'coin');
    vue.innerHTML = `${entete(heure(p.d))}<section class="jeu fin relue">${corpsDeFin(p.s, { ...p, relu: true })}</section>`; vue.onclick = e => { if (e.target.closest('[data-a]')) history.back(); };
  },

  // La collection : un album par joueur. Sur son propre téléphone, c'est le sien qui s'ouvre.
  badges() {
    const h = lire('palmares', []), q = new Map(); for (const p of h) for (const j of p.j) { const c = cleDe(j.n); if (!q.has(c)) q.set(c, j.n); }
    for (const [c, n] of q) if (!lire('album', {})[c]) ranger(h, n, cleDe);   // des parties d'avant la collection
    const moi = lire('moi', '') || lire('monNom', ''), cle = app.albumDe && q.has(app.albumDe) ? app.albumDe : q.has(cleDe(moi)) ? cleDe(moi) : q.keys().next().value, a = cle ? album(cle) : {}, n = Object.keys(a).filter(id => COLLECTION[id]).length, cat = app.rayon || 'partie', c = cle ? compter(h, cle, cleDe, cle === cleDe(moi) ? { chasse: lire('chasse', 0) } : {}) : {};
    const noms = [...q].sort((x, y) => (y[0] === cleDe(moi)) - (x[0] === cleDe(moi))), ids = Object.keys(COLLECTION).filter(id => COLLECTION[id].cat === cat), la = ids.filter(id => a[id]).length, [, titre, mot] = CATEGORIES.find(x => x[0] === cat);
    vue.innerHTML = `${entete('La collection')}${noms.length > 1 ? `<div class="puces defile" role="radiogroup" aria-label="L’album de">${noms.slice(0, 30).map(([k, x]) => `<button class="puce" role="radio" aria-checked="${k === cle}" data-album="${esc(k)}">${esc(x)}</button>`).join('')}</div>` : ''}
      <div class="avancee"><b>${n}</b><span>badges sur ${total}</span><i><u style="width:${(n / total * 100).toFixed(1)}%"></u></i></div>
      <nav class="onglets defile" aria-label="Rayons">${CATEGORIES.map(([k, t]) => `<button class="puce" data-rayon="${k}" aria-current="${k === cat}">${t}</button>`).join('')}</nav>
      <p class="doux">${mot} ${la} sur ${ids.length}.</p><ul class="album">${ids.sort((x, y) => !!a[y] - !!a[x]).map((id, k) => { const b = COLLECTION[id], eu = a[id], cache = cat === 'secret' && !eu; return `<li><button data-badge="${id}" style="--i:${Math.min(k, 14)}">${medaille(id, { n: eu ? eu[0] : 0, vide: !eu, cache })}<b>${cache ? '???' : nomBadge(id)}</b></button></li>`; }).join('')}</ul>`;
    vue.onclick = e => {
      const x = e.target.closest('[data-album]'), r = e.target.closest('[data-rayon]'), b = e.target.closest('[data-badge]');
      if (x) { app.albumDe = x.dataset.album; return VUES.badges(); } if (r) { toucher('papier'); app.rayon = r.dataset.rayon; return VUES.badges(); } if (b) return ficheBadge(b.dataset.badge, a, c); if (e.target.closest('[data-a]')) { app.albumDe = null; history.back(); }
    };
    const z = $('[data-album][aria-checked="true"]', vue); if (z) z.parentNode.scrollLeft = z.offsetLeft - 20;
  },

  // ---------- Réglages ----------
  reglages() {
    const r = app.reglages;
    const partie = (t, x) => `<section class="famille regle-de"><h2>${t}</h2>${x}</section>`;
    vue.innerHTML = `${entete('Réglages')}
      ${partie('La voix du narrateur', `${Object.keys(NARRATEURS).length > 1 ? choixDe('voix', 'Narrateur', 'Touche un bouton pour écouter.', Object.entries(NARRATEURS).map(([k, v]) => [k, v.nom])) : ''}
      ${timbre()}
      ${narrateur()}
      <label class="reglage"><b>Volume de la voix</b><input type="range" min="0" max="1.6" step=".05" value="${r.volVoix}" data-vol="volVoix"></label>
      ${inter('sousTitres', 'Sous-titres', 'Affiche aussi ce que dit le narrateur.')}`)}
      ${partie('Le son', `<label class="reglage"><b>Volume des bruitages et de la musique</b><input type="range" min="0" max="2" step=".05" value="${r.volAmb}" data-vol="volAmb"></label>
      ${inter('musique', 'Musique des menus', 'Elle s’arrête dès que la partie commence.')}
      ${choixDe('ambiance', 'Ambiance de nuit', '', Object.entries(AMBIANCES))}`)}
      ${partie('Ce téléphone', telephone())}
      ${partie('La soirée', `${reglageFete()}
      <div class="reglage"><b>Prénoms prêts</b><span>${habitues().length ? `${habitues().length} prénom${habitues().length > 1 ? 's' : ''} à toucher au lieu de les écrire.` : 'Écris-les une fois : ensuite, il suffit de les toucher.'}</span><button class="b s fin" data-a="prenoms">Modifier la liste</button></div>`)}
      ${partie('L’appli', `<div class="reglage" data-sans-reseau ${horsLigne ? '' : 'hidden'}><b>Jouer sans internet</b><span data-hors>Télécharge toutes les voix, les ambiances et les cartes.</span><div class="charge" hidden><i></i></div><button class="b s fin" data-a="hors">Tout télécharger</button></div>
      <div class="reglage"><b>${aProposer() ? 'L’installer' : 'La partager'}</b><span>${aProposer() ? 'Mets Hurlelune sur ton écran d’accueil. Le jeu s’ouvre en plein écran.' : 'Fais-la passer à quelqu’un avec un QR code.'}</span><button class="b s fin" data-a="installer">${aProposer() ? 'Installer l’appli' : 'Partager l’appli'}</button></div>`)}
      <button class="b t" data-a="credits">Crédits</button>`;
    vue.oninput = e => { const v = e.target.dataset.vol; if (v) app.regler(v, +e.target.value); };
    brancherReglages(async (a, b) => {
      if (a === 'retour') { vue.oninput = null; return history.back(); }
      if (a === 'credits') return app.aller('credits');
      if (a === 'installer') return app.aller('installer');
      if (a === 'prenoms') return modifierPrenoms();
      if (a === 'hors') { b.disabled = true; const c = $('.charge', vue), t = $('[data-hors]', vue); c.hidden = false; try { await toutTelecharger(x => { c.firstChild.style.width = `${Math.round(x * 100)}%`; }); t.textContent = 'Tout est sur le téléphone. Tu peux couper internet.'; b.hidden = true; } catch { t.textContent = 'Téléchargement interrompu. Vérifie ta connexion, puis réessaie.'; b.disabled = false; } }
    });
  },
  credits() {
    vue.innerHTML = `${entete('Crédits')}<div class="texte-long"><p>Hurlelune est un jeu indépendant, gratuit et sans publicité, inspiré du jeu traditionnel du loup-garou (Mafia, créé par Dimitry Davidoff). Il n’est lié à aucun éditeur.</p><p>Gravures, personnages et animations : dessinés pour Hurlelune.</p><p>Silhouettes des badges, des emblèmes et des pouvoirs : Lorc, Delapouite, Skoll, Caro Asercion et Zajkonur, de game-icons.net, licence CC BY 3.0, regravées pour le jeu.</p><p>Lecture des QR codes : jsQR de Cosmo Wolfe, licence Apache 2.0.</p><p>Voix : deux narrateurs inventés pour le jeu avec VoxCPM2 d’OpenBMB et ZONOS3-Mini de Zyphra (Apache 2.0).</p><p>Polices : IM Fell Double Pica (Igino Marini) et Vollkorn (Friedrich Althausen), licence OFL, adaptées pour le jeu.</p><p>Bruitages et ambiances : de vrais enregistrements, venus surtout de Freesound. En CC0 : killyourpepe, Anthousai, U.S. Fish &amp; Wildlife Service, jsbarrett, dwareing, icuttv, adneonlux, rayjensen, klangfabrik, bajko, 16FThumaF, JarredGibb, AlaskaRobotics, LampEight, daveincamas, Rob Marion, AntumDeluge, NachtmahrTV, life_interconnected, vibe_crc, justingregoire, felix.blume, maphill, Zepp2010, bananplyte, Department64, aroth4. En CC BY 3.0 : newagesoup, AGFX, soundmary, inchadney, soundbytez, TheSoundcatcher, Jonathan Shaw (InspectorJ), juskiddink, matucha, 3bagbrew, phonoflora, Tomlija, Bosk1. En CC BY 4.0 : Morris Gevirtz.</p><p>Flûte, harpe, psaltérion, gong, grelots, carillon et cliquetis de la roue : Versilian Community Sample Library (CC0).</p><p>QR code : uqr d’Anthony Fu, d’après Project Nayuki (MIT).</p><p>Textes et musique : créés pour Hurlelune.</p></div>`;
    vue.onclick = e => { if (e.target.closest('[data-a]')) history.back(); };
  },
};

// Chaque écran passe par la même relecture typographique.
for (const k in VUES) { const f = VUES[k]; VUES[k] = function () { f.call(this); soigner(vue); }; }

// Un badge en grand : comment l'avoir, où on en est, et depuis quand.
function ficheBadge(id, a, c) {
  const b = COLLECTION[id], eu = a[id], cache = b.cat === 'secret' && !eu, v = c[b.compte] || 0, suite = b.seuils.find(x => x > v), quand = eu ? new Date(eu[1]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const f = feuille(`<div class="grand-badge">${medaille(id, { n: eu ? eu[0] : 0, vide: !eu, cache })}<h2>${cache ? 'Un secret' : nomBadge(id)}</h2><p class="grand">${cache ? 'Il viendra tout seul, au bon moment.' : esc(b.txt)}</p>${eu ? `<p class="doux">Gagné le ${quand}.${b.cat === 'partie' && v ? ` Reçu ${v} fois.` : ''}</p>` : ''}${!cache && suite && b.cat !== 'role' && suite > 1 ? `<div class="avancee petite"><span>${Math.min(v, suite)} sur ${suite}${b.seuils.length > 1 ? ', pour la lune suivante' : ''}</span><i><u style="width:${Math.min(100, v / suite * 100).toFixed(1)}%"></u></i></div>` : ''}</div><button class="b" data-ok>Fermer</button>`);
  $('[data-ok]', f).onclick = () => fermerFeuille(); if (eu) toucher('reussi', .35);
}
// Les statistiques d'un joueur, sur ce téléphone.
function ficheStats(nom) {
  const s = statistiques(lire('palmares', []), nom, n => cleNom(n) || n), pc = (a, b) => (b ? Math.round((a / b) * 100) : 0), b = Object.keys(BADGES).filter(k => s.badges[k]).sort((x, y) => s.badges[y] - s.badges[x]), C = { village: 'Au village', loups: 'Avec les loups', solo: 'Seul' };
  const f = feuille(`<h2>${esc(nom)}</h2><div class="chiffres"><div><b>${s.n}</b><span>partie${s.n > 1 ? 's' : ''}</span></div><div><b>${pc(s.v, s.n)} %</b><span>gagnées</span></div><div><b>${pc(s.s, s.n)} %</b><span>finies en vie</span></div></div>
    <div class="camps">${Object.entries(s.camps).filter(([, x]) => x[1]).map(([k, [v, n]]) => `<div class="${k}"><span>${C[k]}</span><i><u style="width:${pc(v, n)}%"></u></i><b>${v} sur ${n}</b></div>`).join('')}</div>
    ${s.carte ? `<p class="carte-fetiche">${med(s.carte)}<span>Carte la plus reçue<b>${esc(ROLES[s.carte].nom)}, ${s.cartes[s.carte]} fois</b></span></p>` : ''}
    ${s.record > 1 ? `<p>${s.serie > 1 ? `${s.serie} victoires d’affilée en ce moment. ` : ''}Record : ${s.record} victoires d’affilée.</p>` : ''}
    ${b.length ? `<ul class="collection">${b.slice(0, 6).map(k => `<li>${medaille(k, { n: 0 })}<div><b>${nomBadge(k)}</b><span>${s.badges[k]} fois</span></div></li>`).join('')}</ul>` : '<p class="doux">Pas encore de badge.</p>'}<button class="b" data-sac>Voir sa collection</button><button class="b s" data-ok>Fermer</button>`);
  $('[data-ok]', f).onclick = () => fermerFeuille(); $('[data-sac]', f).onclick = () => { fermerFeuille(true); app.albumDe = cleDe(nom); app.aller('badges'); };
}
// ---------- Joueurs : prononciation, ordre, tables ----------
const SOURCE = { narrateur: '', micro: 'enregistré au micro', telephone: 'voix du téléphone' };
const rangee = (j, i) => { const s = SOURCE[app.son.sourceNom(j)], connu = app.son.pistes[NARRATEURS[app.reglages.voix].piste + '-noms'] || app.son.perso.has(cleNom(j)); return `<li data-i="${i}"><span class="poignee" aria-hidden="true">${ic('poignee')}</span><span class="rg">${i + 1}</span><button class="nm" data-fiche="${i}">${esc(j)}<small>${app.ia.includes(j) ? 'joueur IA' : connu ? s : ''}</small></button><button class="rond" data-son="${i}" aria-label="Écouter ${esc(j)}">${ic('son')}</button><button class="rond" data-oter="${i}" aria-label="Retirer ${esc(j)}">${ic('croix')}</button></li>`; };
async function prononcer(nom) { await app.son.ouvrir(); app.appliquer(); if (!(await app.son.charger(app.reglages.voix, null, [nom]))) avis('La voix ne se charge pas. Vérifie internet, puis réessaie.'); await app.son.dire(['a_toi', { n: 0 }], { noms: [nom] }); }
function ficheJoueur(i) {
  const nom = app.joueurs[i], s = app.son.sourceNom(nom), peut = !!(navigator.mediaDevices && window.MediaRecorder);
  let micro = null;
  feuille(`<h2>${esc(nom)}</h2><input type="text" value="${esc(nom)}" maxlength="18" aria-label="Prénom" autocomplete="off"><p class="grand">${{ narrateur: 'Le narrateur connaît ce prénom.', micro: 'Le narrateur utilise la prononciation que tu as enregistrée.', telephone: 'Ce prénom n’est pas dans ses pistes. Il sera lu par la voix du téléphone, sauf si tu l’enregistres.' }[s]}</p>
    <div class="deux"><button class="b s fin" data-x="ecouter">${ic('son')} Écouter</button>${peut ? `<button class="b s fin" data-x="micro">${ic('micro')} Enregistrer</button>` : ''}</div>${s === 'micro' ? '<button class="b t fin" data-x="effacer">Effacer mon enregistrement</button>' : ''}${boutonsDePlace(i, app.joueurs.length)}<button class="b" data-x="ok">Valider</button>`, {
    fermer: () => { if (micro) micro.arreter().catch(() => {}); VUES.joueurs(); },
    brancher: f => {
      const c = $('input', f), lu = () => c.value.trim().slice(0, 18) || nom;
      f.onclick = async e => {
        const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
        if (x === 'avant' || x === 'apres') { i = deplacer(app.joueurs, i, x === 'avant' ? -1 : 1); app.garder(); return majPlace(f, i, app.joueurs.length); }
        if (x === 'ecouter') return prononcer(lu());
        if (x === 'effacer') { await app.son.effacerPerso(nom); fermerFeuille(true); return VUES.joueurs(); }
        if (x === 'ok') { const v = lu(); if (app.joueurs.some((j, k) => k !== i && cleNom(j) === cleNom(v))) return avis(`${v} est déjà à table.`); app.joueurs[i] = v; app.garder(); fermerFeuille(true); return VUES.joueurs(); }
        if (x === 'micro') {
          if (!micro) { try { micro = await app.son.ecouterMicro(); b.innerHTML = 'J’ai fini'; b.classList.remove('s'); avis('Dis le prénom, puis touche « J’ai fini ».'); } catch { avis('Le micro est bloqué. Autorise-le dans les réglages de ton navigateur, puis réessaie.'); } return; }
          const m = micro; micro = null; b.disabled = true;
          try { const son = await m.arreter(); if (!son) avis('Je n’ai rien entendu. Réessaie plus près du micro.'); else { await app.son.garderPerso(lu(), son); await prononcer(lu()); } } catch { avis('L’enregistrement a raté. Réessaie, ou garde la voix du téléphone.'); }
          b.disabled = false; b.classList.add('s'); b.innerHTML = `${ic('micro')} Recommencer`;
        }
      };
    },
  });
}
// Changer de place sans faire glisser : un bouton pour avancer, un pour reculer.
const deplacer = (l, i, pas) => { const v = Math.max(0, Math.min(l.length - 1, i + pas)), [x] = l.splice(i, 1); l.splice(v, 0, x); return v; };
const boutonsDePlace = (i, n) => (n < 2 ? '' : `<div class="bloc"><p class="doux" data-rang aria-live="polite">Place ${i + 1} sur ${n} autour de la table.</p><div class="deux"><button class="b s fin" data-x="avant" ${i ? '' : 'disabled'}>Avancer</button><button class="b s fin" data-x="apres" ${i < n - 1 ? '' : 'disabled'}>Reculer</button></div></div>`);
const majPlace = (f, i, n) => { $('[data-rang]', f).textContent = `Place ${i + 1} sur ${n} autour de la table.`; $('[data-x="avant"]', f).disabled = !i; $('[data-x="apres"]', f).disabled = i >= n - 1; };
function ficheDePlace(s, i) {
  const p = s.places[i];
  feuille(`<h2>${esc(p.nom.trim() || 'Toi')}</h2><p class="grand">${p.hote ? 'C’est toi, sur ce téléphone.' : p.robot ? 'Un joueur IA.' : s.present(p) ? 'Son téléphone est connecté.' : 'Son téléphone ne répond plus. Il doit rouvrir la page, ou scanner encore le code.'}</p><button class="b s fin" data-x="ecouter">${ic('son')} Écouter son prénom</button>${boutonsDePlace(i, s.places.length)}<button class="b" data-x="ok">C’est bon</button>`, { brancher: f => { f.onclick = e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x; if (x === 'ok') return fermerFeuille(); if (x === 'ecouter') return prononcer(p.nom);
    i = deplacer(s.places, s.places.indexOf(p), x === 'avant' ? -1 : 1); s.range = true; app.joueurs = s.noms; s.diffuser(); majSalon(); majPlace(f, i, s.places.length);
  }; } });
}
// La liste de la salle se met à jour sans toucher au reste de l'écran : l'hôte est peut-être en train d'écrire son prénom.
function majSalon() {
  const s = app.salon, l = $('[data-liste]', vue); if (!s || !l || $('.prise', l)) return;
  l.innerHTML = s.places.map((p, i) => `<li data-i="${i}"><span class="poignee" aria-hidden="true">${ic('poignee')}</span><span class="rg">${i + 1}</span><button class="nm" data-place-de="${i}">${esc(p.nom.trim() || 'Toi')}<small>${p.hote ? 'ce téléphone' : p.robot ? 'joueur IA' : s.present(p) ? 'connecté' : 'ne répond plus'}</small></button><button class="rond" data-son="${i}" aria-label="Écouter ${esc(p.nom)}">${ic('son')}</button>${p.hote ? '<span></span>' : `<button class="rond" data-oter="${i}" aria-label="Retirer ${esc(p.nom)}">${ic('croix')}</button>`}</li>`).join('') || '<li class="vide">Personne pour l’instant.</li>';
  glisser(l, (de, v) => { const [x] = s.places.splice(de, 1); s.places.splice(v, 0, x); if (v !== de) s.range = true; app.joueurs = s.noms; s.diffuser(); majSalon(); });
  const n = s.places.length, vide = s.hote && !s.hote.nom.trim(), noms = s.places.map(p => cleNom(p.nom)), double = !vide && noms.some((x, i) => x && noms.indexOf(x) !== i), c = $('[data-combien]', vue), ligne = !s.liee && Date.now() - s.debut > 7000;
  soigner(l); c.textContent = ligne ? 'Pas de connexion. Vérifie internet sur ce téléphone.' : vide && n > 1 ? 'Écris ton prénom.' : n < MIN ? `${n} joueur${n > 1 ? 's' : ''} sur ${MIN} au minimum` : double ? 'Deux joueurs ont le même prénom.' : `${n} joueurs`;
  c.classList.toggle('alerte', ligne || (n >= MIN && (vide || double))); $('[data-a="cartes"]', vue).disabled = n < MIN || !!vide || double;
  const v = $('[data-a="vibrer"]', vue); if (v) v.hidden = !s.places.some(p => !p.hote && !p.robot);
}
// Ce que voit un joueur pendant qu'il rejoint la salle.
function majRejoindre() {
  const i = app.invite, e = $('[data-etat]', vue), b = $('form .b', vue); if (!e) return; const x = i && i.refuse, abs = $('[data-absents]', vue); abs.innerHTML = '';
  b.disabled = !!(i && (i.demande || i.entre)); b.textContent = b.disabled ? 'Connexion…' : 'Entrer dans la partie'; e.classList.toggle('alerte', !!x);
  if (!i) { e.textContent = ''; return; }
  if (x) {
    e.textContent = { nom: 'Écris ton prénom.', pris: 'Ce prénom est déjà pris. Ajoute une initiale.', commencee: x.absents && x.absents.length ? 'La partie a commencé. Si tu jouais déjà, touche ton prénom.' : 'La partie a déjà commencé. Attends la prochaine.', plein: `La salle est pleine : ${MAX} joueurs au maximum.`, version: 'Vos deux téléphones n’ont pas la même version du jeu. Recharge cette page, puis réessaie.' }[x.motif] || 'Impossible d’entrer. Recharge cette page, puis réessaie.';
    if (x.absents && x.absents.length) abs.innerHTML = x.absents.map(n => `<button class="nom" data-je="${esc(n)}">${esc(n)}<small>reprendre sa place</small></button>`).join('');
    return;
  }
  const long = i.demande && Date.now() - i.debut > 11000;
  e.classList.toggle('alerte', long); e.textContent = i.entre ? 'Tu es dans la partie.' : long ? (i.liee ? 'Personne ne répond. Vérifie que la salle est ouverte sur l’autre téléphone.' : 'Pas de connexion. Vérifie internet sur ce téléphone.') : 'On cherche la salle…';
}
function garderTable() {
  feuille('<h2>Enregistrer cette table</h2><input type="text" placeholder="Famille, copains, collègues…" maxlength="24" aria-label="Nom de la table"><button class="b" data-x>Enregistrer</button>', {
    brancher: f => { const c = $('input', f); c.focus(); $('[data-x]', f).onclick = () => { const nom = c.value.trim(); if (!nom) return c.focus(); const t = lire('tables', []).filter(x => x.nom !== nom); t.unshift({ nom, joueurs: app.joueurs.slice() }); ecrire('tables', t.slice(0, 12)); fermerFeuille(true); avis(`Table « ${nom} » enregistrée.`); VUES.joueurs(); }; },
  });
}
function anonymes() {
  let n = 8; const f = feuille(`<h2>Combien de joueurs ?</h2><div class="pas" style="grid-template-columns:1fr 1fr 1fr;font-size:2.4rem"><button class="rond" data-d="-1" aria-label="Moins" style="justify-self:center">${ic('moins')}</button><span>${n}</span><button class="rond" data-d="1" aria-label="Plus" style="justify-self:center">${ic('plus')}</button></div><p class="grand">Le narrateur dira « Joueur 1 », « Joueur 2 »… dans l’ordre de la table.</p><button class="b" data-x>Créer la table</button>`);
  f.onclick = e => { const d = e.target.closest('[data-d]'); if (d) { n = Math.max(MIN, Math.min(MAX, n + +d.dataset.d)); $('.pas span', f).textContent = n; } if (e.target.closest('[data-x]')) { app.joueurs = Array.from({ length: n }, (_, i) => `Joueur ${i + 1}`); app.garder(); fermerFeuille(true); VUES.joueurs(); } };
}
function glisser(liste, deplacer) {
  liste.onpointerdown = e => {
    const p = e.target.closest('.poignee'); if (!p) return; e.preventDefault(); const li = p.closest('li'), h = li.offsetHeight, y0 = e.clientY; let de = +li.dataset.i, d = 0; const tous = $$('li', liste); li.classList.add('prise'); p.setPointerCapture(e.pointerId);
    p.onpointermove = m => { d = m.clientY - y0; const v = Math.max(0, Math.min(tous.length - 1, de + Math.round(d / h))); li.style.transform = `translateY(${d}px)`; tous.forEach((x, i) => { if (x !== li) x.style.transform = i > de && i <= v ? `translateY(${-h}px)` : i < de && i >= v ? `translateY(${h}px)` : ''; }); };
    const fin = () => { p.onpointermove = p.onpointerup = p.onpointercancel = null; const v = Math.max(0, Math.min(tous.length - 1, de + Math.round(d / h))); li.classList.remove('prise'); deplacer(de, v); };
    p.onpointerup = fin; p.onpointercancel = fin;
  };
}
const voitMorsure = () => (app.invite && app.invite.opts ? !!app.invite.opts.contamines : app.reglages.contamines);
const aVoixHaute = () => app.invite && app.invite.opts ? yeuxOuverts(app.invite.opts) : app.salon ? app.reglages.eveil === 'appels' : app.mj || (app.reglages.nuit === 'appels' && !iaIci());   // chaque rôle est appelé à voix haute
// La fiche d'un rôle : sa carte tourne sous le doigt, et son personnage parle quand on l'écoute. Les flèches passent au suivant.
function ficheRole(id, liste) {
  const l = liste || ORDRE, texte = () => { const r = ROLES[id], camp = { village: 'Avec le village', loups: 'Avec les loups', solo: 'Joue pour gagner seul' }[r.camp], n = CARTES[id].encres.length; return `<p class="rare"><span class="lunes">${lunes(id)}</span>Carte ${RARETES[n]}</p><p class="doux">${id === 'chienloup' ? 'Village ou loups, à lui de choisir' : id === 'mercenaire' ? 'Un contrat, puis le village' : camp}${r.aussi ? `. Aussi appelé ${r.aussi}` : ''}</p><p class="grand">${esc(texteDe(id, aVoixHaute() ? 'appels' : 'chacun'))}</p>${['voyante', 'enrage', 'maudit'].includes(id) ? `<p class="doux">${voitMorsure() ? 'Réglage actuel : la Voyante voit les contaminés.' : 'Réglage actuel : la Voyante ne voit pas les contaminés.'}</p>` : ''}`; };
  const f = feuille(`<div class="fiche"><h2 class="lu">${esc(titreCarte(id))}</h2><div class="tourne"><button class="rond" data-x="avant" aria-label="Carte précédente">${ic('retour')}</button><div data-place>${carte(id)}</div><button class="rond" data-x="apres" aria-label="Carte suivante">${ic('avant')}</button></div><div class="fiche" data-texte aria-live="polite">${texte()}</div></div><button class="b s" data-x="son">${ic('son')} Écouter</button><button class="b" data-x="ok">Fermer</button>`, { fermer: () => app.son.taire() });
  const montrer = pas => { const n = l.length; id = l[(l.indexOf(id) + pas + n) % n]; app.son.taire(); $('h2', f).textContent = titreCarte(id); $('[data-place]', f).innerHTML = carte(id); const c = $('h-carte', f); c.ry = pas > 0 ? 130 : -130; $('[data-texte]', f).innerHTML = texte(); soigner(f); chargerCartes([l[(l.indexOf(id) + pas + n) % n]]); };
  f.onclick = async e => {
    const x = e.target.closest('[data-x]'); if (!x) return; if (x.dataset.x === 'ok') return fermerFeuille(); if (x.dataset.x === 'avant') return montrer(-1); if (x.dataset.x === 'apres') return montrer(1);
    const qui = id, c = $('h-carte', f); await app.son.ouvrir(); app.appliquer(); await app.son.charger(app.reglages.voix); if (qui !== id) return; c.parler = () => app.son.niveau(); await app.son.dire([{ r: id }, { p: 150 }, (auCentre() && ROLES[id].appels ? 'ga_' : 'g_') + id]); c.parler = null; c.sale = true;
  };
}

// ---------- Hors ligne et installation ----------
async function toutTelecharger(avance) {
  const c = await app.son.catalogue(), sons = [...Object.values(c.ambiances), ...Object.values(c.effets)].flatMap(x => x.f).map(f => app.son.adresse(f)), voix = [...new Set(Object.values(NARRATEURS).flatMap(n => [n.piste, n.piste + '-plus', n.piste + '-bref', n.piste + '-duel', n.piste + '-mj', n.piste + '-badges', n.piste + '-demo', ...Object.keys(FETES).map(f => `${n.piste}-${f}`)]))];
  const lots = []; for (const v of voix.filter(v => !v.includes('-'))) { const p = await app.son.prenoms(v + '-noms'); for (const l of Object.keys(p.octets)) lots.push([p, l]); }
  const dessins = imagesDesCartes(), total = sons.length + lots.length + voix.length * 25 + dessins.length * .5; let k = 0;
  for (const v of voix) { await app.son.piste(v, (r, t) => avance((k + (r / t) * 25) / total)); k += 25; avance(k / total); }
  for (const [p, l] of lots) { await app.son.lot(p, l); avance(++k / total); }
  for (let i = 0; i < dessins.length; i += 6) { await Promise.all(dessins.slice(i, i + 6).map(async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); await r.arrayBuffer(); })); k += 3; avance(Math.min(1, k / total)); }
  for (const u of sons) { const r = await fetch(u); if (!r.ok) throw new Error(u); await r.arrayBuffer(); avance(++k / total); }
}
let horsLigne = false;   // proposé seulement là où ça marche vraiment
// L'encart sous « Rejoindre » : facultatif, on peut très bien jouer dans le navigateur.
const proposer = () => (vientDInstaller() ? '<div class="encart"><p><b>C’est installé.</b> Ouvre Hurlelune depuis ton écran d’accueil : ta place t’attend. Ou continue ici.</p></div>'
  : !aProposer() ? '' : `<div class="encart"><img src="icones/icone-192.png" alt="" width="52" height="52"><p><b>Mets l’appli sur ton téléphone</b>Plein écran, et sous la main pour la prochaine partie.</p><button class="b s fin" data-installer>${ic('telephone')} Installer</button></div>`);
app.proposer = proposer;
// Des prénoms à toucher, et de quoi changer la liste.
const puces = (l, aide, tous) => (l.length ? `<div class="prets">${aide ? `<p class="doux">${aide}</p>` : ''}<div class="puces">${l.map(n => `<button class="puce" data-pret="${esc(n)}">${esc(n)}</button>`).join('')}${tous && l.length > 1 && app.joueurs.length + l.length <= MAX ? `<button class="puce tous" data-tous>${app.joueurs.length ? `Les ${l.length} autres` : `Tout le monde (${l.length})`}</button>` : ''}<button class="puce crayon" data-liste-prenoms aria-label="Modifier la liste des prénoms">${ic('crayon')}</button></div></div>` : '');
function modifierPrenoms() {
  const f = feuille(`<h2>Prénoms prêts</h2><p>Sépare-les par une virgule.</p><textarea name="prenoms" rows="6" aria-label="Prénoms, séparés par une virgule" autocapitalize="words" spellcheck="false">${esc(habitues().join(', '))}</textarea><button class="b" data-ok>Enregistrer</button><button class="b s fin" data-non>Annuler</button>`);
  $('[data-non]', f).onclick = () => fermerFeuille(); $('[data-ok]', f).onclick = () => { const l = garderHabitues(lireListe($('textarea', f).value)); fermerFeuille(true); avis(l.length ? `${l.length} prénom${l.length > 1 ? 's' : ''} enregistré${l.length > 1 ? 's' : ''}.` : 'La liste est vide.'); const y = window.scrollY; if (['joueurs', 'salon', 'reglages'].includes(app.ou)) VUES[app.ou](); window.scrollTo(0, y); };
}
// Un lien #prenoms=Ana,Bob enregistre les prénoms d'un coup sur le téléphone qui l'ouvre.
function versPrenoms() {
  const m = /^#prenoms=(.+)/.exec(location.hash); if (!m) return false; let t = m[1]; try { t = decodeURIComponent(t); } catch { /* tel quel */ } history.replaceState(history.state, '', location.pathname + location.search); const l = lireListe(t.replace(/\+/g, ' ')); if (!l.length) return false; retenirPrenoms(l);
  const f = feuille(`<h2>${l.length} prénom${l.length > 1 ? 's' : ''} prêt${l.length > 1 ? 's' : ''}</h2><p class="grand">${esc(l.join(', '))}</p><p class="doux">Ils sont gardés sur ce téléphone. Quand tu crées une partie, tu les touches au lieu de les écrire. Ceux qui scannent ton QR code aussi.</p><button class="b" data-ok>C’est bon</button>`); $('[data-ok]', f).onclick = () => { fermerFeuille(); if (['joueurs', 'salon', 'reglages'].includes(app.ou)) VUES[app.ou](); }; return true;
}
const copier = () => (etapes().ailleurs && navigator.clipboard ? `<button class="b s fin" data-copier>Copier le lien, pour l’ouvrir dans ${etapes().ailleurs}</button>` : '');
async function copierLien(l) { try { await navigator.clipboard.writeText(l); avis('Lien copié.'); } catch { avis('Impossible de copier. Appuie longtemps sur l’adresse de la page.'); } }
// Un bouton quand le navigateur sait le faire, sinon les étapes à suivre.
async function installer() {
  if (enUnBouton()) { await demanderInstallation(); return; }
  const lien = ADRESSE + (app.codeLu ? '#r=' + app.codeLu : '#appli');
  const f = feuille(`<h2>Installer l’appli</h2>${listeEtapes()}${app.codeLu ? '<p class="doux">Ensuite, ouvre Hurlelune depuis ton écran d’accueil : il te ramène dans cette partie. S’il ne la retrouve pas, touche « Rejoindre une partie ».</p>' : ''}${IOS && app.codeLu ? '<p class="doux"><b>Tu l’as déjà ?</b> Ouvre-la, touche « Rejoindre une partie » et vise le même QR code.</p>' : ''}${copier()}<button class="b" data-ok>C’est compris</button>`);
  f.onclick = e => { if (e.target.closest('[data-copier]')) return copierLien(lien); if (e.target.closest('[data-ok]')) fermerFeuille(); };
}
app.installer = installer;
suivre(() => { const d = $('[data-proposer]'); if (d) { d.innerHTML = proposer(); soigner(d); } if (['accueil', 'installer'].includes(app.ou) && !feuilleOuverte()) VUES[app.ou](); });
async function lireQR() {
  let arreter = null; const f = feuille('<h2>Scanner le QR code</h2><div class="viseur"><video playsinline muted></video></div><p class="grand">Vise le QR code affiché sur l’autre téléphone.</p><button class="b s" data-non>Annuler</button>', { fermer: () => { if (arreter) arreter(); arreter = null; } }); $('[data-non]', f).onclick = () => fermerFeuille();
  try {
    const a = await scanner($('video', f), t => { const m = /[#&]r=([^&]+)/.exec(t), c = lireCode(m ? decodeURIComponent(m[1]) : t); if (!c) return false; app.codeLu = c; fermerFeuille(true); if (navigator.vibrate) navigator.vibrate(30); VUES.rejoindre(); const n = $('[name=nom]', vue); if (n && !n.value) n.focus(); return true; });
    if (f.isConnected) arreter = a; else a();
  } catch { if (f.isConnected) fermerFeuille(true); avis('La caméra est bloquée. Autorise-la dans les réglages du navigateur, ou tape le code écrit sous le QR code.', 5000); }
}

// ---------- Démarrage ----------
monter();
app.appliquerSansSon = () => { if (!(app.reglages.voix in NARRATEURS)) app.reglages.voix = 'homme'; app.son.narrateur = app.reglages.voix; app.son.timbre(app.reglages.echo, app.reglages.ton); };   // une ancienne voix a pu disparaître
app.habiller(); app.appliquerSansSon(); app.son.recalage = lire('recalage', 0); app.son.coupe = lire('sonCoupe', false);
addEventListener('pointerdown', () => { if (app.invite && (!app.son.ctx || app.son.ctx.state !== 'running')) app.son.ouvrir().then(o => { if (o && app.invite) app.invite.dire({ t: 'oreille' }); }); }, { passive: true });   // après un rechargement, le son attend un premier toucher
app.son.surEffet = entendre;
(function horloge() { battre(app.son.niveau()); requestAnimationFrame(horloge); })();
history.replaceState({ ou: 'accueil', n: 0 }, '');
addEventListener('popstate', e => {
  const remettre = () => { app.pile.pop(); app.empiler(app.ou); };   // on reste où l'on est : l'écran quitté reprend sa place
  if (feuilleOuverte() && app.ou !== 'jeu') { app.essai++; fermerFeuille(); remettre(); return; }
  if (app.ou === 'jeu' && app.jeu && !app.jeu.fini && !app.jeu.aLaFin) { remettre(); if (feuilleOuverte()) fermerFeuille(); else app.jeu.pause(); return; }
  const invite = app.jeu instanceof JeuInvite; if (app.jeu) { app.jeu.quitter(); app.jeu = null; }
  let ou = (e.state && e.state.ou) || 'accueil', n = (e.state && e.state.n) || 0; if (ou === 'jeu' || !VUES[ou] || (invite && ou === 'rejoindre')) { ou = 'accueil'; history.replaceState({ ou, n }, ''); }   // un invité qui a fini de lire la fin retrouve le menu, pas la page du code
  app.pile = app.pile.slice(0, n + 1); while (app.pile.length <= n) app.pile.push(app.pile.length ? '?' : 'accueil'); app.pile[n] = ou; app.aller(ou, true);
});
const relier = () => { if (document.hidden) return; if (app.invite) app.invite.reveiller(); if (app.salon && app.salon.canal) app.salon.canal.reveiller(); };
addEventListener('online', relier); addEventListener('pageshow', relier);
// Le QR code ouvre la page avec #r=CODE. On l'efface tout de suite de l'adresse : un code ne sert qu'à une partie.
function codeScanne() {
  const m = /[#&]r=([^&]+)/.exec(location.hash), code = m && lireCode(decodeURIComponent(m[1])); if (!code) return false;
  history.replaceState(history.state, '', location.pathname + location.search); if (app.invite && app.invite.code === code && app.jeu) return true;
  if (app.salon && app.salon.code === code) { avis('C’est ta propre salle : les autres scannent ce code.'); return true; }
  if (app.jeu) { app.jeu.quitter(); app.jeu = null; } if (app.invite) { app.invite.partir(); app.inviteFini(); }
  const s = salleRetenue(); if (!s || s.code !== code) retenirSalle(code);   // l'appli installée depuis cette page saura où aller
  app.codeLu = code; app.aller('rejoindre'); const g = inviteEnCours(); if (g && g.code === code) app.entrerSalle(g.nom, g); return true;
}
addEventListener('hashchange', () => { if (!codeScanne() && !versAppli()) versPrenoms(); });
// #appli : le QR code qui sert à installer le jeu, sans partie.
function versAppli() { if (!/^#appli/.test(location.hash)) return false; history.replaceState(history.state, '', location.pathname + location.search); if (app.ou === 'jeu') return true; app.aller('installer'); return true; }
document.addEventListener('visibilitychange', () => { if (app.ou !== 'jeu') app.musique(); if (document.hidden) { if (app.ou === 'jeu' && app.jeu && !app.jeu.fini) app.jeu.pause(true); else app.son.taire(); } else if (effacerNotifs(), relier(), app.ou === 'jeu' && app.jeu && !app.jeu.fini) app.jeu.veiller(); });
addEventListener('beforeunload', () => app.son.taire());
// Les grands volets, au lancement : sauf si on arrive par un QR code, ou si une partie attend ce téléphone.
if (!/^#(r=|appli|p)/.test(location.hash) && !inviteEnCours() && !salleRecente(600e3) && !(installee() && !partieEnCours() && salleRetenue()) && !sessionStorage.getItem('ouvert') && lire('volets', '') !== new Date().toDateString()) {
  const sonner = async () => { if (!(await app.son.ouvrir())) return false; app.appliquer(); if (app.son.coupe) return false; return (await app.son.effet('accueil', 1, true)) > 0; };
  grandsVolets({ sonner, ouverts: () => { try { sessionStorage.setItem('ouvert', '1'); } catch { /* rien */ } ecrire('volets', new Date().toDateString()); if (app.ou === 'accueil') VUES.accueil(); setTimeout(() => app.musique(), 3200); }, pret: () => app.son.catalogue().then(() => fetch(app.son.adresse('fx_accueil.mp3'))).catch(() => {}) });
}
app.aller('accueil', true);
if (!codeScanne() && !versAppli()) { const g = inviteEnCours(); if (g) { app.codeLu = g.code; app.aller('rejoindre'); app.entrerSalle(g.nom, g); } else if (salleRecente(600e3) && !partieEnCours()) { app.ouvrirSalon(); app.aller('salon'); } else if (installee() && !partieEnCours()) { const s = salleRetenue(); if (s) { app.codeLu = s.code; app.aller('rejoindre'); if (s.nom && s.id) app.entrerSalle(s.nom, s); } } }   // page rechargée en pleine partie, ou appli ouverte juste après l'avoir installée
versPrenoms();
// Une nouvelle version vient d'être rangée sur le téléphone : on la montre tout de suite, mais seulement depuis l'accueil, et jamais pendant une partie.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (app.ou === 'accueil' && !app.salon && !app.invite && !app.jeu && !feuilleOuverte()) location.reload(); }, { once: true });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(() => { horsLigne = true; const d = $('[data-sans-reseau]'); if (d) d.hidden = false; }).catch(() => {});
window.hurlelune = app; guetterMinuit(app);
