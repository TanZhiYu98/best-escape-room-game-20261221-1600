// room.js: paints the architecture: velvet walls, side columns, the arched exit door, lintel and sill.
import { COLOR, FONT, H, LINTEL_H, SILL_Y, W } from './layout.js';
import { glow, hatch, roundRect, text } from './glyphs.js';
import { openCount } from './progress.js';

export const DOOR = { x0: 294, x1: 986, yTop: 74, ySide: 102, yBottom: 600 };

function doorPath(ctx, grow = 0) {
  const { x0, x1, yTop, ySide, yBottom } = DOOR;
  ctx.beginPath();
  ctx.moveTo(x0 - grow, yBottom);
  ctx.lineTo(x0 - grow, ySide);
  ctx.quadraticCurveTo(640, yTop - 28 - grow * 2, x1 + grow, ySide);
  ctx.lineTo(x1 + grow, yBottom);
  ctx.closePath();
}

export function paintBackdrop(ctx, view, state) {
  const { tw } = view;
  const bg = ctx.createRadialGradient(640, 330, 60, 640, 330, 820);
  bg.addColorStop(0, '#22616B');
  bg.addColorStop(0.55, COLOR.velvet);
  bg.addColorStop(1, COLOR.velvetDark);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // velvet drapery folds on the walls beside the door
  for (let i = 0; i < 18; i++) {
    for (const x of [i * 15, 1020 + i * 15]) {
      ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.025)';
      ctx.fillRect(x, LINTEL_H, 15, SILL_Y - LINTEL_H);
    }
  }
  // door frame and leaf
  doorPath(ctx, 24);
  const frame = ctx.createLinearGradient(0, 60, 0, 600);
  frame.addColorStop(0, '#4A5270');
  frame.addColorStop(1, '#232A48');
  ctx.fillStyle = frame;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  doorPath(ctx);
  const leaf = ctx.createRadialGradient(640, 300, 40, 640, 300, 460);
  leaf.addColorStop(0, '#262E58');
  leaf.addColorStop(1, '#0E1226');
  ctx.fillStyle = leaf;
  ctx.fill();
  ctx.save();
  ctx.clip();
  hatch(ctx, DOOR.x0, 60, DOOR.x1 - DOOR.x0, 540, 12, COLOR.bone, 0.045);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 3;
  for (const x of [452, 640, 828]) {
    ctx.beginPath();
    ctx.moveTo(x, 70);
    ctx.lineTo(x, 600);
    ctx.stroke();
  }
  if (tw.door > 0.01) {
    // the bolt is drawn: light pours through the crack and under the threshold
    const crack = ctx.createLinearGradient(DOOR.x1 - 40 * tw.door, 0, DOOR.x1, 0);
    crack.addColorStop(0, 'rgba(255,230,160,0)');
    crack.addColorStop(1, `rgba(255,236,180,${0.95 * tw.door})`);
    ctx.fillStyle = crack;
    ctx.fillRect(DOOR.x1 - 40, 70, 40, 540);
    ctx.fillStyle = `rgba(255,214,120,${0.08 * tw.door})`;
    ctx.beginPath();
    ctx.moveTo(DOOR.x1, 90);
    ctx.lineTo(DOOR.x0, 300);
    ctx.lineTo(DOOR.x1, 560);
    ctx.fill();
  }
  ctx.restore();
  // EXIT plate on the keystone
  roundRect(ctx, 584, 62, 112, 40, 8);
  ctx.fillStyle = COLOR.wax;
  ctx.fill();
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, 'EXIT', 640, 91, FONT.sans(30), COLOR.bone, 'center', 'alphabetic');
  // light under the threshold
  const lit = 0.55 + 0.45 * tw.door;
  const floor = ctx.createLinearGradient(0, 590, 0, 612);
  floor.addColorStop(0, 'rgba(255,200,100,0)');
  floor.addColorStop(0.6, `rgba(255,214,130,${lit})`);
  floor.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = floor;
  ctx.fillRect(DOOR.x0 - 6, 590, DOOR.x1 - DOOR.x0 + 12, 22);
  glow(ctx, 640, 606, 260 + 200 * tw.door, '#FFD27A', 0.22 + 0.4 * tw.door);
  // seams: shadows cast by the door frame onto the side walls
  for (const [x, dir] of [[270, -1], [1010, 1]]) {
    const s = ctx.createLinearGradient(x, 0, x + dir * 60, 0);
    s.addColorStop(0, 'rgba(0,0,0,0.5)');
    s.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = s;
    ctx.fillRect(Math.min(x, x + dir * 60), LINTEL_H, 60, SILL_Y - LINTEL_H);
  }
}

/** Corners, lintel and sill drawn last so velvet vignettes and cast shadows unite the scene. */
export function paintChrome(ctx, view, state) {
  const { core } = state;
  for (const [cx, cy, reach, strength] of [[0, LINTEL_H, 300, 0.78], [W, LINTEL_H, 300, 0.78], [0, SILL_Y, 170, 0.5], [W, SILL_Y, 170, 0.5]]) {
    const v = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
    v.addColorStop(0, `rgba(4,10,14,${strength})`);
    v.addColorStop(1, 'rgba(4,10,14,0)');
    ctx.fillStyle = v;
    ctx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
  }
  // lintel
  const lintel = ctx.createLinearGradient(0, 0, 0, LINTEL_H);
  lintel.addColorStop(0, '#0B0E1D');
  lintel.addColorStop(1, '#1B2140');
  ctx.fillStyle = lintel;
  ctx.fillRect(0, 0, W, LINTEL_H);
  ctx.fillStyle = COLOR.goldDark;
  ctx.fillRect(0, LINTEL_H - 3, W, 3);
  const under = ctx.createLinearGradient(0, LINTEL_H, 0, LINTEL_H + 26);
  under.addColorStop(0, 'rgba(0,0,0,0.55)');
  under.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = under;
  ctx.fillRect(0, LINTEL_H, W, 26);
  text(ctx, 'The Last Pin', 26, 46, FONT.serif(42), COLOR.bone);
  text(ctx, 'Escape the specimen case', 290, 42, FONT.sans(24), COLOR.silver);
  const open = openCount(core);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(1040 + i * 26, 31, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < open ? COLOR.silver : COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = i < open ? COLOR.bone : COLOR.steel;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  text(ctx, `${open}/3 open`, 1252, 44, FONT.sans(30), COLOR.gold, 'right');
  // sill
  const sill = ctx.createLinearGradient(0, SILL_Y, 0, H);
  sill.addColorStop(0, '#242B4D');
  sill.addColorStop(1, '#0B0E1D');
  ctx.fillStyle = sill;
  ctx.fillRect(0, SILL_Y, W, H - SILL_Y);
  ctx.fillStyle = COLOR.goldDark;
  ctx.fillRect(0, SILL_Y, W, 4);
  ctx.fillStyle = 'rgba(255,240,207,0.25)';
  ctx.fillRect(0, SILL_Y + 4, W, 2);
  const above = ctx.createLinearGradient(0, SILL_Y - 24, 0, SILL_Y);
  above.addColorStop(0, 'rgba(0,0,0,0)');
  above.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = above;
  ctx.fillRect(0, SILL_Y - 24, W, 24);
  text(ctx, 'INVENTORY', 22, 644, FONT.sans(24), COLOR.gold);
}
