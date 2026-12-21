// progress.js: one pure transition per action. `core` is committed progress; `ui` is reversible or cosmetic.
import { BEARINGS, BEARING_CODE, SHAPE_LABEL, checkBearing, checkDigit, judgeBolt, KEYPAD_CODE, WINDOW_ORDER } from './locks.js';
import { ITEMS, itemStatus, itemStatuses, resolveUse } from './inventory.js';
import { inspectText } from './clues.js';
import { hintReady, nextHint } from './hints.js';

export const MAX_IDLE_MS = 600000;

export function initialState() {
  return {
    core: { A: 'untouched', B: 'untouched', mount: { L: false, bulb: false, R: false }, folded: false, c: 'closed', ending: null },
    ui: {
      selected: null, inspected: null, focus: null, dial: 0, shape: null,
      aKeys: [], bBearings: [], pairs: [], lastEntry: null,
      msg: 'A moth hangs on the only door. Start with what lies on the sill.', kind: 'info', cue: null,
      fails: 0, idleMs: 0, hint: { step: null, tier: 0, text: '' },
    },
  };
}

/** room | fold (glass lit, shapes pickable) | open (bolt drawn, pin exposed) | ending. */
export function viewMode(core) {
  if (core.ending) return 'ending';
  if (core.c !== 'closed') return 'open';
  return core.folded ? 'fold' : 'room';
}

export const openCount = (core) => (core.A === 'open' ? 1 : 0) + (core.B === 'open' ? 1 : 0) + (core.c !== 'closed' ? 1 : 0);

/** Key of a committed state: locks, item statuses, fold and ending. Pending entries are not part of it. */
export const stateKey = (core) => [core.A, core.B, itemStatuses(core).join(','), core.folded ? 'folded' : 'flat', core.c, core.ending ?? 'none'].join('|');

const allMounted = (c) => c.mount.L && c.mount.bulb && c.mount.R;

const MOUNT_FIELD = { mountL: 'L', mountBulb: 'bulb', mountR: 'R' };
const MOUNT_MSG = { mountL: 'Left glass seated. Gold edge, gold dot.', mountBulb: 'Bulb screwed in. It waits for a folded glass.', mountR: 'Right glass seated beside its hinge.' };

function refuse(r, msg, extra = {}) {
  Object.assign(r, { kind: 'warn', msg, ...extra });
}

