// Regression tests for the correction pass: painted targets, final-lock stall and hints, template picking, cover pairing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { W, derivedPairs, mountAll, play, prepAB, run } from './support.mjs';
import { activate, hitTest } from '../game/src/controls.js';
import { LIGHT_COLUMN_H, LIGHT_PATCH, LIGHT_X, LIGHT_Y, LIGHT_SLOT_GAP } from '../game/src/layout.js';
import { KEYPAD_CODE, nextWindowShape } from '../game/src/locks.js';
import { STALL_FAILS, hintReady } from '../game/src/hints.js';
import { initialState, reduce } from '../game/src/progress.js';

const folded = () => play([...prepAB, ...mountAll, ...W.fold]);
const stamp = (shape, digit) => [{ t: 'shape', shape }, { t: 'digit', n: digit }];
const hintAt = (state, asks) => run({ ...state, ui: { ...state.ui, fails: STALL_FAILS } }, Array(asks).fill({ t: 'hint' })).state.ui.hint;

test('painted Take tags take the item they are painted on', () => {
  for (const [id, at, item, tag] of [['brush', [132, 553], 'brush', 'takeBrush'], ['key', [1148, 553], 'key', 'takeKey']]) {
    const plain = initialState();
    assert.notEqual(hitTest(...at, plain)?.id, tag, 'no tag is painted before inspecting');
    const inspected = run(plain, [{ t: 'inspect', id }]).state;
    assert.equal(hitTest(...at, inspected)?.id, tag, `${id} tag`);
    const actions = activate(tag, inspected);
    assert.deepEqual(actions, [{ t: 'take', item }]);
    const taken = run(inspected, actions).state;
    assert.equal(taken.core[item === 'brush' ? 'A' : 'B'], 'taken');
    assert.notEqual(hitTest(...at, taken)?.id, tag, 'the tag is gone once the item is taken');
  }
});

test('the glowing pinhead is part of the pin', () => {
  const room = play([...prepAB]);
  assert.equal(hitTest(662, 262, room)?.id, 'pin');
  const armed = run(play([...prepAB, ...mountAll, ...W.fold, ...W.submit]), [{ t: 'select', item: 'forceps' }]).state;
  assert.equal(armed.core.c, 'open');
  assert.equal(hitTest(662, 262, armed)?.id, 'pin');
  const actions = activate('pin', armed);
  assert.deepEqual(actions, [{ t: 'use', target: 'pin' }]);
  assert.equal(run(armed, actions).state.core.c, 'rescued', 'forceps on the pinhead pull the pin');
  const wrong = run(play([...W.takeA, ...W.takeB, { t: 'select', item: 'key' }]), [{ t: 'use', target: 'pin' }]);
  assert.match(wrong.results[0].msg, /does nothing|cannot grip/);
});

test('provisional stamps keep failed attempts; wrong submissions accumulate to a hint', () => {
  let s = run(folded(), [{ t: 'pull' }]).state; // a pull with nothing stamped is inert, not a failure
  assert.equal(s.ui.fails, 0);
  s = { ...folded(), ui: { ...folded().ui, fails: 2 } };
  s = run(s, stamp('moon', 4)).state;
  assert.equal(s.ui.fails, 2, 'a provisional stamp does not reset the counter');
  const [d, m, p] = derivedPairs;
  const wrongOrder = [m, d, p].flatMap((x) => stamp(x.shape, x.digit)).concat({ t: 'pull' });
  let f = folded();
  for (let round = 1; round <= STALL_FAILS; round++) {
    assert.equal(hintReady(f.core, f.ui), false, `before round ${round}`);
    f = run(f, wrongOrder).state;
    assert.equal(f.ui.fails, round);
  }
  assert.equal(hintReady(f.core, f.ui), true);
  const done = run(f, W.submit).state;
  assert.deepEqual([done.core.c, done.ui.fails], ['open', 0], 'real progress still resets');
});

test('tier three never recommends a stamp that the bolt will reject', () => {
  const [d, m] = derivedPairs;
  const bad = hintAt(run(folded(), stamp('moon', 4)).state, 3);
  assert.equal(bad.step, 'submit');
  assert.match(bad.text, /Undo 1/);
  assert.match(bad.text, /Diamond 9/);
  assert.doesNotMatch(bad.text, /Next in flight order/);
  const wrongDigit = hintAt(run(folded(), [...stamp(d.shape, d.digit), ...stamp(m.shape, 5)]).state, 3);
  assert.match(wrongDigit.text, /Stamp 2 will not open it\. Undo 1.*Moon 4/);
  const good = hintAt(run(folded(), stamp(d.shape, d.digit)).state, 3);
  assert.match(good.text, /Next in flight order: Moon, then 4/);
});

test('the answer window picks its shape along with the patch above it', () => {
  const s = folded();
  const slotY = LIGHT_Y + LIGHT_PATCH + LIGHT_SLOT_GAP;
  assert.equal(LIGHT_COLUMN_H, slotY + 70 - LIGHT_Y);
  assert.equal(hitTest(876, 381, s)?.id, 'shapeDrop');
  assert.deepEqual(activate('shapeDrop', s), [{ t: 'shape', shape: 'drop' }]);
  for (const [id, shape] of [['shapeDiamond', 'diamond'], ['shapeMoon', 'moon'], ['shapeDrop', 'drop']]) {
    for (const y of [LIGHT_Y + 20, slotY + 10, slotY + 60]) {
      assert.equal(hitTest(LIGHT_X[shape] + 86, y, s)?.id, id, `${shape} at y ${y}`);
    }
  }
  assert.equal(hitTest(LIGHT_X.moon + 86, LIGHT_Y + LIGHT_COLUMN_H + 8, s)?.id, 'template', 'below the column is the template again');
});

test('the cover pairs the awaiting window with its wing patch and asks for the right count', () => {
  const base = play([...W.takeA, ...W.applyA]);
  assert.equal(nextWindowShape(base.core, base.ui), 'drop');
  const cover = run(base, [{ t: 'digit', n: 2 }, { t: 'digit', n: 3 }]).state;
  assert.equal(nextWindowShape(cover.core, cover.ui), 'moon');
  assert.equal(KEYPAD_CODE[cover.ui.aKeys.length], 4, 'the Moon window wants the Moon patch count');
  assert.equal(nextWindowShape(initialState().core, initialState().ui), null);
  assert.equal(nextWindowShape(reduce(cover, { t: 'digit', n: 4 }).state.core, cover.ui), null, 'nothing is paired once the drawer opens');
});
