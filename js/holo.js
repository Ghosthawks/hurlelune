// Les cartes holographiques, et les marionnettes gravées qui vivent dedans.
// Chaque carte est une petite boîte : ses plans sont rangés à des profondeurs différentes derrière le cadre, et chaque point de l'écran suit le regard jusqu'au bon plan.
// Les personnages bougent comme des pantins de papier : la tête penche sur le cou, les bras tournent sur leurs clous, les yeux cherchent, la bouche s'entrouvre. Une boucle de huit secondes, sans raccord.
import { ENCRES, CARTES, SCENES, VIE } from './cartes.js';

export const LARGE = 230, HAUT = 330, MARGE = 40;
const MAX = 11, TOUR = 8, TAU = Math.PI * 2, RAD = Math.PI / 180;
const NEUTRE = ['#3a3731', '#a8a294', '#fffbee'];   // le dos : argent, jamais la couleur du rôle
const RARETE = [[.9, .12, 1, 0, .1], [1.35, 1, 1, .7, .26], [1.8, 2.1, 1, 1.4, .42]], NEUTRES = [1, 1, 1, 0, .1];
const plan = ([img, l, h, x, y, z, f, g, fenetre, r]) => ({ img, l, h, x, y, z, f, g, fenetre, r: r || [0, 0, 1, 1] });
const DOS = [plan(['c-g-dos', 260, 360, 0, 0, 22, 1, [0, 0, 0], 1]), plan(['c-g-cadre', 240, 340, 0, 0, 0, 1, [2, .9, 0], 0])];
const CIMETIERE = plan(['m-cimetiere', 384, 484, 0, 0, 124, 1, [0, 92, -150], 1]), TOMBE = plan(['m-tombe', 298.67, 148.33, .67, 113.83, 3, .3, [2, .1, 0], 1]);
const plans = {}, scene = id => (plans[id] ||= SCENES[id].map(plan));
const memoire = () => document.documentElement.classList.contains('calme');

