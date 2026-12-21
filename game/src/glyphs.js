// glyphs.js: drawing primitives shared by every painter: rounded boxes, shape silhouettes, ticks, text and item icons.
import { COLOR } from './layout.js';

export function roundRect(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

/** Path for one of the three silhouettes, centered, about `s` px tall. The path is left open for fill or stroke. */
export function shapePath(ctx, shape, cx, cy, s) {
  ctx.beginPath();
  if (shape === 'diamond') {
    ctx.moveTo(cx, cy - s * 0.5);
    ctx.lineTo(cx + s * 0.38, cy);
    ctx.lineTo(cx, cy + s * 0.5);
    ctx.lineTo(cx - s * 0.38, cy);
    ctx.closePath();
  } else if (shape === 'drop') {
    const r = s * 0.34;
    ctx.moveTo(cx, cy - s * 0.5);
    ctx.quadraticCurveTo(cx + r, cy - s * 0.1, cx + r, cy + s * 0.14);
    ctx.arc(cx, cy + s * 0.14, r, 0, Math.PI, false);
    ctx.quadraticCurveTo(cx - r, cy - s * 0.1, cx, cy - s * 0.5);
    ctx.closePath();
  } else {
    // crescent: outer circle minus an inner circle shifted right, joined at their two crossing points
    const R = s * 0.46;
    const dx = R * 0.56;
    const r = R * 0.86;
    const a = (R * R - r * r + dx * dx) / (2 * dx);
    const h = Math.sqrt(R * R - a * a);
    const x0 = cx - R * 0.3;
    ctx.arc(x0, cy, R, Math.atan2(h, a), Math.atan2(-h, a) + Math.PI * 2, false);
    ctx.arc(x0 + dx, cy, r, Math.atan2(-h, a - dx), Math.atan2(h, a - dx), true);
    ctx.closePath();
  }
}

export function drawTick(ctx, cx, cy, s, color = COLOR.silver, lw = 4) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.5, cy);
  ctx.lineTo(cx - s * 0.12, cy + s * 0.4);
  ctx.lineTo(cx + s * 0.55, cy - s * 0.42);
  ctx.stroke();
  ctx.restore();
}

export function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

/** Greedy word wrap. Returns the lines for a width, using the font already set on ctx. */
export function wrapLines(ctx, str, maxW) {
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Diagonal hatching inside a box: natural markings outside the count fields. */
export function hatch(ctx, x, y, w, h, gap, color, alpha) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -h; i < w; i += gap) {
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Item icons, drawn about a center, roughly 90 px wide at scale 1. */
export function drawItem(ctx, id, cx, cy, k = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (id === 'brush') {
    ctx.fillStyle = '#8a5a30';
    roundRect(ctx, -46, -6, 62, 12, 6);
    ctx.fill();
    ctx.fillStyle = COLOR.steel;
    ctx.fillRect(14, -9, 12, 18);
    ctx.fillStyle = '#E9D6A8';
    roundRect(ctx, 26, -12, 22, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#9b8350';
    ctx.lineWidth = 1.5;
    for (let i = -8; i <= 8; i += 4) {
      ctx.beginPath();
      ctx.moveTo(28, i);
      ctx.lineTo(47, i);
      ctx.stroke();
    }
  } else if (id === 'key') {
    ctx.fillStyle = COLOR.gold;
    ctx.strokeStyle = COLOR.goldDark;
    ctx.lineWidth = 2;
    ctx.fillRect(-46, -14, 26, 28);
    ctx.strokeRect(-46, -14, 26, 28);
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(-39, -7, 12, 14);
    ctx.fillStyle = COLOR.gold;
    ctx.fillRect(-20, -4, 52, 8);
    ctx.fillRect(18, 4, 7, 10);
    ctx.fillRect(30, 4, 7, 14);
  } else if (id === 'glassL' || id === 'glassR') {
    const edge = id === 'glassL' ? COLOR.gold : COLOR.silver;
    roundRect(ctx, -30, -34, 60, 68, 8);
    ctx.fillStyle = 'rgba(255,240,207,0.2)';
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,207,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 22);
    ctx.lineTo(10, -22);
    ctx.stroke();
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.arc(id === 'glassL' ? -14 : 14, -14, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'bulb') {
    ctx.fillStyle = 'rgba(255,240,207,0.9)';
    ctx.beginPath();
    ctx.arc(0, -8, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLOR.goldDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.lineTo(-5, -8);
    ctx.lineTo(5, -8);
    ctx.lineTo(8, 8);
    ctx.stroke();
    ctx.fillStyle = COLOR.steel;
    roundRect(ctx, -12, 14, 24, 20, 4);
    ctx.fill();
    ctx.strokeStyle = COLOR.steelDark;
    ctx.lineWidth = 2;
    for (const y of [20, 26]) {
      ctx.beginPath();
      ctx.moveTo(-12, y);
      ctx.lineTo(12, y);
      ctx.stroke();
    }
  } else if (id === 'forceps') {
    ctx.strokeStyle = COLOR.steel;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-42, -14);
    ctx.lineTo(30, 2);
    ctx.moveTo(-42, 14);
    ctx.lineTo(30, -2);
    ctx.stroke();
    ctx.strokeStyle = COLOR.bone;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-40, -14);
    ctx.lineTo(28, 2);
    ctx.stroke();
    ctx.fillStyle = COLOR.wax;
    ctx.beginPath();
    ctx.arc(-44, -14, 7, 0, Math.PI * 2);
    ctx.arc(-44, 14, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
