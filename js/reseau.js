// Relie les téléphones d'une même partie. Aucun compte, aucun serveur à nous : les messages passent par des relais
// publics et gratuits (protocole MQTT), chiffrés de bout en bout avec le code de la partie. Le relais ne voit que du bruit.
// En plus, chaque joueur partage une clé avec l'hôte seul : personne d'autre à table ne peut lire sa carte.
export const RELAIS = ['wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];

const LETTRES = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // sans 0, O, 1, I ni L, qui se confondent
export const alea = (n, t = LETTRES) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => t[x % t.length]).join('');
export const nouveauCode = () => alea(8);
export const lireCode = t => { const c = String(t || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return c.length === 8 && [...c].every(x => LETTRES.includes(x)) ? c : null; };

const enOctets = t => new TextEncoder().encode(t), enTexte = o => new TextDecoder().decode(o);
const coller = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of l) { r.set(x, k); k += x.length; } return r; };
const b64 = o => btoa(String.fromCharCode(...new Uint8Array(o))), de64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

// ---------- Une ligne vers un relais ----------
const chaine = t => { const o = enOctets(t); return coller([o.length >> 8, o.length & 255], o); };
function paquet(tete, corps) { const l = []; let n = corps.length; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; l.push(x); } while (n); return coller([tete], l, corps); }
function lirePaquet(t) {
  if (t.length < 2) return null;
  let n = 0, m = 1, k = 1, x; do { if (k >= t.length) return null; x = t[k++]; n += (x & 127) * m; m *= 128; } while (x & 128);
  return t.length < k + n ? null : { type: t[0] >> 4, drapeaux: t[0] & 15, corps: t.subarray(k, k + n), fin: k + n };
}
class Ligne {
  constructor(url, sujets, recu, change) { Object.assign(this, { url, sujets, recu, change, ouverte: false, close: false, essais: 0 }); this.connecter(); }
  connecter() {
    if (this.close) return; clearTimeout(this.reprise);
    let ws, tampon = new Uint8Array(0); try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.plusTard(); }
    this.ws = ws; ws.binaryType = 'arraybuffer'; const garde = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => ws.send(paquet(0x10, coller(chaine('MQTT'), [4, 2, 0, 60], chaine('hl' + alea(14)))));
    ws.onmessage = e => {
      tampon = coller(tampon, new Uint8Array(e.data)); this.vu = Date.now();
      for (let p; (p = lirePaquet(tampon)); tampon = tampon.slice(p.fin)) {
        if (p.type === 2) { if (p.corps[1]) return ws.close(); ws.send(paquet(0x82, coller([0, 1], ...this.sujets.map(s => coller(chaine(s), [0]))))); }
        else if (p.type === 9) { clearTimeout(garde); this.ouverte = true; this.essais = 0; this.change(); }
        else if (p.type === 3) { const n = (p.corps[0] << 8) | p.corps[1]; this.recu(enTexte(p.corps.subarray(2, 2 + n)), p.corps.slice(2 + n + ((p.drapeaux >> 1) & 3 ? 2 : 0))); }
      }
    };
    ws.onclose = () => { clearTimeout(garde); if (this.ws !== ws) return; const avant = this.ouverte; this.ouverte = false; if (avant) this.change(); this.plusTard(); };
  }
  plusTard() { if (this.close) return; clearTimeout(this.reprise); this.reprise = setTimeout(() => this.connecter(), Math.min(12000, 500 * 2 ** this.essais++) * (0.7 + Math.random() * 0.6)); }
  envoyer(sujet, octets) { if (!this.ouverte || this.ws.readyState !== 1) return false; this.ws.send(paquet(0x30, coller(chaine(sujet), octets))); return true; }
  battre() { if (!this.ouverte) return; if (Date.now() - this.vu > 50000) this.ws.close(); else this.ws.send(new Uint8Array([0xc0, 0])); }
  reveiller() { if (this.close) return; this.essais = 0; if (this.ouverte && this.ws.readyState === 1 && Date.now() - this.vu < 25000) this.battre(); else { const w = this.ws; this.ouverte = false; this.ws = null; try { w.close(); } catch { /* déjà fermée */ } this.connecter(); } }
  fermer() { this.close = true; clearTimeout(this.reprise); try { this.ws.send(new Uint8Array([0xe0, 0])); this.ws.close(); } catch { /* déjà fermée */ } }
}

