// Sauvegardes sur le téléphone. Tout reste local, et rien ne plante si le navigateur refuse.
// La version d'essai, dans le dossier v2, a ses propres sauvegardes. Elle retrouve les joueurs et le palmarès de l'autre, sans jamais y toucher.
export const ESSAI = /\/v2\//.test(location.pathname);
const PREFIXE = ESSAI ? 'hurlelune2:' : 'hurlelune:', REPRIS = ['joueurs', 'tables', 'palmares', 'monNom', 'contes'];

export function lire(cle, defaut) {
  try { let v = localStorage.getItem(PREFIXE + cle); if (v === null && ESSAI && REPRIS.includes(cle)) v = localStorage.getItem('hurlelune:' + cle); return v === null ? defaut : JSON.parse(v); } catch { return defaut; }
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
