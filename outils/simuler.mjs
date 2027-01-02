// Joue des milliers de parties au hasard et vérifie que les règles tiennent.
import { partie } from '../js/moteur.js';
import { ROLES, ORDRE, composer, verifier, STYLES, cartesNecessaires, totalCartes } from '../js/roles.js';
import { LIGNES } from '../js/lignes.js';
import { DUELS } from '../js/defis.js';
const N = +(process.argv[2] || 20000), MODES = process.argv[3] ? [process.argv[3]] : ['tour', 'tour', 'appels', 'mj', 'chacun', 'chacun'];   // mj : les appels, avec un maître du jeu
const MUETS = new Set(['nuit1', 'nuit', 'tour1', 'tour', 'passe1', 'tour2', 'tour_fin', 'chacun1', 'chacun', 'chacun_tour1', 'chacun_tour', 'chacun2', 'chacun_fin', 'an_nuit', 'hw_nuit', 'nl_nuit', 'am_nuit']);   // tout ce que le narrateur a le droit de dire la nuit dans le tour
const passages = { laps: 0, temps: 0, vagues: 0, retards: 0, meutes: 0, appels: 0, vides: 0 };
const rnd = Math.random, au = t => t[Math.floor(rnd() * t.length)];
const melange = t => { t = t.slice(); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
function compoLibre(n) { // composition totalement arbitraire mais valide
  for (;;) {
    const c = {}; const besoin = () => cartesNecessaires(c, n);
    const loups = melange(['loup', 'loup', 'vorace', 'enrage', 'solitaire', 'louveteau', 'devin', 'louve']).slice(0, 1 + Math.floor(rnd() * Math.max(1, (n - 1) / 3)));
    for (const l of loups) c[l] = Math.min(ROLES[l].max, (c[l] || 0) + 1);
    for (const r of melange(ORDRE.filter(r => !ROLES[r].loup && r !== 'villageois'))) if (rnd() < .6) { const q = ROLES[r].pas || 1; if (totalCartes(c) + q <= n + (c.voleur || r === 'voleur' ? 2 : 0)) c[r] = q; }
    const m = besoin() - totalCartes(c); if (m > 0) c.villageois = m; if (m < 0) continue;
    if (!verifier(c, n).length) return c;
  }
}
function repondre(v, table) {
  if (v.k === 'cible') { ok(v.de.length >= v.min && v.max >= 1, 'cible vide', v); for (const i of v.de) ok(table[i].vivant, 'cible morte', v); ok(v.min > 0 || v.sans, 'pas de bouton de refus', v); const q = v.min === v.max ? v.min : v.min + Math.floor(rnd() * (Math.min(v.max, v.de.length) - v.min + 1)); return melange(v.de).slice(0, q); }
  if (v.k === 'choix') return au(v.choix).v;
  return 1;
}
const stat = {}, scenes = {}, dits = new Set(); let maxScenes = 0, totalNuits = 0;
const ok = (c, m, x) => { if (!c) { const e = new Error(m); e.x = x; throw e; } };
for (let g = 0; g < N; g++) {
  const n = 4 + Math.floor(rnd() * 22), styles = Object.keys(STYLES);
  const compo = rnd() < .5 ? composer(n, au(styles)) : compoLibre(n);
  ok(!verifier(compo, n).length, 'composition invalide ' + verifier(compo, n), compo);
  const opts = { revele: au(['role', 'camp', 'rien']), capitaine: rnd() < .6, vote: au(['main', 'secret']), debat: au([0, 60, 120, 180, 300, 420, 600]), parole: au([0, 0, 30]), consignes: au(['courtes', 'completes']), evenements: rnd() < .4, egalite: au(['duel', 'duel', 'aussitot', 'capitaine']), contamines: rnd() < .5, nuit: au(MODES), fete: au(['', '', 'an', 'halloween', 'noel', 'amour']), eveil: au(['appels', 'appels', 'ensemble', 'tour']), indices: au(['premier', 'toujours', 'jamais']), rumeur: rnd() < .8, temps: au([8, 10, 15, 20, 30]), sorciere: au(['voit', 'aveugle']), contes: rnd() < .8 }; if (opts.nuit === 'mj') Object.assign(opts, { nuit: 'appels', mj: true });
  const lien = {}, cfg = { noms: Array.from({ length: n }, (_, i) => 'J' + i), compo, opts, graine: Math.floor(rnd() * 2 ** 32), lien };
  const reps = [], it = partie(cfg); let s = it.next(), k = 0; const morts = new Set(); let tenu = null, lap = null, vague = null;
  try {
    while (!s.done) {
      const v = s.value; scenes[v.k] = (scenes[v.k] || 0) + 1;
      ok(++k < 6000, 'partie interminable');
      for (const d of v.dit || []) {
        if (typeof d === 'string') { ok(LIGNES[d], 'ligne inconnue ' + d); dits.add(d); if (opts.mj && LIGNES['mj_' + d]) dits.add('mj_' + d); }
        else if (d.r) { ok(LIGNES['r_' + d.r], 'role ' + d.r); dits.add('r_' + d.r); }
        else if (d.s !== undefined) { ok(LIGNES['nuit_' + d.s], 'surnom ' + d.s); }
        else if (d.n !== undefined) ok(cfg.noms[d.n], 'nom');
        else ok(d.p || d.fx, 'segment ' + JSON.stringify(d));
      }
      const table = lien.table();
      let r = 1;
      if (opts.mj && v.moment === 'nuit') {   // le maître du jeu sait toujours qui a les yeux ouverts, et aucun nom de nuit n'est prononcé
        for (const d of v.dit || []) ok(!d || d.s === undefined, 'nom de nuit avec un maître du jeu', v);
        if (['cible', 'choix', 'info', 'leurre'].includes(v.k)) { ok(Array.isArray(v.qui), 'on ne sait pas qui est réveillé', v); for (const i of v.qui) ok(table[i].vivant || v.titre === 'La morsure', 'un mort est réveillé', v); if (v.k !== 'leurre') ok(v.qui.length, 'personne n’est réveillé', v); }
      }
      if (opts.nuit === 'tour') {   // rien ne doit distinguer un joueur d'un autre pendant le tour
        if (v.k === 'passe') {
          ok(tenu === null, 'le téléphone est déjà dans une main', v); tenu = v.p; ok(table[v.p].vivant, 'téléphone donné à un mort');
          if (v.premier) { if (lap) ok(lap.vus.size === lap.attendu, 'un joueur a été oublié dans le tour', { lap: [...lap.vus], attendu: lap.attendu }); lap = { cle: v.nuit + '/' + v.passage, secs: v.secs, vus: new Set(), attendu: table.filter(p => p.vivant).length }; passages.laps++; }
          ok(lap.cle === v.nuit + '/' + v.passage, 'passages mélangés'); ok(lap.secs === v.secs, 'durées différentes', v); ok(!lap.vus.has(v.p), 'deux fois dans le même tour'); lap.vus.add(v.p);
          if (v.passage === 1) ok(!!v.conte === opts.contes, 'conte manquant');
          for (const c of v.conte || []) { ok(LIGNES[c], 'conte inconnu ' + c); dits.add(c); }
        } else if (v.main !== undefined) {
          ok(v.main === tenu, 'scène privée sans le téléphone', v); ok(v.secs === lap.secs, 'durée changée en cours de route', v);
          ok(!v.dit || !v.dit.length, 'le narrateur parle pendant une scène privée', v); ok(!v.son && !v.fx, 'bruitage pendant une scène privée', v);
          if (v.k === 'rendre') { tenu = null; }
        } else { ok(tenu === null, 'scène publique pendant que quelqu’un tient le téléphone', v); if (v.moment === 'nuit') { ok(v.k === 'voix', 'scène de nuit inattendue', v); for (const d of v.dit || []) ok(typeof d !== 'string' || MUETS.has(d), 'le narrateur trahit un rôle : ' + d); } }
      } else ok(!['passe', 'rendre'].includes(v.k) && v.main === undefined, 'scène du tour dans un autre mode', v);
      if (opts.nuit === 'chacun') {   // chacun son téléphone : une scène privée a toujours un destinataire, et la voix n'en dit rien
        if (v.moment === 'nuit') { ok(['voix', 'vague'].includes(v.k), 'scène de nuit sans destinataire', v); if (opts.eveil !== 'appels') for (const d of v.dit || []) ok(typeof d !== 'string' || MUETS.has(d), 'le narrateur trahit un rôle : ' + d); else if (v.k === 'vague') { ok(v.dit && v.dit.length, 'un appel sans voix', v); passages.appels++; if (v.vide) passages.vides++; if (v.qui.length > 1 && v.role === 'loup') ok(v.secs >= 30, 'les loups manquent de temps', v); for (const i of v.qui) ok(table[i].vivant, 'un mort est appelé', v); } }
        if (['cible', 'carte'].includes(v.k)) ok(Number.isInteger(v.acteur), 'personne ne peut répondre', v);
        ok(!['vote', 'bulletin', 'choix', 'info', 'leurre', 'dodo'].includes(v.k), 'scène d’un seul téléphone', v);
      } else ok(!['vague', 'scrutin', 'leve'].includes(v.k), 'scène à plusieurs téléphones', v);
      if (v.k === 'vague' && v.vide) { ok(!Object.keys(v.scenes).length && v.secs > 3, 'appel dans le vide mal réglé', v); r = { temps: {} }; reps.push(r); s = it.next(r); continue; }
      if (v.k === 'vague') {
        if (vague !== v.vague) { vague = v.vague; passages.vagues++; ok(v.moment === 'soir' ? v.qui.length === n : v.qui.every(i => table[i].vivant), 'mauvais joueurs'); if (v.moment === 'nuit' && opts.eveil === 'ensemble') { ok(v.qui.length === table.filter(p => p.vivant).length, 'un vivant est oublié'); ok(Object.keys(v.scenes).length === v.qui.length, 'un joueur n’a rien à faire', v); } }
        for (const [i, x] of Object.entries(v.scenes)) { ok(x.main === +i && x.id, 'scène mal adressée', x); ok(!x.dit || !x.dit.length, 'voix dans une scène privée', x); if (x.commun) { passages.meutes++; for (const w of x.meute) ok(v.qui.includes(w), 'un loup n’est pas réveillé avec la meute', v); } }
        ok((v.secs === null) === (v.moment === 'soir'), 'durée', v); for (const c of v.conte || []) { ok(LIGNES[c], 'conte ' + c); dits.add(c); }
        const jouables = Object.entries(v.scenes), [j, x] = au(jouables), q = rnd();
        if (q < .03) { passages.temps++; const t = {}; for (const [i, y] of jouables) if (y.auto && y.k === 'cible' && rnd() < .5) t[i] = melange(y.de).slice(0, Math.max(1, y.min)); r = { temps: t }; }
        else if (q < .05) { passages.retards++; r = { j: +j, id: x.id - 1, r: 1 }; }
        else r = { j: +j, id: x.id, r: repondre(x, table) };
        reps.push(r); s = it.next(r); continue;
      }
      if (v.k === 'scrutin') { r = {}; ok(v.votants.length && v.secs > 0, 'scrutin vide'); for (const i of v.votants) { ok(table[i].vivant, 'un mort vote'); const l = v.de.filter(x => v.soi || x !== i); if (rnd() < .8 && l.length) r[i] = [au(l)]; else if (rnd() < .5) r[i] = []; } reps.push(r); s = it.next(r); continue; }
      if (v.k === 'duel') {   // deux votes de suite à égalité : ceux qui s'affrontent sont vivants, et le perdant est vraiment l'un d'eux
        ok(opts.egalite !== 'capitaine', 'un duel alors que le capitaine tranche', v); ok(v.qui.length > 1 && new Set(v.qui).size === v.qui.length, 'duel à moins de deux', v); for (const i of v.qui) ok(table[i].vivant, 'un mort se bat', v); ok(DUELS.includes(v.jeu) && v.secs > 0, 'jeu de duel', v); ok(!v.face || (v.qui.length === 2 && ['lune', 'porte'].includes(v.jeu) && opts.nuit !== 'chacun'), 'face-à-face impossible', v);
        passages.duels = (passages.duels || 0) + 1; r = rnd() < .1 ? 1 : rnd() < .1 ? { p: 99 } : { p: au(v.qui), s: Object.fromEntries(v.qui.map(i => [i, rnd() < .1 ? null : Math.floor(rnd() * 9000)])) }; reps.push(r); s = it.next(r); ok(s.done || s.value.k === 'voix' && s.value.condamne, 'le duel ne condamne personne', s.value); continue;
      }
      if (v.k === 'leve') { ok(v.acteur === null || table[v.acteur].vivant, 'un mort se lève'); r = v.acteur !== null && rnd() < .4 ? 'oui' : 'non'; reps.push(r); s = it.next(r); continue; }
      if (v.main !== undefined && v.k !== 'rendre' && rnd() < .06) { passages.temps++; reps.push('temps'); s = it.next('temps'); ok(s.value && s.value.k === 'rendre' && s.value.main === v.main, 'le temps écoulé ne rend pas le téléphone', s.value); continue; }
      if (v.k === 'cible' || v.k === 'bulletin') {
        const min = v.k === 'bulletin' ? 0 : v.min, max = v.k === 'bulletin' ? 1 : v.max;
        ok(v.de.length >= min && max >= 1, 'cible vide', v); ok(new Set(v.de).size === v.de.length, 'doublons');
        for (const i of v.de) ok(table[i].vivant, 'cible morte', v);
        if (v.k === 'cible') ok(min > 0 || v.sans, 'pas de bouton de refus', v);
        const q = min === max ? min : min + Math.floor(rnd() * (Math.min(max, v.de.length) - min + 1));
        r = melange(v.de).slice(0, q);
      } else if (v.k === 'choix') { ok(v.choix.length > 0, 'choix vide'); r = au(v.choix).v; }
      else if (v.k === 'vote') { const x = rnd(); r = x < .12 ? 'personne' : x < .3 ? 'egalite' : [au(v.de)]; }
      else if (v.k === 'debat') { ok(!v.secs || (v.reste > 0 && v.reste <= v.secs), 'temps de débat', v); ok(opts.nuit !== 'chacun' || (!v.barbier && v.lame !== undefined && (v.lame === null || lien.fiche(v.lame).role === 'barbier')), 'rasoir', v); r = (v.barbier || v.lame != null) && rnd() < .3 ? 'barbier:' + Math.floor(rnd() * (v.secs + 1)) : rnd() < .06 ? `depart:${au(table.filter(p => p.vivant)).i}:${Math.floor(rnd() * (v.secs + 1))}` : 1; }
      else if (v.k === 'mort') { ok(!morts.has(v.p), 'mort deux fois ' + v.p); morts.add(v.p); ok(!table[v.p].vivant, 'annoncé mort mais vivant'); }
      else if (v.k === 'parole' || v.k === 'carte') { ok(table[v.p].vivant, v.k + ' pour un mort'); }
      else if (v.k === 'fin') {
        stat[v.gagnant] = (stat[v.gagnant] || 0) + 1; totalNuits += v.nuits;
        ok(v.joueurs.filter(p => !p.vivant).length === morts.size, 'morts non annoncés');
        const viv = v.joueurs.filter(p => p.vivant);
        if (v.gagnant === 'village') ok(!viv.some(p => p.loup || ['assassin', 'flute'].includes(p.camp)), 'village gagne avec une menace vivante');
        if (v.gagnant === 'assassin' || v.gagnant === 'solitaire') ok(viv.length === 1, 'solo pas seul');
        if (v.gagnant === 'loups') ok(viv.some(p => p.loup), 'loups gagnent sans loup');
        if (v.gagnant !== 'aucun') ok(v.vainqueurs.length, 'aucun vainqueur pour ' + v.gagnant, v);
      }
      reps.push(r); s = it.next(r);
    }
    maxScenes = Math.max(maxScenes, k);
    // Rejouer les mêmes réponses doit redonner la même partie.
    if (g % 10 === 0) { const a = partie({ ...cfg, lien: undefined }); let t = a.next(), i = 0; while (!t.done) { ok(i < reps.length, 'rejeu trop long'); t = a.next(reps[i++]); } ok(i === reps.length, 'rejeu différent'); }
  } catch (e) { console.log('ECHEC partie', g, e.message, JSON.stringify(e.x || ''), JSON.stringify({ compo, opts, graine: cfg.graine }), 'scene', k, JSON.stringify(s.value).slice(0, 400)); console.log(e.stack.split('\n').slice(0, 6).join('\n')); process.exit(1); }
}
console.log(N, 'parties. Victoires :', stat, '\nscènes max', maxScenes, 'nuits en moyenne', (totalNuits / N).toFixed(1));
console.log('scènes :', scenes, 'tours', passages);
const ids = Object.keys(LIGNES).filter(i => !/^(g_|nuit_|regles)/.test(i) && !dits.has(i));
console.log('lignes jamais dites par le moteur :', ids.join(' '));
