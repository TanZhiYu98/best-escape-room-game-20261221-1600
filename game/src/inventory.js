// inventory.js: the six items, how their status derives from progress, and which item works on which target.

export const ITEM_ORDER = ['brush', 'key', 'glassL', 'bulb', 'glassR', 'forceps'];

export const ITEMS = {
  brush: { slot: 0, label: 'Brush', name: 'boar-bristle brush', take: 'Brush taken. Its bristles match the swipe in the dust.' },
  key: { slot: 1, label: 'Key', name: 'square-headed key', take: 'Key taken. Its square head matches the spindle on the box.' },
  glassL: { slot: 2, label: 'Glass L', name: 'gold-edged glass', take: '' },
  bulb: { slot: 3, label: 'Bulb', name: 'screw bulb', take: '' },
  glassR: { slot: 4, label: 'Glass R', name: 'silver-edged glass', take: '' },
  forceps: { slot: 5, label: 'Forceps', name: 'steel forceps', take: '' },
};

/** room (lying on the sill), hidden (not found yet), held, used (spent, ticked) or mounted (seated in the door). */
export function itemStatus(core, id) {
  switch (id) {
    case 'brush': return core.A === 'untouched' ? 'room' : core.A === 'taken' ? 'held' : 'used';
    case 'key': return core.B === 'untouched' ? 'room' : core.B === 'taken' ? 'held' : 'used';
    case 'glassL': return core.A !== 'open' ? 'hidden' : core.mount.L ? 'mounted' : 'held';
    case 'bulb': return core.A !== 'open' ? 'hidden' : core.mount.bulb ? 'mounted' : 'held';
    case 'glassR': return core.B !== 'open' ? 'hidden' : core.mount.R ? 'mounted' : 'held';
    case 'forceps': return core.B !== 'open' ? 'hidden' : core.c === 'rescued' ? 'used' : 'held';
    default: return 'hidden';
  }
}

export const itemStatuses = (core) => ITEM_ORDER.map((id) => itemStatus(core, id));

// Item -> target -> effect. Anything else is a wrong fit and keeps the item in hand.
const EFFECT = {
  brush: { wingL: 'clean' },
  key: { spindle: 'wind' },
  glassL: { socketL: 'mountL' },
  bulb: { socketBulb: 'mountBulb' },
  glassR: { socketR: 'mountR' },
  forceps: { pin: 'pull' },
};

export const TARGET_NAME = {
  wingL: 'left wing', wingR: 'right wing', plaqueA: 'drawer plaque', drawer: 'drawer', box: 'flight box', spindle: 'spindle',
  legend: 'box legend', strip: 'flight strip', moth: 'moth', pin: 'pin', socketL: 'left socket', socketBulb: 'middle socket',
  socketR: 'right socket', etch: 'etching', template: 'template', brush: 'brush', key: 'key', bolt: 'bolt', hinge: 'hinge',
};

// Hand-written replies for fits the player is likely to try.
const WRONG = {
  'brush>spindle': "Square spindle. Brush won't turn it.",
  'key>wingL': 'Dust has no keyhole. The key stays in your hand.',
  'brush>socketL': 'A brush will not seat in a glass slot.',
  'glassL>socketR': 'Silver socket, gold-edged glass. It belongs on the left.',
  'glassR>socketL': 'Gold socket, silver-edged glass. It belongs on the right.',
  'bulb>socketL': 'Round screw thread. The bulb belongs in the middle socket.',
  'bulb>socketR': 'Round screw thread. The bulb belongs in the middle socket.',
  'glassL>socketBulb': 'The middle socket is round. A flat glass will not seat.',
  'glassR>socketBulb': 'The middle socket is round. A flat glass will not seat.',
  'brush>pin': 'Bristles cannot grip a pin.',
  'key>pin': 'A key cannot grip a pin.',
};

const CUE = { wingL: 'wingL', spindle: 'spindle', socketL: 'etch', socketBulb: 'etch', socketR: 'etch', pin: 'pin' };

function shuttersDown(core) {
  return core.A !== 'open' || core.B !== 'open';
}

/**
 * Resolve the selected item on a target. Returns { ok: true, effect } or a refusal:
 * { ok: false, fail: true } counts as a failed attempt, { inert: true } only explains.
 */
export function resolveUse(item, target, core) {
  if (!item) return { ok: false, inert: true, msg: 'Select an item in your inventory first.' };
  const effect = EFFECT[item]?.[target];
  if (!effect) {
    const name = TARGET_NAME[target] ?? 'that';
    const msg = WRONG[`${item}>${target}`] ?? `${ITEMS[item].label} does nothing on the ${name}.`;
    return { ok: false, fail: true, msg, cue: CUE[target] ?? target };
  }
  if ((effect === 'mountL' || effect === 'mountBulb' || effect === 'mountR') && shuttersDown(core)) {
    return { ok: false, inert: true, msg: 'The shutters are still down. Both rods, drawer and box, must pull them up.', cue: 'etch' };
  }
  if (effect === 'pull' && core.c !== 'open') {
    return { ok: false, inert: true, msg: 'The pin is out of reach while the bolt holds the door.', cue: 'bolt' };
  }
  return { ok: true, effect };
}
