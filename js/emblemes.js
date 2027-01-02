// L'emblème de chaque joueur : un petit sceau gravé, toujours le même pour un même prénom. On le retrouve au vote, à la mort, et à la fin.
import { cleNom } from './son.js';
export const EMBLEMES = ['la clé', 'la lanterne', 'la chope', 'la pomme', 'le champignon', 'la chouette', 'le chat', 'l’escargot', 'le fer à cheval', 'la pipe', 'le violon', 'le sablier', 'le blé', 'la citrouille', 'le tonneau', 'la botte',
  'le chapeau', 'l’ancre', 'la théière', 'la roue', 'la grenouille', 'le hérisson', 'le cochon', 'le lapin', 'la tortue', 'l’écureuil', 'le parapluie', 'l’encrier', 'le moulin', 'le gland', 'l’abeille', 'le fromage'];
let avant = null, rendu = [];
// Le prénom décide. Si deux joueurs tombent sur le même sceau, le second prend le suivant : autour d'une table, ils sont tous différents.
export function emblemes(noms) {
  const c = noms.join('|'); if (c === avant) return rendu; const pris = new Set(); avant = c;
  return (rendu = noms.map(n => { let h = 7; for (const x of cleNom(n) || n) h = (h * 31 + x.charCodeAt(0)) >>> 0; let k = (h ^ (h >>> 11)) % 32; while (pris.size < 32 && pris.has(k)) k = (k + 11) % 32; pris.add(k); return k; }));
}
export const sceau = (k, classe = '') => `<i class="emb ${classe}" style="--c:${k % 8};--r:${k >> 3}" aria-hidden="true"></i>`;
export const emb = (noms, i, classe) => sceau(emblemes(noms)[i] ?? 0, classe);
export const changerSceau = (e, k) => { e.style.setProperty('--c', k % 8); e.style.setProperty('--r', k >> 3); };
