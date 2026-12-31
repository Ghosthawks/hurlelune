// Mettre Hurlelune sur l'écran d'accueil, comme une appli. Android le propose d'un bouton ; sur iPhone, seul le menu du navigateur sait le faire : on montre les étapes.
import { lire, ecrire, oublier, ESSAI } from './stockage.js';
import { ic } from './outils.js';

const UA = navigator.userAgent, IPAD = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
export const IOS = /iPad|iPhone|iPod/.test(UA) || IPAD, ANDROID = /Android/.test(UA);
let invitation = null, faite = false; const suivis = new Set(), prevenir = () => { for (const f of suivis) f(); };
export const installee = () => ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
export const vientDInstaller = () => faite;
// Ouverte dans le navigateur alors que l'appli est déjà sur le téléphone : on ne la propose plus.
let deja = false; if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(l => { deja = l.length > 0; if (deja) prevenir(); }).catch(() => {});
export const aProposer = () => !installee() && !deja && (IOS || ANDROID || !!invitation);
export const suivre = f => { suivis.add(f); return () => suivis.delete(f); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitation = e; prevenir(); });
addEventListener('appinstalled', () => { invitation = null; faite = true; prevenir(); });
export const enUnBouton = () => !!invitation;
export async function demanderInstallation() { const i = invitation; if (!i) return false; i.prompt(); const c = await i.userChoice; if (c.outcome === 'accepted') { invitation = null; faite = true; prevenir(); } return c.outcome === 'accepted'; }

const navigateur = () => (IOS
  ? /CriOS/.test(UA) ? 'chrome' : /EdgiOS/.test(UA) ? 'chrome' : /FxiOS/.test(UA) ? 'firefox' : /GSA\/|FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Line\/|WhatsApp|Twitter/.test(UA) || !/Safari/.test(UA) ? 'appli' : 'safari'
  : /SamsungBrowser/.test(UA) ? 'samsung' : /Firefox/.test(UA) ? 'firefox' : /OPR\//.test(UA) ? 'opera' : /; wv\)|FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly/.test(UA) ? 'appli' : /Chrome/.test(UA) ? 'chrome' : 'autre');
const PART = `<span class="picto">${ic('partager')}</span>`, ACCUEIL = `<span class="picto">${ic('ajouter')}</span>`;
// Les étapes, avec les mots exacts des menus.
export function etapes() {
  const n = navigateur();
  if (IOS) {
    const fin = [`Fais défiler la liste, puis touche ${ACCUEIL} <b>Sur l’écran d’accueil</b>.`, 'Touche <b>Ajouter</b>, en haut à droite.'];
    if (n === 'appli') return { ailleurs: 'Safari', l: ['Touche <b>•••</b> ou l’icône du navigateur, puis <b>Ouvrir dans Safari</b>.', `Touche ${PART} <b>Partager</b>.`, ...fin] };
    if (n === 'firefox') return { l: ['Touche le menu <b>≡</b>, puis <b>Partager</b>.', ...fin] };
    if (n === 'chrome') return { l: [`Touche ${PART} <b>Partager</b>, à droite de l’adresse.`, ...fin] };
    const v = +(/Version\/(\d+)/.exec(UA) || [])[1] || 0;
    return { l: [IPAD || /iPad/.test(UA) ? `Touche ${PART} <b>Partager</b>, en haut de l’écran.` : v >= 26 ? `En bas de l’écran, touche <b>•••</b>, puis ${PART} <b>Partager</b>. Si tu vois déjà ${PART}, touche-le directement.` : `Touche ${PART} <b>Partager</b>, en bas de l’écran.`, ...fin] };
  }
  if (n === 'appli') return { ailleurs: 'Chrome', l: ['Touche <b>⋮</b> ou <b>•••</b>, puis <b>Ouvrir dans Chrome</b>.', 'Touche <b>⋮</b>, puis <b>Ajouter à l’écran d’accueil</b>.', 'Touche <b>Installer</b>.'] };
  if (n === 'samsung') return { l: ['Touche le menu <b>≡</b>, en bas à droite.', 'Touche <b>Ajouter la page à</b>, puis <b>Écran d’accueil</b>.', 'Touche <b>Ajouter</b>.'] };
  if (n === 'firefox') return { l: ['Touche le menu <b>⋮</b>.', 'Touche <b>Ajouter à l’écran d’accueil</b>. Si tu ne le vois pas, touche d’abord <b>Plus</b>.', 'Touche <b>Ajouter</b>.'] };
  if (n === 'opera') return { l: ['Touche le menu <b>⋮</b>.', 'Touche <b>Ajouter à</b>, puis <b>Écran d’accueil</b>.', 'Touche <b>Ajouter</b>.'] };
  if (n === 'chrome') return { l: ['Touche le menu <b>⋮</b>, en haut à droite.', 'Touche <b>Ajouter à l’écran d’accueil</b>. Si tu ne le vois pas, touche d’abord <b>Ouvrir dans Chrome</b>.', 'Touche <b>Installer</b>.'] };
  return { l: ['Ouvre le menu de ton navigateur.', 'Cherche <b>Ajouter à l’écran d’accueil</b>, ou <b>Installer</b>.', 'Confirme.'] };
}
export const listeEtapes = () => `<ol class="etapes">${etapes().l.map(x => `<li><p>${x}</p></li>`).join('')}</ol>`;

// ---------- Garder sa place ----------
// Une appli tout juste installée ne sait rien de la page qui l'a installée. On lui laisse la salle, le prénom et la place, pour quelques heures.
// Sur Android, la mémoire est partagée. Sur iPhone, elle ne l'est pas, mais les cookies de la page sont recopiés au moment de l'installation.
const COOKIE = ESSAI ? 'hurlelune2_salle' : 'hurlelune_salle', DUREE = 4 * 3600e3, dossier = () => location.pathname.replace(/[^/]*$/, '');
export function retenirSalle(code, id = '', nom = '') {
  const x = { code, id, nom, date: Date.now() }; ecrire('salleVue', x); try { document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(x))}; max-age=${DUREE / 1000}; path=${dossier()}; samesite=lax`; } catch { /* refusé */ }
}
export function oublierSalle() { oublier('salleVue'); try { document.cookie = `${COOKIE}=; max-age=0; path=${dossier()}; samesite=lax`; } catch { /* rien */ } }
export function salleRetenue() {
  let x = lire('salleVue', null); if (!x) try { const m = new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(document.cookie); if (m) x = JSON.parse(decodeURIComponent(m[1])); } catch { /* illisible */ }
  return x && x.code && Date.now() - x.date < DUREE ? x : null;
}
