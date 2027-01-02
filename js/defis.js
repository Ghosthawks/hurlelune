// Les mini-jeux du matin. Tout le village joue ensemble, assis. S'il réussit, il gagne un indice. Les loups sabotent, sans se faire voir.
// forme « tel » : chacun joue sur son écran, au même instant. Les autres se jouent autour de la table :
// « max » : au-delà, le jeu serait trop long. « tours » : chacun son tour, réussi ou raté. « groupe » : tout le monde réussit, ou personne. « erreurs » : on touche ceux qui se sont trompés.
export const DEFIS = {
  idee: { forme: 'tel', titre: 'Tous la même idée', txt: 'Choisis l’image que les autres vont choisir. Sans parler ! Il y a deux essais.', secs: 34 },
  lune: { forme: 'tel', titre: 'La lune rouge', txt: 'Touche l’écran dès que la lune devient rouge. Trop tôt ou trop tard, c’est raté.', secs: 13 },
  sept: { forme: 'tel', titre: 'Sept secondes', txt: 'Compte dans ta tête, et touche l’écran au bout de sept secondes. À une seconde près, c’est réussi.', secs: 16 },
  intrus: { forme: 'tel', titre: 'Le loup caché', txt: 'Trouve le loup caché, cinq fois de suite, en moins de douze secondes.', secs: 17 },
  compte: { forme: 'tel', titre: 'Combien de loups ?', txt: 'Compte les loups avant qu’ils disparaissent.', secs: 17 },
  porte: { forme: 'tel', titre: 'Toc, toc, toc', txt: 'Frappe trente fois à la porte, en six secondes.', secs: 11 },
  suis: { forme: 'tel', titre: 'Suis la lune', txt: 'Garde le doigt sur la lune pendant dix secondes. Elle bouge de plus en plus vite.', secs: 19 },
  valise: { forme: 'tours', max: 9, titre: 'Dans ma valise', txt: 'Chacun son tour : « Dans ma valise, il y a… » Répète toute la liste dans l’ordre, puis ajoute un objet.' },
  categorie: { forme: 'tours', titre: 'Une idée chacun', txt: 'Chacun son tour, trouve un mot en trois secondes. Jamais deux fois le même.' },
  message: { forme: 'groupe', max: 14, titre: 'Le message chuchoté', txt: 'Le premier lit une phrase en secret. Chuchotez-la une seule fois, de voisin en voisin. Le dernier la dit à voix haute.' },
  vingt: { forme: 'groupe', titre: 'Jusqu’à vingt', txt: 'Comptez ensemble de un à vingt, une seule voix à la fois, sans ordre prévu. Deux voix en même temps ? On repart à un. Trois essais.' },
  pareil: { forme: 'groupe', titre: 'Tous pareil', txt: 'Sans parler : à trois, montrez tous pierre, feuille ou ciseaux. Plus de la moitié doit montrer la même chose. Deux essais.' },
  jacques: { forme: 'erreurs', titre: 'Jacques a dit', txt: 'Fais ce que dit le narrateur, seulement s’il commence par « Jacques a dit ».' },
};
// Ceux qui servent à départager deux joueurs : on y mesure toujours lequel est le meilleur.
export const DUELS = ['lune', 'sept', 'intrus', 'porte'];
export const REGLES_DUEL = {
  lune: 'Touche l’écran dès que la lune devient rouge. Trop lent ou trop tôt, c’est perdu.',
  sept: 'Compte dans ta tête, et touche l’écran au bout de sept secondes. Le plus loin a perdu.',
  intrus: 'Trouve le loup caché, cinq fois de suite. Le plus lent a perdu.',
  porte: 'Frappe à la porte le plus vite possible, pendant six secondes. Celui qui frappe le moins a perdu.',
};
// Plus c'est grand, mieux c'est. Celui qui n'a pas joué, ou qui a touché trop tôt, est dernier.
export const force = (jeu, v) => (!v || v < 0 ? -1e7 : { lune: -v, sept: -Math.abs(v - 7000), intrus: -v, porte: v }[jeu]);
// Ceux qui ont le plus mauvais score. S'ils sont plusieurs, ils rejouent entre eux. Toujours à égalité après trois manches : le hasard décide.
export const derniers = (jeu, l, s) => { const m = Math.min(...l.map(i => force(jeu, s[i]))); return l.filter(i => force(jeu, s[i]) === m); };
export const MANCHES = 3, tirer = l => l[Math.floor(Math.random() * l.length)], entre = (a, b) => a + Math.random() * (b - a);
// Un joueur IA joue comme quelqu'un d'ordinaire : ni parfait, ni battu d'avance.
export const scoreIA = jeu => (jeu === 'porte' ? Math.round(entre(26, 46)) : Math.round({ lune: entre(30, 62), sept: 700 + (Math.random() < 0.5 ? -1 : 1) * entre(6, 90), intrus: entre(520, 1050) }[jeu]) * 10);
export const besoin = n => Math.max(1, Math.ceil(n * 0.55));   // un peu plus de la moitié : il reste de la place pour les maladroits
export const THEMES = ['un animal à poils', 'un fruit', 'un objet qu’on trouve dans une cuisine', 'un métier', 'un pays', 'un légume', 'quelque chose de rouge', 'un instrument de musique', 'un vêtement', 'un prénom qui commence par M', 'quelque chose qui fait du bruit', 'un sport', 'un dessert', 'quelque chose qui fait peur'];
export const PHRASES = ['Le boulanger a perdu sa moustache dans la soupe du maire.', 'Trois chèvres ont mangé le chapeau du garde champêtre.', 'La grand-mère du meunier danse sur le toit les soirs d’orage.', 'Un hibou très poli a frappé deux fois à la porte du moulin.', 'Le curé cache ses fromages derrière la grande horloge.', 'Hier, la sorcière a échangé son balai contre une brouette.', 'Personne ne sait pourquoi le puits sent la vanille.', 'Le chat du notaire dort toujours dans la marmite bleue.', 'Sept corbeaux ont voté pour le nouveau capitaine.', 'Le forgeron repasse ses chaussettes avec une enclume.', 'La mariée est repartie à cheval avec le gâteau.', 'Un loup enrhumé éternue plus fort qu’une cloche.', 'Le facteur a livré douze lettres au mauvais fantôme.', 'Dans la cave du château, il pleut de la confiture.', 'Le violon du vieux berger ne joue que la nuit.', 'Ma cousine a vendu la lune à un marchand de sabots.'];
// « Jacques a dit » : vrai s'il faut obéir. Le dernier ordre est toujours un piège.
export const JACQUES = { jq1: 1, jq2: 1, jq3: 1, jq4: 1, jq5: 1, jq6: 1, jq7: 1, jq8: 1, jp1: 0, jp2: 0, jp3: 0, jp4: 0, jp5: 0, jp6: 0 };
export const IMAGES = ['loup', 'voyante', 'chasseur', 'sorciere', 'cupidon', 'chevalier', 'corbeau', 'boulanger', 'ours', 'renard', 'flute', 'ange'];

