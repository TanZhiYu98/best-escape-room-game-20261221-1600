// hints.js: picks the stalled step and authors three hint lines for each of the twelve steps.
import { BEARINGS, BEARING_CODE, BOLT_CODE, FLIGHT_ORDER, KEYPAD_CODE, SHAPE_LABEL, WINDOW_ORDER } from './locks.js';

export const STALL_MS = 45000;
export const STALL_FAILS = 3;

export const STEPS = ['A.take', 'A.apply', 'A.solve', 'B.take', 'B.apply', 'B.solve', 'mountL', 'mountBulb', 'mountR', 'fold', 'submit', 'leave'];

// Tier 1 draws attention, tier 2 names the relationship, tier 3 gives the concrete next action.
export const HINT_LINES = {
  'A.take': ['Two tools rest on the sill under the drawer and the box.', 'One has bristles. The left wing looks dusty.', 'Click the brush, then click it again to take it.'],
  'A.apply': ["The left wing's markings are under dust.", 'Your brush matches the bristle swipe in that dust.', 'Select the brush in your inventory, then click the left wing.'],
  'A.solve': ['Each drawer window shows a shape. The wing patches show the same shapes.', 'Count the solid gold spots in each patch. Positions do not matter yet.', 'Press 2, 3, 4: Drop, Diamond, Moon.'],
  'B.take': ['A second tool lies by the flight box.', 'Its head is square, like the spindle on the box.', 'Click the key, then click it again to take it.'],
  'B.apply': ['The box spindle is square and unwound.', 'A square-headed key turns it.', 'Select the key in your inventory, then click the spindle.'],
  'B.solve': ['Watch the silver trails on the right wing.', 'Follow small to large rings, in the strip order.', 'Stamp northeast for Diamond.'],
  mountL: ['The door sockets are no longer shuttered.', 'The gold-edged glass belongs on the gold side.', 'Select Glass L, then click the left socket.'],
  mountBulb: ['One socket on the door is round.', 'The bulb screws into the round socket and will light the glass.', 'Select the bulb, then click the middle socket.'],
  mountR: ['A silver-edged glass came out of the box.', 'It seats on the silver side, beside the hinge.', 'Select Glass R, then click the right socket.'],
  fold: ['Both glasses and the bulb sit in the door.', 'The hinge picture shows the right glass swinging onto the left.', 'Click the hinge to fold the right glass over the left.'],
  submit: ['The lit glass shows gold and silver marks together.', 'Where a gold spot meets a ring, that keypad number is the answer, in flight order.', 'Pick Diamond and press 9, Moon 4, Drop 3, then pull the bolt.'],
  leave: ['The door is ajar. The moth is still pinned to it.', 'The forceps from the box can grip a pin.', 'Select the forceps and click the pin, or just leave alone.'],
};

const RESCUED_LINES = ['The moth is loose and trembling.', 'Nothing holds either of you now.', 'Choose Leave together.'];

/** Steps that are actionable now and not finished. Closed-off and solved steps never appear. */
export function availableSteps(core) {
  if (core.ending) return [];
  const both = core.A === 'open' && core.B === 'open';
  const all = core.mount.L && core.mount.bulb && core.mount.R;
  const out = [];
  if (core.A === 'untouched') out.push('A.take');
  if (core.A === 'taken') out.push('A.apply');
  if (core.A === 'applied') out.push('A.solve');
  if (core.B === 'untouched') out.push('B.take');
  if (core.B === 'taken') out.push('B.apply');
  if (core.B === 'applied') out.push('B.solve');
  if (both && core.c === 'closed') {
    if (!core.mount.L) out.push('mountL');
    if (!core.mount.bulb) out.push('mountBulb');
    if (!core.mount.R) out.push('mountR');
    if (all && !core.folded) out.push('fold');
    if (core.folded) out.push('submit');
  }
  if (core.c !== 'closed') out.push('leave');
  return STEPS.filter((s) => out.includes(s));
}

const ITEM_STEP = { brush: 'A.apply', key: 'B.apply', glassL: 'mountL', bulb: 'mountBulb', glassR: 'mountR', forceps: 'leave' };

