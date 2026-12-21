// feedback.js: draws the inventory, the response line, the control buttons, effects and the focus outline.
import { COLOR, FONT, SLOT, TARGET_BY_ID, center } from './layout.js';
import { drawItem, drawTick, roundRect, text, wrapLines } from './glyphs.js';
import { ITEMS, ITEM_ORDER, itemStatus } from './inventory.js';
import { hintReady } from './hints.js';
import { targetActive } from './controls.js';
import { fxLeft } from './motion.js';

const KIND_COLOR = { info: COLOR.bone, ok: COLOR.silver, warn: '#FF8B9C' };

export function slotCenter(i) {
  return center(SLOT(i));
}

function paintSlot(ctx, view, state, i) {
  const id = ITEM_ORDER[i];
  const status = itemStatus(state.core, id);
  const selected = state.ui.selected === id;
  const r = SLOT(i);
  const lift = selected ? -10 : 0;
  const arriving = fxLeft(view, 'fly', id); // the icon is still on its way to this slot
  roundRect(ctx, r.x, r.y + lift, r.w, r.h, 10);
  ctx.fillStyle = status === 'held' ? '#2A3358' : '#12162A';
  ctx.fill();
  ctx.strokeStyle = selected ? COLOR.gold : status === 'held' ? COLOR.bone : 'rgba(255,240,207,0.3)';
  ctx.lineWidth = selected ? 6 : 3;
  if (status === 'hidden' || status === 'room') ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  const label = ITEMS[id].label;
  const present = status === 'held' || status === 'used' || status === 'mounted';
  text(ctx, label, r.x + r.w / 2, r.y + r.h - 12 + lift, FONT.sans(22), present ? COLOR.bone : 'rgba(255,240,207,0.38)', 'center');
  if (present) {
    ctx.save();
    ctx.globalAlpha = (status === 'held' ? 1 : 0.5) * (1 - arriving);
    drawItem(ctx, id, r.x + r.w / 2, r.y + 38 + lift, id === 'brush' || id === 'key' || id === 'forceps' ? 0.82 : 0.78);
    ctx.restore();
  }
  if (status === 'used' || status === 'mounted') {
    ctx.beginPath();
    ctx.arc(r.x + r.w - 20, r.y + 20, 14, 0, Math.PI * 2);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    ctx.strokeStyle = COLOR.silver;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawTick(ctx, r.x + r.w - 20, r.y + 20, 12, COLOR.silver, 3.5);
  }
}

function paintStatus(ctx, state) {
  const { ui } = state;
  roundRect(ctx, 1010, 618, 258, 92, 10);
  ctx.fillStyle = '#10142A';
  ctx.fill();
  ctx.strokeStyle = KIND_COLOR[ui.kind];
  ctx.lineWidth = 3;
  ctx.stroke();
  let size = 24;
  let lines = [];
  for (; size >= 17; size -= 2) {
    ctx.font = FONT.sans(size);
    lines = wrapLines(ctx, ui.msg, 232);
    if (lines.length * (size + 4) <= 80) break;
  }
  const top = 664 - ((lines.length - 1) * (size + 4)) / 2;
  lines.forEach((l, k) => text(ctx, l, 1139, top + k * (size + 4), FONT.sans(size), KIND_COLOR[ui.kind], 'center', 'middle'));
  // A corner glyph says what kind of reply this is without relying on colour: tick, cross or dot.
  ctx.beginPath();
  ctx.arc(1010, 620, 15, 0, Math.PI * 2);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.strokeStyle = KIND_COLOR[ui.kind];
  ctx.lineWidth = 3;
  ctx.stroke();
  if (ui.kind === 'ok') drawTick(ctx, 1010, 620, 12, KIND_COLOR.ok, 3.5);
  else if (ui.kind === 'warn') {
    ctx.beginPath();
    ctx.moveTo(1004, 614);
    ctx.lineTo(1016, 626);
    ctx.moveTo(1016, 614);
    ctx.lineTo(1004, 626);
    ctx.stroke();
  } else {
    ctx.fillStyle = KIND_COLOR.info;
    ctx.beginPath();
    ctx.arc(1010, 620, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function button(ctx, id, label, state, color = COLOR.bone) {
  const t = TARGET_BY_ID[id];
  const r = t.rect;
  roundRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fillStyle = '#10142A';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, FONT.sans(22), color, 'center', 'middle');
}

function paintControls(ctx, view, state) {
  button(ctx, 'undo', 'Undo', state);
  button(ctx, 'cancel', 'Cancel', state);
  button(ctx, 'sound', view.muted ? 'Unmute' : 'Mute', state, view.muted ? COLOR.wax : COLOR.bone);
  if (hintReady(state.core, state.ui)) {
    const t = state.ui.hint.tier;
    const r = TARGET_BY_ID.hint.rect;
    if (!t && !view.reduced) {
      // a slow glow, only until the first request, so a stalled player notices the offer without being nagged
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(view.clock / 300);
      roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 12);
      ctx.strokeStyle = COLOR.gold;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }
    button(ctx, 'hint', t ? `Hint ${t}/3 · more` : 'Need a hint?', state, COLOR.gold);
  }
}

function paintEffects(ctx, view) {
  for (const f of view.fx) {
    const k = 1 - f.t / f.dur;
    if (f.type === 'fly') {
      const e = 1 - (1 - (1 - k)) ** 3;
      const x = f.from.x + (f.to.x - f.from.x) * e;
      const y = f.from.y + (f.to.y - f.from.y) * e - Math.sin(e * Math.PI) * 50;
      drawItem(ctx, f.item, x, y, 0.8 + 0.2 * k);
    } else if ((f.type === 'cue' || f.type === 'flash') && TARGET_BY_ID[f.id]) {
      const r = TARGET_BY_ID[f.id].rect;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6) * (f.type === 'cue' ? 0.5 + 0.5 * Math.sin(f.t / 90) ** 2 : 1);
      ctx.strokeStyle = f.type === 'cue' ? COLOR.silver : COLOR.wax;
      ctx.lineWidth = 6;
      roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function paintOutline(ctx, id, color, width) {
  const t = TARGET_BY_ID[id];
  if (!t) return;
  const r = t.rect;
  roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 10);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = width + 4;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** The selected item rides beside the pointer, so a pick-up answers at once and the next click reads as "use it here". */
function paintCarried(ctx, view, state) {
  const { selected } = state.ui;
  const p = view.pointer;
  if (!selected || !p) return;
  const x = Math.min(p.x + 44, 1240);
  const y = Math.min(p.y + 40, 580);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 38, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,24,43,0.9)';
  ctx.fill();
  ctx.strokeStyle = COLOR.gold;
  ctx.lineWidth = 4;
  ctx.stroke();
  drawItem(ctx, selected, x, y, 0.56);
  ctx.restore();
}

export function paintFeedback(ctx, view, state) {
  for (let i = 0; i < 6; i++) paintSlot(ctx, view, state, i);
  paintStatus(ctx, state);
  paintControls(ctx, view, state);
  paintEffects(ctx, view);
  paintCarried(ctx, view, state);
  const { hover } = view;
  if (hover && targetActive(TARGET_BY_ID[hover], state)) paintOutline(ctx, hover, 'rgba(255,188,84,0.85)', 3);
  const focus = state.ui.focus;
  if (view.kbFocus && focus && TARGET_BY_ID[focus] && targetActive(TARGET_BY_ID[focus], state)) paintOutline(ctx, focus, COLOR.bone, 4);
}
