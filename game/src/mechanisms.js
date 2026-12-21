// mechanisms.js: paints the hardware: gold drawer and keypad, silver flight box and dial, door sockets, shutters, bolt.
import { COLOR, DIAL, FONT, KEY_RECT, LATCH_RECT, STRIP_RECT, WINDOW_RECT, dialPoint } from './layout.js';
import { drawItem, drawTick, glow, roundRect, shapePath, text } from './glyphs.js';
import { BEARINGS, BEARING_CODE, FLIGHT_ORDER, KEYPAD_CODE, WINDOW_ORDER, nextWindowShape } from './locks.js';
import { fxLeft } from './motion.js';

function plate(ctx, x, y, w, h, top, bottom, r = 12) {
  roundRect(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 4;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
}

function paintDrawer(ctx, view, state) {
  const { core, ui } = state;
  const open = view.tw.drawer;
  plate(ctx, 14, 90, 232, 466, '#FFD27E', '#D98F2B');
  // dotted count symbol: a dotted ring around solid dots, "count the solid ones"
  roundRect(ctx, 26, 98, 208, 54, 8);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = COLOR.bone;
  ctx.setLineDash([3, 5]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(66, 125, 19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLOR.gold;
  for (const [dx, dy] of [[-7, 5], [7, 5], [0, -8]]) {
    ctx.beginPath();
    ctx.arc(66 + dx, 125 + dy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'COUNT', 96, 134, FONT.sans(26), COLOR.bone);
  // silhouettes above the digit windows
  const next = nextWindowShape(core, ui); // the window the next press answers, paired with its wing patch
  WINDOW_ORDER.forEach((shape, i) => {
    const w = WINDOW_RECT(i);
    if (shape === next) {
      roundRect(ctx, w.x - 4, 158, w.w + 8, 62, 10);
      ctx.fillStyle = COLOR.ink;
      ctx.fill();
      ctx.strokeStyle = COLOR.bone;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    shapePath(ctx, shape, w.x + w.w / 2, 190, 50);
    ctx.fillStyle = shape === next ? COLOR.gold : COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = COLOR.bone;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  const shown = core.A === 'open' ? KEYPAD_CODE : ui.aKeys;
  WINDOW_ORDER.forEach((shape, i) => {
    const w = WINDOW_RECT(i);
    roundRect(ctx, w.x, w.y, w.w, w.h, 8);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    if (shape === next) {
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = COLOR.gold;
      ctx.lineWidth = 7;
    } else {
      ctx.strokeStyle = shown[i] !== undefined ? COLOR.silver : 'rgba(255,240,207,0.4)';
      ctx.lineWidth = 3;
    }
    ctx.stroke();
    if (shown[i] !== undefined) {
      text(ctx, String(shown[i]), w.x + 24, w.y + 38, FONT.sans(48), COLOR.bone, 'center', 'middle');
      drawTick(ctx, w.x + 47, w.y + 14, 14, COLOR.silver, 4);
    } else {
      ctx.fillStyle = 'rgba(255,240,207,0.75)';
      ctx.fillRect(w.x + w.w / 2 - 15, w.y + w.h - 20, 30, 5);
    }
  });
  // keypad: 1 2 3 / 4 5 6 / 7 8 9, dusty and stiff until the left wing is cleaned
  const dim = core.A === 'untouched' || core.A === 'taken';
  const wired = core.A === 'open' && core.folded && core.c === 'closed';
  for (let n = 1; n <= 9; n++) {
    const r = KEY_RECT(n);
    const dy = fxLeft(view, 'press', `kp${n}`) * 4;
    roundRect(ctx, r.x, r.y + dy, r.w, r.h - dy, 8);
    ctx.fillStyle = dim ? '#3A3D52' : COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = wired ? COLOR.wax : dim ? COLOR.steelDark : COLOR.bone;
    ctx.lineWidth = wired ? 4 : 3;
    ctx.stroke();
    text(ctx, String(n), r.x + r.w / 2, r.y + r.h / 2 + 2 + dy, FONT.sans(38), dim ? '#9A9AAA' : COLOR.bone, 'center', 'middle');
  }
  // drawer lip, tray and handle
  roundRect(ctx, 26, 518, 208, 34, 8);
  ctx.fillStyle = open > 0.5 ? '#07090F' : '#8A5A18';
  ctx.fill();
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (open < 0.5) {
    roundRect(ctx, 96, 528, 68, 14, 7);
    ctx.fillStyle = COLOR.bone;
    ctx.fill();
  } else {
    text(ctx, 'OPEN', 118, 543, FONT.sans(22), COLOR.silver, 'center', 'alphabetic');
    drawTick(ctx, 178, 535, 16, COLOR.silver, 4);
  }
}

function paintFlightBox(ctx, view, state) {
  const { core, ui } = state;
  const { tw } = view;
  const lift = tw.lid * 12;
  plate(ctx, 1034, 90, 232, 466, '#D4F7F9', '#6FB7BF');
  roundRect(ctx, 1034, 90 - lift, 232, 22, 8);
  ctx.fillStyle = tw.lid > 0.5 ? '#07090F' : COLOR.silverDark;
  ctx.fill();
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  // eight-way dial
  const { cx, cy, r, labelR } = DIAL;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const p = dialPoint(i, r - 8);
    const q = dialPoint(i, r - 2);
    ctx.strokeStyle = COLOR.steel;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    const l = dialPoint(i, labelR);
    const latched = ui.bBearings.includes(i);
    text(ctx, BEARINGS[i], l.x, l.y + 1, FONT.sans(22), ui.dial === i ? COLOR.gold : latched ? COLOR.silver : COLOR.bone, 'center', 'middle');
  }
  const a = tw.dialAngle;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.fillStyle = COLOR.gold;
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.lineTo(9, -26);
  ctx.lineTo(-9, -26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const press = fxLeft(view, 'press', 'stamp') * 3;
  ctx.beginPath();
  ctx.arc(cx, cy + press, 30, 0, Math.PI * 2);
  ctx.fillStyle = core.B === 'applied' ? COLOR.gold : COLOR.steelDark;
  ctx.fill();
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'STAMP', cx, cy + 1 + press, FONT.sans(15), core.B === 'applied' ? COLOR.ink : '#C9CEDC', 'center', 'middle');
  // latched headings
  for (let i = 0; i < 3; i++) {
    const w = LATCH_RECT(i);
    roundRect(ctx, w.x, w.y, w.w, w.h, 8);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    const done = core.B === 'open' ? BEARING_CODE[i] : ui.bBearings[i];
    ctx.strokeStyle = done !== undefined ? COLOR.silver : COLOR.steel;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, done !== undefined ? BEARINGS[done] : '_', w.x + w.w / 2 - (done !== undefined ? 8 : 0), w.y + w.h / 2 + 2, FONT.sans(28), done !== undefined ? COLOR.bone : 'rgba(255,240,207,0.5)', 'center', 'middle');
    if (done !== undefined) drawTick(ctx, w.x + w.w - 14, w.y + 14, 11, COLOR.silver, 3.5);
  }
  // flight strip: unfurls from the left once the spindle is wound
  const s = STRIP_RECT;
  roundRect(ctx, s.x, s.y, s.w, s.h, 8);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  if (tw.strip < 0.05) {
    text(ctx, 'wind to unfurl', s.x + s.w / 2, s.y + s.h / 2 + 2, FONT.sans(22), 'rgba(255,240,207,0.55)', 'center', 'middle');
  } else {
    const w = s.w * tw.strip;
    ctx.save();
    ctx.beginPath();
    ctx.rect(s.x, s.y, w, s.h);
    ctx.clip();
    roundRect(ctx, s.x + 3, s.y + 3, s.w - 6, s.h - 6, 6);
    ctx.fillStyle = COLOR.bone;
    ctx.fill();
    FLIGHT_ORDER.forEach((shape, i) => {
      const x = s.x + 38 + i * 70;
      const doneStep = core.B === 'open' || ui.bBearings.length > i;
      shapePath(ctx, shape, x, s.y + s.h / 2, 38);
      ctx.fillStyle = COLOR.ink;
      ctx.fill();
      if (doneStep) drawTick(ctx, x + 14, s.y + 14, 13, COLOR.silverDark, 4);
      else if (core.B === 'applied' && ui.bBearings.length === i) {
        ctx.fillStyle = COLOR.wax;
        ctx.fillRect(x - 20, s.y + s.h - 12, 40, 5);
      }
      if (i < 2) {
        ctx.fillStyle = COLOR.steelDark;
        ctx.beginPath();
        ctx.moveTo(x + 28, s.y + s.h / 2 - 7);
        ctx.lineTo(x + 40, s.y + s.h / 2);
        ctx.lineTo(x + 28, s.y + s.h / 2 + 7);
        ctx.fill();
      }
    });
    ctx.restore();
  }
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 3;
  roundRect(ctx, s.x, s.y, s.w, s.h, 8);
  ctx.stroke();
  // legend: rings small to large
  roundRect(ctx, 1042, 410, 216, 58, 8);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  for (const [x, rr] of [[1070, 6], [1170, 13]]) {
    ctx.strokeStyle = COLOR.silver;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, 430, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1092, 430);
  ctx.lineTo(1142, 430);
  ctx.moveTo(1130, 421);
  ctx.lineTo(1142, 430);
  ctx.lineTo(1130, 439);
  ctx.stroke();
  text(ctx, 'small to large', 1150, 462, FONT.sans(19), COLOR.bone, 'center');
  // square spindle
  const turn = tw.wind * Math.PI * 2;
  ctx.fillStyle = COLOR.steelDark;
  ctx.beginPath();
  ctx.arc(1112, 514, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  ctx.translate(1112, 514);
  ctx.rotate(turn);
  ctx.fillStyle = COLOR.steel;
  ctx.fillRect(-17, -17, 34, 34);
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 3;
  ctx.strokeRect(-17, -17, 34, 34);
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();
  text(ctx, core.B === 'untouched' || core.B === 'taken' ? 'unwound' : 'wound', 1208, 520, FONT.sans(22), COLOR.ink, 'center');
}

function paintShutter(ctx, x, y, w, h, retracted) {
  const cover = h * (1 - retracted);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#6F7898');
  g.addColorStop(1, '#3A4260');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, Math.max(8, cover));
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  for (let yy = y + 10; yy < y + Math.max(8, cover); yy += 10) {
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, Math.max(8, cover));
}

function paintSocket(ctx, id, r, edge, mounted, view, state) {
  const { core } = state;
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fillStyle = '#06080F';
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 4;
  ctx.stroke();
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  if (id === 'socketBulb') {
    ctx.strokeStyle = 'rgba(255,240,207,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + i * 8);
      ctx.lineTo(cx + 14, cy + i * 8);
      ctx.stroke();
    }
    if (mounted) {
      glow(ctx, cx, cy - 6, 70, '#FFE9A8', 0.35 + 0.55 * view.tw.light);
      drawItem(ctx, 'bulb', cx, cy + 2, 1.0);
    }
  } else {
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    roundRect(ctx, cx - 30, cy - 30, 60, 60, 8);
    ctx.stroke();
    ctx.setLineDash([]);
    if (mounted && !(id === 'socketR' && core.folded)) drawItem(ctx, id === 'socketL' ? 'glassL' : 'glassR', cx, cy, 1.0);
    if (id === 'socketL' && mounted && core.folded) {
      drawItem(ctx, 'glassL', cx, cy, 1.0);
      ctx.save();
      ctx.globalAlpha = 0.8;
      drawItem(ctx, 'glassR', cx, cy, 1.0);
      ctx.restore();
    }
  }
}

function paintRodsAndLamps(ctx, view, state) {
  const { tw } = view;
  const { core } = state;
  ctx.strokeStyle = COLOR.steel;
  ctx.lineCap = 'round';
  const lamp = (x, y, on) => {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = on ? COLOR.silver : '#2A3050';
    ctx.fill();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (on) glow(ctx, x, y, 34, COLOR.silver, 0.5);
  };
  const rod = (x0, x1, y, thick) => {
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = thick + 4;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.strokeStyle = COLOR.steel;
    ctx.lineWidth = thick;
    ctx.stroke();
  };
  rod(246, 300 - tw.drawer * 10, 556, 8);
  rod(980 + tw.lid * 10, 1034, 556, 8);
  rod(430, 584, 588 - tw.shutters * 6, 6);
  rod(696, 850, 588 - tw.shutters * 6, 6);
  lamp(262, 540, core.A === 'open');
  lamp(1018, 540, core.B === 'open');
}

function paintBolt(ctx, view, state) {
  const { core, ui } = state;
  const { tw } = view;
  // etched plate: a gold dot inside a silver ring
  roundRect(ctx, 296, 476, 70, 38, 6);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = COLOR.silver;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(331, 495, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOR.gold;
  ctx.beginPath();
  ctx.arc(331, 495, 5, 0, Math.PI * 2);
  ctx.fill();
  // bolt track, bar and knob
  roundRect(ctx, 374, 480, 504, 30, 8);
  ctx.fillStyle = '#080A14';
  ctx.fill();
  ctx.strokeStyle = COLOR.steelDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  const x = 470 - tw.bolt * 100;
  const g = ctx.createLinearGradient(0, 476, 0, 514);
  g.addColorStop(0, '#E9EDF7');
  g.addColorStop(0.5, COLOR.steel);
  g.addColorStop(1, COLOR.steelDark);
  roundRect(ctx, x, 476, 400, 38, 8);
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = COLOR.wax;
  ctx.beginPath();
  ctx.arc(x + 26, 495, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'BOLT', x + 210, 503, FONT.sans(24), COLOR.ink, 'center');
  if (core.folded && ui.pairs.length === 3 && core.c === 'closed') {
    ctx.strokeStyle = COLOR.gold;
    ctx.lineWidth = 4;
    roundRect(ctx, 370, 472, 512, 46, 10);
    ctx.stroke();
  }
  // hinge pictogram: the right pane swings onto the left
  const ready = core.mount.L && core.mount.bulb && core.mount.R && !core.folded;
  roundRect(ctx, 886, 476, 94, 38, 6);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = ready ? COLOR.gold : COLOR.bone;
  ctx.lineWidth = ready ? 4 : 2;
  ctx.stroke();
  ctx.strokeStyle = COLOR.bone;
  ctx.lineWidth = 3;
  ctx.strokeRect(896, 487, 18, 18);
  ctx.strokeRect(948, 487, 18, 18);
  ctx.strokeStyle = COLOR.gold;
  ctx.beginPath();
  ctx.moveTo(956, 483);
  ctx.quadraticCurveTo(931, 468, 906, 483);
  ctx.stroke();
  ctx.fillStyle = COLOR.gold;
  ctx.beginPath();
  ctx.moveTo(906, 478);
  ctx.lineTo(906, 489);
  ctx.lineTo(897, 482);
  ctx.fill();
}

/** Sockets, shutters and rods under the moth, or the two exit choices once the bolt is drawn. */
export function paintDoorHardware(ctx, view, state) {
  const { core } = state;
  paintRodsAndLamps(ctx, view, state);
  if (core.c === 'closed') {
    paintBolt(ctx, view, state);
    const slots = [
      ['socketL', { x: 300, y: 518, w: 130, h: 78 }, COLOR.gold, core.mount.L],
      ['socketBulb', { x: 584, y: 518, w: 112, h: 78 }, COLOR.bone, core.mount.bulb],
      ['socketR', { x: 850, y: 518, w: 130, h: 78 }, COLOR.silver, core.mount.R],
    ];
    for (const [id, r, edge, mounted] of slots) {
      paintSocket(ctx, id, r, edge, mounted, view, state);
      paintShutter(ctx, r.x, r.y, r.w, r.h, view.tw.shutters >= 1 ? 1 : view.tw.shutters * 0.5);
    }
  } else {
    paintExitChoices(ctx, view, state);
  }
}

function paintExitChoices(ctx, view, state) {
  const { core } = state;
  const rescued = core.c === 'rescued';
  roundRect(ctx, 330, 520, 300, 70, 14);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = rescued ? COLOR.gold : COLOR.bone;
  ctx.lineWidth = 5;
  ctx.stroke();
  text(ctx, rescued ? 'Leave together' : 'Leave alone', 480, 566, FONT.sans(32), rescued ? COLOR.gold : COLOR.bone, 'center');
  if (!rescued) {
    roundRect(ctx, 650, 520, 300, 70, 14);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = COLOR.wax;
    ctx.lineWidth = 5;
    ctx.stroke();
    drawItem(ctx, 'forceps', 700, 555, 0.7);
    text(ctx, 'Pull the pin', 840, 566, FONT.sans(30), '#FF8B9C', 'center');
  } else {
    text(ctx, 'The pin is out. The moth is free.', 790, 566, FONT.sans(26), COLOR.bone, 'center');
  }
}

/** Brush and key lying on the sill ledge until they are taken. */
export function paintPickups(ctx, view, state) {
  const { core, ui } = state;
  const lay = (id, x, y, k) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    drawItem(ctx, id, x, y, k);
    ctx.restore();
    if (ui.inspected === id) {
      roundRect(ctx, x - 50, y - 50, 100, 34, 8);
      ctx.fillStyle = COLOR.gold;
      ctx.fill();
      text(ctx, 'Take', x, y - 25, FONT.sans(24), COLOR.ink, 'center');
    }
  };
  if (core.A === 'untouched') lay('brush', 132, 586, 1.6);
  if (core.B === 'untouched') lay('key', 1148, 586, 1.7);
}

export function paintMechanisms(ctx, view, state) {
  paintDrawer(ctx, view, state);
  paintFlightBox(ctx, view, state);
  paintDoorHardware(ctx, view, state);
}
