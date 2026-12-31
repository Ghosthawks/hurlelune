// Sauvegardes sur le téléphone. Tout reste local, et rien ne plante si le navigateur refuse.
const PREFIXE = 'hurlelune:';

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
