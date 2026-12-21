// controls.js: maps pointer, keys and focus-button activations to game actions. No drawing, no state changes.
import { H, TARGETS, TARGET_BY_ID, W, inside } from './layout.js';
import { ITEM_ORDER, itemStatus } from './inventory.js';
import { viewMode } from './progress.js';
import { hintReady } from './hints.js';
import { BEARINGS } from './locks.js';

/** Fit 16:9 inside the window with letterboxing. Returns the canvas CSS size. */
export function fitCanvas(innerW, innerH) {
  const scale = Math.min(innerW / W, innerH / H);
  return { width: Math.floor(W * scale), height: Math.floor(H * scale), scale };
}

/** Inverse-map a pointer position through the canvas's actual on-screen bounds. */
export function toLogical(clientX, clientY, bounds) {
  return { x: ((clientX - bounds.left) * W) / bounds.width, y: ((clientY - bounds.top) * H) / bounds.height };
}

/** Is a target present and usable in this state? The hint button exists only while the room is stalled. */
export function targetActive(t, state) {
  const { core, ui } = state;
  if (t.id === 'hint') return hintReady(core, ui);
  return t.modes.includes(viewMode(core)) && (!t.ok || t.ok(core)) && (!t.okUi || t.okUi(ui));
}

export const activeTargets = (state) => TARGETS.filter((t) => targetActive(t, state));

/** First active target under a logical point, or null. */
export function hitTest(x, y, state) {
  return TARGETS.find((t) => targetActive(t, state) && inside(t.rect, x, y)) ?? null;
}

/** Dial wedges and keypad keys are controls with a direct action. */
function controlAction(id, state, view) {
  const kp = /^kp(\d)$/.exec(id);
  if (kp) return [{ t: 'digit', n: Number(kp[1]) }];
  const dial = /^dial(\d)$/.exec(id);
  if (dial) return [{ t: 'dial', i: Number(dial[1]) }];
  const slot = /^slot(\d)$/.exec(id);
  if (slot) return [{ t: 'select', item: ITEM_ORDER[Number(slot[1])] }];
  switch (id) {
    case 'takeBrush': return [{ t: 'take', item: 'brush' }];
    case 'takeKey': return [{ t: 'take', item: 'key' }];
    case 'stamp': return [{ t: 'stamp' }];
    case 'hinge': return [{ t: 'fold' }];
    case 'bolt': return [{ t: 'pull' }];
    case 'leave': return [{ t: 'leave' }];
    case 'replay': return [{ t: 'replay' }];
    case 'undo': return [{ t: 'undo' }];
    case 'cancel': return [{ t: 'cancel' }];
    case 'hint': return [{ t: 'hint' }];
    case 'sound': return [{ t: 'sound' }];
    case 'shapeDiamond': return [{ t: 'shape', shape: 'diamond' }];
    case 'shapeMoon': return [{ t: 'shape', shape: 'moon' }];
    case 'shapeDrop': return [{ t: 'shape', shape: 'drop' }];
    default: return [];
  }
}

/** Actions for activating a target by click, Enter or Space. A selected item is tried on object targets. */
export function activate(id, state) {
  const t = TARGET_BY_ID[id];
  if (!t || !targetActive(t, state)) return [];
  if (t.kind === 'control') return controlAction(id, state);
  const target = id === 'pullpin' ? 'pin' : id;
  if (state.ui.selected && !(id === 'brush' || id === 'key')) return [{ t: 'use', target }];
  if (id === 'pullpin') return [{ t: 'use', target }];
  if ((id === 'brush' || id === 'key') && state.ui.inspected === id) return [{ t: 'take', item: id }];
  return [{ t: 'inspect', id: target }];
}

/** Keyboard shortcuts. Digits feed the keypad or the bolt, arrows rotate the dial, Backspace undoes, Escape cancels. */
export function keyAction(key, state) {
  if (/^[1-9]$/.test(key)) return [{ t: 'digit', n: Number(key) }];
  switch (key) {
    case 'ArrowLeft': case 'ArrowUp': return [{ t: 'rotate', d: -1 }];
    case 'ArrowRight': case 'ArrowDown': return [{ t: 'rotate', d: 1 }];
    case 'Backspace': case 'Delete': return [{ t: 'undo' }];
    case 'Escape': return [{ t: 'cancel' }];
    case 'h': case 'H': return [{ t: 'hint' }];
    case 'm': case 'M': return [{ t: 'sound' }];
    default: return [];
  }
}

/** Accessible name for a target button, with its current status folded in. */
export function describeTarget(t, state) {
  const { core, ui } = state;
  const slot = /^slot(\d)$/.exec(t.id);
  if (slot) {
    const id = ITEM_ORDER[Number(slot[1])];
    const status = itemStatus(core, id);
    return `Inventory slot ${Number(slot[1]) + 1}: ${status === 'hidden' || status === 'room' ? 'empty' : `${id}, ${status}${ui.selected === id ? ', selected' : ''}`}`;
  }
  if (t.id === 'leave') return core.c === 'rescued' ? 'Leave together' : 'Leave alone';
  if (t.id.startsWith('dial')) return `${t.label}${ui.dial === Number(t.id.slice(4)) ? ' (pointing)' : ''}`;
  if (t.id === 'stamp') return `Stamp ${BEARINGS[ui.dial]}`;
  return t.label;
}