const handlers = {
  inspect(s, a, r) {
    s.ui.inspected = a.id;
    s.ui.focus = a.id;
    r.msg = inspectText(a.id, s.core) || 'Nothing more to see.';
    r.sound = 'soft';
  },

  take(s, a, r) {
    const id = a.item;
    const field = id === 'brush' ? 'A' : id === 'key' ? 'B' : null;
    if (!field) return refuse(r, 'That cannot be taken.', { inert: true });
    s.ui.focus = id;
    if (s.core[field] !== 'untouched') return refuse(r, `${ITEMS[id].label} is already in your kit.`, { inert: true });
    s.core[field] = 'taken';
    s.ui.inspected = null;
    Object.assign(r, { kind: 'ok', msg: ITEMS[id].take, progress: true, fx: { type: 'take', item: id }, sound: 'pickup' });
  },

  select(s, a, r) {
    const status = itemStatus(s.core, a.item);
    if (status === 'held') {
      s.ui.selected = s.ui.selected === a.item ? null : a.item;
      s.ui.focus = a.item;
      r.msg = s.ui.selected ? `${ITEMS[a.item].label} selected. Click where it might fit.` : 'Selection cleared.';
      r.sound = 'tick';
    } else if (status === 'used') {
      refuse(r, `${ITEMS[a.item].label} is used and ticked off.`, { inert: true });
    } else if (status === 'mounted') {
      refuse(r, `${ITEMS[a.item].label} is seated in the door.`, { inert: true });
    } else {
      refuse(r, 'That slot is empty. Items arrive from the drawer and the box.', { inert: true });
    }
  },

  use(s, a, r) {
    s.ui.focus = a.target;
    const res = resolveUse(s.ui.selected, a.target, s.core);
    if (!res.ok) return refuse(r, res.msg, { fail: !!res.fail, inert: !!res.inert, cue: res.cue ?? null, sound: 'wrong', fx: { type: 'shake', id: a.target } });
    const e = res.effect;
    s.ui.selected = null;
    r.progress = true;
    r.kind = 'ok';
    r.sound = 'pickup';
    if (e === 'clean') {
      s.core.A = 'applied';
      r.msg = 'The dust sweeps away. Gold spots show on the left wing. Count them.';
      r.sound = 'sweep';
    } else if (e === 'wind') {
      s.core.B = 'applied';
      r.msg = 'The spindle winds and ticks. A flight strip unfurls.';
      r.sound = 'wind';
    } else if (e === 'pull') {
      s.core.c = 'rescued';
      r.msg = 'The pin slides free. The moth is loose.';
      r.sound = 'chime';
    } else {
      s.core.mount[MOUNT_FIELD[e]] = true;
      r.msg = allMounted(s.core) ? 'All three seated. The hinge can fold the right glass.' : MOUNT_MSG[e];
      r.sound = 'clunk';
    }
  },

  digit(s, a, r) {
    const n = a.n;
    const { core, ui } = s;
    if (core.A === 'applied') {
      ui.lastEntry = 'A';
      const slot = ui.aKeys.length;
      if (checkDigit(ui.aKeys, n)) {
        ui.aKeys.push(n);
        r.progress = true;
        r.kind = 'ok';
        r.sound = 'tick';
        r.fx = { type: 'press', id: `kp${n}` };
        if (ui.aKeys.length === KEYPAD_CODE.length) {
          core.A = 'open';
          ui.aKeys = [];
          r.msg = 'Three counts matched. The drawer slides out.';
          r.sound = 'chime';
        } else {
          r.msg = ui.aKeys.length === 1 ? 'One count matched.' : 'Two counts matched.';
        }
      } else {
        refuse(r, `Not the ${SHAPE_LABEL[WINDOW_ORDER[slot]]} count. Count solid gold spots only.`, { fail: true, cue: 'wingL', sound: 'wrong', fx: { type: 'press', id: `kp${n}` } });
      }
    } else if (core.A === 'open' && core.folded && core.c === 'closed') {
      ui.lastEntry = 'C';
      if (!ui.shape) return refuse(r, 'Pick a shape on the glass first, then a number.', { inert: true });
      if (ui.pairs.some((p) => p.shape === ui.shape)) return refuse(r, `${SHAPE_LABEL[ui.shape]} is already stamped. Undo to change it.`, { inert: true });
      ui.pairs.push({ shape: ui.shape, digit: n });
      r.msg = `${SHAPE_LABEL[ui.shape]} ${n} stamped. ${ui.pairs.length} of 3.`;
      ui.shape = null;
      // A provisional stamp is not progress: the bolt judges only a full submission, so failed attempts keep counting.
      Object.assign(r, { kind: 'ok', sound: 'tick', fx: { type: 'press', id: `kp${n}` } });
    } else if (core.A === 'open') {
      refuse(r, 'The keypad is wired to the door now. The glass has to be folded first.', { inert: true, sound: 'soft' });
    } else {
      refuse(r, 'The keys feel stiff. The wing marks are still under dust.', { inert: true, cue: 'wingL', sound: 'soft' });
    }
  },

  dial(s, a, r) {
    s.ui.dial = ((a.i % 8) + 8) % 8;
    s.ui.focus = 'stamp';
    r.msg = s.core.B === 'applied' ? `Dial on ${BEARINGS[s.ui.dial]}. Stamp it to latch.` : s.core.B === 'open' ? 'The box is open. The dial is free.' : 'The dial turns, but the spindle is unwound.';
    r.sound = 'detent';
  },

  rotate(s, a, r) {
    handlers.dial(s, { i: s.ui.dial + a.d }, r);
  },

  stamp(s, a, r) {
    const { core, ui } = s;
    ui.focus = 'stamp';
    if (core.B !== 'applied') return refuse(r, core.B === 'open' ? 'The box is open. Nothing left to stamp.' : 'The stamp is locked until the spindle is wound.', { inert: true, sound: 'soft' });
    ui.lastEntry = 'B';
    const check = checkBearing(ui.bBearings, ui.dial);
    if (check.ok) {
      ui.bBearings.push(ui.dial);
      r.progress = true;
      r.kind = 'ok';
      r.sound = 'latch';
      if (ui.bBearings.length === BEARING_CODE.length) {
        core.B = 'open';
        ui.bBearings = [];
        r.msg = 'Third heading latched. The lid lifts.';
        r.sound = 'chime';
      } else {
        r.msg = `${BEARINGS[ui.dial]} latched. ${ui.bBearings.length} of 3.`;
      }
    } else {
      refuse(r, check.other ? 'That heading belongs to another shape. The strip says which is next.' : 'Not that heading. Follow the rings small to large.', { fail: true, cue: check.other ? 'strip' : 'wingR', sound: 'wrong', fx: { type: 'shake', id: 'stamp' } });
    }
  },

  shape(s, a, r) {
    if (viewMode(s.core) !== 'fold') return refuse(r, 'Shapes can be picked once the glass is folded and lit.', { inert: true });
    s.ui.shape = s.ui.shape === a.shape ? null : a.shape;
    s.ui.focus = `shape${a.shape[0].toUpperCase()}${a.shape.slice(1)}`;
    r.msg = s.ui.shape ? `${SHAPE_LABEL[a.shape]} picked. Press the number where gold meets a ring.` : 'Shape cleared.';
    r.sound = 'tick';
  },

  fold(s, a, r) {
    s.ui.focus = 'hinge';
    if (s.core.folded) return refuse(r, 'Already folded. The glass overlaps in the light.', { inert: true });
    if (!allMounted(s.core)) return refuse(r, 'Nothing to fold yet. Seat both glasses and the bulb.', { inert: true, cue: 'etch' });
    s.core.folded = true;
    Object.assign(r, { kind: 'ok', progress: true, sound: 'clunk', msg: 'The right glass swings onto the left. Gold and silver overlap in the light.' });
  },

  pull(s, a, r) {
    const { core, ui } = s;
    ui.focus = 'bolt';
    if (core.c !== 'closed') return refuse(r, 'The bolt is already drawn.', { inert: true });
    if (!core.folded) return refuse(r, 'The bolt will not budge. The glass must be folded and lit first.', { fail: true, sound: 'wrong', cue: 'hinge', fx: { type: 'shake', id: 'bolt' } });
    const verdict = judgeBolt(ui.pairs);
    if (verdict === 'short') return refuse(r, 'The bolt wants three stamped pairs.', { inert: true, sound: 'soft' });
    if (verdict === 'open') {
      core.c = 'open';
      ui.pairs = [];
      ui.shape = null;
      Object.assign(r, { kind: 'ok', progress: true, sound: 'bolt', msg: 'Bolt drawn. The door cracks open. The pin still holds the moth.' });
    } else {
      ui.pairs = [];
      ui.shape = null;
      refuse(r, verdict === 'order' ? 'Right marks, wrong order. The template reads in flight order.' : 'A mark missed its overlap. Look where gold meets a ring.', { fail: true, sound: 'wrong', cue: 'template', fx: { type: 'shake', id: 'bolt' } });
    }
  },

  leave(s, a, r) {
    if (s.core.c === 'closed') return refuse(r, 'The door is bolted.', { inert: true });
    s.core.ending = s.core.c === 'rescued' ? 'together' : 'alone';
    Object.assign(r, { kind: 'ok', progress: true, sound: s.core.ending === 'together' ? 'chime' : 'knock', msg: s.core.ending === 'together' ? 'Escaped together. Two shadows cross the sunrise.' : 'Escaped alone. Your shadow stays pinned.' });
  },

  cancel(s, a, r) {
    const { ui } = s;
    if (ui.selected || ui.inspected || ui.shape) {
      ui.selected = null;
      ui.inspected = null;
      ui.shape = null;
      r.msg = 'Selection cleared.';
    } else if (ui.aKeys.length || ui.bBearings.length || ui.pairs.length) {
      ui.aKeys = [];
      ui.bBearings = [];
      ui.pairs = [];
      r.msg = 'Pending entries cleared. Opened locks stay open.';
    } else {
      r.msg = 'Nothing to cancel.';
    }
    r.sound = 'soft';
  },

  undo(s, a, r) {
    const { ui, core } = s;
    const lists = { A: core.A === 'applied' ? ui.aKeys : [], B: core.B === 'applied' ? ui.bBearings : [], C: ui.pairs };
    const order = [ui.lastEntry, 'C', 'B', 'A'].filter(Boolean);
    const from = order.find((k) => lists[k].length > 0);
    if (!from) return refuse(r, 'Nothing to undo.', { inert: true });
    lists[from].pop();
    r.msg = 'Last entry undone.';
    r.sound = 'soft';
  },

  focus(s, a) {
    s.ui.focus = a.id;
    return 'silent';
  },

  hint(s, a, r) {
    if (!hintReady(s.core, s.ui)) return refuse(r, 'Hints wake up when the room stalls.', { inert: true });
    const h = nextHint(s.core, s.ui);
    s.ui.hint = h;
    r.msg = `Hint ${h.tier} of 3: ${h.text}`;
    r.sound = 'soft';
  },

  tick(s, a) {
    if (!s.core.ending) s.ui.idleMs = Math.min(MAX_IDLE_MS, s.ui.idleMs + a.ms);
    return 'silent';
  },
};

