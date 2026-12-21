// motion.js: deterministic, fixed-step tweens and short effects. Nothing here waits on animation to accept input.
import { viewMode } from './progress.js';

const DURATION = { dust: 320, drawer: 260, lid: 260, strip: 340, shutters: 260, bolt: 260, fold: 240, light: 300, lightbox: 280, door: 420, end: 700, wind: 420 };
const DIAL_MS = 180; // one 45 degree detent

export function createView() {
  return {
    clock: 0,
    tw: { dust: 1, drawer: 0, lid: 0, strip: 0, shutters: 0, bolt: 0, fold: 0, light: 0, lightbox: 0, door: 0, end: 0, wind: 0, dialAngle: 0 },
    fx: [],
    hover: null,
    kbFocus: false,
    focusId: null, // the button that actually holds keyboard focus, whatever its target kind
    reduced: false,
    muted: false,
  };
}

/** Where each tween is heading, derived from committed progress and the view mode. */
export function goals(state) {
  const { core, ui } = state;
  return {
    dust: core.A === 'applied' || core.A === 'open' ? 0 : 1,
    drawer: core.A === 'open' ? 1 : 0,
    lid: core.B === 'open' ? 1 : 0,
    strip: core.B === 'applied' || core.B === 'open' ? 1 : 0,
    shutters: ((core.A === 'open' ? 1 : 0) + (core.B === 'open' ? 1 : 0)) / 2,
    bolt: core.c !== 'closed' ? 1 : 0,
    fold: core.folded ? 1 : 0,
    light: core.mount.bulb ? 1 : 0,
    lightbox: viewMode(core) === 'fold' ? 1 : 0,
    door: core.c !== 'closed' ? 1 : 0,
    end: core.ending ? 1 : 0,
    wind: core.B === 'applied' || core.B === 'open' ? 1 : 0,
    dialAngle: (ui.dial * Math.PI) / 4,
  };
}

const wrapAngle = (a) => {
  let d = a % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export function stepView(view, state, ms) {
  view.clock += ms;
  const goal = goals(state);
  for (const key of Object.keys(DURATION)) {
    const step = view.reduced ? 1 : ms / DURATION[key];
    const diff = goal[key] - view.tw[key];
    view.tw[key] += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
  }
  const d = wrapAngle(goal.dialAngle - view.tw.dialAngle);
  const maxStep = view.reduced ? Math.PI : ((Math.PI / 4) * ms) / DIAL_MS;
  view.tw.dialAngle += Math.abs(d) <= maxStep ? d : Math.sign(d) * maxStep;
  for (const f of view.fx) f.t += ms;
  view.fx = view.fx.filter((f) => f.t < f.dur);
}

/** Snap every tween to its goal, as after a replayed checkpoint. */
export function settle(view, state) {
  const goal = goals(state);
  for (const key of Object.keys(DURATION)) view.tw[key] = goal[key];
  view.tw.dialAngle = goal.dialAngle;
  view.fx = [];
}

const FX_MS = { fly: 240, cue: 1400, flash: 360, press: 150 };

export function addFx(view, fx) {
  if (view.reduced && fx.type === 'fly') return;
  view.fx.push({ t: 0, dur: FX_MS[fx.type] ?? 300, ...fx });
}

/** Fraction of an effect still to run (1 just started, 0 finished or absent). */
export function fxLeft(view, type, id) {
  const f = view.fx.find((e) => e.type === type && (id === undefined || e.id === id || e.item === id));
  return f ? 1 - f.t / f.dur : 0;
}
