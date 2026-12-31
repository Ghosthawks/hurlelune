// Menus, préparation de la partie, réglages et palmarès.
import { ROLES, ORDRE, FAMILLES, STYLES, composer, verifier, equilibre, cartesNecessaires, totalCartes, texteDe } from './roles.js';
import { LIGNES, REGLES } from './lignes.js';
import { OPTIONS } from './moteur.js';
import { CONTES } from './contes.js';
import { DECOR, LUNE } from './decor.js';
import { Son, NARRATEURS, AMBIANCES, cleNom } from './son.js';
import { Jeu, partieEnCours } from './jeu.js';
import { lire, ecrire, oublier } from './stockage.js';
import { $, $$, esc, ic, med, ciel, gel, geler, avis, feuille, fermerFeuille, feuilleOuverte, demander } from './outils.js';

const MIN = 5, MAX = 25;
const REGLAGES = { voix: 'conteur', ambiance: 'foret', rythme: 'normal', volVoix: 1, volAmb: 0.8, sousTitres: true, ...OPTIONS };
const vue = $('#vue');

const app = {
  son: new Son(), jeu: null, ou: null, gel, pile: ['accueil'], essai: 0,
  reglages: { ...REGLAGES, ...lire('reglages', {}) },
  joueurs: lire('joueurs', []), compo: lire('compo', null), style: lire('style', 'classique'),

  regler(cle, v) {
    this.reglages[cle] = v; ecrire('reglages', this.reglages);
    if (cle === 'volVoix') this.son.volumes.voix = v; if (cle === 'volAmb') { this.son.volumes.amb = v; this.son.volumes.fx = Math.min(1.2, v * 1.15); }
    if (cle === 'voix') this.son.choisir(v); else this.son.regler();
  },
  garder() { ecrire('joueurs', this.joueurs); ecrire('compo', this.compo); ecrire('style', this.style); },
  accorder(force) {   // la composition suit le nombre de joueurs
    const n = this.joueurs.length; if (n < MIN) return;
    const change = this.compo && totalCartes(this.compo) !== cartesNecessaires(this.compo, n);
    if (force || !this.compo || (change && this.style !== 'perso')) this.compo = composer(n, this.style === 'perso' ? 'classique' : this.style);
    else if (verifier(this.compo, n).length) { this.completer(); if (verifier(this.compo, n).length) this.compo = composer(n, this.style === 'perso' ? 'classique' : this.style); }
    this.garder();
  },
  completer() { const { villageois, ...c } = this.compo, m = cartesNecessaires(c, this.joueurs.length) - totalCartes(c); this.compo = m > 0 ? { ...c, villageois: m } : c; },

  // L'historique du téléphone suit la pile des écrans : revenir à l'accueil ne laisse rien derrière soi.
  empiler(ou) { const n = this.pile.push(ou) - 1; history.pushState({ ou, n }, ''); },
  aller(ou, retour) {
    const k = this.pile.lastIndexOf(ou);
    if (!retour && k >= 0 && k < this.pile.length - 1) return history.go(k - this.pile.length + 1);
    this.essai++; this.ou = ou; this.son.taire(); fermerFeuille(true); $('#legende').textContent = '';
    if (!retour) { if (this.pile[this.pile.length - 1] === 'jeu') { this.pile[this.pile.length - 1] = ou; history.replaceState({ ou, n: this.pile.length - 1 }, ''); } else this.empiler(ou); }
    ciel('crepuscule', ou === 'accueil' ? 'accueil' : 'coin'); window.scrollTo(0, 0);
    geler(); vue.oninput = null; VUES[ou](); vue.focus({ preventScroll: true });
  },
  entrerEnJeu() { if (this.pile[this.pile.length - 1] !== 'jeu') this.empiler('jeu'); this.ou = 'jeu'; },
  // Les contes que cette table n'a pas encore entendus passent en premier.
  contes() {
    const lus = lire('contes', []), t = CONTES.map((_, i) => i).sort(() => Math.random() - 0.5);
    return t.sort((a, b) => lus.indexOf(a) - lus.indexOf(b));
  },
  async demarrer(noms, compo) {
    if (partieEnCours() && !(await demander('Une partie n’est pas finie', 'Si tu distribues de nouvelles cartes, elle sera perdue.', 'Nouvelle partie', 'Annuler'))) return;
    const essai = ++this.essai, p = feuille('<h2>Le narrateur s’installe</h2><p class="grand">La première fois, le téléphone garde sa voix en mémoire. Ensuite, le jeu marche sans internet.</p><div class="charge"><i></i></div>', { verrou: true });
    await this.son.ouvrir(); this.appliquer();
    const ok = await this.son.charger(this.reglages.voix, x => { const b = $('.charge i', p); if (b) b.style.width = `${Math.round(x * 100)}%`; }, noms);
    if (essai !== this.essai) return;   // on a changé d'avis pendant le chargement
    fermerFeuille(true);
    if (!ok) avis('Voix du narrateur indisponible : le téléphone lira les textes.', 4500);
    const opts = {}; for (const k of Object.keys(OPTIONS)) opts[k] = this.reglages[k];
    this.jeu = new Jeu(this, { noms: noms.slice(), compo: { ...compo }, opts, graine: crypto.getRandomValues(new Uint32Array(1))[0], contes: this.contes() });
    this.entrerEnJeu(); this.jeu.lancer();
  },
  async reprendrePartie() {
    const p = partieEnCours(); if (!p) return this.aller('accueil');
    const essai = ++this.essai, f = feuille('<h2>Le narrateur revient</h2><div class="charge"><i></i></div>', { verrou: true });
    await this.son.ouvrir(); this.appliquer(); await this.son.charger(this.reglages.voix, x => { const b = $('.charge i', f); if (b) b.style.width = `${Math.round(x * 100)}%`; }, p.cfg.noms); if (essai !== this.essai) return; fermerFeuille(true);
    try { this.jeu = new Jeu(this, p.cfg, p.reponses); this.entrerEnJeu(); await this.jeu.lancer(); } catch (e) { console.error(e); oublier('partie'); avis('Cette partie ne peut plus être reprise.'); this.aller('accueil'); }
  },
  appliquer() { this.son.choisir(this.reglages.voix); this.son.volumes.voix = this.reglages.volVoix; this.son.volumes.amb = this.reglages.volAmb; this.son.volumes.fx = Math.min(1.2, this.reglages.volAmb * 1.15); this.son.regler(); },
  noterPartie(s) {
    const h = lire('palmares', []); h.unshift({ d: Date.now(), g: s.gagnant, n: s.nuits, j: s.joueurs.map(p => ({ n: p.nom, r: p.role, v: s.vainqueurs.includes(p.i) ? 1 : 0, s: p.vivant ? 1 : 0, l: p.loup ? 1 : 0 })) });
    ecrire('palmares', h.slice(0, 200));
  },
};

