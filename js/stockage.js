// Sauvegardes sur le téléphone. Tout reste local, et rien ne plante si le navigateur refuse.
const PREFIXE = 'hurlelune:', ESSAIS = ['hurlelune2:', 'hurlelune3:'];
// L'adresse du jeu, celle des QR codes. Une appli installée depuis l'ancienne version d'essai s'ouvre dans v2/, mais donne aussi la bonne.
export const ADRESSE = typeof document === 'undefined' || !document.baseURI ? '' : new URL('.', document.baseURI).href;

// Les versions d'essai (V2, puis V3) rangent tout à part. On reprend leurs réglages, leurs scores et la partie en cours, une seule fois.
(function reprendreEssais() {
  const json = t => { try { return JSON.parse(t); } catch { return null; } };
  try {
    for (const essai of ESSAIS) for (const k of Object.keys(localStorage).filter(x => x.startsWith(essai))) {
      const c = PREFIXE + k.slice(essai.length), neuf = json(localStorage.getItem(k)), vieux = json(localStorage.getItem(c)); let v = neuf;
      if (c === PREFIXE + 'palmares' && Array.isArray(neuf) && Array.isArray(vieux)) { const vus = new Set(); v = [...neuf, ...vieux].filter(p => p && !vus.has(p.d) && vus.add(p.d)).sort((a, b) => b.d - a.d).slice(0, 300); }   // les parties des deux versions, sans doublon
      else if (neuf && vieux && neuf.date && vieux.date && vieux.date > neuf.date) v = vieux;   // une salle ou une partie plus récente l'emporte
      if (v !== null) localStorage.setItem(c, JSON.stringify(v)); localStorage.removeItem(k);
    }
  } catch { /* mémoire refusée */ }
})();

export function lire(cle, defaut) {
  try { const v = localStorage.getItem(PREFIXE + cle); return v === null ? defaut : JSON.parse(v); } catch { return defaut; }
}
export function ecrire(cle, valeur) {
  try { localStorage.setItem(PREFIXE + cle, JSON.stringify(valeur)); return true; } catch { return false; }
}
export function oublier(cle) { try { localStorage.removeItem(PREFIXE + cle); } catch { /* rien */ } }

// Prénoms enregistrés au micro (trop lourds pour localStorage).
function base() {
  return new Promise((ok, non) => {
    try {
      const r = indexedDB.open('hurlelune', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('noms');
      r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error);
    } catch (e) { non(e); }
  });
}
async function agir(mode, faire) {
  const b = await base();
  return new Promise((ok, non) => {
    const t = b.transaction('noms', mode), r = faire(t.objectStore('noms'));
    t.oncomplete = () => { ok(r && r.result); b.close(); }; t.onerror = () => { non(t.error); b.close(); };
  });
}
export const garderNom = (cle, son) => agir('readwrite', s => s.put(son, cle)).then(() => true, () => false);
export const effacerNom = cle => agir('readwrite', s => s.delete(cle)).then(() => true, () => false);
export async function lireNoms() {
  try {
    const cles = await agir('readonly', s => s.getAllKeys()), sons = await agir('readonly', s => s.getAll());
    return new Map(cles.map((c, i) => [c, sons[i]]));
  } catch { return new Map(); }
}
