// Fait marcher Hurlelune sans internet. L'application se met à jour dès que le réseau répond,
// les pistes audio sont gardées une fois pour toutes.
const SOCLE = 'hurlelune-socle-33', AUDIO = 'hurlelune-audio', GRAVURES = 'hurlelune-gravures-2';   // on change le numéro des gravures quand un dessin change
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/alertes.js', 'js/app.js', 'js/attente.js', 'js/badges.js', 'js/carte.js', 'js/cartes.js', 'js/cerveau.js', 'js/chacun.js', 'js/collection.js', 'js/contes.js',
  'js/decor.js', 'js/defis.js', 'js/demo.js', 'js/duel.js', 'js/emblemes.js', 'js/epitaphes.js', 'js/fin.js', 'js/final.js', 'js/fetes.js', 'js/gravure.js', 'js/holo.js', 'js/icones.js', 'js/installer.js', 'js/jeu.js', 'js/lignes.js', 'js/melanges.js', 'js/moteur.js',
  'js/outils.js', 'js/ouverture.js', 'js/prenoms.js', 'js/qr.js', 'js/reseau.js', 'js/roue.js', 'js/roles.js', 'js/scanner.js', 'js/son.js', 'js/spectacle.js', 'js/stockage.js', 'polices/hurlefell-italique.woff2',
  'polices/hurlefell.woff2', 'polices/hurlekorn-500.woff2', 'polices/hurlekorn-700.woff2', 'icones/icone-192.png', 'audio/sons.json'];
// Ce qu'on voit dès le début. Les cartes, elles, sont gardées quand on les regarde, ou d'avance dans la salle d'attente.
const deux = k => String(k).padStart(2, '0'), suite = (n, de, a) => Array.from({ length: a - de + 1 }, (_, k) => n + deux(k + de));
const DESSINS = ['cartes', 'emblemes', 'sceaux', ...['nuit', 'vote', 'balle', 'chagrin', 'feu', 'rouille', 'rasoir', 'colosse'].map(n => 'mort-' + n), ...['assassin', 'aubergiste', 'boulanger', 'chienloup', 'colosse', 'comedien', 'confesseur', 'corbeau', 'cupidon', 'detective', 'devin', 'dictateur', 'enfant', 'enrage', 'exorciste', 'flute', 'fouine', 'garde', 'heritier', 'institutrice', 'juge', 'loup', 'louve', 'medecin', 'medium', 'mercenaire', 'petite', 'protecteur', 'pyromane', 'rebouteux', 'renard', 'solitaire', 'sonneur', 'sorciere', 'traitre', 'veilleur', 'village', 'voleur', 'vorace', 'voyante'].map(n => 'pouvoir-' + n), 'lune', 'grand-volet-g', 'grand-volet-d', 'battant-n', 'battant-j', ...['roles', 'regles', 'palmares', 'reglages'].flatMap(n => [`rue-${n}-n`, `rue-${n}-j`]), 'village-n', 'village-j', 'avant-n', 'avant-j', 'colline-n', 'colline-j', 'foret-n', 'foret-j', 'medaillons', 'medaillons-morts', 'dents-haut', 'dents-bas', 'volet', 'chambranle', 'bougie', 'flamme', 'flamme-rouge', 'porte', 'heurtoir', ...['cartes', 'livre', 'coupe', 'rouage', 'telephone', 'chacun', 'seul', 'oeil'].map(n => 'v-' + n), 'anneau', ...['categorie', 'compte', 'idee', 'intrus', 'jacques', 'lune', 'message', 'pareil', 'porte', 'sept', 'suis', 'valise', 'vingt'].map(n => 'j-' + n), 'c-g-dos', 'c-g-cadre', 'm-cimetiere', 'm-tombe', ...suite('tete', 0, 12), ...suite('oeil', 0, 12), ...suite('ruee', 1, 12)].map(n => `img/${n}.webp`);

self.addEventListener('install', e => e.waitUntil(caches.open(SOCLE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
const dessiner = async () => { const c = await caches.open(GRAVURES); for (const u of DESSINS) try { if (!(await c.match(u))) await c.add(u); } catch { /* il viendra quand on le regardera */ } };
self.addEventListener('activate', e => e.waitUntil(ranger().then(() => self.clients.claim()).then(() => { dessiner(); })));
// Les voix déjà téléchargées par la version d'essai (hurlelune2-) sont reprises, pas retéléchargées. Celles de la V1 qui ne servent plus sont effacées.
async function ranger() {
  const noms = await caches.keys(), c = await caches.open(AUDIO);
  try {
    if (noms.includes('hurlelune2-audio')) {
      const essai = await caches.open('hurlelune2-audio'), chemin = u => new URL(u).pathname;
      for (const k of await essai.keys()) {
        const u = k.url.replace('/v2/audio/', '/audio/'); if (u === k.url || (await c.match(u))) continue;
        const r = await essai.match(k); for (const x of await c.keys()) if (chemin(x.url) === chemin(u)) await c.delete(x); if (r) await c.put(u, r);
      }
    }
    for (const k of await c.keys()) if (/\/audio\/conteu(r|se)/.test(k.url)) await c.delete(k);
    // De même pour les gravures vues dans la version d'essai de la V3.
    for (const n of noms.filter(x => x.startsWith('hurlelune3-gravures'))) { const essai = await caches.open(n), g = await caches.open(GRAVURES); if (n === GRAVURES.replace('hurlelune-', 'hurlelune3-')) for (const k of await essai.keys()) { const u = k.url.replace('/v3/img/', '/img/'); if (u !== k.url && !(await g.match(u))) { const r = await essai.match(k); if (r) await g.put(u, r); } } }
  } catch { /* mémoire pleine : ce qui manque sera retéléchargé */ }
  await Promise.all(noms.filter(k => /^hurlelune[23]?-/.test(k) && k !== SOCLE && k !== AUDIO && k !== GRAVURES).map(k => caches.delete(k)));
}

async function audio(req) {
  const c = await caches.open(AUDIO), deja = await c.match(req);
  if (deja) return deja;
  const r = await fetch(req);
  if (r.ok && r.status === 200) {
    const copie = r.clone(), chemin = new URL(req.url).pathname;
    // Une nouvelle version d'une piste remplace l'ancienne.
    (async () => { try { for (const k of await c.keys()) if (new URL(k.url).pathname === chemin && k.url !== req.url) await c.delete(k); await c.put(req, copie); } catch { /* mémoire pleine */ } })();
  }
  return r;
}
// Une gravure ne change jamais sous le même numéro : la mémoire d'abord, le réseau ensuite.
async function gravure(req) { const c = await caches.open(GRAVURES), deja = await c.match(req); if (deja) return deja; const r = await fetch(req); if (r.ok) c.put(req, r.clone()).catch(() => {}); return r; }
async function reste(req) {
  const c = await caches.open(SOCLE), cle = req.url.split(/[?#]/)[0];   // le numéro de version de l'adresse ne compte pas dans la mémoire
  const reseau = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(cle, r.clone()); return r; });
  const attente = new Promise((_, non) => setTimeout(non, 3000));
  try { return await Promise.race([reseau, attente]); } catch { return (await c.match(cle)) || (req.mode === 'navigate' && (await c.match('index.html'))) || reseau; }
}
// Toucher une notification ramène dans la partie.
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : self.clients.openWindow('./')))); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(/\/audio\/.+\.mp3$/.test(u.pathname) ? audio(e.request) : /\/img\/.+\.webp$/.test(u.pathname) ? gravure(e.request) : reste(e.request));
});