// Le score mesuré sur un téléphone suffit-il ?
export const reussi = (jeu, v) => ({ lune: v > 0 && v <= 700, sept: Math.abs(v - 7000) <= 1000, intrus: v > 0 && v <= 12000, compte: v === 1, porte: v >= 30, suis: v >= 10000 }[jeu] || false);
// Au centième : deux scores qui s'affichent pareil sont vraiment à égalité.
export const centieme = v => Math.round(v / 10) * 10;
const dec = (v, n = 1) => (v / 1000).toFixed(n).replace('.', ',');
export const lireScore = (jeu, v) => ({ lune: v > 0 ? `${dec(v, 2)} s` : 'Trop tôt', sept: v ? `${dec(v, 2)} s` : 'Rien touché', intrus: v ? `${dec(v, 2)} s` : 'Trop lent', compte: v ? 'Exact' : 'Faux', porte: `${v} coups`, suis: `${dec(v)} s` }[jeu]);

const au = (r, l) => l[Math.floor(r() * l.length)], meler = (r, l) => l.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
export const tirage = graine => { let g = graine >>> 0; return () => { g = (g + 0x6D2B79F5) >>> 0; let t = g; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const images = graine => meler(tirage(graine), IMAGES).slice(0, 6);

// Joue un mini-jeu dans la page « p » et rend une promesse du score. Avec la même graine, tous les téléphones ont exactement la même partie.
export function jouer(jeu, p, { graine, med, son, stop }) {
  const hasard = tirage(graine);
  return new Promise(fini => {
    let clos = false; const minuteries = [], plus = (ms, f) => minuteries.push(setTimeout(() => { if (!clos && !stop()) f(); }, ms)), rendre = v => { if (clos) return; clos = true; minuteries.forEach(clearTimeout); fini(['lune', 'sept', 'intrus'].includes(jeu) ? centieme(v) : Math.round(v)); };
    const zone = document.createElement('div'); zone.className = 'defi ' + jeu; p.replaceChildren(zone); const ecrire = h => { zone.innerHTML = h; }, maintenant = () => performance.now();
    if (jeu === 'lune') {
      let rouge = 0; ecrire('<div class="cible-lune"></div><p>Attends…</p>'); const dit = t => { zone.lastChild.textContent = t; };
      plus(1800 + hasard() * 5200, () => { zone.classList.add('rouge'); dit('Maintenant !'); requestAnimationFrame(() => { rouge = maintenant(); }); });
      zone.onpointerdown = e => { e.preventDefault(); const t = rouge ? Math.max(10, centieme(maintenant() - rouge)) : 0; zone.onpointerdown = null; dit(rouge ? lireScore('lune', t) : 'Trop tôt !'); plus(600, () => rendre(t)); };
      plus(9500, () => rendre(0));
    } else if (jeu === 'porte') {
      let n = 0; ecrire('<button class="battant" aria-label="Frapper"><i></i></button><p class="score">0</p>'); const b = zone.firstChild;
      b.onpointerdown = e => { e.preventDefault(); n++; zone.lastChild.textContent = n; if (n % 3 === 1) son('toc', 0.5); b.classList.remove('coup'); void b.offsetWidth; b.classList.add('coup'); };
      plus(6000, () => { b.onpointerdown = null; rendre(n); });
    } else if (jeu === 'sept') {
      const t0 = maintenant(); ecrire('<p class="score">0,0</p><p>Touche l’écran à 7 secondes.</p>'); const c = zone.firstChild, h = setInterval(() => { const t = maintenant() - t0; if (t > 2500 || clos) { clearInterval(h); if (!clos && c.textContent !== '') c.textContent = '?'; } else c.textContent = dec(t); }, 60);
      zone.onpointerdown = e => { e.preventDefault(); const t = centieme(maintenant() - t0); if (t < 2600) return; zone.onpointerdown = null; c.textContent = dec(t, 2); zone.lastChild.textContent = ''; plus(1300, () => rendre(t)); };
      plus(13500, () => rendre(0));
    } else if (jeu === 'intrus') {
      let k = 0; const t0 = maintenant(), gens = ['villageois', 'voyante', 'chasseur', 'cupidon', 'ancien', 'boulanger'];
      const manche = () => { const n = 12 + 4 * Math.min(k, 3), ou = Math.floor(hasard() * n), g = au(hasard, gens); ecrire(`<p>${k + 1} sur 5</p><div class="grille">${Array.from({ length: n }, (_, i) => `<button data-i="${i}">${med(i === ou ? 'loup' : g)}</button>`).join('')}</div>`); zone.dataset.ou = ou; };
      zone.onpointerdown = e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); if (b.dataset.i !== zone.dataset.ou) { b.classList.add('non'); return; } if (++k === 5) { const t = centieme(maintenant() - t0); zone.onpointerdown = null; ecrire(`<p class="score">${lireScore('intrus', t)}</p>`); return plus(700, () => rendre(t)); } manche(); };
      manche(); plus(15000, () => rendre(0));
    } else if (jeu === 'compte') {
      const n = 4 + Math.floor(hasard() * 6), total = n + 6 + Math.floor(hasard() * 5), l = meler(hasard, Array.from({ length: total }, (_, i) => (i < n ? 'loup' : au(hasard, ['villageois', 'voyante', 'chasseur', 'cupidon']))));
      ecrire(`<div class="grille">${l.map(x => `<span>${med(x)}</span>`).join('')}</div>`);
      plus(3400, () => { const c = [...new Set([n, n - 1, n + 1, n + 2])].sort((a, b) => a - b); ecrire(`<p>Combien de loups ?</p><div class="reponses">${c.map(x => `<button data-n="${x}">${x}</button>`).join('')}</div>`); zone.onpointerdown = e => { const b = e.target.closest('[data-n]'); if (!b) return; e.preventDefault(); zone.onpointerdown = null; const juste = +b.dataset.n === n; b.classList.add(juste ? 'oui' : 'non'); plus(900, () => rendre(juste ? 1 : 0)); }; });
      plus(14500, () => rendre(0));
    } else if (jeu === 'suis') {
      ecrire('<div class="piste"><i class="balle"></i></div><p>Pose le doigt sur la lune.</p>'); const piste = zone.firstChild, balle = piste.firstChild; let t0 = 0, doigt = null, dehors = 0; const f = [hasard() * 6, hasard() * 6];
      const placer = t => { const a = (t / 1000) * (0.55 + t / 11000), d = Math.min(1, t / 1500); balle.style.left = (0.5 + 0.38 * d * Math.sin(a * 1.7 + f[0])) * 100 + '%'; balle.style.top = (0.5 + 0.38 * d * Math.sin(a * 2.3 + f[1])) * 100 + '%'; }; placer(0);
      const boite = () => { const r = balle.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; };
      piste.onpointerdown = e => { if (t0) return; const [x, y, w] = boite(); if (Math.hypot(e.clientX - x, e.clientY - y) > w) return; e.preventDefault(); try { piste.setPointerCapture(e.pointerId); } catch { /* rien */ } doigt = [e.clientX, e.clientY]; t0 = maintenant(); zone.lastChild.textContent = 'Ne la lâche plus !'; requestAnimationFrame(boucle); };
      piste.onpointermove = e => { if (t0) e.preventDefault(); doigt = [e.clientX, e.clientY]; }; piste.onpointerup = piste.onpointercancel = () => { if (t0) arret(); };
      const arret = () => { const t = Math.min(12000, maintenant() - t0); t0 = 0; piste.onpointerdown = null; balle.classList.add(t >= 10000 ? 'tenue' : 'tombee'); zone.lastChild.textContent = lireScore('suis', t); plus(900, () => rendre(t)); };
      const boucle = () => { if (!t0 || clos) return; const t = maintenant() - t0; placer(t); const [x, y, w] = boite(); dehors = Math.hypot(doigt[0] - x, doigt[1] - y) > w * 0.75 ? dehors + 1 : 0; if (dehors > 9 || t >= 10000) return arret(); requestAnimationFrame(boucle); };
      plus(5000, () => { if (!t0) rendre(0); }); plus(17000, () => rendre(0));
    } else rendre(0);
  });
}
