// locks.js: the wing markings are the single source of truth; every code below is derived from them.
// Positions use keypad numbering everywhere: 1 2 3 / 4 5 6 / 7 8 9.

export const SHAPES = ['moon', 'drop', 'diamond']; // wing order, top to bottom
export const SHAPE_LABEL = { moon: 'Moon', drop: 'Drop', diamond: 'Diamond' };
export const WINDOW_ORDER = ['drop', 'diamond', 'moon']; // drawer windows, left to right
export const FLIGHT_ORDER = ['diamond', 'moon', 'drop']; // strip, template and bolt order
export const BEARINGS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']; // dial index * 45 degrees, clockwise

// Left wing: solid gold spots per shape (positions are scattered, only the counts matter for the drawer).
export const GOLD = { moon: [1, 4, 8, 9], drop: [3, 8], diamond: [2, 6, 9] };
// Right wing: silver ring trails, listed from the smallest ring to the largest.
export const SILVER = { moon: [6, 5, 4], drop: [1, 5, 9], diamond: [7, 5, 3] };

export const colRow = (p) => [(p - 1) % 3, Math.floor((p - 1) / 3)];

/** Compass index (0 = N, clockwise) of the straight run from the first to the last position of a trail. */
export function bearingOf(trail) {
  const [c0, r0] = colRow(trail[0]);
  const [c1, r1] = colRow(trail[trail.length - 1]);
  const degrees = (Math.atan2(c1 - c0, -(r1 - r0)) * 180) / Math.PI;
  return (((Math.round(degrees / 45) % 8) + 8) % 8);
}

/** Position seen after the right glass is flipped inward on its hinge: columns mirror, rows stay. */
export function mirrorPos(p) {
  const [c, r] = colRow(p);
  return r * 3 + (2 - c) + 1;
}

/** Positions where a gold spot lies under a mirrored silver ring. Exactly one per shape by construction. */
export function overlapOf(shape) {
  const mirrored = SILVER[shape].map(mirrorPos);
  return GOLD[shape].filter((g) => mirrored.includes(g));
}

export const KEYPAD_CODE = WINDOW_ORDER.map((s) => GOLD[s].length); // drawer: solid spot count per window
export const BEARING_CODE = FLIGHT_ORDER.map((s) => bearingOf(SILVER[s])); // box: dial indexes in strip order
export const BOLT_CODE = FLIGHT_ORDER.map((s) => ({ shape: s, digit: overlapOf(s)[0] })); // door: pairs in flight order

/** The shape whose window and wing patch the next drawer press answers, while the drawer is awaiting digits. */
export const nextWindowShape = (core, ui) => (core.A === 'applied' ? WINDOW_ORDER[ui.aKeys.length] ?? null : null);

/** Drawer: does digit d continue the accepted prefix? */
export const checkDigit = (prefix, d) => prefix.length < KEYPAD_CODE.length && KEYPAD_CODE[prefix.length] === d;

/** Box: does dial index i continue the latched bearings? Also says whether it fits another shape's turn. */
export function checkBearing(latched, i) {
  if (latched.length >= BEARING_CODE.length) return { ok: false, other: false };
  if (BEARING_CODE[latched.length] === i) return { ok: true, other: false };
  return { ok: false, other: BEARING_CODE.includes(i) };
}

/** Door: judge three stamped pairs. Only a full submission is ever checked. */
export function judgeBolt(pairs) {
  if (pairs.length !== BOLT_CODE.length) return 'short';
  const exact = BOLT_CODE.every((b, i) => pairs[i].shape === b.shape && pairs[i].digit === b.digit);
  if (exact) return 'open';
  const mapped = pairs.every((p) => BOLT_CODE.find((b) => b.shape === p.shape).digit === p.digit);
  return mapped ? 'order' : 'overlap';
}
