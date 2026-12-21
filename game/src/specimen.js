// specimen.js: paints the pinned moth, its wing patches (the clue grids) and the lit glass overlay.
import { BOX, COLOR, EYE, FONT, LIGHT_PATCH, LIGHT_X, LIGHT_Y, PATCH, PATCH_X, PATCH_Y } from './layout.js';
import { glow, hatch, roundRect, shapePath, text } from './glyphs.js';
import { FLIGHT_ORDER, GOLD, SHAPES, SHAPE_LABEL, SILVER, mirrorPos, nextWindowShape } from './locks.js';

const RING_LEVEL = [0.17, 0.3, 0.44]; // ring radius in cell units, smallest first
const WING = [[636, 160], [560, 114], [462, 98], [366, 106], [312, 142], [300, 230], [304, 330], [312, 416], [348, 462], [424, 482], [520, 478], [592, 450], [636, 396]];
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Wing outline with scalloped outer edges. `right` mirrors it about the body. */
function wingPath(ctx, right) {
  const X = (x) => (right ? 1280 - x : x);
  const mid = { x: X(470), y: 290 };
  ctx.beginPath();
  ctx.moveTo(X(WING[0][0]), WING[0][1]);
  for (let i = 1; i < WING.length; i++) {
    const [ax, ay] = WING[i - 1];
    const [bx, by] = WING[i];
    if (i >= 2 && i <= WING.length - 2) {
      const mx = (X(ax) + X(bx)) / 2;
      const my = (ay + by) / 2;
      let nx = -(by - ay);
      let ny = X(bx) - X(ax);
      const len = Math.hypot(nx, ny) || 1;
      const sign = (mx - mid.x) * nx + (my - mid.y) * ny >= 0 ? 1 : -1;
      nx = (nx / len) * sign;
      ny = (ny / len) * sign;
      ctx.quadraticCurveTo(mx + nx * 15, my + ny * 15, X(bx), by);
    } else {
      ctx.lineTo(X(bx), by);
    }
  }
  ctx.closePath();
}

/**
 * One clue grid. gold: solid spots; rings: trail positions smallest first; digits: show keypad numbers.
 * Positions follow keypad numbering, so the same patch reads the same on the wing, the glass and the keypad.
 */