function stepForTarget(id, core) {
  if (!id) return null;
  if (id === 'brush' || id === 'wingL' || id === 'plaqueA' || id === 'drawer' || /^kp\d$/.test(id)) {
    return id === 'brush' ? 'A.take' : id === 'wingL' ? (core.A === 'taken' ? 'A.apply' : core.A === 'untouched' ? 'A.take' : 'A.solve') : 'A.solve';
  }
  if (id === 'key') return 'B.take';
  if (id === 'spindle') return core.B === 'untouched' ? 'B.take' : core.B === 'taken' ? 'B.apply' : 'B.solve';
  if (id === 'wingR' || id === 'strip' || id === 'legend' || id === 'stamp' || id === 'box' || /^dial\d$/.test(id)) return core.B === 'untouched' ? 'B.take' : core.B === 'taken' ? 'B.apply' : 'B.solve';
  if (id === 'socketL') return 'mountL';
  if (id === 'socketBulb') return 'mountBulb';
  if (id === 'socketR') return 'mountR';
  if (id === 'hinge') return 'fold';
  if (id === 'bolt' || id === 'etch' || id === 'template' || id.startsWith('shape')) return 'submit';
  if (id === 'pin' || id === 'pullpin' || id === 'leave' || id === 'moth') return 'leave';
  return null;
}

/** The focused or selected unfinished step if there is one, else the first available. */
export function chooseStep(core, ui) {
  const open = availableSteps(core);
  const wanted = [ui.selected ? ITEM_STEP[ui.selected] : null, stepForTarget(ui.focus, core)];
  for (const w of wanted) if (w && open.includes(w)) return w;
  return open[0] ?? null;
}

export const hintReady = (core, ui) => !core.ending && availableSteps(core).length > 0 && (ui.fails >= STALL_FAILS || ui.idleMs >= STALL_MS);

/** Tier-3 lines adapt to the player's selection and partial entries; tiers 1 and 2 stay as authored. */
export function hintLine(step, tier, core, ui) {
  const base = step === 'leave' && core.c === 'rescued' ? RESCUED_LINES : HINT_LINES[step];
  const line = base[tier - 1];
  if (tier < 3) return line;
  if (step === 'A.apply' && ui.selected === 'brush') return 'The brush is selected. Click the dusty left wing.';
  if (step === 'B.apply' && ui.selected === 'key') return 'The key is selected. Click the square spindle.';
  if (step === 'A.solve' && ui.aKeys.length > 0) {
    const i = ui.aKeys.length;
    return `Next window: ${SHAPE_LABEL[WINDOW_ORDER[i]]}. Press ${KEYPAD_CODE[i]}.`;
  }
  if (step === 'B.solve' && ui.bBearings.length > 0) {
    const i = ui.bBearings.length;
    return `Next on the strip: ${SHAPE_LABEL[FLIGHT_ORDER[i]]}. Stamp ${BEARINGS[BEARING_CODE[i]]}.`;
  }
  if (step === 'B.solve') return `Stamp ${BEARINGS[BEARING_CODE[0]]} for ${SHAPE_LABEL[FLIGHT_ORDER[0]]}.`;
  if (step === 'submit' && ui.pairs.length > 0) {
    const bad = ui.pairs.findIndex((p, i) => !BOLT_CODE[i] || p.shape !== BOLT_CODE[i].shape || p.digit !== BOLT_CODE[i].digit);
    if (bad >= 0) {
      const want = BOLT_CODE[bad];
      return `Stamp ${bad + 1} will not open it. Undo ${ui.pairs.length - bad} (Backspace), then ${SHAPE_LABEL[want.shape]} ${want.digit}.`;
    }
    const next = BOLT_CODE[ui.pairs.length];
    return next ? `Next in flight order: ${SHAPE_LABEL[next.shape]}, then ${next.digit}.` : 'Three pairs are stamped. Pull the bolt.';
  }
  if (step === 'submit') return `Pick ${SHAPE_LABEL[BOLT_CODE[0].shape]} and press ${BOLT_CODE[0].digit}, then ${SHAPE_LABEL[BOLT_CODE[1].shape]} ${BOLT_CODE[1].digit}, ${SHAPE_LABEL[BOLT_CODE[2].shape]} ${BOLT_CODE[2].digit}, then pull the bolt.`;
  if (step === 'leave' && core.c === 'open' && ui.selected === 'forceps') return 'The forceps are selected. Click the pin.';
  return line;
}

/** The next hint to show: retargets (tier 1) when the step changed, otherwise deepens up to tier 3. */
export function nextHint(core, ui) {
  const step = chooseStep(core, ui);
  if (!step) return null;
  const tier = ui.hint.step === step ? Math.min(3, ui.hint.tier + 1) : 1;
  return { step, tier, text: hintLine(step, tier, core, ui) };
}
