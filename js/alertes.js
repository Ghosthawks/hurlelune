// Prévenir un joueur que c'est à lui : deux vibrations fortes qui s'enchaînent, et une notification si son téléphone est verrouillé.
export const PEUT_VIBRER = typeof navigator.vibrate === 'function';
export const PEUT_NOTIFIER = 'Notification' in window && 'serviceWorker' in navigator;
// Une page web ne sait pas régler la force du moteur. Pour vibrer plus ou moins fort, on le fait tourner plus ou moins longtemps (en millisecondes).
const FORCES = {
  douce: { tour: [70, 90, 70], jour: [60], mort: [90, 110, 90], fin: [60, 80, 60] },
  normale: { tour: [220, 120, 220], jour: [180], mort: [300, 130, 300], fin: [150, 90, 150] },
  forte: { tour: [480, 130, 480], jour: [350], mort: [600, 150, 600], fin: [200, 90, 200, 90, 450] },
};
export const VIBRATIONS = [['forte', 'Deux coups forts'], ['normale', 'Normale'], ['douce', 'Douce'], ['aucune', 'Aucune']];
// Rien de secret : une notification peut être lue par le voisin.
const TEXTES = { tour: ['C’est à toi', 'Ouvre Hurlelune et joue en silence.'], jour: ['Le village t’attend', 'Ouvre Hurlelune.'], mort: ['Regarde ton téléphone', 'Il s’est passé quelque chose cette nuit.'], fin: ['La partie est finie', 'Ouvre Hurlelune pour voir qui a gagné.'] };

let rappel = 0;
addEventListener('pointerdown', () => clearTimeout(rappel), { passive: true, capture: true });
export const finAlerte = () => clearTimeout(rappel);
// appele : le narrateur vient de l'appeler à voix haute. Un téléphone qui ne vibre pas se tait alors, pour ne pas dénoncer celui qui le tient.
export function vibrer(app, quoi, appele) {
  const f = app.reglages.vibration; if (f === 'aucune') return;
  if (PEUT_VIBRER) { try { navigator.vibrate((FORCES[f] || FORCES.forte)[quoi]); } catch { /* refusé */ } }
  else if (!appele) app.son.effet('chouette', (quoi === 'tour' ? 1 : 0.6) * ({ douce: 0.55, normale: 0.8 }[f] || 1), true);   // un iPhone ne sait pas vibrer depuis une page web : il pousse un petit cri de chouette
}
const alerter = (app, quoi, appele) => (document.hidden ? notifier(app, quoi) : vibrer(app, quoi, appele));
// La nuit, si l'écran n'a pas été touché six secondes plus tard, on prévient une seconde fois.
export function signaler(app, quoi, appele) { clearTimeout(rappel); alerter(app, quoi, appele); if (quoi === 'tour') rappel = setTimeout(() => alerter(app, quoi, appele), 6000); }

// ---------- Notifications ----------
export const notifsPermises = () => PEUT_NOTIFIER && Notification.permission === 'granted';
export async function demanderNotifs() { if (!PEUT_NOTIFIER) return false; try { return (await Notification.requestPermission()) === 'granted'; } catch { return false; } }
async function notifier(app, quoi) {
  if (!app.reglages.notifs || !notifsPermises()) return; const f = app.reglages.vibration, [titre, body] = TEXTES[quoi];
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(titre, { body, tag: 'hurlelune', renotify: true, icon: 'icones/icone-192.png', ...(f === 'aucune' ? { silent: true } : { vibrate: (FORCES[f] || FORCES.forte)[quoi] }) }); } catch { /* refusé */ }
}
// Le joueur est revenu : l'alerte n'a plus de raison d'être.
export async function effacerNotifs() { if (!notifsPermises()) return; try { const r = await navigator.serviceWorker.getRegistration(); if (r) for (const n of await r.getNotifications({ tag: 'hurlelune' })) n.close(); } catch { /* rien */ } }
