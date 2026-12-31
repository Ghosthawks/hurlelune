// Le théâtre d'ombres : lande, village et lune. Tout est dessiné ici, les couleurs viennent du CSS.
const maison = (x, l, bas, haut, faite, fen = []) => {
  const d = 5;
  return `<path d="M${x} ${bas}V${haut}L${x - d} ${haut + 2}L${x + l / 2} ${faite}L${x + l + d} ${haut + 2}L${x + l} ${haut}V${bas}Z"/>`
    + fen.map(([fx, fy, w = 8, h = 10, a = 1]) => `<rect class="${a ? 'vitre' : 'volet'}" x="${fx}" y="${fy}" width="${w}" height="${h}" rx=".8"/>`).join('');
};
const sapin = (x, bas, h) => {
  const w = h * 0.2;
  let p = `M${x} ${bas - h}`;
  for (let i = 1; i <= 4; i++) { const y = bas - h + (h * 0.94 * i) / 4, e = w * (0.42 + i * 0.27); p += `L${(x + e).toFixed(1)} ${y.toFixed(1)}L${(x + e * 0.45).toFixed(1)} ${(y - h * 0.02).toFixed(1)}`; }
  p += `L${x + 1.4} ${bas}L${x - 1.4} ${bas}`;
  for (let i = 4; i >= 1; i--) { const y = bas - h + (h * 0.94 * i) / 4, e = w * (0.42 + i * 0.27); p += `L${(x - e * 0.45).toFixed(1)} ${(y - h * 0.02).toFixed(1)}L${(x - e).toFixed(1)} ${y.toFixed(1)}`; }
  return p + 'Z';
};
const herbes = (() => {
  let p = 'M0 400', x = 0, k = 7;
  while (x < 400) { k = (k * 73 + 41) % 101; const h = 4 + (k % 11), w = 3 + (k % 4); p += `L${x} ${392 + Math.sin(x / 38) * 3}L${x + w * 0.7} ${392 - h + Math.sin(x / 38) * 3}L${x + w} ${392 + Math.sin(x / 38) * 3}`; x += w; }
  return p + 'L400 460L0 460Z';
})();
const LOUP = 'M31 98L33 74L28 60L29 42L25 27L20 11L25 9L31 16L38 17L42 8L46 19L51 31L60 43L70 58L78 72L82 84L95 90L99 95L88 98L66 98L62 91L55 86L47 90L45 98Z';

export const DECOR = `
<svg class="lande" viewBox="0 0 400 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <path class="c1" d="M0 236C40 214 74 226 112 212S178 184 226 200 306 228 340 208 384 196 400 204V460H0Z"/>
  <path class="c2" d="M0 282C34 270 66 276 104 262S170 250 214 262 292 284 330 262 378 244 400 250V460H0Z"/>
  <g class="c2">${[[14, 280, 34], [27, 277, 26], [41, 276, 38], [336, 262, 36], [349, 258, 28], [361, 254, 42], [375, 250, 32], [389, 250, 40]].map(a => `<path d="${sapin(...a)}"/>`).join('')}</g>
  <g class="loup-colline" transform="translate(252 214) scale(.52)"><path d="${LOUP}"/></g>
  <g class="c3">
    <path d="M0 344C60 330 120 336 200 332S340 330 400 342V460H0Z"/>
    ${maison(20, 50, 345, 304, 272, [[31, 315], [50, 315], [40, 293, 7, 8, 0]])}<path d="M58 296V270H65V300Z"/>
    ${maison(80, 34, 342, 312, 288, [[92, 320]])}
    <path d="M126 342V262L122 264L139 204L156 264L152 262V342Z"/><path d="M138 206V190H140V206ZM134 195H144V197H134Z"/>
    <path d="M150 342V300L148 302L156 276H198L210 302L206 300V342Z"/>
    <circle class="vitre" cx="139" cy="276" r="5"/><rect class="volet" x="134" y="316" width="10" height="22" rx="5"/>
    <rect class="vitre" x="166" y="308" width="6" height="14" rx="3"/><rect class="vitre" x="180" y="308" width="6" height="14" rx="3"/>
    ${maison(218, 48, 342, 304, 266, [[228, 314], [248, 314], [237, 288, 8, 9]])}<path d="M226 292V264H233V288Z"/>
    ${maison(276, 30, 342, 314, 294, [[286, 322, 8, 9, 0]])}
    ${maison(316, 54, 344, 306, 272, [[326, 316], [343, 316], [339, 294, 8, 9, 0]])}<path d="M354 300V276H361V304Z"/>
    ${[[4, 346, 58], [384, 346, 70], [398, 348, 52]].map(a => `<path d="${sapin(...a)}"/>`).join('')}
  </g>
  <path class="c4" d="M0 392C80 380 150 386 210 380S340 372 400 388V460H0Z"/>
  <path class="c4" d="${herbes}"/>
</svg>`;

export const LUNE = `
<svg viewBox="0 0 200 200" aria-hidden="true">
  <defs><clipPath id="disque"><circle cx="100" cy="100" r="96"/></clipPath></defs>
  <circle class="lune-fond" cx="100" cy="100" r="96"/>
  <g class="crateres" clip-path="url(#disque)">
    <path d="M38 58c10-14 30-16 38-4s-2 24-14 28-32-10-24-24Z"/><path d="M118 30c12-5 26 3 25 13s-14 14-24 9-13-17-1-22Z"/>
    <path d="M126 96c18-8 42 0 44 18s-16 30-34 26-30-36-10-44Z"/><path d="M58 122c14-6 28 4 27 17s-16 20-28 13-13-24 1-30Z"/>
    <circle cx="96" cy="86" r="7"/><circle cx="104" cy="166" r="9"/><circle cx="30" cy="104" r="6"/><circle cx="162" cy="68" r="5"/>
  </g>
  <path class="ombre-lune" id="ombre" d=""/>
</svg>`;

// Partie sombre de la lune quand il ne reste qu'une fraction f du temps (1 = pleine lune, 0 = nouvelle lune).
export function ombreLune(f) {
  if (f >= 0.999) return '';
  const r = 96.5, k = 2 * f - 1;               // k = 1 : pleine, 0 : demi, -1 : nouvelle
  const rx = Math.abs(k) * r;
  return `M100 ${100 - r}A${r} ${r} 0 0 1 100 ${100 + r}A${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 0 : 1} 100 ${100 - r}Z`;
}
