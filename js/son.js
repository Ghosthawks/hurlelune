// Le narrateur, les ambiances et les bruitages (Web Audio).
import { LIGNES } from './lignes.js';
import { nomRole } from './roles.js';
import { CONTES } from './contes.js';
import { lireNoms, garderNom, effacerNom } from './stockage.js';

export const cleNom = s => s.replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const NARRATEURS = {
  homme: { nom: 'Homme', detail: 'Une voix d’homme, grave et inquiétante.', piste: 'homme', hauteur: 0.6 },
};
// L'écho et le ton se règlent à part. Le ton ralentit ou accélère la bande : plus lent, donc plus grave.
export const ECHOS = { non: 0, leger: 0.16, caverne: 0.5 }, TONS = { grave: 0.91, normal: 1, vif: 1.08 };
export const AMBIANCES = { hasard: 'Surprise', foret: 'Forêt', feu: 'Feu de camp', pluie: 'Pluie', orage: 'Orage', vent: 'Vent d’hiver', marais: 'Marais', mystere: 'Musique', aucune: 'Silence' };
export const FONDS = Object.keys(AMBIANCES).filter(k => !['hasard', 'aucune'].includes(k));   // « Surprise » en change chaque nuit

// Chaque soirée à thème a sa propre piste : ses phrases (an_…) et son conte. Les badges aussi (bd_…).
const PISTE_DE_FETE = { bd: 'badges', an: 'an', hw: 'halloween', nl: 'noel', am: 'amour', ...Object.fromEntries(CONTES.map((c, i) => [`c${i}`, c.fete]).filter(x => x[1])) }, suiteDe = id => { if (id.startsWith('b_') || id === 'appele1') return '-bref'; if (id.startsWith('demo')) return '-demo'; if (id.startsWith('du_')) return '-duel'; const f = PISTE_DE_FETE[id.split('_')[0]]; return f && id.includes('_') ? '-' + f : id.startsWith('mj_') ? '-mj' : /^(c\d+_|g_|ga_|regles)/.test(id) ? '-plus' : ''; };
const AVANCE = 480, AVANCE_FX = 360;   // le temps que le message arrive partout avant l'heure dite (ms)
const dormir = ms => new Promise(r => setTimeout(r, ms));

export class Son {
  constructor() {
    this.ctx = null; this.pistes = {}; this.enCours = {}; this.tampons = new Map(); this.sources = new Set(); this.jeton = 0;
    this.volumes = { voix: 1, amb: 0.8, fx: 0.9 }; this.narrateur = 'homme'; this.echoVoix = 'non'; this.ton = 'normal'; this.ambNom = null; this.amb = null; this.derniere = {}; this.vibre = 0;
    this.parle = false; this.niveauLisse = 0; this.perso = new Map(); this.liste = null; this.sourdine = false; this.partage = null; this.recalage = 0; this.boucle = null; this.coupe = false; this.surClip = null;   // surClip : prévient l'écran quand une phrase commence
    lireNoms().then(m => { this.perso = m; });
  }

