// endings.js: the two escapes. Alone: a pinned shadow in darkness. Together: twin shadows crossing a sunrise.
import { COLOR, FONT, LINTEL_H, SILL_Y, W } from './layout.js';
import { glow, roundRect, text } from './glyphs.js';

/** A standing figure built from round-capped strokes, one arm raised. `x` is the center, `feetY` the ground. */
function human(ctx, x, feetY, s, color) {
  const limb = (pts, width) => {
    ctx.lineWidth = width * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * s, feetY + py * s) : ctx.moveTo(x + px * s, feetY + py * s)));
    ctx.stroke();
  };
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  limb([[0, -150], [0, -86]], 40); // torso
  limb([[0, -86], [-14, -4]], 17); // legs
  limb([[0, -86], [16, -4]], 17);
  limb([[-20, -140], [-30, -88]], 13); // arm down
  limb([[20, -140], [52, -164], [74, -202]], 13); // arm raised
  limb([[0, -160], [0, -172]], 14); // neck
  ctx.beginPath();
  ctx.arc(x, feetY - 190 * s, 21 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** Owl-moth silhouette: four wings, a body and two pale eyespots. */
function mothSilhouette(ctx, x, y, s, color, eyes = 'rgba(255,240,207,0.85)') {
  ctx.fillStyle = color;
  for (const d of [-1, 1]) {
    ctx.beginPath(); // forewing
    ctx.moveTo(x, y - 24 * s);
    ctx.bezierCurveTo(x + d * 80 * s, y - 100 * s, x + d * 200 * s, y - 70 * s, x + d * 190 * s, y - 6 * s);
    ctx.bezierCurveTo(x + d * 170 * s, y + 30 * s, x + d * 80 * s, y + 24 * s, x, y + 10 * s);
    ctx.fill();
    ctx.beginPath(); // hindwing
    ctx.moveTo(x, y + 4 * s);
    ctx.bezierCurveTo(x + d * 110 * s, y + 10 * s, x + d * 150 * s, y + 70 * s, x + d * 100 * s, y + 92 * s);
    ctx.bezierCurveTo(x + d * 50 * s, y + 100 * s, x + d * 10 * s, y + 60 * s, x, y + 44 * s);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(x, y + 12 * s, 9 * s, 52 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = eyes;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + d * 70 * s, y - 28 * s, 16 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Cast a flattened, sheared copy of a drawing onto the floor line. */
function castShadow(ctx, anchorX, floorY, shear, draw) {
  ctx.save();
  ctx.transform(1, 0, shear, 0.13, anchorX, floorY);
  draw();
  ctx.restore();
}

function pinThrough(ctx, x, y, s) {
  ctx.strokeStyle = COLOR.steel;
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 28 * s, y - 20 * s);
  ctx.lineTo(x - 30 * s, y + 24 * s);
  ctx.stroke();
  ctx.fillStyle = COLOR.wax;
  ctx.beginPath();
  ctx.arc(x + 30 * s, y - 22 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
}

function paintAlone(ctx, a, clock) {
  ctx.fillStyle = `rgba(6,8,16,${0.93 * a})`;
  ctx.fillRect(0, LINTEL_H, W, SILL_Y - LINTEL_H);
  ctx.save();
  ctx.globalAlpha = a;
  const slit = ctx.createLinearGradient(930, 0, 1010, 0);
  slit.addColorStop(0, 'rgba(255,214,130,0)');
  slit.addColorStop(0.5, 'rgba(255,230,160,0.9)');
  slit.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = slit;
  ctx.fillRect(930, 90, 80, 500);
  mothSilhouette(ctx, 640, 270, 1.3, '#1A2040');
  pinThrough(ctx, 640, 270, 1.6);
  human(ctx, 400, 560, 1.7, '#222A52'); // your shadow, still wearing the pin
  pinThrough(ctx, 400, 560 - 100 * 1.7, 2.2);
  glow(ctx, 970, 340, 120 + 6 * Math.sin(clock / 400), '#FFD27A', 0.35);
  text(ctx, 'Escaped alone', 640, 168, FONT.serif(62), COLOR.bone, 'center');
  text(ctx, 'Your shadow is still pinned in the dark.', 640, 214, FONT.sans(28), COLOR.silver, 'center');
  ctx.restore();
}

function paintTogether(ctx, a, clock) {
  ctx.save();
  ctx.globalAlpha = a;
  const sky = ctx.createLinearGradient(0, LINTEL_H, 0, SILL_Y);
  sky.addColorStop(0, '#3B2A5C');
  sky.addColorStop(0.35, COLOR.wax);
  sky.addColorStop(0.62, COLOR.gold);
  sky.addColorStop(0.72, '#FFF0CF');
  sky.addColorStop(0.73, '#E9B46A');
  sky.addColorStop(0.9, '#8A5A52');
  sky.addColorStop(1, '#3A2A48');
  ctx.fillStyle = sky;
  ctx.fillRect(0, LINTEL_H, W, SILL_Y - LINTEL_H);
  glow(ctx, 640, 410, 420, '#FFF0CF', 0.9);
  ctx.fillStyle = '#FFF7DC';
  ctx.beginPath();
  ctx.arc(640, 420, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,207,0.35)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 14; i++) {
    const ang = Math.PI + (i / 13) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(640 + Math.cos(ang) * 120, 420 + Math.sin(ang) * 120);
    ctx.lineTo(640 + Math.cos(ang) * (200 + 30 * Math.sin(clock / 500 + i)), 420 + Math.sin(ang) * (200 + 30 * Math.sin(clock / 500 + i)));
    ctx.stroke();
  }
  // two shadows lie long on the floor and cross in the middle
  const shadow = 'rgba(16,20,42,0.62)';
  const floor = 508;
  castShadow(ctx, 470, floor, -1.6, () => human(ctx, 0, 0, 1.3, shadow));
  const flight = 10 * Math.sin(clock / 300);
  castShadow(ctx, 840, floor, 1.6, () => mothSilhouette(ctx, 0, -(floor - (352 + flight)), 0.85, shadow, shadow));
  human(ctx, 470, floor, 1.3, '#14182B');
  mothSilhouette(ctx, 800, 352 + flight, 0.85, '#14182B');
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = COLOR.ink;
  ctx.font = FONT.serif(64);
  ctx.textAlign = 'center';
  ctx.strokeText('Escaped together', 640, 160);
  text(ctx, 'Escaped together', 640, 160, FONT.serif(64), COLOR.bone, 'center');
  ctx.font = FONT.sans(28);
  ctx.strokeText('Two shadows cross the sunrise.', 640, 206);
  text(ctx, 'Two shadows cross the sunrise.', 640, 206, FONT.sans(28), COLOR.bone, 'center');
  ctx.restore();
}

export function paintEnding(ctx, view, state) {
  const a = view.tw.end;
  if (a <= 0.01 || !state.core.ending) return;
  if (state.core.ending === 'together') paintTogether(ctx, a, view.clock);
  else paintAlone(ctx, a, view.clock);
  ctx.save();
  ctx.globalAlpha = a;
  roundRect(ctx, 520, 520, 240, 70, 14);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = COLOR.gold;
  ctx.lineWidth = 5;
  ctx.stroke();
  text(ctx, 'Replay', 640, 567, FONT.sans(34), COLOR.gold, 'center');
  ctx.restore();
}
