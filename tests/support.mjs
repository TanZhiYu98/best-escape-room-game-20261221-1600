// Shared helpers: real-action witnesses and an independent derivation of every code from the displayed wing data.
import { initialState, reduce, stateKey } from '../game/src/progress.js';
import { GOLD, SILVER } from '../game/src/locks.js';

export function run(state, actions) {
  let s = state;
  const results = [];
  for (const a of actions) {
    const out = reduce(s, a);
    s = out.state;
    results.push(out.result);
  }
  return { state: s, results };
}

export const play = (actions) => run(initialState(), actions).state;

// ---- independent derivation (does not call locks.js helpers) ----
const WINDOWS = ['drop', 'diamond', 'moon']; // read off the drawer: silhouettes left to right
const STRIP = ['diamond', 'moon', 'drop']; // read off the unfurled strip
const DIR_NAMES = { '0,-1': 0, '1,-1': 1, '1,0': 2, '1,1': 3, '0,1': 4, '-1,1': 5, '-1,0': 6, '-1,-1': 7 };

export const derivedCode = WINDOWS.map((s) => GOLD[s].length);
export const derivedBearings = STRIP.map((s) => {
  const t = SILVER[s];
  const a = t[0] - 1;
  const b = t[t.length - 1] - 1;
  const dx = Math.sign((b % 3) - (a % 3));
  const dy = Math.sign(Math.floor(b / 3) - Math.floor(a / 3));
  return DIR_NAMES[`${dx},${dy}`];
});
export const derivedPairs = STRIP.map((s) => {
  const flipped = SILVER[s].map((p) => 3 * Math.floor((p - 1) / 3) + (3 - ((p - 1) % 3)));
  const hits = GOLD[s].filter((g) => flipped.includes(g));
  if (hits.length !== 1) throw new Error(`overlap for ${s} is not unique`);
  return { shape: s, digit: hits[0] };
});

// ---- witness building blocks, all real actions ----
export const W = {
  takeA: [{ t: 'inspect', id: 'brush' }, { t: 'take', item: 'brush' }],
  applyA: [{ t: 'select', item: 'brush' }, { t: 'use', target: 'wingL' }],
  solveA: derivedCode.map((n) => ({ t: 'digit', n })),
  takeB: [{ t: 'inspect', id: 'key' }, { t: 'take', item: 'key' }],
  applyB: [{ t: 'select', item: 'key' }, { t: 'use', target: 'spindle' }],
  solveB: derivedBearings.flatMap((i) => [{ t: 'dial', i }, { t: 'stamp' }]),
  mount: {
    L: [{ t: 'select', item: 'glassL' }, { t: 'use', target: 'socketL' }],
    bulb: [{ t: 'select', item: 'bulb' }, { t: 'use', target: 'socketBulb' }],
    R: [{ t: 'select', item: 'glassR' }, { t: 'use', target: 'socketR' }],
  },
  fold: [{ t: 'fold' }],
  submit: [...derivedPairs.flatMap((p) => [{ t: 'shape', shape: p.shape }, { t: 'digit', n: p.digit }]), { t: 'pull' }],
  rescue: [{ t: 'select', item: 'forceps' }, { t: 'use', target: 'pin' }],
  leave: [{ t: 'leave' }],
};

export const prepAB = [...W.takeA, ...W.applyA, ...W.solveA, ...W.takeB, ...W.applyB, ...W.solveB];
export const mountAll = [...W.mount.L, ...W.mount.bulb, ...W.mount.R];
export const fullRoute = [...prepAB, ...mountAll, ...W.fold, ...W.submit];

/** The forward progress edges out of a committed state, each a real action sequence. */
export function moves(core) {
  const out = [];
  const stage = { untouched: 'take', taken: 'apply', applied: 'solve' };
  if (core.A !== 'open') out.push({ name: `A.${stage[core.A]}`, actions: W[`${stage[core.A]}A`] });
  if (core.B !== 'open') out.push({ name: `B.${stage[core.B]}`, actions: W[`${stage[core.B]}B`] });
  if (core.A === 'open' && core.B === 'open' && core.c === 'closed') {
    for (const k of ['L', 'bulb', 'R']) if (!core.mount[k]) out.push({ name: `mount.${k}`, actions: W.mount[k] });
    if (core.mount.L && core.mount.bulb && core.mount.R && !core.folded) out.push({ name: 'fold', actions: W.fold });
    if (core.folded) out.push({ name: 'submit', actions: W.submit });
  }
  if (core.c === 'open' && !core.ending) out.push({ name: 'rescue', actions: W.rescue });
  if (core.c !== 'closed' && !core.ending) out.push({ name: 'leave', actions: W.leave });
  return out;
}

/** Breadth-first search over committed states from reset. */
export function explore() {
  const start = initialState();
  const seen = new Map([[stateKey(start.core), start]]);
  const edges = [];
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (const m of moves(cur.core)) {
      const next = run(cur, m.actions).state;
      const from = stateKey(cur.core);
      const to = stateKey(next.core);
      edges.push({ from, to, name: m.name });
      if (!seen.has(to)) {
        seen.set(to, next);
        queue.push(next);
      }
    }
  }
  return { seen, edges };
}