  // À appeler depuis un geste (obligatoire sur téléphone).
  async ouvrir() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return false;
      const c = this.ctx = new C({ latencyHint: 'playback' });
      const g = v => { const x = c.createGain(); x.gain.value = v; return x; };
      this.sortie = c.createDynamicsCompressor(); this.sortie.threshold.value = -6; this.sortie.ratio.value = 8; this.sortie.attack.value = 0.003; this.sortie.release.value = 0.2;
      this.maitre = g(1); this.maitre.connect(this.sortie); this.sortie.connect(c.destination);
      this.gVoix = g(this.volumes.voix); this.gVoix.connect(this.maitre);
      this.analyse = c.createAnalyser(); this.analyse.fftSize = 512; this.echantillon = new Uint8Array(512);
      this.entree = g(1); this.entree.connect(this.gVoix); this.entree.connect(this.analyse);
      this.echo = c.createConvolver(); this.echo.buffer = this.caverne(); this.gEcho = g(0); this.entree.connect(this.gEcho); this.gEcho.connect(this.echo); this.echo.connect(this.gVoix);
      this.gAmb = g(this.volumes.amb); this.baisse = g(1); this.gAmb.connect(this.baisse); this.baisse.connect(this.maitre);
      this.gFx = g(this.volumes.fx); this.gFx.connect(this.maitre);
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* rien */ }
    }
    if (this.ctx.state !== 'running') { try { await Promise.race([this.ctx.resume(), dormir(800)]); } catch { /* rien */ } }
    this.regler();
    return this.ctx.state === 'running';
  }
  caverne() {
    const c = this.ctx, n = Math.floor(c.sampleRate * 2.6), b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let f = 0; for (let i = 0; i < n; i++) { const t = i / n; f += ((Math.random() * 2 - 1) - f) * (0.55 - 0.45 * t); d[i] = f * Math.pow(1 - t, 2.6) * (i < 900 ? i / 900 : 1); } }
    return b;
  }
  regler() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.gVoix.gain.setTargetAtTime(this.volumes.voix, t, 0.05); this.gAmb.gain.setTargetAtTime(this.volumes.amb, t, 0.1); this.gFx.gain.setTargetAtTime(this.volumes.fx, t, 0.05);
    this.gEcho.gain.setTargetAtTime(ECHOS[this.echoVoix] ?? 0, t, 0.05);
  }
  choisir(n) { if (NARRATEURS[n]) { this.narrateur = n; this.regler(); } }
  timbre(echo, ton) { if (echo in ECHOS) this.echoVoix = echo; if (ton in TONS) this.ton = ton; this.regler(); }
  get allure() { return { ...NARRATEURS[this.narrateur], vitesse: TONS[this.ton] || 1 }; }
  repertoire() { return NARRATEURS[this.narrateur].piste; }
  get suspendu() { return this.ctx && this.ctx.state === 'suspended'; }
  suspendre() { this.annoncer({ k: 'pause' }); if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); try { speechSynthesis.cancel(); } catch { /* rien */ } }
  async reprendre() { if (!this.ctx) return; try { await this.ctx.resume(); } catch { /* rien */ } this.redireAmbiance(); }

  // ---------- Chargement ----------
  async telecharger(url, avance) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' : ' + r.status);
    const total = +r.headers.get('content-length') || 0;
    if (!r.body || !avance) return r.arrayBuffer();
    const l = r.body.getReader(), bouts = []; let recu = 0;
    for (;;) { const { done, value } = await l.read(); if (done) break; bouts.push(value); recu += value.length; avance(recu, total); }
    const tout = new Uint8Array(recu); let o = 0; for (const b of bouts) { tout.set(b, o); o += b.length; }
    return tout.buffer;
  }
  piste(nom, avance) {
    if (this.pistes[nom]) return Promise.resolve(this.pistes[nom]);
    if (!this.enCours[nom]) {
      this.enCours[nom] = (async () => {
        const index = await (await fetch(`audio/${nom}.json`)).json();
        const data = await this.telecharger(`audio/${nom}.mp3?t=${index.octets}`, avance && (r => avance(r, index.octets)));
        if (data.byteLength !== index.octets) throw new Error('Piste incomplète');
        return (this.pistes[nom] = { nom, clips: index.clips, data });
      })().finally(() => { delete this.enCours[nom]; });
    }
    return this.enCours[nom];
  }
  // Les prénoms : un index, puis un fichier par initiale, chargé seulement si un joueur en a besoin.
  prenoms(nom) {
    if (this.pistes[nom]) return Promise.resolve(this.pistes[nom]);
    return (this.enCours[nom] ||= fetch(`audio/${nom}.json`).then(r => { if (!r.ok) throw new Error(nom); return r.json(); }).then(x => (this.pistes[nom] = { nom, clips: x.clips, octets: x.octets, lots: {} })).finally(() => { delete this.enCours[nom]; }));
  }
  lot(p, l, avance) {
    return (p.lots[l] ||= this.telecharger(`audio/${p.nom}-${l}.mp3?t=${p.octets[l]}`, avance).then(d => { if (d.byteLength !== p.octets[l]) throw new Error('Lot incomplet'); return d; }).catch(e => { delete p.lots[l]; throw e; }));
  }
  async clipNom(p, cle) { const c = p.clips[cle], d = await this.lot(p, cle[0]); return this.decoder(p.nom + '/' + cle, () => d.slice(c[0], c[0] + c[1]), c[2]); }
  async catalogue() { return this.liste || (this.liste = await (await fetch('audio/sons.json')).json()); }
  // mj : les phrases dites quand un maître du jeu tient le seul téléphone.
  async charger(narrateur, avance, noms = [], mj = false, fete = '') {
    const n = NARRATEURS[narrateur].piste; let voix = 0, lots = 0;
    const maj = () => { if (avance) avance(Math.min(1, voix * 0.8 + lots * 0.2)); };
    const lire = this.piste(n, (r, t) => { voix = r / t; maj(); });
    const appeler = this.prenoms(n + '-noms').then(async p => {
      const l = [...new Set(noms.map(cleNom).filter(c => p.clips[c]).map(c => c[0]))]; let k = 0;
      await Promise.allSettled(l.map(x => this.lot(p, x).then(() => { lots = ++k / l.length; maj(); }))); lots = 1; maj();
    });
    const r = await Promise.allSettled([lire, appeler, this.piste(n + '-bref'), this.piste(n + '-duel'), mj ? this.piste(n + '-mj') : null, fete ? this.piste(n + '-' + fete) : null]);
    if (r[0].status === 'fulfilled') this.piste(n + '-plus').catch(() => {}).then(() => this.piste(n + '-badges')).catch(() => {});   // le reste arrive pendant la partie
    return r[0].status === 'fulfilled';
  }
  async decoder(cle, lireOctets, ms) {
    const deja = this.tampons.get(cle);
    if (deja) { this.tampons.delete(cle); this.tampons.set(cle, deja); return deja; }
    const b = await this.ctx.decodeAudioData(await lireOctets());
    const r = { b, s: ms ? ms / 1000 : b.duration };
    this.tampons.set(cle, r);
    while (this.tampons.size > 80) this.tampons.delete(this.tampons.keys().next().value);
    return r;
  }
  async clip(piste, id) {
    let p = piste, c = p && p.clips[id];
    if (!c && suiteDe(id)) { p = await this.piste((p ? p.nom : this.repertoire()) + suiteDe(id)).catch(() => null); c = p && p.clips[id]; }   // contes, fiches, règles, maître du jeu, fêtes : d'autres pistes
    return c ? this.decoder(p.nom + '/' + id, () => p.data.slice(c[0], c[0] + c[1]), c[2]) : null;
  }

  // ---------- Parole ----------
  sourceNom(nom) {
    const cle = cleNom(nom), p = NARRATEURS[this.narrateur].piste, noms = this.pistes[p + '-noms'];
    if (this.perso.has(cle)) return 'micro';
    if (noms && noms.clips[cle]) return 'narrateur';
    if (/^joueur(\d+)$/.test(cle) && +cle.slice(6) <= 25) return 'narrateur';
    return 'telephone';
  }
  resoudre(s, noms) {
    const p = this.pistes[NARRATEURS[this.narrateur].piste], pn = this.pistes[NARRATEURS[this.narrateur].piste + '-noms'];
    if (typeof s === 'string') {
      const l = LIGNES[s]; let id = s, texte = l;
      if (Array.isArray(l)) { let i = Math.floor(Math.random() * l.length); if (l.length > 1 && this.derniere[s] === i) i = (i + 1) % l.length; this.derniere[s] = i; id = `${s}~${i}`; texte = l[i]; }
      return { id, texte, son: () => this.clip(p, id), ref: this.reference(p, id) };
    }
    if (s.p) return { pause: s.p / 1000 };   // un bruitage dans la phrase : { fx, t }, « t » est le temps qu'on lui laisse avant la suite
    if (s.fx) return { fx: s.fx, t: s.t ?? 0.7, gain: s.g ?? 1 };
    if (s.r) return { texte: nomRole(s.r), son: () => this.clip(p, 'r_' + s.r), ref: this.reference(p, 'r_' + s.r) };
    if (s.s !== undefined) return { texte: LIGNES['nuit_' + s.s], son: () => this.clip(p, 'nuit_' + s.s), ref: this.reference(p, 'nuit_' + s.s) };
    if (s.n !== undefined) {
      const nom = noms[s.n], cle = cleNom(nom);
      let son = () => Promise.resolve(null), ref = null;
      if (this.perso.has(cle)) son = async () => this.persoTampon(cle);
      else if (pn && pn.clips[cle]) { son = () => this.clipNom(pn, cle); ref = { n: cle, d: pn.clips[cle][2] / 1000 }; }
      else if (p && p.clips[cle] && /^joueur\d+$/.test(cle)) { son = () => this.clip(p, cle); ref = this.reference(p, cle); }
      return { texte: nom, son, ref, nom: 1, rang: s.n };
    }
    return null;
  }
  reference(p, id) { const q = p && (p.clips[id] ? p : this.pistes[p.nom + (suiteDe(id) || '-plus')]), c = q && q.clips[id]; return c ? { c: id, d: c[2] / 1000 } : null; }
  persoTampon(cle) {
    const e = this.perso.get(cle), b = this.ctx.createBuffer(1, e.d.length, e.sr); b.copyToChannel(e.d, 0); return { b, s: b.duration, vrai: 1 };
  }
  jouer(b, quand, vers, vitesse = 1, gain = 1) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = gain; s.connect(g); g.connect(vers);
    s.start(Math.max(quand, this.ctx.currentTime)); return { s, g };
  }
  async jusqua(t, jeton) { while (jeton === this.jeton) { const r = t - this.ctx.currentTime; if (r <= 0) return true; await dormir(Math.min(120, Math.max(8, r * 1000))); } return false; }

  // ---------- Le même son, au même instant, sur tous les téléphones ----------
  // Chez l'hôte, partage = { hote: 1, envoyer }. Chez un joueur, partage = { heure } : ce qu'il faut ajouter à son horloge pour lire celle de l'hôte.
  // Chaque son part avec une petite avance et l'heure exacte où il doit être entendu.
  get hoteDuSon() { return !!(this.partage && this.partage.hote && this.partage.actif()); }
  annoncer(m) { if (this.hoteDuSon) this.partage.envoyer({ t: 'son', v: this.narrateur, q: this.ton, e: this.echoVoix, ...m }); }
  // À quel instant du contexte audio lancer un son pour qu'on l'entende à l'heure « ms » de cette horloge ? Le retard du haut-parleur est compté.
  quand(ms) {
    const c = this.ctx; let t = null;
    try { const o = c.getOutputTimestamp && c.getOutputTimestamp(); if (o && o.performanceTime > 0 && o.contextTime > 0 && Math.abs(performance.now() - o.performanceTime) < 1500) t = o.contextTime + (ms - o.performanceTime) / 1000; } catch { /* non mesurable */ }
    if (t === null) t = c.currentTime + (ms - performance.now()) / 1000 - (c.outputLatency || c.baseLatency || 0);
    return t + this.recalage / 1000;
  }
  // Un son en retard commence en cours de route, pour rester avec les autres.
  poser(b, t, vers, vitesse = 1, gain = 1) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), n = this.ctx.currentTime + 0.01; s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = gain; s.connect(g); g.connect(vers);
    if (t >= n) s.start(t); else { const saut = (n - t) * vitesse; if (saut > b.duration - 0.03) return null; s.start(n, saut); } return { s, g };
  }
  // l : [{ c: phrase | n: prénom | f: bruitage, t: secondes après le départ }]. Le départ est donné à l'heure de ce téléphone.
  jouerPlan(l, depart, jeton, texte) {
    const v = this.allure, p = this.pistes[v.piste], pn = this.pistes[v.piste + '-noms'];
    for (const x of l) {
      const quoi = x.f ? this.fichier(x.f) : x.n ? (pn && pn.clips[x.n] ? this.clipNom(pn, x.n) : Promise.resolve(null)) : this.clip(p, x.c);
      quoi.catch(() => null).then(d => { if (!d || jeton !== this.jeton || !this.ctx) return; const y = this.poser(d.b, this.quand(depart + x.t * 1000), x.f ? this.gFx : this.entree, x.f ? 1 : v.vitesse, x.g ?? 1); if (y && !x.f) { this.sources.add(y); y.s.onended = () => this.sources.delete(y); } });
      if (texte && x.texte) setTimeout(() => { if (jeton === this.jeton) texte(x.texte, { nom: !!x.n }); }, Math.max(0, depart + x.t * 1000 - performance.now()));
      if (x.c && this.surClip) setTimeout(() => { if (jeton === this.jeton && this.surClip) this.surClip(x.c); }, Math.max(0, depart + x.t * 1000 - performance.now()));
    }
  }
  async direEnsemble(morceaux, jeton, v, texte) {
    const l = []; let t = 0;
    for (const m of morceaux) {
      if (m.pause) { t += m.pause; continue; }
      if (m.fx) { const f = await this.tirerEffet(m.fx); if (f) l.push({ f, t, g: m.gain }); t += m.t; continue; }
      l.push({ ...(m.ref.n ? { n: m.ref.n } : { c: m.ref.c }), t, texte: m.texte }); t += m.ref.d / v.vitesse + this.silence(m) / v.vitesse;
    }
    if (jeton !== this.jeton) return false; const depart = performance.now() + AVANCE;
    this.annoncer({ k: 'dire', h: depart, l: l.map(({ texte: _, ...x }) => ({ ...x, t: +x.t.toFixed(3) })), d: +t.toFixed(2) }); this.parle = true; this.baisse.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.25);
    this.jouerPlan(l, depart, jeton, texte); let reste = depart + t * 1000 - performance.now(), avant = performance.now();
    while (reste > 0) { await dormir(Math.min(60, reste)); if (jeton !== this.jeton) return false; const n = performance.now(); if (this.ctx.state === 'running') reste -= n - avant; avant = n; }   // la pause arrête aussi l'attente
    this.parle = false; this.baisse.gain.setTargetAtTime(1, this.ctx.currentTime, 0.6); return true;
  }
  silence(m) { return /(\.\.\.|…)$/.test(m.texte) ? 0.34 : /,$/.test(m.texte) ? 0.02 : m.nom ? 0.2 : 0.16; }
  // Chez un joueur : l'hôte annonce un son, on le joue à la même heure que lui.
  recevoirSon(x) {
    if (x.k === 'dire' || x.k === 'stop') this.jalonner(x);
    if (x.k === 'fx' && this.surEffet && (this.coupe || !this.ctx || this.ctx.state !== 'running')) this.surEffet(x.n, 300);   // sans le son, l'image suit quand même
    if (this.coupe || !this.ctx || this.ctx.state !== 'running' || !this.partage || !this.partage.heure) return; const heure = this.partage.heure(); if (heure === null) return; const depart = x.h - heure;
    if (NARRATEURS[x.v]) this.narrateur = x.v; this.timbre(x.e, x.q);   // la même voix que l'hôte, réglée pareil
    if (x.k === 'dire') { const jeton = ++this.jeton; this.couper(); this.parle = true; this.baisse.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.25); this.jouerPlan(x.l, depart, jeton); setTimeout(() => { if (jeton === this.jeton) { this.parle = false; this.baisse.gain.setTargetAtTime(1, this.ctx.currentTime, 0.6); } }, Math.max(0, depart + x.d * 1000 - performance.now())); }
    else if (x.k === 'stop') { this.jeton++; this.couper(); }
    else if (x.k === 'fx') { if (this.surEffet) this.surEffet(x.n, Math.max(0, depart - performance.now())); this.fichier(x.f).then(d => this.poser(d.b, this.quand(depart), this.gFx, 1, x.g)).catch(() => {}); }
    else if (x.k === 'amb') this.ambiance(x.n, 1.6, { depart, pos: x.p });
    else if (x.k === 'pause') { this.jeton++; this.couper(); this.ambiance(null, 0.4); }
  }
  // Même muet, ce téléphone sait à quel moment un prénom est dit : l'image tombe avec la voix.
  jalonner(x) {
    for (const t of this.jalons || []) clearTimeout(t); this.jalons = []; if (x.k === 'stop') { if (this.surArret) this.surArret(); return; }
    const h = this.partage && this.partage.heure ? this.partage.heure() : null; if (h === null) return; const d = x.h - h - performance.now();
    for (const y of x.l) if (y.n) this.jalons.push(setTimeout(() => this.surNom && this.surNom(y.n), Math.max(0, d + y.t * 1000)));
    this.jalons.push(setTimeout(() => this.surFin && this.surFin(), Math.max(0, d + x.d * 1000)));
  }
  // Ce qu'il faut à un téléphone qui arrive en cours de route.
  positionAmbiance() { const b = this.boucle; if (!b || !this.ambNom || !this.ctx || this.ctx.state !== 'running') return null; const h = performance.now() + 300, L = b.fin - b.debut, pos = b.debut + ((((b.pos - b.debut + (this.quand(h) - b.t)) % L) + L) % L); return { t: 'son', v: this.narrateur, q: this.ton, e: this.echoVoix, k: 'amb', n: this.ambNom, h, p: +pos.toFixed(3) }; }
  redireAmbiance() { const x = this.positionAmbiance(); if (x) this.annoncer(x); }

  // Les pistes dont ces phrases ont besoin sont-elles là ? On attend celles qui manquent, trois secondes au plus.
  async prete(suite) {
    const p = NARRATEURS[this.narrateur].piste, manque = () => [...new Set(suite.filter(s => typeof s === 'string').map(suiteDe))].filter(x => x && !this.pistes[p + x]).map(x => p + x), l = manque();
    if (l.length) await Promise.race([Promise.allSettled(l.map(x => this.piste(x))), dormir(3000)]); return !manque().length;
  }

  // Dit une suite de morceaux. Renvoie vrai si tout a été dit, faux si on l'a interrompu.
  async dire(suite, { noms = [], texte } = {}) {
    const jeton = ++this.jeton; this.couper();
    if (this.hoteDuSon) { await this.prete(suite); if (jeton !== this.jeton) return false; }   // pour parler partout à la fois, il faut connaître la durée de chaque phrase
    const v = this.allure, morceaux = suite.map(s => this.resoudre(s, noms)).filter(Boolean);
    if (!this.ctx || this.ctx.state === 'closed') {   // aucun son possible : on laisse le temps de lire
      for (const m of morceaux) { if (m.texte) { if (texte) texte(m.texte, { nom: !!m.nom }); if (m.id && this.surClip) this.surClip(m.id); await dormir(500 + m.texte.length * 45); } else if (m.pause) await dormir(m.pause * 1000); if (jeton !== this.jeton) return false; }
      return true;
    }
    if (this.hoteDuSon && this.ctx.state === 'running' && morceaux.every(m => m.ref || m.pause || m.fx)) return this.direEnsemble(morceaux, jeton, v, texte);
    const prets = morceaux.map(m => (m.son ? m.son().catch(() => null) : null));
    this.parle = true; this.baisse.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.25);
    let t = this.ctx.currentTime + 0.06;
    const lancer = m => { if (texte) texte(m.texte, { nom: !!m.nom }); if (m.id && this.surClip) this.surClip(m.id); }, legende = (m, quand) => { (async () => { if (await this.jusqua(quand, jeton)) lancer(m); })(); };
    for (let i = 0; i < morceaux.length; i++) {
      const m = morceaux[i];
      if (m.pause) { t += m.pause; continue; }
      if (m.fx) { if (!(await this.jusqua(t - 0.05, jeton))) return false; this.effet(m.fx, m.gain); t = Math.max(t, this.ctx.currentTime) + m.t; continue; }
      const d = await prets[i];
      if (jeton !== this.jeton) return false;
      t = Math.max(t, this.ctx.currentTime + 0.02);
      const vit = d && d.vrai ? 1 : v.vitesse;
      if (d) {
        const x = this.jouer(d.b, t, this.entree, vit); this.sources.add(x); x.s.onended = () => this.sources.delete(x);
        legende(m, t); t += d.s / vit;
      } else {
        if (!(await this.jusqua(t, jeton))) return false;
        lancer(m);
        let dit = this.sourdine ? false : await this.telephone(m.texte, v, jeton);
        if (jeton !== this.jeton) return false;
        if (!dit && m.rang !== undefined) { const r = await this.clip(this.pistes[v.piste], 'joueur' + (m.rang + 1)); if (r) { const x = this.jouer(r.b, this.ctx.currentTime, this.entree, v.vitesse); this.sources.add(x); await this.jusqua(this.ctx.currentTime + r.s / v.vitesse, jeton); dit = true; } }
        if (!dit) await dormir(300 + m.texte.length * 55);
        t = this.ctx.currentTime;
      }
      t += this.silence(m) / v.vitesse;
    }
    if (!(await this.jusqua(t, jeton))) return false;
    this.parle = false; this.baisse.gain.setTargetAtTime(1, this.ctx.currentTime, 0.6);
    return true;
  }
  voixTelephone() { try { const l = speechSynthesis.getVoices().filter(x => /^fr/i.test(x.lang)); return l.find(x => /fr[-_]FR/i.test(x.lang) && x.localService) || l.find(x => /fr[-_]FR/i.test(x.lang)) || l[0] || null; } catch { return null; } }
  telephone(texte, v, jeton) {
    return new Promise(fini => {
      const voix = this.voixTelephone();
      if (!voix) return fini(false);
      const u = new SpeechSynthesisUtterance(texte); u.voice = voix; u.lang = voix.lang; u.rate = 0.95; u.pitch = v.hauteur; u.volume = Math.min(1, this.volumes.voix);
      let clos = false; const clore = r => { if (!clos) { clos = true; clearInterval(g); fini(r); } };
      u.onend = () => clore(true); u.onerror = () => clore(false);
      const debut = Date.now(), g = setInterval(() => { if (jeton !== this.jeton) clore(false); else if (Date.now() - debut > 2500 + texte.length * 130) clore(true); }, 100);
      try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { clore(false); }
    });
  }
  couper() {
    for (const { s, g } of this.sources) { try { g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); s.stop(this.ctx.currentTime + 0.15); } catch { /* déjà fini */ } }
    this.sources.clear();
    try { speechSynthesis.cancel(); } catch { /* rien */ }
    this.parle = false; if (this.baisse) this.baisse.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4);
  }
  taire() { this.jeton++; this.couper(); this.annoncer({ k: 'stop' }); }
  niveau() {
    let cible = 0;
    if ((this.parle || performance.now() < this.vibre) && this.analyse) { this.analyse.getByteTimeDomainData(this.echantillon); let e = 0; for (const x of this.echantillon) { const y = (x - 128) / 128; e += y * y; } cible = Math.min(1, Math.sqrt(e / this.echantillon.length) * 5.5); }
    this.niveauLisse += (cible - this.niveauLisse) * (cible > this.niveauLisse ? 0.45 : 0.12);
    return this.niveauLisse;
  }

  // ---------- Bruitages et ambiances ----------
  adresse(f) { return `audio/${f}?v=${this.liste ? this.liste.v || 1 : 1}`; }
  async fichier(f) { return this.decoder('son/' + f, async () => (await fetch(this.adresse(f))).arrayBuffer()); }
  async preparer(effets) { try { const c = await this.catalogue(); await Promise.allSettled(effets.flatMap(e => c.effets[e] ? [].concat(c.effets[e].f) : []).map(f => this.fichier(f))); } catch { /* hors ligne sans cache */ } }
  async tirerEffet(nom) { try { const e = (await this.catalogue()).effets[nom]; if (!e) return null; const l = [].concat(e.f); return l[Math.floor(Math.random() * l.length)]; } catch { return null; } }
  // ici : seulement sur ce téléphone (tic-tac, petits bruits d'un mini-jeu).
  async effet(nom, gain = 1, ici = nom === 'tic') {
    if (this.surEffet) this.surEffet(nom, this.hoteDuSon && !ici ? AVANCE_FX : 0);   // l'image suit le son
    if (!this.ctx || this.ctx.state !== 'running' || (this.coupe && nom !== 'chouette')) return 0;
    try {
      const f = await this.tirerEffet(nom); if (!f) return 0; const ensemble = this.hoteDuSon && !ici, h = performance.now() + AVANCE_FX; if (ensemble) this.annoncer({ k: 'fx', f, g: gain, h, n: nom });
      const d = await this.fichier(f); if (ensemble) this.poser(d.b, this.quand(h), this.gFx, 1, gain); else this.jouer(d.b, 0, this.gFx, 1, gain); return d.b.duration;
    } catch { return 0; }
  }
  // La roue : un petit coup de bois à chaque cheville, fabriqué ici, sur ce téléphone seulement. Quand elle file, il se fait discret ; quand elle ralentit, on l'entend mieux.
  tocs(coups) {
    if (!this.ctx || this.ctx.state !== 'running' || this.coupe) return () => {}; const c = this.ctx, z = c.createGain(), t0 = c.currentTime + 0.03; z.connect(this.gFx);
    if (!this.copeau) { const b = this.copeau = c.createBuffer(1, Math.round(c.sampleRate * 0.03), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / d.length) * 7); }
    for (const { t, v } of coups) {
      const q = t0 + t, fort = 0.05 + 0.2 * (1 - Math.min(1, v * 1.25)) ** 1.5, ton = 1 + (Math.random() - 0.5) * 0.14, o = c.createOscillator(), g = c.createGain(), n = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain();
      o.frequency.setValueAtTime(330 * ton, q); o.frequency.exponentialRampToValueAtTime(170 * ton, q + 0.05); g.gain.setValueAtTime(0.0001, q); g.gain.exponentialRampToValueAtTime(fort, q + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, q + 0.085); o.connect(g).connect(z); o.start(q); o.stop(q + 0.1);
      n.buffer = this.copeau; f.type = 'bandpass'; f.frequency.value = 1350 * ton; f.Q.value = 1.6; h.gain.value = fort * 0.55; n.connect(f).connect(h).connect(z); n.start(q);
    }
    return () => { try { z.gain.setTargetAtTime(0, c.currentTime, 0.02); setTimeout(() => z.disconnect(), 200); } catch { /* déjà arrêté */ } };
  }
  // Le loup de l'accueil : il hurle sur ce téléphone seulement, et la lune tremble comme sous la voix du narrateur.
  async hurler() { try { const f = await this.tirerEffet('hurlement'); if (!f) return; const { b } = await this.fichier(f); this.jouer(b, 0, this.entree, 1, 0.9); this.vibre = performance.now() + b.duration * 1000; } catch { /* hors ligne, sans les voix */ } }
  async ambiance(nom, fondu = 1.6, avec = null) {
    if (!this.ctx || (this.ambNom === nom && !avec)) return;
    this.ambNom = nom; this.boucle = null; if (!nom || nom === 'aucune') this.annoncer({ k: 'amb', n: null, h: performance.now() });
    const t = this.ctx.currentTime, vieille = this.amb; this.amb = null;
    if (vieille) { vieille.g.gain.setTargetAtTime(0, t, fondu / 3); vieille.s.stop(t + fondu * 2); }
    if (!nom || nom === 'aucune') return;
    try {
      const a = (await this.catalogue()).ambiances[nom], d = await this.fichier(a.f);
      if (this.ambNom !== nom) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = d.b; s.loop = true; s.loopStart = a.debut; s.loopEnd = a.fin; g.gain.value = 0;
      const L = a.fin - a.debut, h = avec ? avec.depart : performance.now() + AVANCE_FX, n = this.ctx.currentTime + 0.02; let pos = avec ? avec.pos : a.debut + Math.random() * (L - 1), t = this.hoteDuSon || avec ? this.quand(h) : n;
      if (t < n) { pos = a.debut + ((((pos - a.debut + n - t) % L) + L) % L); t = n; }
      s.connect(g); g.connect(this.gAmb); s.start(t, pos); g.gain.setTargetAtTime(nom === 'village' ? 0.45 : 1, t, fondu / 2.5); this.amb = { s, g }; this.boucle = { t, pos, debut: a.debut, fin: a.fin }; if (this.hoteDuSon) this.redireAmbiance();
    } catch { this.ambNom = null; }
  }

  // ---------- Prénoms enregistrés au micro ----------
  async ecouterMicro() {
    await this.ouvrir();
    const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    const r = new MediaRecorder(flux), bouts = []; r.ondataavailable = e => bouts.push(e.data); r.start();
    return {
      arreter: () => new Promise((ok, non) => {
        r.onstop = async () => {
          flux.getTracks().forEach(x => x.stop());
          try { ok(this.nettoyer(await this.ctx.decodeAudioData(await new Blob(bouts, { type: r.mimeType }).arrayBuffer()))); } catch (e) { non(e); }
        };
        r.stop();
      }),
    };
  }
  nettoyer(b) {   // coupe les silences et remet au niveau du narrateur
    const x = b.getChannelData(0), h = Math.floor(b.sampleRate * 0.01), e = [];
    for (let i = 0; i + h < x.length; i += h) { let s = 0; for (let j = 0; j < h; j++) s += x[i + j] ** 2; e.push(Math.sqrt(s / h)); }
    const max = Math.max(...e, 1e-6), seuil = Math.max(max * 0.08, 0.002); let a = e.findIndex(v => v > seuil), z = e.length - 1; while (z > a && e[z] <= seuil) z--;
    if (a < 0 || max < 0.008) return null;
    const d = x.slice(Math.max(0, (a - 3) * h), Math.min(x.length, (z + 6) * h)), forts = e.filter(v => v > max * 0.3), rms = Math.sqrt(forts.reduce((s, v) => s + v * v, 0) / forts.length), g = Math.min(12, 0.15 / rms), f = Math.floor(b.sampleRate * 0.02);
    for (let i = 0; i < d.length; i++) d[i] = Math.max(-0.95, Math.min(0.95, d[i] * g)) * Math.min(1, i / f, (d.length - i) / f);
    return { sr: b.sampleRate, d };
  }
  async garderPerso(nom, son) { const c = cleNom(nom); this.perso.set(c, son); return garderNom(c, son); }
  async effacerPerso(nom) { const c = cleNom(nom); this.perso.delete(c); return effacerNom(c); }
}
