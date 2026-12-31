// Fait marcher Hurlelune sans internet. L'application se met à jour dès que le réseau répond,
// les pistes audio sont gardées une fois pour toutes.
const SOCLE = 'hurlelune-socle-20', AUDIO = 'hurlelune-audio';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/app.js', 'js/jeu.js', 'js/chacun.js', 'js/alertes.js', 'js/reseau.js', 'js/qr.js', 'js/cerveau.js', 'js/defis.js', 'js/fetes.js', 'js/badges.js', 'js/prenoms.js', 'js/installer.js', 'js/scanner.js', 'js/moteur.js', 'js/roles.js', 'js/lignes.js', 'js/contes.js', 'js/son.js', 'js/stockage.js', 'js/outils.js', 'js/decor.js', 'js/icones.js',
  'polices/grenze-gotisch.woff2', 'polices/alegreya-sans-400.woff2', 'polices/alegreya-sans-500.woff2', 'polices/alegreya-sans-700.woff2', 'polices/alegreya-sans-800.woff2', 'icones/icone-192.png', 'audio/sons.json'];

self.addEventListener('install', e => e.waitUntil(caches.open(SOCLE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(ranger().then(() => self.clients.claim())));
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
    for (const k of await c.keys()) if (/\/audio\/conteuse/.test(k.url)) await c.delete(k);
  } catch { /* mémoire pleine : ce qui manque sera retéléchargé */ }
  await Promise.all(noms.filter(k => /^hurlelune2?-/.test(k) && k !== SOCLE && k !== AUDIO).map(k => caches.delete(k)));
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
async function reste(req) {
  const c = await caches.open(SOCLE);
  const reseau = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  const attente = new Promise((_, non) => setTimeout(non, 3000));
  try { return await Promise.race([reseau, attente]); } catch { return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && (await c.match('index.html'))) || reseau; }
}
// Toucher une notification ramène dans la partie.
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : self.clients.openWindow('./')))); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(/\/audio\/.+\.mp3$/.test(u.pathname) ? audio(e.request) : reste(e.request));
});