// ---------- La salle : tous les relais à la fois, un même message n'est lu qu'une fois ----------
// L'hôte écrit à tout le monde (sujet h) ou à un seul joueur (sujet j/<id>). Les joueurs n'écrivent qu'à l'hôte (sujet i/<id>).
export class Canal {
  static async ouvrir({ code, hote = false, id = 'hote', recu, change = () => {}, relais = RELAIS }) {
    const c = new Canal(), s = crypto.subtle, base = await s.importKey('raw', enOctets(code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enOctets('hurlelune, la salle'), iterations: 120000 }, base, 384));
    c.racine = 'hurlelune/' + [...bits.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''); c.cle = await s.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
    c.duo = await s.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); c.pub = b64(await s.exportKey('raw', c.duo.publicKey));
    Object.assign(c, { hote, id, recu, paires: new Map(), lus: new Set(), file: Promise.resolve(), arrivee: Promise.resolve() });
    c.lignes = relais.map(u => new Ligne(u, hote ? [c.racine + '/i/+'] : [c.racine + '/h', `${c.racine}/j/${id}`], (sujet, o) => { c.arrivee = c.arrivee.then(() => c.ouvrirMessage(sujet, o)).catch(() => {}); }, () => change(c.liees)));
    c.battement = setInterval(() => c.lignes.forEach(l => l.battre()), 20000);
    return c;
  }
  get liees() { return this.lignes ? this.lignes.filter(l => l.ouverte).length : 0; }
  // Clé partagée entre l'hôte et un seul joueur.
  async partager(id, pub) {
    const p = await crypto.subtle.importKey('raw', de64(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    this.paires.set(id, await crypto.subtle.deriveKey({ name: 'ECDH', public: p }, this.duo.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
  }
  // a : destinataire (l'hôte seulement) ; secret : chiffré avec la clé partagée à deux.
  envoyer(message, { a, secret } = {}) {
    const qui = this.hote ? a : 'hote', sujet = this.racine + (this.hote ? (a ? '/j/' + a : '/h') : '/i/' + this.id), clair = enOctets(JSON.stringify({ ...message, m: alea(9) }));
    this.file = this.file.then(async () => {
      const cle = secret ? this.paires.get(qui) : this.cle; if (!cle) return;
      const iv = crypto.getRandomValues(new Uint8Array(12)), o = coller([secret ? 1 : 0], iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, clair)));
      for (const l of this.lignes) l.envoyer(sujet, o);
    }).catch(() => {});
    return this.file;
  }
  async ouvrirMessage(sujet, o) {
    if (o.length < 30) return;
    const de = this.hote ? sujet.split('/').pop() : 'hote', secret = o[0] === 1, cle = secret ? this.paires.get(de) : this.cle; if (!cle) return;
    let x; try { x = JSON.parse(enTexte(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.slice(1, 13) }, cle, o.slice(13)))); } catch { return; }   // pas pour nous, ou ancienne clé
    if (!x || this.lus.has(x.m)) return; this.lus.add(x.m); if (this.lus.size > 600) this.lus = new Set([...this.lus].slice(-300));
    return this.recu(x, de, secret);   // le message suivant attend : une clé vient peut-être d'arriver
  }
  reveiller() { this.lignes.forEach(l => l.reveiller()); }
  fermer() { clearInterval(this.battement); this.file.finally(() => this.lignes.forEach(l => l.fermer())); }
}