export function drawPatch(ctx, x, y, size, shape, o = {}) {
  const m = size * 0.07;
  const cell = (size - 2 * m) / 3;
  const at = (p) => ({ x: x + m + (((p - 1) % 3) + 0.5) * cell, y: y + m + (Math.floor((p - 1) / 3) + 0.5) * cell });
  ctx.save();
  roundRect(ctx, x, y, size, size, 8);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.save();
  ctx.clip();
  hatch(ctx, x, y, size, size, 9, COLOR.bone, 0.07);
  shapePath(ctx, shape, x + size / 2, y + size / 2, size * 0.94);
  ctx.strokeStyle = 'rgba(255,240,207,0.5)';
  ctx.lineWidth = Math.max(3, size * 0.035);
  ctx.stroke();
  ctx.restore();
  for (let p = 1; p <= 9; p++) {
    const c = at(p);
    if (!o.digits) {
      ctx.fillStyle = 'rgba(255,240,207,0.22)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, cell * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const lw = Math.max(2.5, cell * 0.11);
  if (o.rings && !o.mirrored) {
    ctx.strokeStyle = 'rgba(158,231,236,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    o.rings.forEach((p, i) => (i ? ctx.lineTo(at(p).x, at(p).y) : ctx.moveTo(at(p).x, at(p).y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const p of o.gold ?? []) {
    const c = at(p);
    ctx.fillStyle = COLOR.gold;
    ctx.strokeStyle = COLOR.bone;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, cell * 0.33, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  (o.rings ?? []).forEach((p, i) => {
    const c = at(p);
    const r = cell * RING_LEVEL[i];
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = lw + 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COLOR.silver;
    ctx.lineWidth = lw;
    ctx.stroke();
  });
  if (o.digits) {
    // keypad numbers sit in cell corners, drawn over the marks with an ink halo so a gold spot never hides one
    ctx.font = FONT.sans(Math.round(cell * 0.42));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    for (let p = 1; p <= 9; p++) {
      const c = at(p);
      ctx.strokeStyle = COLOR.ink;
      ctx.strokeText(String(p), c.x - cell / 2 + 3, c.y - cell / 2 + 1);
      ctx.fillStyle = COLOR.bone;
      ctx.fillText(String(p), c.x - cell / 2 + 3, c.y - cell / 2 + 1);
    }
  }
  roundRect(ctx, x, y, size, size, 8);
  ctx.strokeStyle = o.border ?? COLOR.bone;
  ctx.lineWidth = o.borderWidth ?? 3;
  ctx.stroke();
  if (o.label !== false) {
    const px = o.labelSize ?? 20;
    ctx.font = FONT.sans(px);
    const w = ctx.measureText(SHAPE_LABEL[shape]).width + px + 18;
    roundRect(ctx, x + 4, y - px * 0.55, w, px * 1.15, 6);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = COLOR.bone;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    shapePath(ctx, shape, x + 4 + px * 0.7, y + px * 0.02, px * 0.8);
    ctx.fillStyle = COLOR.bone;
    ctx.fill();
    text(ctx, SHAPE_LABEL[shape], x + 4 + px * 1.2, y + px * 0.02, FONT.sans(px), COLOR.bone, 'left', 'middle');
  }
  ctx.restore();
}

function paintWing(ctx, right) {
  const light = right ? ['#E6FDFF', COLOR.silver, '#3F8F99'] : ['#FFDC98', COLOR.gold, '#BC7A22'];
  const body = { x: right ? 650 : 630, y: 290 };
  ctx.save();
  wingPath(ctx, right);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = light[1];
  ctx.fill();
  ctx.restore();
  ctx.save();
  wingPath(ctx, right);
  ctx.clip();
  const g = ctx.createRadialGradient(body.x, body.y, 20, body.x, body.y, 380);
  g.addColorStop(0, light[0]);
  g.addColorStop(0.5, light[1]);
  g.addColorStop(1, light[2]);
  ctx.fillStyle = g;
  ctx.fillRect(250, 80, 780, 440);
  ctx.strokeStyle = 'rgba(20,24,43,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 15; i++) {
    const a = ((i - 7) / 7) * 1.1;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y);
    ctx.quadraticCurveTo(body.x + (right ? 1 : -1) * 150, body.y + a * 90, body.x + (right ? 1 : -1) * 340, body.y + a * 300);
    ctx.stroke();
  }
  hatch(ctx, 250, 80, 780, 440, 8, COLOR.ink, 0.12);
  ctx.restore();
  wingPath(ctx, right);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,207,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function paintEye(ctx, cx, cy, iris) {
  const rings = [[EYE.r, COLOR.ink], [EYE.r - 8, COLOR.bone], [EYE.r - 24, COLOR.wax], [EYE.r - 40, COLOR.ink], [EYE.r - 50, iris]];
  for (const [r, c] of rings) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLOR.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOR.bone; // window panes in the pupil
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 26);
  ctx.lineTo(cx, cy + 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,207,0.85)';
  ctx.beginPath();
  ctx.arc(cx - 34, cy - 36, 9, 0, Math.PI * 2);
  ctx.fill();
}

function paintBody(ctx) {
  const g = ctx.createLinearGradient(618, 0, 662, 0);
  g.addColorStop(0, '#0B0E1D');
  g.addColorStop(0.5, '#2C3354');
  g.addColorStop(1, '#0B0E1D');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(640, 300, 21, 150, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(640, 164, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,207,0.3)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const y = 160 + i * 12;
    ctx.beginPath();
    ctx.moveTo(624, y);
    ctx.lineTo(640, y + 6);
    ctx.lineTo(656, y);
    ctx.stroke();
  }
  ctx.strokeStyle = COLOR.bone; // feathered antennae
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(640 + s * 10, 144);
    ctx.quadraticCurveTo(640 + s * 26, 104, 640 + s * 66, 112);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const t = 0.15 + i * 0.15;
      const px = 640 + s * (10 + 56 * t);
      const py = 144 - 32 * Math.sin(t * Math.PI * 0.9);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + s * 4, py - 12);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
  }
  ctx.fillStyle = COLOR.wax;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(640 + s * 10, 160, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintPin(ctx, state, clock) {
  const { core } = state;
  if (core.c === 'rescued') return;
  const head = { x: 662, y: 262 };
  const tip = { x: 614, y: 474 };
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.38)'; // skewed pin shadow across the moth and door
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(head.x + 22, head.y + 12);
  ctx.lineTo(tip.x + 30, tip.y + 8);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = COLOR.steelDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(head.x, head.y);
  ctx.quadraticCurveTo(648, 360, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(head.x - 1, head.y);
  ctx.quadraticCurveTo(646, 360, tip.x - 1, tip.y);
  ctx.stroke();
  if (core.c === 'open') glow(ctx, head.x, head.y, 54 + 6 * Math.sin(clock / 220), COLOR.wax, 0.55);
  ctx.fillStyle = COLOR.wax;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,207,0.8)';
  ctx.beginPath();
  ctx.arc(head.x - 4, head.y - 4, 4, 0, Math.PI * 2);
  ctx.fill();
}