const entete = (t, a = 'retour') => `<header class="entete"><button class="rond" data-a="${a}" aria-label="Retour">${ic('retour')}</button><h1>${t}</h1></header>`;
const inter = (cle, t, d) => `<div class="reglage"><button class="inter" role="switch" aria-checked="${!!app.reglages[cle]}" data-bascule="${cle}"><div><b>${t}</b><span>${d}</span></div><i></i></button></div>`;
const choixDe = (cle, t, d, l) => `<div class="reglage" role="radiogroup" aria-label="${t}"><b>${t}</b>${d ? `<span>${d}</span>` : ''}<div class="puces">${l.map(([v, n]) => `<button class="puce" role="radio" aria-checked="${app.reglages[cle] === v}" data-cle="${cle}" data-val='${JSON.stringify(v)}'>${n}</button>`).join('')}</div></div>`;
const brancherReglages = refaire => {
  vue.onclick = async e => {
    const b = e.target.closest('[data-bascule]'), c = e.target.closest('[data-cle]');
    if (b) { app.regler(b.dataset.bascule, !app.reglages[b.dataset.bascule]); b.setAttribute('aria-checked', app.reglages[b.dataset.bascule]); return; }
    if (c) {
      app.regler(c.dataset.cle, JSON.parse(c.dataset.val)); $$('[data-cle]', c.parentNode).forEach(x => x.setAttribute('aria-checked', x === c));
      if (c.dataset.cle === 'voix') essayerVoix(); if (c.dataset.cle === 'ambiance') essayerAmbiance();
      if (['nuit', 'temps', 'sorciere'].includes(c.dataset.cle)) { const y = window.scrollY, x = JSON.stringify([c.dataset.cle, c.dataset.val]); VUES[app.ou](); window.scrollTo(0, y); const b = $$('[data-cle]', vue).find(b => JSON.stringify([b.dataset.cle, b.dataset.val]) === x); if (b) b.focus({ preventScroll: true }); }
      return;
    }
    const a = e.target.closest('[data-a]'); if (a) refaire(a.dataset.a, a);
  };
};
async function essayerVoix() {
  const v = app.reglages.voix; await app.son.ouvrir(); app.appliquer(); avis(`${NARRATEURS[v].nom} arrive…`, 1500);
  if (await app.son.charger(v) && app.reglages.voix === v) app.son.dire(['nuit']); else app.son.dire(['nuit']);
}
// Durée de la première nuit, passages compris : autant le savoir avant de choisir.
function dureeNuit() {
  const n = app.joueurs.length, t = app.reglages.temps, main = 4, second = Math.max(8, Math.round(t * 0.7)) + main, sorciere = app.compo.sorciere && app.reglages.sorciere === 'voit';
  const min = s => { const m = Math.max(1, Math.round(s / 30) / 2); return `${String(m).replace('.5', ',5')} min`; };
  const plus = n * (t + main) + 45 + (sorciere || app.compo.cupidon ? n * second + 8 : 0);
  return `Le même pour tous, pouvoir ou non. À ${n} joueurs, la première nuit dure environ ${min(plus)}. Les suivantes sont plus courtes.`;
}
let finAmbiance;
async function essayerAmbiance() { await app.son.ouvrir(); app.appliquer(); clearTimeout(finAmbiance); app.son.ambiance(app.reglages.ambiance, 0.6); finAmbiance = setTimeout(() => { if (app.ou !== 'jeu') app.son.ambiance(null); }, 7000); }