// ---------- Le shader ----------
const S = `#version 300 es
in vec2 a; out vec2 p; uniform vec4 uVue; void main(){ p=a*uVue.zw+uVue.xy; gl_Position=vec4(a.x,-a.y,0.,1.); }`;
const F = `#version 300 es
precision highp float; in vec2 p; out vec4 sortie;
uniform vec3 uE,uL,uT[9],uHalo; uniform float uGrains,uReste,uPx,uOmbre,uCadre,uEclat,uGain,uMort; uniform int uN,uC,uJn,uPn,uYn,uBn,uFp; uniform vec3 uFt;
uniform vec4 uB[${MAX}],uZ[${MAX}],uG[${MAX}],uA[${MAX}],uM[${MAX}],uO[${MAX}],uV[${MAX}],uJ[10],uK[10],uR[8],uQ[8],uS[8],uY[6],uX[6],uH[3],uI[3],uF;
${Array.from({ length: MAX }, (_, i) => `uniform sampler2D c${i};`).join('')} uniform sampler2D cP;
vec3 V,H; vec2 K;
float alea(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float boite(vec2 q,vec2 d,float r){ vec2 e=abs(q)-d+r; return length(max(e,0.))+min(max(e.x,e.y),0.)-r; }
float avant(float a,float b,float x){ return 1.-smoothstep(a,b,x); }
// une encre va de son creux à son éclat ; les encres se suivent et se touchent dans leurs creux, sans se salir
vec3 encre(int i,float o){ vec3 a=uT[i*3],b=uT[i*3+1],c=uT[i*3+2]; return o<.55?mix(a,b,o/.55):mix(b,c,(o-.55)/.45); }
vec3 teinte(float x){ float n=float(uC),q=fract(x/(.4+.6*n))*n,f=fract(q),o=.5-.5*cos(6.2832*f); int i=min(int(q),uC-1); vec3 c=encre(i,o);
  if(uC>1){ c=mix(c,encre((i+1)%uC,o),.5*smoothstep(.84,1.,f)); c=mix(c,encre((i+uC-1)%uC,o),.5*avant(0.,.16,f)); } return c; }
// un réseau de traits : la couleur suit l'angle en travers des traits, l'éclat n'existe que si la lumière tombe dans leur sens
vec4 reseau(vec2 q,vec3 g){ vec2 n,t; if(g.x>1.5){ t=vec2(cos(g.y),sin(g.y)); n=vec2(-t.y,t.x); } else { n=normalize(q-g.yz+1e-3); t=vec2(-n.y,n.x); if(g.x>.5){ vec2 s=n; n=t; t=s; } }
  float u=dot(H.xy,n),w=dot(H.xy,t); return vec4(teinte(u*2.7+length(q-g.yz)*.0016),exp(-w*w*16.)*(abs(g.x-1.)<.5?smoothstep(6.,46.,length(q-g.yz)):1.)); }
float paillettes(vec2 q,float d,float seuil){ vec2 c=floor(q*d),f=fract(q*d)-.5; float a=alea(c),b=alea(c+7.7); vec3 m=normalize(vec3((a-.5)*1.5,(b-.5)*1.5,1.)); return pow(max(dot(m,H),0.),500.)*step(seuil,alea(c+3.1))*avant(.1,.42,length(f)); }
// les fils : d'où vient ce point du dessin, une fois la marionnette bougée
vec2 fils(int i,vec2 q){
  vec4 m=uM[i]; q-=m.xy; q.y=195.-(195.-q.y)/m.z;
  for(int j=0;j<uJn;j++){ if(int(uJ[j].w)!=i) continue; vec4 k=uK[j]; float w=1.,z=k.x;
    if(z<-.5) w=avant(k.y-k.w,k.y+k.w,q.x); else if(z>2.5&&z<3.5) w=avant(k.w-10.,k.w+10.,length(q-k.yz)); else if(z>1.5){ w=avant(k.z-k.w,k.z+k.w,q.y); if(z>4.5) w*=avant(k.y-9.,k.y+9.,q.x); else if(z>3.5) w*=smoothstep(k.y-9.,k.y+9.,q.x); } else if(z>.5) w=smoothstep(k.y-k.w,k.y+k.w,q.x);
    float a=-uJ[j].z*w,c=cos(a),s=sin(a); q=uJ[j].xy+mat2(c,s,-s,c)*(q-uJ[j].xy); }
  vec4 o=uO[i]; if(o.x>0.){ float f=clamp((q.y-uV[i].x)/uV[i].y,0.,1.),w=uV[i].z<.5?1.-f:uV[i].z<1.5?f:1.; q.x-=o.x*w*sin(o.y*q.y+o.z); }
  if(i==uFp&&uFt.z<.99){ vec2 r=q-uF.xy; if(abs(r.x)<uF.z*1.7&&r.y<1.&&r.y>-uF.w*1.35){ r/=max(uFt.z,.02); q=uFt.z<.04||abs(r.x)>uF.z*1.7||-r.y>uF.w*1.35?vec2(9999.):uF.xy+r; } }   // la flamme s'éteint
  else if(i==uFp){ vec2 r=q-uF.xy; if(abs(r.x)<uF.z*2.6&&r.y<1.&&r.y>-uF.w*1.5){ float h=clamp(-r.y/uF.w,0.,1.3); q.x-=h*h*uFt.x*(1.-smoothstep(1.4,2.6,abs(r.x)/uF.z)); q.y=uF.y+r.y/(1.+uFt.y*h); } }
  for(int b=0;b<uBn;b++){ if(int(uI[b].x)!=i||uH[b].w<.02) continue; vec4 h=uH[b]; vec2 r=q-h.xy; float O=h.w*avant(.55,1.25,abs(r.x)/h.z),e=uI[b].y;
    if(r.y>-e&&r.y<h.z*2.3+O){ if(r.y<e+O) r.y=-e+(r.y+e)/(2.*e+O)*2.*e; else r.y-=O*avant(e+O,h.z*2.3+O,r.y); q=h.xy+r; } }
  return q; }
void main(){
  V=normalize(uE-vec3(p,0.)); H=normalize(normalize(uL-vec3(p,0.))+V); K=clamp(V.xy/max(V.z,.05),-1.5,1.5);
  float carte=uCadre>.5?clamp(.5-boite(p,vec2(115.,165.),11.)/uPx,0.,1.):1.,vitre=uCadre>.5?clamp(.5-boite(p,vec2(105.,155.),3.)/uPx,0.,1.):1.; vec3 col=vec3(.05); float al=carte;
  float balaye=.5+.5*sin(dot(p,vec2(.021,.019))+H.x*9.+H.y*7.); balaye=smoothstep(.3,1.,balaye);
  vec2 dx=dFdx(p),dy=dFdy(p);
  for(int i=0;i<uN;i++){ if(uZ[i].w<.004) continue; vec4 b=uB[i],z=uZ[i],g=uG[i]; vec2 q=fils(i,p-K*z.x),uv=(q-b.xy)/b.zw+.5,w=uA[i].xy+uv*uA[i].zw; vec2 ux=dx/b.zw*uA[i].zw,uy=dy/b.zw*uA[i].zw; vec4 t;
    ${Array.from({ length: MAX }, (_, i) => `${i ? 'else ' : ''}if(i==${i}) t=textureGrad(c${i},w,ux,uy);`).join('\n    ')}
    vec2 hors=step(vec2(0.),uv)*step(uv,vec2(1.)); t.a*=(b.z>380.?1.:hors.x*hors.y)*z.w*(g.w>1.5?carte:g.w>.5?vitre:1.);
    if(t.a<.002) continue;
    float oeil=0.;
    for(int k=0;k<uPn;k++){ if(int(uS[k].x)!=i) continue; vec2 w2=(q-uR[k].xy)/uR[k].zw+.5; if(w2.x<0.||w2.x>1.||w2.y<0.||w2.y>1.) continue; float et=uS[k].y; if(et<-.5) continue; if(et<.5&&w2.y>uS[k].z) et=1.; if(et>.5&&et<1.5) oeil=1.; 
      vec4 n=textureGrad(cP,uQ[k].xy+vec2(w2.x,clamp(w2.y,.012,.988)+et)*uQ[k].zw,dx/uR[k].zw*uQ[k].zw,dy/uR[k].zw*uQ[k].zw); t.rgb=n.rgb; }
    if(oeil>.5){ float bl=smoothstep(.45,.8,dot(t.rgb,vec3(.3,.59,.11))); for(int k=0;k<uYn;k++){ if(int(uX[k].x)!=i) continue; vec4 y=uY[k]; vec2 r=q-y.xy; if(uX[k].y>0.) t.rgb=mix(t.rgb,vec3(.84,.204,.149),bl*clamp(.5+(1.-length(r/uX[k].yz))*uX[k].y/uPx,0.,1.));
      t.rgb=mix(t.rgb,vec3(.05),bl*clamp(.5+(1.-length(r/y.zw))*y.z/uPx,0.,1.)); float l=uX[k].w; t.rgb=mix(t.rgb,vec3(.91,.886,.824),clamp(.5+(l*.1-length(r+vec2(l*.1,l*.14)))/uPx,0.,1.)*step(length(r/y.zw),1.)); } }
    t.rgb*=uM[i].w;
    float lum=dot(t.rgb,vec3(.3,.59,.11)),rouge=step(.5,t.r-t.g); vec4 r=reseau(q,g.xyz);
    float k=uC<1?0.:min(1.,z.y*(1.-rouge)*smoothstep(.08,.7,lum)*(uReste+.55*r.w+.55*r.w*balaye+.16*balaye));
    k=smoothstep(.06,.62,k);   // l'encre prend ou ne prend pas : pas de voile sale entre les deux
    vec3 c=mix(t.rgb*(uC<1?1.:1.-.7*uReste*min(z.y,1.)*lum),r.rgb*(.3+.95*lum),k)+r.rgb*k*balaye*.45*lum;
    if(b.z>380.){ c*=mix(1.,smoothstep(-6.,30.,-boite(p,vec2(105.,155.),3.)),uOmbre*.55); if(uGrains>0.&&i==0){ float e=paillettes(q,.34,.5)+paillettes(q+40.,.55,.6)*.7; c+=(.25+encre(int(alea(floor(q*.34))*float(uC)),1.))*e*uGrains; } }
    col=mix(col,c,t.a); al=max(al,t.a); }
  float eclat=pow(max(H.z,0.),70.)*.16+exp(-pow((dot(p,vec2(.0052,.0036))+H.x*2.4+H.y*1.5)*3.2,2.))*.09; col=(col+eclat*al*uEclat)*uGain;
  if(uHalo.z>0.) col*=mix(1.,.26,smoothstep(uHalo.z*.55,uHalo.z*1.35,length((p-uHalo.xy)*vec2(1.,.88))));
  sortie=vec4(col,1.)*al; }`;

