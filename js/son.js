// Le narrateur, les ambiances et les bruitages (Web Audio).
import { LIGNES } from './lignes.js';
import { nomRole } from './roles.js';
import { lireNoms, garderNom, effacerNom } from './stockage.js';

export const cleNom = s => s.replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const NARRATEURS = {
  conteur: { nom: 'Le Conteur', detail: 'Voix grave, au coin du feu.', piste: 'conteur', vitesse: 1, echo: 0, hauteur: 0.7 },
  conteuse: { nom: 'La Conteuse', detail: 'Voix claire et posée.', piste: 'conteuse', vitesse: 1, echo: 0, hauteur: 1 },
  spectre: { nom: 'Le Spectre', detail: 'Lent et caverneux.', piste: 'conteur', vitesse: 0.85, echo: 0.55, hauteur: 0.4 },
  dame: { nom: 'La Dame blanche', detail: 'Lointaine, comme un rêve.', piste: 'conteuse', vitesse: 0.9, echo: 0.6, hauteur: 0.8 },
};
export const AMBIANCES = { foret: 'Forêt', feu: 'Feu de camp', orage: 'Orage', mystere: 'Musique', aucune: 'Silence' };

const dormir = ms => new Promise(r => setTimeout(r, ms));

export class Son {
  constructor() {
    this.ctx = null; this.pistes = {}; this.enCours = {}; this.tampons = new Map(); this.sources = new Set(); this.jeton = 0;
    this.volumes = { voix: 1, amb: 0.8, fx: 0.9 }; this.narrateur = 'conteur'; this.ambNom = null; this.amb = null; this.derniere = {};
    this.parle = false; this.niveauLisse = 0; this.perso = new Map(); this.liste = null; this.sourdine = false;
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
    const t = this.ctx.currentTime, n = NARRATEURS[this.narrateur];
    this.gVoix.gain.setTargetAtTime(this.volumes.voix, t, 0.05); this.gAmb.gain.setTargetAtTime(this.volumes.amb, t, 0.1); this.gFx.gain.setTargetAtTime(this.volumes.fx, t, 0.05);
    this.gEcho.gain.setTargetAtTime(n.echo, t, 0.05);
  }
  choisir(n) { if (NARRATEURS[n]) { this.narrateur = n; this.regler(); } }
  get suspendu() { return this.ctx && this.ctx.state === 'suspended'; }
  suspendre() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); try { speechSynthesis.cancel(); } catch { /* rien */ } }
  reprendre() { return this.ctx ? this.ctx.resume().catch(() => {}) : Promise.resolve(); }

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
  async charger(narrateur, avance, noms = []) {
    const n = NARRATEURS[narrateur].piste; let voix = 0, lots = 0;
    const maj = () => { if (avance) avance(Math.min(1, voix * 0.8 + lots * 0.2)); };
    const lire = this.piste(n, (r, t) => { voix = r / t; maj(); });
    const appeler = this.prenoms(n + '-noms').then(async p => {
      const l = [...new Set(noms.map(cleNom).filter(c => p.clips[c]).map(c => c[0]))]; let k = 0;
      await Promise.allSettled(l.map(x => this.lot(p, x).then(() => { lots = ++k / l.length; maj(); }))); lots = 1; maj();
    });
    const r = await Promise.allSettled([lire, appeler]);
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
  clip(piste, id) {
    const c = piste && piste.clips[id];
    return c ? this.decoder(piste.nom + '/' + id, () => piste.data.slice(c[0], c[0] + c[1]), c[2]) : Promise.resolve(null);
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
      return { texte, son: () => this.clip(p, id) };
    }
    if (s.p) return { pause: s.p / 1000 };
    if (s.fx) return { fx: s.fx };
    if (s.r) return { texte: nomRole(s.r), son: () => this.clip(p, 'r_' + s.r) };
    if (s.s !== undefined) return { texte: LIGNES['nuit_' + s.s], son: () => this.clip(p, 'nuit_' + s.s) };
    if (s.n !== undefined) {
      const nom = noms[s.n], cle = cleNom(nom);
      let son = () => Promise.resolve(null);
      if (this.perso.has(cle)) son = async () => this.persoTampon(cle);
      else if (pn && pn.clips[cle]) son = () => this.clipNom(pn, cle);
      else if (p && p.clips[cle] && /^joueur\d+$/.test(cle)) son = () => this.clip(p, cle);
      return { texte: nom, son, nom: 1, rang: s.n };
    }
    return null;
  }
  persoTampon(cle) {
    const e = this.perso.get(cle), b = this.ctx.createBuffer(1, e.d.length, e.sr); b.copyToChannel(e.d, 0); return { b, s: b.duration, vrai: 1 };
  }
  jouer(b, quand, vers, vitesse = 1, gain = 1) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = gain; s.connect(g); g.connect(vers);
    s.start(Math.max(quand, this.ctx.currentTime)); return { s, g };
  }
  async jusqua(t, jeton) { while (jeton === this.jeton) { const r = t - this.ctx.currentTime; if (r <= 0) return true; await dormir(Math.min(120, Math.max(8, r * 1000))); } return false; }

  // Dit une suite de morceaux. Renvoie vrai si tout a été dit, faux si on l'a interrompu.
  async dire(suite, { noms = [], texte } = {}) {
    const jeton = ++this.jeton; this.couper();
    const v = NARRATEURS[this.narrateur], morceaux = suite.map(s => this.resoudre(s, noms)).filter(Boolean);
    if (!this.ctx || this.ctx.state === 'closed') {   // aucun son possible : on laisse le temps de lire
      for (const m of morceaux) { if (m.texte) { if (texte) texte(m.texte); await dormir(500 + m.texte.length * 45); } else if (m.pause) await dormir(m.pause * 1000); if (jeton !== this.jeton) return false; }
      return true;
    }
    const prets = morceaux.map(m => (m.son ? m.son().catch(() => null) : null));
    this.parle = true; this.baisse.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.25);
    let t = this.ctx.currentTime + 0.06;
    const legende = (m, quand) => { if (!texte) return; (async () => { if (await this.jusqua(quand, jeton)) texte(m.texte); })(); };
    for (let i = 0; i < morceaux.length; i++) {
      const m = morceaux[i];
      if (m.pause) { t += m.pause; continue; }
      if (m.fx) { if (!(await this.jusqua(t - 0.05, jeton))) return false; this.effet(m.fx); t = Math.max(t, this.ctx.currentTime) + 0.7; continue; }
      const d = await prets[i];
      if (jeton !== this.jeton) return false;
      t = Math.max(t, this.ctx.currentTime + 0.02);
      const vit = d && d.vrai ? 1 : v.vitesse;
      if (d) {
        const x = this.jouer(d.b, t, this.entree, vit); this.sources.add(x); x.s.onended = () => this.sources.delete(x);
        legende(m, t); t += d.s / vit;
      } else {
        if (!(await this.jusqua(t, jeton))) return false;
        if (texte) texte(m.texte);
        let dit = this.sourdine ? false : await this.telephone(m.texte, v, jeton);
        if (jeton !== this.jeton) return false;
        if (!dit && m.rang !== undefined) { const r = await this.clip(this.pistes[v.piste], 'joueur' + (m.rang + 1)); if (r) { const x = this.jouer(r.b, this.ctx.currentTime, this.entree, v.vitesse); this.sources.add(x); await this.jusqua(this.ctx.currentTime + r.s / v.vitesse, jeton); dit = true; } }
        if (!dit) await dormir(300 + m.texte.length * 55);
        t = this.ctx.currentTime;
      }
      t += (/(\.\.\.|…)$/.test(m.texte) ? 0.34 : /,$/.test(m.texte) ? 0.02 : m.nom ? 0.2 : 0.16) / v.vitesse;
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
  taire() { this.jeton++; this.couper(); }
  niveau() {
    let cible = 0;
    if (this.parle && this.analyse) { this.analyse.getByteTimeDomainData(this.echantillon); let e = 0; for (const x of this.echantillon) { const y = (x - 128) / 128; e += y * y; } cible = Math.min(1, Math.sqrt(e / this.echantillon.length) * 5.5); }
    this.niveauLisse += (cible - this.niveauLisse) * (cible > this.niveauLisse ? 0.45 : 0.12);
    return this.niveauLisse;
  }

  // ---------- Bruitages et ambiances ----------
  adresse(f) { return `audio/${f}?v=${this.liste ? this.liste.v || 1 : 1}`; }
  async fichier(f) { return this.decoder('son/' + f, async () => (await fetch(this.adresse(f))).arrayBuffer()); }
  async preparer(effets) { try { const c = await this.catalogue(); await Promise.allSettled(effets.flatMap(e => c.effets[e] ? [].concat(c.effets[e].f) : []).map(f => this.fichier(f))); } catch { /* hors ligne sans cache */ } }
  async effet(nom, gain = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return 0;
    try { const e = (await this.catalogue()).effets[nom]; if (!e) return 0; const l = [].concat(e.f), d = await this.fichier(l[Math.floor(Math.random() * l.length)]); this.jouer(d.b, 0, this.gFx, 1, gain); return d.b.duration; } catch { return 0; }
  }
  async ambiance(nom, fondu = 1.6) {
    if (!this.ctx || this.ambNom === nom) return;
    this.ambNom = nom;
    const t = this.ctx.currentTime, vieille = this.amb; this.amb = null;
    if (vieille) { vieille.g.gain.setTargetAtTime(0, t, fondu / 3); vieille.s.stop(t + fondu * 2); }
    if (!nom || nom === 'aucune') return;
    try {
      const a = (await this.catalogue()).ambiances[nom], d = await this.fichier(a.f);
      if (this.ambNom !== nom) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = d.b; s.loop = true; s.loopStart = a.debut; s.loopEnd = a.fin; g.gain.value = 0;
      s.connect(g); g.connect(this.gAmb); s.start(0, a.debut + Math.random() * (a.fin - a.debut - 1)); g.gain.setTargetAtTime(1, this.ctx.currentTime, fondu / 2.5); this.amb = { s, g };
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