const VUES = {
  accueil() {
    app.son.ambiance(null); const p = partieEnCours();
    vue.innerHTML = `<div class="accueil"><div><h1>Hurlelune</h1><p class="sous">Le loup-garou raconté à voix haute. Un seul téléphone pour tout le village.</p></div>
      <button class="jouer" data-a="joueurs">Jouer</button>
      <nav class="portes">${p ? '<button class="b" data-a="reprise">Reprendre la partie</button>' : ''}<div class="rang"><button data-a="guide">Personnages</button><button data-a="regles">Règles</button><button data-a="palmares">Palmarès</button><button data-a="reglages">Réglages</button></div></nav></div>`;
    vue.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; app.son.ouvrir(); if (a.dataset.a === 'reprise') app.reprendrePartie(); else app.aller(a.dataset.a); };
  },

  // ---------- 1. Les joueurs ----------
  joueurs() {
    const tables = lire('tables', []), n = app.joueurs.length;
    vue.innerHTML = `${entete("La table")}
      <p>Ajoute les joueurs dans l’ordre où ils sont assis, en tournant vers la gauche. Le narrateur les appellera par leur prénom.</p>
      <form class="ajout"><input type="text" name="nom" placeholder="Prénom" aria-label="Prénom" maxlength="400" autocomplete="off" autocapitalize="words" enterkeyhint="done"><button class="b">Ajouter</button></form>
      ${tables.length ? `<div class="puces defile">${tables.map((t, i) => `<button class="puce" data-table="${i}">${esc(t.nom)}</button>`).join('')}</div>` : ''}
      <ol class="table">${app.joueurs.map((j, i) => rangee(j, i)).join('')}</ol>
      ${n ? '' : '<p class="doux">Pas envie d’écrire les prénoms ?</p><button class="b s fin" data-a="anonymes">Créer des joueurs numérotés</button>'}
      <div class="bas"><p>${n < MIN ? (n ? `Encore ${MIN - n} joueur${MIN - n > 1 ? 's' : ''} au minimum` : `De ${MIN} à ${MAX} joueurs`) : `${n} joueurs`}</p>${n >= MIN ? '<button class="b t fin" data-a="garder">Enregistrer cette table</button>' : ''}<button class="b" data-a="cartes" ${n < MIN ? 'disabled' : ''}>Choisir les cartes</button></div>`;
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
      const t = e.target.closest('[data-table]'); if (t) { app.joueurs = tables[+t.dataset.table].joueurs.slice(); app.garder(); return VUES.joueurs(); }
      const x = e.target.closest('[data-oter]'); if (x) { app.joueurs.splice(+x.dataset.oter, 1); app.garder(); geler(); return VUES.joueurs(); }
      const s = e.target.closest('[data-son]'); if (s) return prononcer(app.joueurs[+s.dataset.son]);
      const j = e.target.closest('[data-fiche]'); if (j) return ficheJoueur(+j.dataset.fiche);
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'retour') return history.back();
      if (a.dataset.a === 'cartes') { app.accorder(); return app.aller('cartes'); }
      if (a.dataset.a === 'garder') return garderTable();
      if (a.dataset.a === 'anonymes') return anonymes();
    };
    glisser($('.table', vue));
    // Les prénoms absents des pistes du narrateur sont signalés dès que son répertoire est lu.
    const rep = NARRATEURS[app.reglages.voix].piste + '-noms';
    if (n && !app.son.pistes[rep]) app.son.prenoms(rep).then(() => { if (app.ou === 'joueurs') $$('.table li', vue).forEach((li, i) => { const x = $('small', li); if (x && app.joueurs[i]) x.textContent = SOURCE[app.son.sourceNom(app.joueurs[i])]; }); }).catch(() => {});
  },

  // ---------- 2. Les cartes ----------
  cartes() {
    const n = app.joueurs.length; if (n < MIN) return app.aller('joueurs', true);
    const defile = $('.defile', vue)?.scrollLeft || 0;
    const c = app.compo, pb = verifier(c, n), eq = equilibre(c, app.reglages.capitaine), total = totalCartes(c), besoin = cartesNecessaires(c, n);
    const avisEq = Math.abs(eq) <= 4 ? 'Partie équilibrée' : eq > 0 ? (eq > 9 ? 'Village très favorisé' : 'Village un peu favorisé') : (eq < -9 ? 'Loups très favorisés' : 'Loups un peu favorisés');
    const ligne = id => {
      const r = ROLES[id], q = c[id] || 0;
      return `<div class="role"><button class="info" style="display:contents" data-role="${id}" aria-label="${esc(r.nom)}">${med(id)}<span><b>${esc(r.pas ? r.pluriel : r.nom)}</b><span class="c">${esc(r.court)}</span></span></button>${id === 'villageois' ? `<span class="auto" title="Calculé tout seul">${q}</span>` : r.max > 1 && !r.pas ? `<div class="pas"><button class="rond" data-m="${id}" aria-label="Moins" ${q ? '' : 'disabled'}>${ic('moins')}</button><span>${q}</span><button class="rond" data-p="${id}" aria-label="Plus" ${q >= r.max ? 'disabled' : ''}>${ic('plus')}</button></div>` : `<button class="coche" role="checkbox" aria-checked="${!!q}" aria-label="${esc(r.nom)}" data-c="${id}">${q ? ic('coche') : ic('plus')}</button>`}</div>`;
    };
    const groupe = (t, l) => `<div class="famille"><h3>${t}</h3>${l.map(ligne).join('')}</div>`;
    vue.innerHTML = `${entete('Les cartes')}
      <div class="bloc"><div class="puces defile" role="radiogroup" aria-label="Style de partie">${Object.entries(STYLES).map(([k, s]) => `<button class="puce" role="radio" aria-checked="${app.style === k}" data-style="${k}">${s.nom}</button>`).join('')}</div><p class="doux">${app.style === 'perso' ? 'Ta composition personnelle.' : STYLES[app.style].detail}</p></div>
      <div class="choisies">${ORDRE.filter(r => c[r]).map(r => med(r, c[r])).join('')}</div>
      <div class="balance" aria-label="Équilibre"><div class="rail"><i style="left:${Math.max(3, Math.min(97, 50 + eq * 2.6))}%"></i></div><div><span>Loups</span><strong>${avisEq}</strong><span>Village</span></div></div>
      ${groupe('La meute', ORDRE.filter(r => ROLES[r].camp === 'loups'))}
      ${Object.entries(FAMILLES).map(([f, t]) => groupe(t, ORDRE.filter(r => ROLES[r].fam === f))).join('')}
      ${groupe('Seuls contre tous', ORDRE.filter(r => ROLES[r].camp === 'solo'))}
      <div class="bas"><p class="${pb.length ? 'alerte' : ''}">${pb.length ? esc(pb[0]) : `${total} cartes pour ${n} joueurs${besoin > n ? ', dont 2 au milieu pour le Voleur' : ''}`}</p><button class="b" data-a="veillee" ${pb.length ? 'disabled' : ''}>Régler la veillée</button></div>`;
    const d = $('.defile', vue); d.scrollLeft = defile;
    const changer = (id, q) => {
      const y = window.scrollY; app.style = 'perso'; if (q > 0) app.compo[id] = q; else delete app.compo[id];
      if (id === 'chaperon' && q && !app.compo.chasseur) { app.compo.chasseur = 1; avis('Le Chasseur est ajouté : le Chaperon rouge en a besoin.'); }
      app.completer(); app.garder(); VUES.cartes(); window.scrollTo(0, y);
    };
    vue.onclick = e => {
      const s = e.target.closest('[data-style]'); if (s) { app.style = s.dataset.style; app.accorder(true); return VUES.cartes(); }
      const m = e.target.closest('[data-m]'); if (m) return changer(m.dataset.m, (c[m.dataset.m] || 0) - 1);
      const p = e.target.closest('[data-p]'); if (p) return changer(p.dataset.p, (c[p.dataset.p] || 0) + 1);
      const k = e.target.closest('[data-c]'); if (k) return changer(k.dataset.c, c[k.dataset.c] ? 0 : ROLES[k.dataset.c].pas || 1);
      const r = e.target.closest('[data-role]'); if (r) return ficheRole(r.dataset.role);
      const a = e.target.closest('[data-a]'); if (a) { if (a.dataset.a === 'retour') history.back(); else app.aller('veillee'); }
    };
  },

  // ---------- 3. La veillée ----------
  veillee() {
    if (app.joueurs.length < MIN || !app.compo || verifier(app.compo, app.joueurs.length).length) return app.aller('joueurs', true);
    const tour = app.reglages.nuit === 'tour';
    vue.innerHTML = `${entete('La veillée')}<div>
      ${choixDe('voix', 'Narrateur', 'Touche un nom pour l’écouter.', Object.entries(NARRATEURS).map(([k, v]) => [k, v.nom]))}
      ${choixDe('nuit', 'Pendant la nuit', tour ? 'Le téléphone passe de main en main dans le noir. Chacun le garde le même temps : impossible de savoir qui a un pouvoir.' : 'Le téléphone reste au centre. Le narrateur appelle chaque rôle, qui vient le prendre sans bruit.', [['tour', 'De main en main'], ['appels', 'Au centre de la table']])}
      ${tour ? choixDe('temps', 'Temps par joueur', dureeNuit(), [[8, '8 s'], [10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s']]) : ''}
      ${tour && app.compo.sorciere ? choixDe('sorciere', 'La Sorcière', app.reglages.sorciere === 'voit' ? 'Elle joue une fois, au second tour, juste après les loups. Elle sait qui est attaqué.' : 'Elle joue au premier tour, sans savoir qui est attaqué.', [['voit', 'Après les loups'], ['aveugle', 'À l’aveugle']]) : ''}
      ${tour ? inter('contes', 'Contes de la nuit', 'Pendant que le téléphone passe, le narrateur raconte une histoire.') : ''}
      ${choixDe('ambiance', 'Ambiance de nuit', 'Elle couvre aussi le bruit des doigts sur l’écran.', Object.entries(AMBIANCES))}
      ${choixDe('rythme', 'Rythme du récit', tour ? '' : 'Et le temps laissé pour reposer le téléphone et fermer les yeux.', [['rapide', 'Rapide'], ['normal', 'Normal'], ['lent', 'Lent']])}
      ${choixDe('debat', 'Durée du débat', '', [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min'], [420, '7 min'], [600, '10 min'], [0, 'Libre']])}
      ${choixDe('parole', 'Tour de parole', 'Avant le débat, le narrateur donne la parole à chacun.', [[0, 'Non'], [15, '15 s'], [30, '30 s'], [45, '45 s']])}
      ${choixDe('vote', 'Vote', '', [['main', 'À main levée'], ['secret', 'Secret, sur le téléphone']])}
      ${choixDe('revele', 'Quand quelqu’un meurt', '', [['role', 'Montrer sa carte'], ['camp', 'Loup ou pas loup'], ['rien', 'Ne rien dire']])}
      ${inter('capitaine', 'Élire un capitaine', 'Sa voix compte double et tranche les égalités.')}
      ${inter('evenements', 'Événements du matin', 'Dès le deuxième jour, un imprévu change les règles de la journée.')}
      ${choixDe('consignes', tour ? 'Consignes du narrateur' : 'Consignes des rôles', '', [['courtes', 'Complètes la première nuit'], ['completes', 'Toujours complètes']])}
      ${inter('sousTitres', 'Sous-titres', 'Affiche aussi ce que dit le narrateur.')}
      </div><div class="bas"><button class="b" data-a="partir">Distribuer les cartes</button></div>`;
    brancherReglages(a => { if (a === 'retour') history.back(); else { app.son.ambiance(null); app.demarrer(app.joueurs, app.compo); } });
  },

  // ---------- Personnages, règles ----------
  guide() {
    const groupe = (t, l) => `<div class="famille"><h3>${t}</h3>${l.map(id => `<div class="role" style="grid-template-columns:1fr"><button class="info" style="display:grid;grid-template-columns:56px 1fr;gap:14px;align-items:center" data-role="${id}">${med(id)}<span><b>${esc(ROLES[id].pas ? ROLES[id].pluriel : ROLES[id].nom)}</b><span class="c">${esc(ROLES[id].court)}</span></span></button></div>`).join('')}</div>`;
    vue.innerHTML = `${entete('Personnages')}<p>${ORDRE.length} personnages, tous débloqués. Touche une carte pour la lire ou l’écouter.</p>
      ${groupe('La meute', ORDRE.filter(r => ROLES[r].camp === 'loups'))}${Object.entries(FAMILLES).map(([f, t]) => groupe(t, ORDRE.filter(r => ROLES[r].fam === f))).join('')}${groupe('Seuls contre tous', ORDRE.filter(r => ROLES[r].camp === 'solo'))}`;
    vue.onclick = e => { const r = e.target.closest('[data-role]'); if (r) return ficheRole(r.dataset.role); if (e.target.closest('[data-a]')) history.back(); };
  },
  regles() {
    const tour = app.reglages.nuit === 'tour', L = REGLES[tour ? 'tour' : 'appels'];
    vue.innerHTML = `${entete('Règles')}<div class="texte-long">${L.map((r, i) => `<p data-i="${i}">${esc(LIGNES[r])}</p>`).join('')}<p>En cas d’égalité, le capitaine tranche. Sans capitaine, personne n’est éliminé.</p>${tour ? '<p>Si les loups ne sont pas d’accord, ils revotent au second tour, seulement entre les joueurs déjà choisis. S’il y a encore égalité, le dernier loup tranche.</p><p>La Sorcière joue une seule fois par nuit, après les loups : elle sauve, elle empoisonne, ou elle ne fait rien.</p><p>Le premier à prendre le téléphone est tiré au hasard chaque nuit, puis on suit la table. L’ordre des prénoms ne dit rien des rôles.</p><p>Quand le temps s’arrête, le nom que tu as touché est retenu. Si tu n’as rien touché, ton pouvoir n’est pas perdu : il attend la nuit suivante. Seuls Cupidon, l’Enfant sauvage, l’Héritier et le Voleur sont obligés de choisir. Pour eux, le hasard décide.</p>' : '<p>Avec Cupidon, le Loup enragé, le Maudit, l’Héritier ou le Joueur de flûte, chaque carte porte un nom de nuit. Le narrateur s’en sert pour parler à quelqu’un devant tout le monde, sans dire qui c’est.</p>'}</div><div class="bas"><button class="b" data-a="ecouter">Écouter les règles</button></div>`;
    let lecture = false;
    vue.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'retour') return history.back();
      if (lecture) { lecture = false; app.son.taire(); a.textContent = 'Écouter les règles'; $$('.lu', vue).forEach(x => x.classList.remove('lu')); return; }
      lecture = true; a.textContent = 'Arrêter'; await app.son.ouvrir(); app.appliquer(); await app.son.charger(app.reglages.voix);
      for (let i = 0; i < L.length && lecture && app.ou === 'regles'; i++) { $$('.texte-long p', vue).forEach((p, k) => p.classList.toggle('lu', k === i)); if (!(await app.son.dire([L[i], { p: 350 }]))) break; }
      lecture = false; if (app.ou === 'regles') { a.textContent = 'Écouter les règles'; $$('.lu', vue).forEach(x => x.classList.remove('lu')); }
    };
  },

  // ---------- Palmarès ----------
  palmares() {
    const h = lire('palmares', []), q = {}, camps = {}; const C = { village: 'Le village', loups: 'Les loups', amoureux: 'Les amoureux', solitaire: 'Le Loup solitaire', flute: 'Le Joueur de flûte', assassin: 'L’Assassin', sectaire: 'Le Sectaire', ange: 'L’Ange', aucun: 'Personne' };
    for (const p of h) { camps[p.g] = (camps[p.g] || 0) + 1; for (const j of p.j) { const c = cleNom(j.n) || j.n, x = q[c] ||= { n: j.n, p: 0, v: 0, l: 0 }; x.p++; x.v += j.v; x.l += j.l; } }
    const l = Object.values(q).sort((a, b) => b.v - a.v || b.v / b.p - a.v / a.p);
    vue.innerHTML = `${entete('Palmarès')}${h.length ? `<p>${h.length} partie${h.length > 1 ? 's' : ''} jouée${h.length > 1 ? 's' : ''} sur ce téléphone.</p>
      <div class="famille"><h3>Les joueurs</h3><div class="lignes">${l.slice(0, 40).map(x => `<div><span><strong>${esc(x.n)}</strong> <span class="doux">${x.p} partie${x.p > 1 ? 's' : ''}${x.l ? `, ${x.l} fois loup` : ''}</span></span><b>${x.v} victoire${x.v > 1 ? 's' : ''}</b></div>`).join('')}</div></div>
      <div class="famille"><h3>Les camps</h3><div class="lignes">${Object.entries(camps).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${C[k]}</span><b>${v}</b></div>`).join('')}</div></div>
      <div class="famille"><h3>Dernières parties</h3><div class="lignes">${h.slice(0, 12).map(p => `<div><span>${new Date(p.d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, ${p.j.length} joueurs</span><b>${C[p.g]}</b></div>`).join('')}</div></div>
      <button class="b t" data-a="effacer">Effacer le palmarès</button>` : '<p>Aucune partie terminée pour l’instant. Les victoires de chacun s’afficheront ici.</p><button class="b" data-a="joueurs">Lancer une partie</button>'}`;
    vue.onclick = async e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'retour') return history.back(); if (a.dataset.a === 'joueurs') return app.aller('joueurs'); if (await demander('Effacer le palmarès ?', 'Toutes les parties enregistrées sur ce téléphone seront perdues.', 'Effacer')) { oublier('palmares'); VUES.palmares(); } };
  },

  // ---------- Réglages ----------
  reglages() {
    const r = app.reglages;
    vue.innerHTML = `${entete('Réglages')}<div>
      ${choixDe('voix', 'Narrateur', 'Touche un nom pour l’écouter.', Object.entries(NARRATEURS).map(([k, v]) => [k, v.nom]))}
      <label class="reglage"><b>Volume de la voix</b><input type="range" min="0" max="1.6" step=".05" value="${r.volVoix}" data-vol="volVoix"></label>
      <label class="reglage"><b>Volume de l’ambiance</b><input type="range" min="0" max="2" step=".05" value="${r.volAmb}" data-vol="volAmb"></label>
      ${choixDe('ambiance', 'Ambiance de nuit', '', Object.entries(AMBIANCES))}
      ${inter('sousTitres', 'Sous-titres', 'Affiche aussi ce que dit le narrateur.')}
      <div class="reglage" data-sans-reseau ${horsLigne ? '' : 'hidden'}><b>Jouer sans internet</b><span data-hors>Télécharge toutes les voix et toutes les ambiances.</span><div class="charge" hidden><i></i></div><button class="b s fin" data-a="hors">Tout télécharger</button></div>
      <div class="reglage" data-installer hidden><b>Installer sur le téléphone</b><span>Le jeu s’ouvre en plein écran, comme une application.</span><button class="b s fin" data-a="installer">Installer Hurlelune</button></div>
      </div><button class="b t" data-a="credits">Crédits</button>`;
    if (invite) $('[data-installer]', vue).hidden = false;
    vue.oninput = e => { const v = e.target.dataset.vol; if (v) app.regler(v, +e.target.value); };
    brancherReglages(async (a, b) => {
      if (a === 'retour') { vue.oninput = null; return history.back(); }
      if (a === 'credits') return app.aller('credits');
      if (a === 'installer' && invite) { invite.prompt(); const c = await invite.userChoice; if (c.outcome === 'accepted') { invite = null; $('[data-installer]', vue).hidden = true; } return; }
      if (a === 'hors') { b.disabled = true; const c = $('.charge', vue), t = $('[data-hors]', vue); c.hidden = false; try { await toutTelecharger(x => { c.firstChild.style.width = `${Math.round(x * 100)}%`; }); t.textContent = 'Tout est sur le téléphone. Tu peux couper internet.'; b.hidden = true; } catch { t.textContent = 'Téléchargement interrompu. Vérifie ta connexion, puis réessaie.'; b.disabled = false; } }
    });
  },
  credits() {
    vue.innerHTML = `${entete('Crédits')}<div class="texte-long"><p>Hurlelune est un jeu indépendant, gratuit et sans publicité, inspiré du jeu traditionnel du loup-garou (Mafia, créé par Dimitry Davidoff). Il n’est lié à aucun éditeur.</p><p>Silhouettes : Lorc, Delapouite, Skoll, DarkZaitzev, Caro Asercion, Cathelineau, Willdabeast et les contributeurs de game-icons.net, licence CC BY 3.0, recadrées et recolorées.</p><p>Voix : synthèse Kokoro 82M (Apache 2.0), dont la voix française vient du corpus SIWIS (CC BY 4.0).</p><p>Polices : Grenze Gotisch (Omnibus-Type) et Alegreya Sans (Huerta Tipográfica), licence OFL.</p><p>Coqs et oiseaux : enregistrements de jsbarrett et dwareing (CC0), AGFX et soundmary (CC BY 3.0), venus de Freesound.</p><p>Textes, décors et musique : créés pour Hurlelune.</p></div>`;
    vue.onclick = e => { if (e.target.closest('[data-a]')) history.back(); };
  },
};

// ---------- Joueurs : prononciation, ordre, tables ----------
const SOURCE = { narrateur: '', micro: 'enregistré au micro', telephone: 'voix du téléphone' };
const rangee = (j, i) => { const s = SOURCE[app.son.sourceNom(j)], connu = app.son.pistes[NARRATEURS[app.reglages.voix].piste + '-noms'] || app.son.perso.has(cleNom(j)); return `<li data-i="${i}"><span class="poignee" aria-hidden="true">${ic('poignee')}</span><span class="rg">${i + 1}</span><button class="nm" data-fiche="${i}">${esc(j)}<small>${connu ? s : ''}</small></button><button class="rond" data-son="${i}" aria-label="Écouter ${esc(j)}">${ic('son')}</button><button class="rond" data-oter="${i}" aria-label="Retirer ${esc(j)}">${ic('croix')}</button></li>`; };
async function prononcer(nom) { await app.son.ouvrir(); app.appliquer(); if (!(await app.son.charger(app.reglages.voix, null, [nom]))) avis('Voix indisponible pour l’instant.'); await app.son.dire(['a_toi', { n: 0 }], { noms: [nom] }); }
function ficheJoueur(i) {
  const nom = app.joueurs[i], s = app.son.sourceNom(nom), peut = !!(navigator.mediaDevices && window.MediaRecorder);
  let micro = null;
  feuille(`<h2>${esc(nom)}</h2><input type="text" value="${esc(nom)}" maxlength="18" aria-label="Prénom" autocomplete="off"><p class="grand">${{ narrateur: 'Le narrateur connaît ce prénom.', micro: 'Le narrateur utilise la prononciation que tu as enregistrée.', telephone: 'Ce prénom n’est pas dans ses pistes. Il sera lu par la voix du téléphone, sauf si tu l’enregistres.' }[s]}</p>
    <div class="deux"><button class="b s fin" data-x="ecouter">${ic('son')} Écouter</button>${peut ? `<button class="b s fin" data-x="micro">${ic('micro')} Enregistrer</button>` : ''}</div>${s === 'micro' ? '<button class="b t fin" data-x="effacer">Effacer mon enregistrement</button>' : ''}<button class="b" data-x="ok">Valider</button>`, {
    fermer: () => { if (micro) micro.arreter().catch(() => {}); },
    brancher: f => {
      const c = $('input', f), lu = () => c.value.trim().slice(0, 18) || nom;
      f.onclick = async e => {
        const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
        if (x === 'ecouter') return prononcer(lu());
        if (x === 'effacer') { await app.son.effacerPerso(nom); fermerFeuille(true); return VUES.joueurs(); }
        if (x === 'ok') { const v = lu(); if (app.joueurs.some((j, k) => k !== i && cleNom(j) === cleNom(v))) return avis(`${v} est déjà à table.`); app.joueurs[i] = v; app.garder(); fermerFeuille(true); return VUES.joueurs(); }
        if (x === 'micro') {
          if (!micro) { try { micro = await app.son.ecouterMicro(); b.innerHTML = 'J’ai fini'; b.classList.remove('s'); avis('Dis le prénom, puis touche « J’ai fini ».'); } catch { avis('Le micro n’est pas autorisé.'); } return; }
          const m = micro; micro = null; b.disabled = true;
          try { const son = await m.arreter(); if (!son) avis('Je n’ai rien entendu. Réessaie plus près du micro.'); else { await app.son.garderPerso(lu(), son); await prononcer(lu()); } } catch { avis('Enregistrement impossible.'); }
          b.disabled = false; b.classList.add('s'); b.innerHTML = `${ic('micro')} Recommencer`;
        }
      };
    },
  });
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
function glisser(liste) {
  liste.onpointerdown = e => {
    const p = e.target.closest('.poignee'); if (!p) return; e.preventDefault(); const li = p.closest('li'), h = li.offsetHeight, y0 = e.clientY; let de = +li.dataset.i, d = 0; const tous = $$('li', liste); li.classList.add('prise'); p.setPointerCapture(e.pointerId);
    p.onpointermove = m => { d = m.clientY - y0; const v = Math.max(0, Math.min(tous.length - 1, de + Math.round(d / h))); li.style.transform = `translateY(${d}px)`; tous.forEach((x, i) => { if (x !== li) x.style.transform = i > de && i <= v ? `translateY(${-h}px)` : i < de && i >= v ? `translateY(${h}px)` : ''; }); };
    const fin = () => { p.onpointermove = p.onpointerup = p.onpointercancel = null; const v = Math.max(0, Math.min(tous.length - 1, de + Math.round(d / h))); const [x] = app.joueurs.splice(de, 1); app.joueurs.splice(v, 0, x); app.garder(); const y = window.scrollY; VUES.joueurs(); window.scrollTo(0, y); };
    p.onpointerup = fin; p.onpointercancel = fin;
  };
}
function ficheRole(id) {
  const r = ROLES[id], camp = { village: 'Avec le village', loups: 'Avec les loups', solo: 'Joue pour gagner seul' }[r.camp];
  const f = feuille(`<div class="fiche">${med(id)}<div><h2>${esc(r.nom)}</h2><p class="doux">${id === 'chienloup' ? 'Village ou loups, à lui de choisir' : id === 'mercenaire' ? 'Un contrat, puis le village' : camp}</p></div></div><p class="grand">${esc(texteDe(id, app.reglages.nuit))}</p><button class="b s" data-x="son">${ic('son')} Écouter</button><button class="b" data-x="ok">Fermer</button>`, { fermer: () => app.son.taire() });
  f.onclick = async e => { const x = e.target.closest('[data-x]'); if (!x) return; if (x.dataset.x === 'ok') return fermerFeuille(); await app.son.ouvrir(); app.appliquer(); await app.son.charger(app.reglages.voix); app.son.dire([{ r: id }, { p: 150 }, (app.reglages.nuit === 'appels' && r.appels ? 'ga_' : 'g_') + id]); };
}

// ---------- Hors ligne et installation ----------
async function toutTelecharger(avance) {
  const c = await app.son.catalogue(), sons = [...Object.values(c.ambiances), ...Object.values(c.effets)].flatMap(x => x.f).map(f => app.son.adresse(f)), voix = [...new Set(Object.values(NARRATEURS).map(n => n.piste))];
  const lots = []; for (const v of voix) { const p = await app.son.prenoms(v + '-noms'); for (const l of Object.keys(p.octets)) lots.push([p, l]); }
  const total = sons.length + lots.length + voix.length * 25; let k = 0;
  for (const v of voix) { await app.son.piste(v, (r, t) => avance((k + (r / t) * 25) / total)); k += 25; avance(k / total); }
  for (const [p, l] of lots) { await app.son.lot(p, l); avance(++k / total); }
  for (const u of sons) { const r = await fetch(u); if (!r.ok) throw new Error(u); await r.arrayBuffer(); avance(++k / total); }
}
let invite = null, horsLigne = false;   // proposés seulement là où ils marchent vraiment
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; const d = $('[data-installer]'); if (d) d.hidden = false; });

// ---------- Démarrage ----------
$('#disque-lune').innerHTML = LUNE; $('#decor').innerHTML = DECOR;
app.appliquerSansSon = () => { app.son.narrateur = app.reglages.voix in NARRATEURS ? app.reglages.voix : 'conteur'; };
app.appliquerSansSon();
(function halos() { const v = app.son.niveau(); $('#lune').style.setProperty('--v', v.toFixed(3)); requestAnimationFrame(halos); })();
history.replaceState({ ou: 'accueil', n: 0 }, '');
addEventListener('popstate', e => {
  const remettre = () => { app.pile.pop(); app.empiler(app.ou); };   // on reste où l'on est : l'écran quitté reprend sa place
  if (feuilleOuverte() && app.ou !== 'jeu') { app.essai++; fermerFeuille(); remettre(); return; }
  if (app.ou === 'jeu' && app.jeu && !app.jeu.fini) { remettre(); if (feuilleOuverte()) fermerFeuille(); else app.jeu.pause(); return; }
  if (app.jeu) { app.jeu.quitter(); app.jeu = null; }
  let ou = (e.state && e.state.ou) || 'accueil', n = (e.state && e.state.n) || 0; if (ou === 'jeu' || !VUES[ou]) ou = 'accueil';
  app.pile = app.pile.slice(0, n + 1); while (app.pile.length <= n) app.pile.push(app.pile.length ? '?' : 'accueil'); app.pile[n] = ou; app.aller(ou, true);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (app.ou === 'jeu' && app.jeu && !app.jeu.fini) app.jeu.pause(true); else app.son.taire(); } else if (app.ou === 'jeu' && app.jeu && !app.jeu.fini) app.jeu.veiller(); });
addEventListener('beforeunload', () => app.son.taire());
app.aller('accueil', true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(() => { horsLigne = true; const d = $('[data-sans-reseau]'); if (d) d.hidden = false; }).catch(() => {});
window.hurlelune = app;
