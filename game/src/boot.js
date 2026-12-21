// boot.js: wires the canvas, DOM mirror buttons, input events and the fixed-step loop; exposes the test hooks.
import { H, TARGETS, TARGET_BY_ID, W, center } from './layout.js';
import { initialState, reduce, viewMode } from './progress.js';
import { activate, describeTarget, fitCanvas, hitTest, keyAction, targetActive, toLogical } from './controls.js';
import { hintReady } from './hints.js';
import { ITEM_ORDER, itemStatus } from './inventory.js';
import { addFx, createView, settle, stepView } from './motion.js';
import { paintBackdrop, paintChrome } from './room.js';
import { paintLightbox, paintMoth } from './specimen.js';
import { paintMechanisms, paintPickups } from './mechanisms.js';
import { paintEnding } from './endings.js';
import { paintFeedback, slotCenter } from './feedback.js';
import { createSound } from './sound.js';
import { describeGame } from './textview.js';
import { replayShot } from './checkpoints.js';

const STEP_MS = 1000 / 60;
const IDLE_BATCH_MS = 100;

const canvas = document.getElementById('room');
const ctx = canvas.getContext('2d');
const live = document.getElementById('live');
const mirror = document.getElementById('mirror');
const sound = createSound();
const view = createView();
const game = { state: initialState(), view, paused: false, pausedForShot: false };
const buttons = new Map();
let idleBatch = 0;
let scale = 1;

view.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// ---- state changes ----

const SOURCES = { glassL: { x: 130, y: 534 }, bulb: { x: 130, y: 534 }, glassR: { x: 1150, y: 100 }, forceps: { x: 1150, y: 100 } };

function effects(before, after, action, result) {
  if (result.sound) sound.play(result.sound);
  const fx = result.fx;
  if (fx?.type === 'take') addFx(view, { type: 'fly', item: fx.item, from: center(TARGET_BY_ID[fx.item].rect), to: slotCenter(ITEM_ORDER.indexOf(fx.item)) });
  else if (fx?.type === 'shake') addFx(view, { type: 'flash', id: fx.id });
  else if (fx?.type === 'press') addFx(view, { type: 'press', id: fx.id });
  if (action.t === 'stamp' && result.ok) addFx(view, { type: 'press', id: 'stamp' });
  if (result.cue) addFx(view, { type: 'cue', id: result.cue });
  for (const id of ITEM_ORDER) {
    if (itemStatus(before.core, id) === 'hidden' && itemStatus(after.core, id) === 'held') addFx(view, { type: 'fly', item: id, from: SOURCES[id], to: slotCenter(ITEM_ORDER.indexOf(id)) });
  }
}

function dispatch(action) {
  if (action.t === 'sound') {
    view.muted = !view.muted;
    sound.setMuted(view.muted);
    game.state = { ...game.state, ui: { ...game.state.ui, msg: view.muted ? 'Sound off.' : 'Sound on.', kind: 'info' } };
    if (!view.muted) sound.play('tick');
  } else {
    const before = game.state;
    const { state, result } = reduce(before, action);
    game.state = state;
    if (result) effects(before, state, action, result);
  }
  syncMirror();
}

function reset() {
  game.state = initialState();
  settle(view, game.state);
  view.clock = 0;
  idleBatch = 0;
  syncMirror();
}

function stepSim(ms) {
  stepView(view, game.state, ms);
  idleBatch += ms;
  if (idleBatch >= IDLE_BATCH_MS) {
    const wasReady = hintReady(game.state.core, game.state.ui);
    game.state = reduce(game.state, { t: 'tick', ms: idleBatch }).state;
    idleBatch = 0;
    if (wasReady !== hintReady(game.state.core, game.state.ui)) syncMirror();
  }
}

function advanceTime(ms) {
  let left = ms;
  while (left > 0) {
    const d = Math.min(STEP_MS, left);
    stepSim(d);
    left -= d;
  }
  paint();
}

// ---- painting ----

function paint() {
  const { state } = game;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  paintBackdrop(ctx, view, state);
  paintMoth(ctx, view, state);
  paintLightbox(ctx, view, state);
  paintMechanisms(ctx, view, state);
  paintPickups(ctx, view, state);
  paintEnding(ctx, view, state);
  paintChrome(ctx, view, state);
  paintFeedback(ctx, view, state);
}

