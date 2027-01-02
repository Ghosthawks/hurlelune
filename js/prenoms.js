// Les prénoms de la bande : on les a écrits une fois, ensuite il suffit de les toucher. Ils restent sur ce téléphone.
// Quand on joue chacun sur son téléphone, celui qui a créé la salle les envoie, chiffrés, à ceux qui scannent son code.
import { lire, ecrire } from './stockage.js';
import { cleNom } from './son.js';

const MAXI = 40, cle = n => cleNom(n) || n, net = n => String(n).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 18);
const unir = l => { const vus = new Set(); return l.map(net).filter(n => n && !/^joueur ?\d+$/i.test(n) && !vus.has(cle(n)) && vus.add(cle(n))).slice(0, MAXI); };
export const lireListe = t => String(t || '').split(/[,;\n]+/).map(net).filter(Boolean);
export const habitues = () => unir(lire('habitues', []));
export const garderHabitues = l => { const r = unir(l); ecrire('habitues', r); return r; };   // la liste corrigée à la main remplace tout
export const retenirPrenoms = l => ecrire('habitues', unir([...lire('habitues', []), ...l]));
// Ceux que personne ne porte encore à table.
export const prets = (pris = []) => { const p = new Set(pris.map(cle)); return habitues().filter(n => !p.has(cle(n))); };