const toile = document.createElement('canvas'); let gl = null, U = null, aniso = null; const textures = new Map();
const NOMS = ['uVue', 'uE', 'uL', 'uT', 'uC', 'uGrains', 'uReste', 'uPx', 'uOmbre', 'uCadre', 'uEclat', 'uGain', 'uHalo', 'uMort', 'uN', 'uB', 'uZ', 'uG', 'uA', 'uM', 'uO', 'uV', 'uJ', 'uK', 'uJn', 'uR', 'uQ', 'uS', 'uPn', 'uY', 'uX', 'uYn', 'uH', 'uI', 'uBn', 'uF', 'uFp', 'uFt'];
function allumer() {
  textures.clear(); gl = toile.getContext('webgl2', { antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) return;
  try {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, S)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, F)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const n of NOMS) U[n] = gl.getUniformLocation(pr, n); for (let i = 0; i < MAX; i++) gl.uniform1i(gl.getUniformLocation(pr, 'c' + i), i); gl.uniform1i(gl.getUniformLocation(pr, 'cP'), MAX); aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  } catch (e) { console.warn('foil indisponible', e.message); U = null; }
}
let essaye = false; const webgl = () => { if (!essaye) { essaye = true; allumer(); } return !!U; };
toile.addEventListener('webglcontextlost', e => { e.preventDefault(); U = null; }); toile.addEventListener('webglcontextrestored', () => allumer());

