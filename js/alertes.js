// Prévenir un joueur que c'est à lui : une vibration très courte, et une notification si son téléphone est verrouillé.
export const PEUT_VIBRER = typeof navigator.vibrate === 'function';
export const PEUT_NOTIFIER = 'Notification' in window && 'serviceWorker' in navigator;
// Une page web ne sait pas régler la force du moteur. Pour vibrer faiblement, on le fait tourner moins longtemps (en millisecondes).
const FORCES = {
  douce: { tour: [30, 80, 30], jour: [24], mort: [36, 110, 36], fin: [24, 70, 24] },
  normale: { tour: [90, 100, 90], jour: [70], mort: [170, 110, 170], fin: [70, 70, 70] },
  forte: { tour: [230, 120, 230], jour: [200], mort: [450, 150, 450], fin: [120, 80, 120, 80, 300] },
};
export const VIBRATIONS = [['douce', 'Très douce'], ['normale', 'Normale'], ['forte', 'Forte'], ['aucune', 'Aucune']];
// Rien de secret : une notification peut être lue par le voisin.
const TEXTES = { tour: ['C’est à toi', 'Ouvre Hurlelune et joue en silence.'], jour: ['Le village t’attend', 'Ouvre Hurlelune.'], mort: ['Regarde ton téléphone', 'Il s’est passé quelque chose cette nuit.'], fin: ['La partie est finie', 'Ouvre Hurlelune pour voir qui a gagné.'] };

let rappel = 0;
addEventListener('pointerdown', () => clearTimeout(rappel), { passive: true, capture: true });
export const finAlerte = () => clearTimeout(rappel);
export function vibrer(app, quoi) {
  const f = app.reglages.vibration; if (f === 'aucune') return;
  if (PEUT_VIBRER) { try { navigator.vibrate((FORCES[f] || FORCES.douce)[quoi]); } catch { /* refusé */ } }
  else app.son.effet('chouette', (quoi === 'tour' ? 1 : 0.6) * ({ douce: 0.55, normale: 0.8 }[f] || 1), true);   // un iPhone ne sait pas vibrer depuis une page web : il pousse un petit cri de chouette
}
const alerter = (app, quoi) => (document.hidden ? notifier(app, quoi) : vibrer(app, quoi));
// La nuit, si l'écran n'a pas été touché six secondes plus tard, on prévient une seconde fois.
export function signaler(app, quoi) { clearTimeout(rappel); alerter(app, quoi); if (quoi === 'tour') rappel = setTimeout(() => alerter(app, quoi), 6000); }

// ---------- Notifications ----------
export const notifsPermises = () => PEUT_NOTIFIER && Notification.permission === 'granted';
export async function demanderNotifs() { if (!PEUT_NOTIFIER) return false; try { return (await Notification.requestPermission()) === 'granted'; } catch { return false; } }
async function notifier(app, quoi) {
  if (!app.reglages.notifs || !notifsPermises()) return; const f = app.reglages.vibration, [titre, body] = TEXTES[quoi];
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(titre, { body, tag: 'hurlelune', renotify: true, icon: 'icones/icone-192.png', ...(f === 'aucune' ? { silent: true } : { vibrate: (FORCES[f] || FORCES.douce)[quoi] }) }); } catch { /* refusé */ }
}
// Le joueur est revenu : l'alerte n'a plus de raison d'être.
export async function effacerNotifs() { if (!notifsPermises()) return; try { const r = await navigator.serviceWorker.getRegistration(); if (r) for (const n of await r.getNotifications({ tag: 'hurlelune' })) n.close(); } catch { /* rien */ } }
