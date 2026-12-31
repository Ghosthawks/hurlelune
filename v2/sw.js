// L'ancienne version d'essai n'a plus besoin de sa propre mémoire : le jeu officiel a repris ses voix et ses scores. Ce fichier s'efface tout seul du téléphone.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.registration.unregister()));