// ---------- Les images ----------
const images = new Map();
export function image(n) { let i = images.get(n); if (!i) { i = new Image(); i.src = `img/${n}.webp`; i.onerror = () => images.delete(n); } else images.delete(n); images.set(n, i); return i; }   // la dernière vue passe en bout de file
const prete = i => i.complete && i.naturalWidth > 0;
const deux = k => String(k).padStart(2, '0'), ANGLES = 13;
const imagesDe = (id, mort) => [...new Set([...scene(id).map(s => s.img), ...(VIE[id].p ? ['y-' + id] : []), ...(mort ? ['m-cimetiere', 'm-tombe'] : [])])].flatMap(n => (n === 'tete' ? Array.from({ length: ANGLES }, (_, k) => ['tete' + deux(k), 'oeil' + deux(k)]).flat() : [n]));
export const charger = (ids, mort) => Promise.all([...new Set(['c-g-dos', 'c-g-cadre', ...ids.filter(id => SCENES[id]).flatMap(id => imagesDe(id, mort))])].map(n => image(n).decode().catch(() => {})));
export function adresses() { return [...new Set(['c-g-dos', 'c-g-cadre', ...Object.keys(SCENES).flatMap(id => imagesDe(id, true))])].map(n => `img/${n}.webp`); }
function texture(cle, source, version) {
  let t = textures.get(cle); if (t && t.version === version) { t.vu = tirage; return t.t; } if (!t) { t = { t: gl.createTexture() }; textures.set(cle, t); } t.vu = tirage;
  gl.bindTexture(gl.TEXTURE_2D, t.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.MIRRORED_REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  t.version = version; return t.t;
}
let tirage = 0;

// ---------- Le loup en volume : treize angles rendus dans Blender, gravés trait par trait ----------
const teteLoup = Object.assign(document.createElement('canvas'), { width: 775, height: 800 });
export function peindreTete(c, { lacet = 0, paupiere = 1, corps = 1, mort = 0, tremble = 0 }) {
  const k = Math.max(0, Math.min(12, Math.round((lacet + 30) / 5))), p = Math.max(0, paupiere), T = image('tete' + deux(k)), O = image('oeil' + deux(k)), cle = [k, p.toFixed(2), corps, mort, tremble].join(); if (c.cle === cle) return true; if (!prete(T) || !prete(O)) return false; c.cle = cle;
  const x = c.getContext('2d'), entier = c.height > 400; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
  if (tremble && corps) { const a = ((tremble * 7919) % 13 / 13 - .5) * .007, s = .997 + ((tremble * 104729) % 11) / 11 * .007; x.translate(388, 470); x.rotate(a); x.scale(s, s); x.translate(-388, -470); }   // le trait qui tremble
  if (corps) x.drawImage(T, 0, 0); if (p > .03 && !mort) x.drawImage(O, 0, (entier ? 275 : 0) + 129 * (1 - p), 775, 250 * p);
  if (mort) { x.strokeStyle = '#e8e2d2'; x.lineWidth = 17; for (const s of [-1, 1]) for (const a of [-1, 1]) { x.beginPath(); x.moveTo(387 + s * 124 - 40 * a + (k - 6) * 9, 366); x.lineTo(387 + s * 124 + 40 * a + (k - 6) * 9, 434); x.stroke(); } }
  return true;
}

// ---------- Les mouvements, tous sur la même boucle ----------
const graines = {}, hasard = id => { let g = 7; for (const c of id) g = Math.imul(g ^ c.charCodeAt(0), 16777619) >>> 0; return () => { g = (g + 0x6D2B79F5) >>> 0; let t = g; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// une marionnette ne glisse pas : elle prend une pose, s'arrête, puis en prend une autre
const poses = (r, n) => { const l = []; let v = r() < .5 ? -1 : 1; for (let k = 0; k < n; k++) { l.push([(k + .15 + r() * .6) / n, v * (.55 + r() * .45)]); v = k % 3 === 1 ? 0.15 * v : -v; } return l; };
const cran = x => (x >= 1 ? 1 : 1 - Math.cos(x * Math.PI * 1.5) * Math.exp(-x * 3.2) * (1 - x * .4));
const pose = (l, t, d) => { let i = l.length - 1; for (let k = 0; k < l.length; k++) if (t >= l[k][0]) i = k; else break; if (t < l[0][0]) i = l.length - 1; const a = l[(i + l.length - 1) % l.length][1], b = l[i][1], x = ((t - l[i][0] + 1) % 1) / d; return a + (b - a) * cran(x); };
const bosse = (t, a, b) => { const x = (t - a) / (b - a); return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI); };
function partition(id) {
  if (graines[id]) return graines[id]; const r = hasard(id), v = VIE[id], g = { depart: r() * TOUR, phase: r(), tete: (v.t || [0]).map(() => poses(r, 3)), bras: (v.j || []).map(() => ({ l: poses(r, 3), p: r() })), loup: poses(r, 4) };
  const regards = poses(r, 5); g.yeux = regards.map(([t, x]) => [t, x]); g.haut = poses(r, 3); g.cils = [.07 + r() * .05, .36 + r() * .06, .4 + r() * .04, .71 + r() * .08].sort((a, b) => a - b); g.cils[2] = g.cils[1] + .035; g.mots = [[.2 + r() * .06, .33 + r() * .04], [.62 + r() * .06, .74 + r() * .03]]; return (graines[id] = g);
}
const ALLURES = {
  m: (b, t) => pose(b.l, t, .075) * .8 + Math.sin(TAU * (t * 2 + b.p)) * .2, s: (b, t) => Math.sin(TAU * (t + b.p)) * .75 + Math.sin(TAU * (t * 2 + b.p * 3)) * .25, c: (b, t) => Math.sin(TAU * (t * 2 + b.p)),
  b: (b, t) => Math.sin(TAU * t * 14) * (bosse(t, .12, .3) + bosse(t, .58, .8)) * .55 + Math.sin(TAU * (t + b.p)) * .35, t: (b, t) => (Math.sin(TAU * t * 46) * .5 + Math.sin(TAU * t * 31) * .5) * (.25 + .75 * bosse(t, .3, .62)) * .5 + Math.sin(TAU * (t + b.p)) * .4, v: (b, t) => Math.sin(TAU * t * 9) * (.35 + .65 * (.5 + .5 * Math.sin(TAU * t))),
  k: (b, t) => { const c = (q, h) => { const x = (t - q) / .05; return x < -3 ? 0 : x < 0 ? h * (1 - Math.pow(-x / 3, 2)) * -1 : x < 1 ? h * (-1 + 1.28 * Math.pow(x, .5)) : x < 3 ? h * .28 * Math.cos((x - 1) * 4) * Math.exp(-(x - 1) * 1.6) : 0; }; return c(.34, 1) || c(.56, .6) || Math.sin(TAU * (t + b.p)) * .12; },
};
const fixe = () => 0;
/* o : { id, t (secondes), calme, rx, ry (degrés), vue [x, y, demi-largeur, demi-hauteur], cadre, mort 0 à 1, bouche 0 à 1 (la voix), regard [x, y] ou rien, gain, halo [x, y, rayon] d'une bougie, eclat, foil } */
function marionnette(o) {
  const id = o.id, v = { m: 0, ...VIE[id] }, g = partition(id), P = scene(id), m = o.mort || 0, vif = 1 - m, t = o.calme ? 0 : ((o.t + g.depart) % TOUR) / TOUR, sens = g.phase < .5 ? -1 : 1, n = P.length, chute = m < 1 ? m * m * (3 - 2 * m) : 1;
  const e = { plans: P.slice(), M: P.map(() => [0, 0, 1, 1]), O: P.map(() => null), a: P.map(() => 1), J: [], H: [], Y: [], S: [], feu: null, tete: null }, A = (b, f) => (o.calme ? 0 : f(b, t) * vif);
  const souffle = o.calme ? 0 : (.5 - .5 * Math.cos(TAU * (t * 2 + g.phase))) * vif, c = v.c ?? v.w;
  for (const i of v.c === undefined ? [] : [v.c, ...(v.k || [])]) { e.M[i][2] = 1 + .0062 * souffle; e.M[i][1] = chute * v.m; }   // v.k : les Frères, les Sœurs, chacun sur sa feuille
  if (v.w !== undefined) { const reg = o.regard ? o.regard[0] * 24 : 0, l = o.calme ? 0 : o.regard ? reg : pose(g.loup, t, .09) * 14; let cil = 1; if (!o.calme) for (const q of g.cils) { const x = Math.abs(t - q) / .011; if (x < 1) cil = Math.min(cil, x); } e.tete = { lacet: (l + (o.ryTete || 0)) * vif, paupiere: cil, mort: m > .12 ? 1 : 0 }; for (const i of [v.w, ...(v.s || [])]) { e.M[i][1] = -1.6 * souffle + chute * (v.m - 4); e.J.push([0, 110, (A(g.tete[0], (b, x) => pose(b, x, .08)) * 1.1 + chute * sens * 9) * RAD, i, 0, 0, 0, 10]); } }   // le turban, la couronne et la cicatrice suivent la tête
  // les bras et les objets, sur leurs clous ; à la fin, les fils sont coupés
  for (const [k, q] of (v.j || []).entries()) { const [pl, zone, px, py, amp, al, x0, y0 = 0, r0 = 10] = q, f = e.plans[pl].z < (c === undefined ? 40 : P[c].z), tombe = f ? (zone || (px < 0 ? -1 : 1)) * 9 * chute : 0; e.J.push([px, py, (A(g.bras[k], ALLURES[al] || fixe) * amp + tombe) * RAD, pl, zone, x0, y0, r0]); }
  for (let i = 0; i < n; i++) { const s = P[i]; if (!m || v.o[i] || i === c || i === v.w || (v.k || []).includes(i) || (v.s || []).includes(i) || s.img.includes('cadre')) continue; if ((v.e || []).includes(i)) e.a[i] = Math.max(0, 1 - m * 1.6); else if (s.z < (c === undefined ? 40 : P[c].z)) { e.M[i][1] += s.fenetre ? chute * 96 : m * m * 330; if (!s.fenetre) e.a[i] = Math.max(0, 1 - Math.max(0, m - .6) * 2.5); } else e.M[i][1] += chute * (v.m + 6); }
  for (const [i, x, y, h] of v.f || []) { e.M[i][0] += A(i, () => Math.sin(TAU * (t * h + g.phase + i * .37))) * x; e.M[i][1] += A(i, () => Math.cos(TAU * (t * h + g.phase + i * .21))) * y; }
  for (const [i, amp, lg, sw, y0, h] of v.v || []) e.O[i] = [amp * (o.calme ? 0 : 1) * vif + 1e-4, TAU / lg, TAU * (t * 2 + g.phase), y0, h, sw];
  if (v.u && !o.calme) { const [i, a] = v.u, s = P[i], k = 1 + a * Math.sin(TAU * (t * 4 + g.phase)) * vif; e.plans[i] = { ...s, l: s.l * k, h: s.h * k }; }
  if (v.l !== undefined && !o.calme) e.M[v.l][3] = .82 + .18 * Math.sin(TAU * (t * 3 + g.phase)) * Math.sin(TAU * (t * 7)) + .06 * Math.sin(TAU * t * 19);
  if (v.x) e.feu = [v.x[0], v.x.slice(1), o.calme ? 0 : (Math.sin(TAU * t * 11) * 1.1 + Math.sin(TAU * t * 17) * .7) * vif * Math.min(1.6, v.x[3] / 9), o.calme ? 0 : .1 * Math.sin(TAU * t * 13) + .06 * Math.sin(TAU * t * 23), 1 - chute];
  // la tête et ses compagnes, sur le cou
  for (const [k, q] of (v.t || []).entries()) { const [pl, px, py, zone, a, b, w] = q, l = g.tete[k % g.tete.length]; e.J.push([px, py, ((A(l, (z, x) => pose(z, x, .07)) * (id === 'idiot' ? 2.6 : 1.5) + A(l, (z, x) => Math.sin(TAU * (x + k * .3))) * .35 + (o.regard && !m ? o.regard[0] * 1.6 : 0)) + chute * (k % 2 ? -sens : sens) * 12) * RAD, pl, zone, a, b, w]); }
  let cil = 0; if (!o.calme && !m) for (const q of g.cils) { const x = Math.abs(t - q) / .012; if (x < 1) cil = Math.max(cil, Math.min(1, (1 - x) * 1.7)); }
  for (const q of v.p || []) e.S.push({ r: [q[4], q[5], q[2], q[3]], q: q.slice(6), s: [q[0], q[1] ? (m > .12 ? 0 : -1) : m > .12 ? 2 : 0, q[1] ? 9 : cil > 0 ? cil : -1, 0] });
  const gx = o.regard ? o.regard[0] : o.calme ? 0 : pose(g.yeux, t, .016), gy = o.regard ? o.regard[1] : o.calme ? 0 : pose(g.haut, t, .016) * .4;
  for (const [pl, x, y, l, rx, ry, ix, iy] of v.y || []) e.Y.push([x + gx * l * .24, y + gy * l * .09, rx, ry, pl, (ix || 0), (iy || 0), l]);
  const parle = o.bouche !== undefined ? o.bouche : o.calme || m ? 0 : g.mots.reduce((a, [d, f]) => a + bosse(t, d, f) * (.5 + .5 * Math.sin(TAU * t * 21)), 0) * .55;
  for (const [pl, x, y, l, h] of v.b || []) e.H.push([x, y, l * 1.25, m ? 0 : parle * l * .3, pl, h]);
  if (m) { for (let i = 0; i < n; i++) if (v.o[i] && i) e.a[i] = Math.max(0, 1 - m * 1.3); const d = v.o.lastIndexOf(1, 2) + 1, cad = e.plans.findIndex(s => s.img.includes('cadre')); inserer(e, d, CIMETIERE, [0, 0, 1, 1], Math.min(1, m * 1.3)); inserer(e, cad + 1, TOMBE, [0, (1 - chute) * 190, 1, 1], 1); }
  return e;
}
// glisser un plan de plus au milieu des autres : tout ce qui suit change de numéro
function inserer(e, k, s, M, a) { const d = i => (i >= k ? i + 1 : i); e.plans.splice(k, 0, s); e.M.splice(k, 0, M); e.O.splice(k, 0, null); e.a.splice(k, 0, a); for (const j of e.J) j[3] = d(j[3]); for (const y of e.Y) y[4] = d(y[4]); for (const h of e.H) h[4] = d(h[4]); for (const p of e.S) p.s[0] = d(p.s[0]); if (e.feu) e.feu[0] = d(e.feu[0]); }

// un point du monde vu depuis la carte, qui a tourné de rx puis ry
const vers = ([x, y, z], rx, ry) => { const c = Math.cos(ry), s = Math.sin(ry), X = x * c - z * s, Z = x * s + z * c, d = Math.cos(rx), e = Math.sin(rx); return [X, y * d + Z * e, -y * e + Z * d]; };
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), deuxPoints = (l, n) => { const r = new Float32Array(n * 4); l.forEach((q, i) => r.set(q.slice(0, 4), i * 4)); return r; };
// Dessine une carte dans un canvas 2D. Rend faux tant qu'une image manque.
export function dessiner(cible, o) {
  const dos = o.id === 'dos', encres = dos ? [NEUTRE] : o.foil === false ? [] : CARTES[o.id].encres.map(n => ENCRES[n]), [fond, sc, cadre, grains, reste] = dos ? NEUTRES : RARETE[Math.max(0, encres.length - 1)], vif = 1 - Math.min(1, (o.mort || 0) * 1.5);
  const e = dos ? { plans: DOS, M: DOS.map(() => [0, 0, 1, 1]), O: [], a: [1, 1], J: [], H: [], Y: [], S: [] } : marionnette(o), l = cible.width, h = cible.height, vue = o.vue || [0, 0, LARGE / 2 + MARGE, HAUT / 2 + MARGE], avecCadre = o.cadre !== false;
  const garde = e.plans.map((s, i) => i).filter(i => e.a[i] > .004 && (avecCadre || !e.plans[i].img.includes('cadre'))), I = s => (s.img === 'tete' ? teteLoup : image(s.img)); if (e.tete && !peindreTete(teteLoup, e.tete)) return false; if (!garde.every(i => e.plans[i].img === 'tete' || prete(I(e.plans[i])))) return false; const yeux = e.S.length ? image('y-' + o.id) : null; if (yeux && !prete(yeux)) return false;
  const rx = o.rx * RAD, ry = o.ry * RAD, E = vers([0, 0, o.oeil || 800], rx, ry), L = vers([-170, -330, 420], rx, ry), x = cible.getContext('2d'); if (E[2] < 20) return true; tirage++;
  if (!webgl()) { plat(x, e, garde, I, yeux, E, o, l, h, vue, encres, vif); return true; }
  if (toile.width < l || toile.height < h) { toile.width = Math.max(toile.width, l); toile.height = Math.max(toile.height, h); } gl.viewport(0, 0, l, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  garde.length = Math.min(garde.length, MAX); const rang = new Map(garde.map((i, k) => [i, k])), q = i => e.plans[i], B = [], Z = [], G = [], Auv = [], M = [], O = [], Vv = [];
  garde.forEach((i, k) => { const s = q(i); gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, texture(s.img, I(s), s.img === 'tete' ? teteLoup.cle : 1)); B.push([s.x, s.y, s.l, s.h]); Z.push([s.z, s.f * (s.l > 380 ? fond : s.img.includes('cadre') ? cadre : sc) * (s.img.includes('cadre') ? .25 + .75 * vif : vif), 0, e.a[i]]); G.push([...s.g, s.fenetre]); Auv.push(s.r); M.push(e.M[i]); const w = e.O[i]; O.push(w ? [w[0], w[1], w[2], 0] : [0, 0, 0, 0]); Vv.push(w ? [w[3], w[4], w[5], 0] : [0, 1, 0, 0]); });
  if (yeux) { gl.activeTexture(gl.TEXTURE0 + MAX); gl.bindTexture(gl.TEXTURE_2D, texture('y-' + o.id, yeux, 1)); } const la = i => rang.get(i) ?? -1;
  const J = e.J.filter(j => la(j[3]) >= 0).slice(0, 10), Sp = e.S.filter(p => la(p.s[0]) >= 0).slice(0, 8), Y = e.Y.filter(y => la(y[4]) >= 0).slice(0, 6), Hh = e.H.filter(b => la(b[4]) >= 0).slice(0, 3);
  const f4 = (n, l_, k) => gl.uniform4fv(U[n], deuxPoints(l_, k)); f4('uB', B, MAX); f4('uZ', Z, MAX); f4('uG', G, MAX); f4('uA', Auv, MAX); f4('uM', M, MAX); f4('uO', O, MAX); f4('uV', Vv, MAX);
  gl.uniform1i(U.uJn, J.length); if (J.length) { f4('uJ', J.map(j => [j[0], j[1], j[2], la(j[3])]), 10); f4('uK', J.map(j => [j[4], j[5], j[6], j[7]]), 10); } gl.uniform1i(U.uPn, Sp.length); if (Sp.length) { f4('uR', Sp.map(p => p.r), 8); f4('uQ', Sp.map(p => p.q), 8); f4('uS', Sp.map(p => [la(p.s[0]), ...p.s.slice(1)]), 8); }
  gl.uniform1i(U.uYn, Y.length); if (Y.length) { f4('uY', Y, 6); f4('uX', Y.map(y => [la(y[4]), y[5], y[6], y[7]]), 6); } gl.uniform1i(U.uBn, Hh.length); if (Hh.length) { f4('uH', Hh, 3); f4('uI', Hh.map(b => [la(b[4]), b[5], 0, 0]), 3); }
  const fe = e.feu && la(e.feu[0]) >= 0 ? e.feu : null; gl.uniform1i(U.uFp, fe ? la(fe[0]) : -1); if (fe) { gl.uniform4fv(U.uF, fe[1]); gl.uniform3f(U.uFt, fe[2], fe[3], fe[4]); }
  gl.uniform4f(U.uVue, vue[0], vue[1], vue[2], vue[3]); gl.uniform3fv(U.uE, E); gl.uniform3fv(U.uL, L); gl.uniform1i(U.uC, encres.length); gl.uniform1f(U.uGrains, grains * vif); gl.uniform1f(U.uReste, reste * vif); if (encres.length) { const T = new Float32Array(27); T.set(encres.flat().flatMap(rvb)); gl.uniform3fv(U.uT, T); }
  gl.uniform1f(U.uPx, (2 * vue[2]) / l); gl.uniform1f(U.uOmbre, dos || !avecCadre ? 0 : 1); gl.uniform1f(U.uCadre, avecCadre ? 1 : 0); gl.uniform1f(U.uEclat, o.eclat ?? 1); gl.uniform1f(U.uGain, o.gain ?? 1); gl.uniform3fv(U.uHalo, o.halo || [0, 0, 0]); gl.uniform1i(U.uN, garde.length);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); x.globalCompositeOperation = 'copy'; x.drawImage(toile, 0, toile.height - h, l, h, 0, 0, l, h); x.globalCompositeOperation = 'source-over';
  if (textures.size > 34) for (const [k, t] of [...textures].sort((a, b) => a[1].vu - b[1].vu).slice(0, 12)) { gl.deleteTexture(t.t); textures.delete(k); }   // on ne garde en mémoire que les dernières cartes vues
  if (images.size > 130) for (const k of [...images.keys()].slice(0, 30)) images.delete(k);
  return true;
}
// Sans WebGL : la profondeur et les gestes simples restent, le foil devient un reflet.
function plat(x, e, garde, I, yeux, E, o, l, h, vue, encres, vif) {
  const k = l / (2 * vue[2]), rond = (a, b, r) => { x.beginPath(); x.roundRect(-a, -b, 2 * a, 2 * b, r); }, cadre = o.cadre !== false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); x.setTransform(k, 0, 0, k, l / 2 - vue[0] * k, h / 2 - vue[1] * k); x.fillStyle = '#0d0d0f'; if (cadre) rond(115, 165, 11); else { x.beginPath(); x.rect(vue[0] - vue[2], vue[1] - vue[3], 2 * vue[2], 2 * vue[3]); } x.fill();
  for (const i of garde) {
    const s = e.plans[i], d = E[2] / (E[2] + s.z), dx = -E[0] / E[2] * s.z * d, dy = -E[1] / E[2] * s.z * d, [tx, ty] = e.M[i], j = e.J.find(q => q[3] === i && !q[4]); x.save(); if (s.fenetre && cadre) { rond(...(s.fenetre > 1 ? [115, 165, 11] : [105, 155, 3])); x.clip(); } x.globalAlpha = e.a[i]; x.translate(dx, dy); x.scale(d, d); x.translate(tx, ty); if (j) { x.translate(j[0], j[1]); x.rotate(j[2]); x.translate(-j[0], -j[1]); }
    const im = I(s), W = im.naturalWidth || im.width, Hh = im.naturalHeight || im.height; if (e.feu && e.feu[0] === i && e.feu[4] < .5) { const [a, b, c, f] = e.feu[1]; x.beginPath(); x.rect(-400, -400, 800, 800); x.rect(a - c * 1.7, b - f * 1.35, c * 3.4, f * 1.35); x.clip('evenodd'); } x.drawImage(im, s.r[0] * W, s.r[1] * Hh, s.r[2] * W, s.r[3] * Hh, s.x - s.l / 2, s.y - s.h / 2, s.l, s.h);
    for (const p of e.S) if (p.s[0] === i) { const et = p.s[1] === 2 ? 2 : p.s[1] < 0 ? -1 : p.s[2] > .5 ? 0 : -1; if (et >= 0) x.drawImage(yeux, p.q[0] * yeux.naturalWidth, (p.q[1] + p.q[3] * et) * yeux.naturalHeight, p.q[2] * yeux.naturalWidth, p.q[3] * yeux.naturalHeight, p.r[0] - p.r[2] / 2, p.r[1] - p.r[3] / 2, p.r[2], p.r[3]); } x.restore();
  }
  if (encres.length && vif) { const t = (E[0] / E[2]) * 260, g = x.createLinearGradient(-200 + t, -200, 200 + t, 200), c = [...encres, encres[0]].flatMap(([a, b, d]) => [a, b, d, b]); c.forEach((q, i) => g.addColorStop(i / (c.length - 1), q)); x.globalCompositeOperation = 'overlay'; x.globalAlpha = .55 * vif; x.fillStyle = g; rond(115, 165, 11); x.fill(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
  if (o.halo) { const [a, b, r] = o.halo; x.setTransform(k, 0, 0, k * .94, l / 2 - vue[0] * k, h / 2 - vue[1] * k * .94); const g = x.createRadialGradient(a, b, r * .55, a, b, r * 1.35); for (let i = 0; i <= 6; i++) { const q = i / 6; g.addColorStop(q, `rgba(0, 0, 0, ${(.74 * q * q * (3 - 2 * q)).toFixed(3)})`); } x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(vue[0] - vue[2] * 1.2, vue[1] - vue[3] * 1.3, vue[2] * 2.4, vue[3] * 2.6); x.globalCompositeOperation = 'source-over'; }
  if ((o.gain ?? 1) < 1) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 1 - o.gain; x.fillStyle = '#000'; x.fillRect(0, 0, l, h); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; } x.setTransform(1, 0, 0, 1, 0, 0);
}
export const aWebGL = () => webgl(), calme = memoire;
