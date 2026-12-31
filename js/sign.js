// パネルの上の看板の文字。
import { layoutText } from './lettering.js';
export function signCanvas(text, style) {
  const c = document.createElement('canvas'); c.width = 1100; c.height = 160; const g = c.getContext('2d'), L = layoutText(text, { family: style.boardFont, weight: 800, size: 122, maxW: 1060, minScale: 0.01 });
  g.font = L.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.shadowColor = '#ffb23a'; g.shadowBlur = 18; g.fillStyle = '#fff3cf'; g.fillText(text, 550, 84); return c;
}
