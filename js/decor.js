// Ce que la scène contient : les collines, le village, les sapins, et la lune. Les dessins sont des gravures, en deux encres : crème sur noir, et noir sur crème.
const calque = n => `<div class="calque ${n}"><i class="n"></i><i class="j"></i>`;
// Les vitres qui s'éteignent quand la nuit tombe, posées sur les fenêtres du village.
const VITRES = 'M-18 734h9v11h-9zM44 724h8v11h-8zM62 724h8v11h-8zM132 738h9v10h-9zM244 734h8v11h-8zM262 734h8v11h-8zM324 724h9v11h-9zM344 724h9v11h-9zM408 736h9v11h-9z'.split('z').filter(Boolean).map(d => `<path d="${d}z"/>`).join('') + '<circle cx="193" cy="724" r="6"/>';
const fumee = (x, y, d) => `<path class="fumee" style="--w:${d}s" d="M${x} ${y}c-6-7 5-11 0-19s6-12 0-21 5-11 1-18"/>`;
export const DECOR = `${calque('foret')}</div>${calque('colline')}</div><canvas class="tete3d" width="775" height="800"></canvas><canvas class="ruee" width="784" height="1350"></canvas>${calque('bourg')}<svg viewBox="-50 620 490 180" aria-hidden="true">${fumee(70, 668, 0)}${fumee(268, 688, 2.1)}<g class="noires">${VITRES}</g><g class="fete"></g></svg></div><div class="calque avant"><i class="n"></i><i class="n d"></i><i class="j"></i><i class="j d"></i></div>`;
export const LUNE = '<img src="img/lune.webp" alt=""><svg viewBox="0 0 200 200" aria-hidden="true"><path class="ombre-lune" id="ombre" d=""/><circle class="tour-lune" cx="100" cy="100" r="96"/></svg>';

// Partie sombre de la lune quand il ne reste qu'une fraction f du temps (1 = pleine lune, 0 = nouvelle lune).
export function ombreLune(f) {
  if (f >= 0.999) return '';
  const r = 96.5, k = 2 * f - 1;               // k = 1 : pleine, 0 : demi, -1 : nouvelle
  const rx = Math.abs(k) * r;
  return `M100 ${100 - r}A${r} ${r} 0 0 1 100 ${100 + r}A${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 0 : 1} 100 ${100 - r}Z`;
}
