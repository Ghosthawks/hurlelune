// La V3 est sortie : la version de test s'efface. On attend que sa page soit fermée, pour ne jamais couper une partie en cours.
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^hurlelune3-(prive|cle)/.test(k)) await caches.delete(k); await self.registration.unregister(); })()));