// ---- DOM mirror: real buttons for every target so Tab, Enter, Space and screen readers work ----

function buildMirror() {
  const ordered = [...TARGETS].sort((a, b) => (a.tab ?? 999) - (b.tab ?? 999));
  for (const t of ordered) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = t.id;
    b.tabIndex = t.tab == null ? -1 : 0;
    b.addEventListener('click', () => {
      resumeFromShot();
      for (const a of activate(t.id, game.state)) dispatch(a);
    });
    b.addEventListener('focus', () => {
      view.kbFocus = b.matches(':focus-visible');
      view.focusId = t.id;
      if (TARGET_BY_ID[t.id].kind !== 'control' || t.id.startsWith('shape') || t.id === 'stamp') dispatch({ t: 'focus', id: t.id });
    });
    b.addEventListener('blur', () => {
      view.kbFocus = false;
      if (view.focusId === t.id) view.focusId = null;
    });
    b.addEventListener('keydown', (e) => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); // ignore key repeat on activation
    });
    mirror.appendChild(b);
    buttons.set(t.id, b);
  }
}

function syncMirror() {
  const { state } = game;
  for (const t of TARGETS) {
    const b = buttons.get(t.id);
    const on = targetActive(t, state);
    b.hidden = !on;
    if (on) b.textContent = describeTarget(t, state);
  }
  live.textContent = state.ui.msg;
  canvas.setAttribute('aria-label', `The Last Pin escape room. ${viewMode(state.core)} view. ${state.ui.msg}`);
}

// ---- input ----

function resumeFromShot() {
  sound.unlock(); // every real input path passes through here
  if (game.pausedForShot) {
    game.pausedForShot = false;
    game.paused = false;
  }
}

function pointerPoint(e) {
  return toLogical(e.clientX, e.clientY, canvas.getBoundingClientRect());
}

canvas.addEventListener('pointermove', (e) => {
  const p = pointerPoint(e);
  const hit = hitTest(p.x, p.y, game.state);
  view.hover = hit?.id ?? null;
  view.pointer = p; // the selected item rides along with the pointer
  canvas.style.cursor = hit ? 'pointer' : 'default';
});
canvas.addEventListener('pointerleave', () => { view.hover = null; view.pointer = null; });
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  resumeFromShot();
  view.kbFocus = false;
  const p = pointerPoint(e);
  const hit = hitTest(p.x, p.y, game.state);
  if (!hit) return;
  e.preventDefault();
  sound.play('soft');
  for (const a of activate(hit.id, game.state)) dispatch(a);
});

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  resumeFromShot();
  if (e.key === 'Tab') view.kbFocus = true;
  if (e.repeat) {
    if (/^[1-9]$/.test(e.key) || e.key.startsWith('Arrow') || e.key === 'Backspace' || e.key === 'Escape') e.preventDefault();
    return; // key repeat never counts as a new entry
  }
  const actions = keyAction(e.key, game.state);
  if (e.key.toLowerCase() === 'h' && !hintReady(game.state.core, game.state.ui)) return;
  if (!actions.length) return;
  e.preventDefault();
  view.kbFocus = false;
  for (const a of actions) dispatch(a);
});

function resize() {
  const fit = fitCanvas(window.innerWidth, window.innerHeight);
  canvas.style.width = `${fit.width}px`;
  canvas.style.height = `${fit.height}px`;
  scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  paint();
}
window.addEventListener('resize', resize);

// ---- loop and hooks ----

let last = null;
let acc = 0;
function frame(ts) {
  if (last !== null && !game.paused && !document.hidden) {
    acc += Math.min(100, ts - last);
    while (acc >= STEP_MS) {
      stepSim(STEP_MS);
      acc -= STEP_MS;
    }
  }
  last = ts;
  paint();
  requestAnimationFrame(frame);
}

game.dispatch = dispatch;
game.advanceTime = advanceTime;
game.reset = reset;
game.settle = () => {
  advanceTime(1500);
  settle(view, game.state);
  paint();
};

window.advanceTime = advanceTime;
window.render_game_to_text = () => JSON.stringify(describeGame(game));

buildMirror();
syncMirror();
resize();

const shot = new URLSearchParams(location.search).get('shot');
if (shot && replayShot(shot, game)) {
  game.paused = true; // hold the captured frame until a real input arrives
  game.pausedForShot = true;
}
paint();
requestAnimationFrame(frame);