/** Apply one action. Returns { state, result }; the input state is never mutated. */
export function reduce(state, action) {
  if (action.t === 'replay') return { state: initialState(), result: { ok: true, kind: 'info', msg: 'The case resets. The pin is in again.', sound: 'knock' } };
  const s = structuredClone(state);
  const r = { ok: true, kind: 'info', msg: '', progress: false, fail: false, inert: false, cue: null, fx: null, sound: null };
  const fn = handlers[action.t];
  if (!fn) return { state, result: { ...r, ok: false, msg: `Unknown action ${action.t}` } };
  if (s.core.ending && !['focus', 'tick', 'cancel', 'undo', 'hint', 'inspect'].includes(action.t)) {
    refuse(r, s.core.ending === 'together' ? 'Escaped together. Replay to play again.' : 'Escaped alone. Replay to play again.', { inert: true });
  } else if (fn(s, action, r) === 'silent') {
    return { state: s, result: null };
  }
  if (r.progress) {
    s.ui.fails = 0;
    s.ui.idleMs = 0;
    s.ui.hint = { step: null, tier: 0, text: '' };
  } else if (r.fail) {
    s.ui.fails += 1;
  }
  s.ui.msg = r.msg;
  s.ui.kind = r.kind;
  s.ui.cue = r.cue;
  r.ok = r.kind !== 'warn';
  return { state: s, result: r };
}
