import test from 'node:test';
import assert from 'node:assert/strict';
import { W, derivedCode, derivedPairs, fullRoute, mountAll, play, prepAB, run } from './support.mjs';
import { ITEM_ORDER, itemStatus } from '../game/src/inventory.js';
import { TARGETS, center } from '../game/src/layout.js';
import { activate, fitCanvas, hitTest, keyAction, toLogical } from '../game/src/controls.js';
import { initialState, openCount, reduce, stateKey } from '../game/src/progress.js';

const sameCore = (a, b) => assert.deepEqual(a.core, b.core);
const finish = (s) => run(s, [{ t: 'select', item: 'forceps' }, { t: 'use', target: 'pin' }, { t: 'leave' }]).state;

test('B first, then A, reaches the same room as A first', () => {
  const ab = play(prepAB);
  const ba = play([...W.takeB, ...W.applyB, ...W.solveB, ...W.takeA, ...W.applyA, ...W.solveA]);
  assert.equal(stateKey(ab.core), stateKey(ba.core));
  assert.equal(finish(play([...[...W.takeB, ...W.applyB, ...W.solveB, ...W.takeA, ...W.applyA, ...W.solveA], ...mountAll, ...W.fold, ...W.submit])).core.ending, 'together');
});

test('interleaved branches: every step order between A and B works', () => {
  const a = [W.takeA, W.applyA, W.solveA];
  const b = [W.takeB, W.applyB, W.solveB];
  const orders = ['AABBAB', 'ABABAB', 'BABABA', 'BBAAAB', 'ABBAAB'];
  for (const order of orders) {
    const idx = { A: 0, B: 0 };
    const actions = [...order].flatMap((k) => (k === 'A' ? a : b)[idx[k]++] ?? []);
    const s = play(actions);
    assert.equal(openCount(s.core), 2, order);
  }
});

test('all six mount orders fold, submit and escape', () => {
  const parts = ['L', 'bulb', 'R'];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) {
    const actions = [...prepAB, ...p.flatMap((i) => W.mount[parts[i]]), ...W.fold, ...W.submit];
    const s = finish(play(actions));
    assert.equal(s.core.ending, 'together', p.join(''));
  }
});

test('a wrong item on any object target is refused, keeps the item, and changes no committed state', () => {
  const rooms = [
    play([...W.takeA, ...W.takeB]), // brush and key in hand
    play(prepAB), // glasses, bulb, forceps in hand
    play([...prepAB, ...W.mount.L]),
  ];
  const objects = TARGETS.filter((t) => t.kind === 'object').map((t) => (t.id === 'pullpin' ? 'pin' : t.id));
  const right = { brush: 'wingL', key: 'spindle', glassL: 'socketL', bulb: 'socketBulb', glassR: 'socketR', forceps: 'pin' };
  let refused = 0;
  for (const room of rooms) {
    for (const item of ITEM_ORDER.filter((id) => itemStatus(room.core, id) === 'held')) {
      for (const target of new Set(objects)) {
        if (target === right[item]) continue;
        const armed = run(room, [{ t: 'select', item }]).state;
        const out = reduce(armed, { t: 'use', target });
        sameCore(out.state, room);
        assert.equal(out.state.ui.selected, item, `${item} on ${target} keeps the item`);
        assert.equal(out.result.kind, 'warn');
        assert.ok(out.result.msg.length > 8);
        refused++;
      }
    }
  }
  assert.ok(refused > 80);
  const spindle = run(play([...W.takeA, ...W.takeB]), [{ t: 'select', item: 'brush' }, { t: 'use', target: 'spindle' }]).results[1];
  assert.equal(spindle.msg, "Square spindle. Brush won't turn it.");
});

test('early bolt, short entries and bad stamps leave committed progress alone and recover', () => {
  const folded = play([...prepAB, ...mountAll, ...W.fold]);
  const early = run(play([...prepAB, ...mountAll]), [{ t: 'pull' }]);
  sameCore(early.state, play([...prepAB, ...mountAll]));
  assert.equal(early.state.ui.fails, 1);
  const short = run(folded, [{ t: 'pull' }]);
  assert.match(short.results[0].msg, /three stamped pairs/);
  const wrongDigit = run(folded, [{ t: 'shape', shape: 'diamond' }, { t: 'digit', n: 5 }, { t: 'shape', shape: 'moon' }, { t: 'digit', n: 4 }, { t: 'shape', shape: 'drop' }, { t: 'digit', n: 3 }, { t: 'pull' }]);
  assert.match(wrongDigit.results.at(-1).msg, /missed its overlap/);
  assert.equal(wrongDigit.state.core.c, 'closed');
  assert.deepEqual(wrongDigit.state.ui.pairs, [], 'a failed submission clears the stamps');
  const [d, m, p] = derivedPairs;
  const wrongOrder = run(folded, [m, d, p].flatMap((x) => [{ t: 'shape', shape: x.shape }, { t: 'digit', n: x.digit }]).concat({ t: 'pull' }));
  assert.match(wrongOrder.results.at(-1).msg, /wrong order/);
  assert.equal(wrongOrder.state.core.c, 'closed');
  const recovered = run(wrongOrder.state, W.submit).state;
  assert.equal(recovered.core.c, 'open');
  // box: wrong bearings never latch; right prefix survives
  const boxed = play([...W.takeB, ...W.applyB]);
  const bad = run(boxed, [{ t: 'dial', i: 4 }, { t: 'stamp' }]);
  assert.deepEqual(bad.state.ui.bBearings, []);
  assert.equal(bad.state.core.B, 'applied');
  const partial = run(boxed, W.solveB.slice(0, 2).concat([{ t: 'dial', i: 4 }, { t: 'stamp' }]));
  assert.equal(partial.state.ui.bBearings.length, 1, 'good prefix preserved');
});

