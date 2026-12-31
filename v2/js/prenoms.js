// Les prénoms de la bande : on les a écrits une fois, ensuite il suffit de les toucher. Ils restent sur ce téléphone.
// Quand on joue chacun sur son téléphone, celui qui a créé la salle les envoie, chiffrés, à ceux qui scannent son code.
import { lire, ecrire } from './stockage.js';
import { cleNom } from './son.js';

const MAXI = 40, cle = n => cleNom(n) || n, net = n => String(n).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 18);
export const lireListe = t => String(t || '').split(/[,;\n]+/).map(net).filter(Boolean);
export const habitues = () => lire('habitues', []);
export function garderHabitues(l) { const vus = new Set(), r = l.map(net).filter(n => n && !/^joueur ?\d+$/i.test(n) && !vus.has(cle(n)) && vus.add(cle(n))).slice(0, MAXI); ecrire('habitues', r); return r; }
export const retenirPrenoms = l => garderHabitues([...habitues(), ...l]);
// Ceux que personne ne porte encore à table.
export const prets = (pris = []) => { const p = new Set(pris.map(cle)); return habitues().filter(n => !p.has(cle(n))); };
