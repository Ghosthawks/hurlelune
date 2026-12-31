// Joue des milliers de parties au hasard et vérifie que les règles tiennent.
import { partie } from '../js/moteur.js';
import { ROLES, ORDRE, composer, verifier, STYLES, cartesNecessaires, totalCartes } from '../js/roles.js';
import { LIGNES } from '../js/lignes.js';
const N = +(process.argv[2] || 20000), MODES = process.argv[3] ? [process.argv[3]] : ['tour', 'tour', 'appels'];
const MUETS = new Set(['nuit1', 'nuit', 'tour1', 'tour', 'passe1', 'tour2', 'tour_fin']);   // tout ce que le narrateur a le droit de dire la nuit dans le tour
const passages = { laps: 0, temps: 0 };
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
const stat = {}, scenes = {}, dits = new Set(); let maxScenes = 0, totalNuits = 0;
const ok = (c, m, x) => { if (!c) { const e = new Error(m); e.x = x; throw e; } };
for (let g = 0; g < N; g++) {
  const n = 5 + Math.floor(rnd() * 21), styles = Object.keys(STYLES);
  const compo = rnd() < .5 ? composer(n, au(styles)) : compoLibre(n);
  ok(!verifier(compo, n).length, 'composition invalide ' + verifier(compo, n), compo);
  const opts = { revele: au(['role', 'camp', 'rien']), capitaine: rnd() < .6, vote: au(['main', 'secret']), debat: au([0, 60, 120, 180, 300, 420, 600]), parole: au([0, 0, 30]), consignes: au(['courtes', 'completes']), evenements: rnd() < .4, nuit: au(MODES), temps: au([10, 15, 20, 30]), sorciere: au(['voit', 'aveugle']), contes: rnd() < .8 };
  const lien = {}, cfg = { noms: Array.from({ length: n }, (_, i) => 'J' + i), compo, opts, graine: Math.floor(rnd() * 2 ** 32), lien };
  const reps = [], it = partie(cfg); let s = it.next(), k = 0; const morts = new Set(); let tenu = null, lap = null;
  try {
    while (!s.done) {
      const v = s.value; scenes[v.k] = (scenes[v.k] || 0) + 1;
      ok(++k < 6000, 'partie interminable');
      for (const d of v.dit || []) {
        if (typeof d === 'string') { ok(LIGNES[d], 'ligne inconnue ' + d); dits.add(d); }
        else if (d.r) { ok(LIGNES['r_' + d.r], 'role ' + d.r); dits.add('r_' + d.r); }
        else if (d.s !== undefined) { ok(LIGNES['nuit_' + d.s], 'surnom ' + d.s); }
        else if (d.n !== undefined) ok(cfg.noms[d.n], 'nom');
        else ok(d.p || d.fx, 'segment ' + JSON.stringify(d));
      }
      const table = lien.table();
      let r = 1;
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
      } else ok(!['passe', 'rendre'].includes(v.k) && v.main === undefined, 'scène du tour dans le mode appels', v);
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
      else if (v.k === 'debat') { ok(!v.secs || (v.reste > 0 && v.reste <= v.secs), 'temps de débat', v); r = v.barbier && rnd() < .3 ? 'barbier:' + Math.floor(rnd() * (v.secs + 1)) : 1; }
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