test('bad digits keep the good prefix; cancel and undo never touch opened locks', () => {
  const dusted = play([...W.takeA, ...W.applyA]);
  const s = run(dusted, [{ t: 'digit', n: derivedCode[0] }, { t: 'digit', n: 9 }]);
  assert.deepEqual(s.state.ui.aKeys, [derivedCode[0]]);
  assert.match(s.results[1].msg, /Not the Diamond count/);
  const stiff = run(play([...W.takeA]), [{ t: 'digit', n: 2 }]);
  assert.deepEqual(stiff.state.ui.aKeys, [], 'keys are stiff until the wing is swept');
  // Escape clears the selection first, then pending entries
  const mid = run(s.state, [{ t: 'take', item: 'key' }, { t: 'select', item: 'key' }]).state;
  const one = run(mid, [{ t: 'cancel' }]).state;
  assert.equal(one.ui.selected, null);
  assert.deepEqual(one.ui.aKeys, [derivedCode[0]]);
  const two = run(one, [{ t: 'cancel' }]).state;
  assert.deepEqual(two.ui.aKeys, []);
  sameCore(two, mid);
  const undone = run(s.state, [{ t: 'undo' }]).state;
  assert.deepEqual(undone.ui.aKeys, []);
  const open = play([...prepAB]);
  sameCore(run(open, [{ t: 'cancel' }, { t: 'cancel' }, { t: 'undo' }]).state, open);
  const finished = run(two, W.solveA).state;
  assert.equal(finished.core.A, 'open');
});

test('duplicate pickups, solved revisits and repeated clicks are inert and explain themselves', () => {
  let s = play(W.takeA);
  const again = run(s, [{ t: 'take', item: 'brush' }, { t: 'take', item: 'brush' }]);
  sameCore(again.state, s);
  assert.match(again.results[0].msg, /already in your kit/);
  const clicks = Array.from({ length: 6 }, () => activate('brush', s)).flat();
  assert.ok(clicks.every((a) => a.t === 'inspect' || a.t === 'take'));
  s = play(prepAB);
  const revisit = run(s, [{ t: 'select', item: 'brush' }, { t: 'select', item: 'key' }, { t: 'digit', n: 2 }, { t: 'stamp' }, { t: 'inspect', id: 'wingL' }, { t: 'inspect', id: 'strip' }]);
  sameCore(revisit.state, s);
  assert.match(revisit.results[0].msg, /used and ticked/);
  assert.match(revisit.results[4].msg, /Count them/, 'clues stay available');
  const full = play(fullRoute);
  assert.equal(full.core.c, 'open');
  sameCore(run(full, [{ t: 'pull' }, { t: 'fold' }, { t: 'pull' }]).state, full);
});

test('keys: digits, arrows, Backspace, Escape; repeat handling lives in boot', () => {
  const s = initialState();
  assert.deepEqual(keyAction('4', s), [{ t: 'digit', n: 4 }]);
  assert.deepEqual(keyAction('ArrowRight', s), [{ t: 'rotate', d: 1 }]);
  assert.deepEqual(keyAction('ArrowLeft', s), [{ t: 'rotate', d: -1 }]);
  assert.deepEqual(keyAction('Backspace', s), [{ t: 'undo' }]);
  assert.deepEqual(keyAction('Escape', s), [{ t: 'cancel' }]);
  assert.deepEqual(keyAction('x', s), []);
  const turned = run(play([...W.takeB, ...W.applyB]), Array.from({ length: 9 }, () => ({ t: 'rotate', d: 1 }))).state;
  assert.equal(turned.ui.dial, 1, 'nine detents wrap around eight headings');
});

test('resize: pointer positions map through the canvas bounds at any window size', () => {
  const brush = TARGETS.find((t) => t.id === 'brush');
  const s = initialState();
  for (const [w, h] of [[1280, 720], [800, 600], [1920, 1080], [500, 900], [1024, 400]]) {
    const fit = fitCanvas(w, h);
    assert.ok(fit.width <= w && fit.height <= h);
    assert.ok(Math.abs(fit.width / fit.height - 16 / 9) < 0.02);
    const bounds = { left: (w - fit.width) / 2, top: (h - fit.height) / 2, width: fit.width, height: fit.height };
    const c = center(brush.rect);
    const p = toLogical(bounds.left + (c.x / 1280) * bounds.width, bounds.top + (c.y / 720) * bounds.height, bounds);
    assert.ok(Math.abs(p.x - c.x) < 1 && Math.abs(p.y - c.y) < 1);
    assert.equal(hitTest(p.x, p.y, s)?.id, 'brush', `${w}x${h}`);
  }
});

test('both escapes finish from a fresh start after a replay', () => {
  const together = finish(play(fullRoute));
  assert.equal(together.core.ending, 'together');
  const again = run(together, [{ t: 'replay' }, ...fullRoute, { t: 'leave' }]).state;
  assert.equal(again.core.ending, 'alone');
  assert.equal(openCount(again.core), 3);
});
