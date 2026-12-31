// Fait marcher Hurlelune sans internet. L'application se met à jour dès que le réseau répond,
// les pistes audio sont gardées une fois pour toutes.
// La version d'essai, dans le dossier v2, a sa propre mémoire : elle n'efface jamais celle de l'autre.
const P = /\/v2\//.test(self.location.pathname) ? 'hurlelune2-' : 'hurlelune-', SOCLE = P + 'socle-12', AUDIO = P + 'audio';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/app.js', 'js/jeu.js', 'js/chacun.js', 'js/alertes.js', 'js/reseau.js', 'js/qr.js', 'js/cerveau.js', 'js/defis.js', 'js/fetes.js', 'js/badges.js', 'js/prenoms.js', 'js/installer.js', 'js/scanner.js', 'js/moteur.js', 'js/roles.js', 'js/lignes.js', 'js/contes.js', 'js/son.js', 'js/stockage.js', 'js/outils.js', 'js/decor.js', 'js/icones.js',
  'polices/grenze-gotisch.woff2', 'polices/alegreya-sans-400.woff2', 'polices/alegreya-sans-500.woff2', 'polices/alegreya-sans-700.woff2', 'polices/alegreya-sans-800.woff2', 'icones/icone-192.png', 'audio/sons.json'];

self.addEventListener('install', e => e.waitUntil(caches.open(SOCLE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(P) && k !== SOCLE && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim())));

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
