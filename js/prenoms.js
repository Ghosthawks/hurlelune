// Les prénoms de la bande : on les a écrits une fois, ensuite il suffit de les toucher. Ils restent sur ce téléphone.
// Quand on joue chacun sur son téléphone, celui qui a créé la salle les envoie, chiffrés, à ceux qui scannent son code.
import { lire, ecrire } from './stockage.js';
import { cleNom } from './son.js';

const MAXI = 40, cle = n => cleNom(n) || n, net = n => String(n).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 18);
const unir = l => { const vus = new Set(); return l.map(net).filter(n => n && !/^joueur ?\d+$/i.test(n) && !vus.has(cle(n)) && vus.add(cle(n))).slice(0, MAXI); };
export const lireListe = t => String(t || '').split(/[,;\n]+/).map(net).filter(Boolean);
// La table du réveillon 2026, déjà prête sur tous les téléphones jusqu'au 1er janvier à midi. Codée, pour ne pas laisser les prénoms de vrais invités en clair dans un dépôt public.
const REVEILLON = { fin: Date.UTC(2027, 0, 1, 11), l: 'U2FtLE1hbm9uLEFydGh1cixBbGljZSxQYXVsLFBhdWxpbixSb2JpbmUsRWxzYSxMaXNhLEVyd2FuLFJveGFuZSxTb3BoaWU=', partis: 'UGllcnJlLFBpZXJyZSAxLFBpZXJyZSAy' };
export const duSoir = () => (Date.now() < REVEILLON.fin && !lire('listeRevue', 0) ? lireListe(atob(REVEILLON.l)) : []);
// Ceux qui ne viennent finalement pas : ils quittent la liste, et la table si elle était déjà mise.
export const absentsDuSoir = l => { if (!duSoir().length) return l; const p = lireListe(atob(REVEILLON.partis)).map(cle); return l.filter(n => !p.includes(cle(n))); };
export const habitues = () => absentsDuSoir(unir([...duSoir(), ...lire('habitues', [])]));
export const garderHabitues = l => { const r = unir(l); ecrire('habitues', r); ecrire('listeRevue', 1); return r; };   // la liste corrigée à la main remplace tout
export const retenirPrenoms = l => ecrire('habitues', unir([...lire('habitues', []), ...l]));
// Ceux que personne ne porte encore à table.
export const prets = (pris = []) => { const p = new Set(pris.map(cle)); return habitues().filter(n => !p.has(cle(n))); };
