// Ce dossier est chiffré. Les fichiers ne s'ouvrent qu'avec la clé, et la clé n'est que dans le lien privé.
const COFFRE = 'hurlelune3-prive', CLE = 'hurlelune3-cle', AUDIO = 'hurlelune-audio', ICI = new URL('./', location).pathname, VOIX = new URL('../audio/', location).pathname;
const octets = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let pret = null;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function dechiffrer(k, r) { const o = new Uint8Array(await r.arrayBuffer()); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.subarray(0, 12) }, k, o.subarray(12)); }
// La liste des fichiers : la plus récente si le réseau répond, sinon celle qu'on a gardée.
async function ouvrir() {
  const t = await (await caches.open(CLE)).match('cle'); if (!t) return null;
  const k = await crypto.subtle.importKey('raw', octets(await t.text()), 'AES-GCM', false, ['decrypt']), c = await caches.open(COFFRE), deja = await c.match('d/index');
  const reseau = fetch('d/index', { cache: 'no-cache' }).then(async r => { if (!r.ok) throw new Error('absent'); const copie = r.clone(), l = JSON.parse(new TextDecoder().decode(await dechiffrer(k, r))); await c.put('d/index', copie); menage(c, l); return l; });
  const garde = async () => JSON.parse(new TextDecoder().decode(await dechiffrer(k, deja)));
  if (!deja) return { k, c, l: await reseau }; reseau.catch(() => {});
  return { k, c, l: await Promise.race([reseau, new Promise((_, non) => setTimeout(non, 3000))]).catch(garde) };
}
async function menage(c, l) { const utiles = new Set(Object.values(l).map(x => x[0])); for (const q of await c.keys()) { const n = q.url.split('/').pop(); if (n !== 'index' && !utiles.has(n)) await c.delete(q); } }
const cleGardee = () => (pret ||= ouvrir().then(o => { if (!o) pret = null; return o; }, e => { pret = null; throw e; }));
async function servir(nom, req) {
  let o = null; try { o = await cleGardee(); } catch { /* mauvaise clé, ou pas de réseau */ }
  if (!o) return fetch(req); const f = o.l[nom]; if (!f) return new Response('', { status: 404 });
  const u = 'd/' + f[0]; let r = await o.c.match(u); if (!r) { r = await fetch(u); if (!r.ok) return r; const copie = r.clone(); o.c.put(u, copie).catch(() => {}); }
  return new Response(await dechiffrer(o.k, r), { headers: { 'Content-Type': f[1] } });
}
// Les voix : les nouvelles sont dans le coffre, les autres viennent du jeu en ligne, et restent sur le téléphone.
async function voix(nom, req) {
  let o = null; try { o = await cleGardee(); } catch { /* rien */ } if (o && o.l[nom]) return servir(nom, req); if (!/\.mp3$/.test(nom)) return fetch(req).then(r => { if (r.ok) caches.open(AUDIO).then(c => c.put(req.url, r.clone())).catch(() => {}); return r.clone(); }, async e => (await (await caches.open(AUDIO)).match(req.url)) || Promise.reject(e));
  const c = await caches.open(AUDIO), deja = await c.match(req); if (deja) return deja; const r = await fetch(req); if (r.ok && r.status === 200) c.put(req, r.clone()).catch(() => {}); return r;
}
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : self.clients.openWindow('./')))); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith(ICI)) { const nom = decodeURIComponent(u.pathname.slice(ICI.length)) || 'index.html'; if (nom !== 'sw.js' && !nom.startsWith('d/')) e.respondWith(servir(nom, e.request)); }
  else if (u.pathname.startsWith(VOIX)) e.respondWith(voix('audio/' + u.pathname.slice(VOIX.length), e.request));
});