/** Dust on the wing itself: a thin residue after sweeping, drawn beneath the patches. */
function paintWingDust(ctx, amount) {
  ctx.save();
  wingPath(ctx, false);
  ctx.clip();
  ctx.fillStyle = `rgba(190,180,158,${0.08 + 0.3 * amount})`;
  ctx.fillRect(250, 80, 400, 440);
  for (let i = 0; i < 160; i++) {
    const x = 300 + hash(i) * 340;
    const y = 96 + hash(i + 500) * 390;
    ctx.fillStyle = `rgba(230,220,196,${0.07 + 0.3 * amount * hash(i + 900)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + hash(i + 40) * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Dust lying over the three patches until swept, with the bristle swipe cut through it. */
function paintPatchDust(ctx, amount) {
  ctx.save();
  wingPath(ctx, false);
  ctx.clip();
  if (amount > 0) {
    for (const shape of SHAPES) {
      roundRect(ctx, PATCH_X.L, PATCH_Y[shape], PATCH, PATCH, 8);
      ctx.fillStyle = `rgba(176,168,148,${0.96 * amount})`;
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255,188,84,${0.7 * amount})`; // the bristle swipe: five clean streaks through the dust
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(332 + i * 18, 126);
      ctx.quadraticCurveTo(400 + i * 14, 250, 346 + i * 20, 440);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Pairs the drawer window awaiting a press with its left-wing patch: a thick gold frame, the other patches subdued. */
function paintNextPairing(ctx, current) {
  if (!current) return;
  for (const shape of SHAPES) {
    const y = PATCH_Y[shape];
    if (shape === current) {
      roundRect(ctx, PATCH_X.L - 5, y - 17, PATCH + 10, PATCH + 22, 11); // takes in the name pill above the patch
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 15;
      ctx.stroke();
      ctx.strokeStyle = COLOR.gold;
      ctx.lineWidth = 8;
      ctx.stroke();
    } else {
      roundRect(ctx, PATCH_X.L, y + 12, PATCH, PATCH - 12, 8); // leaves the name pill readable
      ctx.fillStyle = 'rgba(20,24,43,0.45)';
      ctx.fill();
    }
  }
}

export function paintMoth(ctx, view, state) {
  const { tw, clock } = view;
  paintWing(ctx, false);
  paintWing(ctx, true);
  paintWingDust(ctx, tw.dust);
  for (const shape of SHAPES) {
    drawPatch(ctx, PATCH_X.L, PATCH_Y[shape], PATCH, shape, { gold: GOLD[shape], border: COLOR.goldDark });
    drawPatch(ctx, PATCH_X.R, PATCH_Y[shape], PATCH, shape, { rings: SILVER[shape], border: COLOR.silverDark });
  }
  paintPatchDust(ctx, tw.dust);
  if (tw.dust < 0.5) paintNextPairing(ctx, nextWindowShape(state.core, state.ui));
  paintEye(ctx, EYE.lx, EYE.y, COLOR.gold);
  paintEye(ctx, EYE.rx, EYE.y, COLOR.silver);
  paintBody(ctx);
  paintPin(ctx, state, clock);
}

/** The folded, backlit glass: gold under mirrored silver, keypad numbers printed on the template. */
export function paintLightbox(ctx, view, state) {
  const a = view.tw.lightbox;
  if (a <= 0.01) return;
  const { ui } = state;
  ctx.save();
  ctx.globalAlpha = Math.min(1, a * 1.3);
  roundRect(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 14);
  const g = ctx.createRadialGradient(BOX.x + BOX.w / 2, BOX.y + 170, 40, BOX.x + BOX.w / 2, BOX.y + 170, 440);
  g.addColorStop(0, '#FFF7DC');
  g.addColorStop(0.6, '#F4D690');
  g.addColorStop(1, '#C99338');
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(255,200,100,0.7)';
  ctx.shadowBlur = 40;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 8;
  ctx.strokeStyle = COLOR.ink;
  ctx.stroke();
  text(ctx, 'BACKLIT TEMPLATE', BOX.x + 22, BOX.y + 36, FONT.sans(24), COLOR.ink, 'left', 'alphabetic');
  text(ctx, 'IN FLIGHT ORDER', BOX.x + BOX.w - 22, BOX.y + 36, FONT.sans(28), COLOR.ink, 'right', 'alphabetic');
  for (const shape of FLIGHT_ORDER) {
    const x = LIGHT_X[shape];
    const mirrored = SILVER[shape].map(mirrorPos);
    const picked = ui.shape === shape;
    drawPatch(ctx, x, LIGHT_Y, LIGHT_PATCH, shape, { gold: GOLD[shape], rings: mirrored, mirrored: true, digits: true, label: true, labelSize: 26, border: picked ? COLOR.wax : COLOR.ink, borderWidth: picked ? 7 : 4 });
    const slotY = LIGHT_Y + LIGHT_PATCH + 18;
    roundRect(ctx, x, slotY, LIGHT_PATCH, 70, 10);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = picked ? COLOR.wax : COLOR.bone;
    ctx.lineWidth = picked ? 5 : 2;
    ctx.stroke();
    const idx = ui.pairs.findIndex((p) => p.shape === shape);
    shapePath(ctx, shape, x + 34, slotY + 35, 40);
    ctx.fillStyle = COLOR.bone;
    ctx.fill();
    if (idx >= 0) {
      text(ctx, String(ui.pairs[idx].digit), x + 108, slotY + 36, FONT.sans(48), COLOR.gold, 'center', 'middle');
      text(ctx, String(idx + 1), x + LIGHT_PATCH - 14, slotY + 18, FONT.sans(22), COLOR.silver, 'center', 'middle');
    } else {
      text(ctx, '_', x + 108, slotY + 44, FONT.sans(48), 'rgba(255,240,207,0.6)', 'center', 'middle');
    }
  }
  text(ctx, 'Gold under a silver ring: press that position number.', BOX.x + BOX.w / 2, BOX.y + BOX.h - 22, FONT.sans(24), COLOR.ink, 'center', 'alphabetic');
  ctx.restore();
}
