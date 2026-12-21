import test from 'node:test';
import assert from 'node:assert/strict';
import { explore, fullRoute, play, prepAB, run, derivedBearings, derivedCode } from './support.mjs';
import { HINT_LINES, STALL_FAILS, STALL_MS, STEPS, availableSteps, hintReady, nextHint } from '../game/src/hints.js';
import { ITEM_ORDER, itemStatus } from '../game/src/inventory.js';
import { initialState, reduce } from '../game/src/progress.js';

const stalled = (state, patch = {}) => ({ ...state, ui: { ...state.ui, fails: STALL_FAILS, ...patch } });

test('three authored lines for each of the twelve steps', () => {
  assert.equal(STEPS.length, 12);
  const lines = STEPS.flatMap((s) => HINT_LINES[s]);
  assert.equal(lines.length, 36);
  assert.equal(new Set(lines).size, 36, 'every line is distinct');
  for (const l of lines) assert.ok(l.length > 10);
});

test('hints stay hidden until 45 active seconds or three failed attempts, exactly', () => {
  const s0 = initialState();
  assert.equal(hintReady(s0.core, s0.ui), false);
  let s = run(s0, [{ t: 'tick', ms: STALL_MS - 100 }]).state;
  assert.equal(hintReady(s.core, s.ui), false);
  s = run(s, [{ t: 'tick', ms: 100 }]).state;
  assert.equal(hintReady(s.core, s.ui), true);
  // three failed attempts: wrong item on a target, with the key and brush both in hand
  let f = play([{ t: 'take', item: 'brush' }, { t: 'take', item: 'key' }, { t: 'select', item: 'brush' }]);
  for (let i = 1; i <= 3; i++) {
    assert.equal(hintReady(f.core, f.ui), i > STALL_FAILS, `before attempt ${i}`);
    f = run(f, [{ t: 'use', target: 'spindle' }]).state;
  }
  assert.equal(f.ui.fails, 3);
  assert.equal(hintReady(f.core, f.ui), true);
  // a request before the room stalls reveals nothing
  const early = run(s0, [{ t: 'hint' }]);
  assert.equal(early.state.ui.hint.tier, 0);
  assert.equal(early.results[0].kind, 'warn');
});

test('progress resets the stall clock, the failure count and the hint tier', () => {
  let s = stalled(play([{ t: 'take', item: 'brush' }]), { idleMs: 50000 });
  s = run(s, [{ t: 'hint' }]).state;
  assert.equal(s.ui.hint.tier, 1);
  s = run(s, [{ t: 'select', item: 'brush' }, { t: 'use', target: 'wingL' }]).state;
  assert.deepEqual([s.ui.fails, s.ui.idleMs, s.ui.hint.tier], [0, 0, 0]);
  assert.equal(hintReady(s.core, s.ui), false);
});

test('every state, every tier: an actionable unfinished step, deepening, never a closed one', () => {
  const { seen } = explore();
  let checked = 0;
  for (const state of seen.values()) {
    const open = availableSteps(state.core);
    for (const selected of [null, ...ITEM_ORDER.filter((id) => itemStatus(state.core, id) === 'held')]) {
      const base = stalled(state, { selected });
      if (state.core.ending) {
        assert.equal(hintReady(base.core, base.ui), false, 'hidden at endings');
        assert.deepEqual(open, []);
        continue;
      }
      assert.equal(hintReady(base.core, base.ui), true);
      let cur = base;
      const tiers = [];
      for (let i = 0; i < 4; i++) {
        const out = reduce(cur, { t: 'hint' });
        cur = out.state;
        assert.ok(open.includes(cur.ui.hint.step), `${cur.ui.hint.step} is open in ${JSON.stringify(state.core)}`);
        assert.ok(cur.ui.hint.text.length > 10);
        tiers.push(cur.ui.hint.tier);
        checked++;
      }
      assert.deepEqual(tiers, [1, 2, 3, 3]);
    }
  }
  assert.ok(checked > 100);
});

test('partial entries and selections steer the third tier past accepted inputs', () => {
  const askThree = (state) => {
    let s = stalled(state);
    for (let i = 0; i < 3; i++) s = run(s, [{ t: 'hint' }]).state;
    return s.ui.hint;
  };
  // drawer: after "2", the next press is 3
  const a1 = askThree(play([{ t: 'take', item: 'brush' }, { t: 'select', item: 'brush' }, { t: 'use', target: 'wingL' }, { t: 'digit', n: derivedCode[0] }]));
  assert.equal(a1.step, 'A.solve');
  assert.match(a1.text, new RegExp(`Press ${derivedCode[1]}`));
  // box: after NE is latched, the next stamp is W
  const prep = [{ t: 'take', item: 'key' }, { t: 'select', item: 'key' }, { t: 'use', target: 'spindle' }, { t: 'dial', i: derivedBearings[0] }, { t: 'stamp' }];
  const b1 = askThree(play(prep));
  assert.equal(b1.step, 'B.solve');
  assert.match(b1.text, /Stamp W/);
  // brush selected beats the first available step
  const both = play([{ t: 'take', item: 'brush' }, { t: 'take', item: 'key' }, { t: 'select', item: 'key' }]);
  assert.equal(askThree(both).step, 'B.apply');
  const both2 = play([{ t: 'take', item: 'brush' }, { t: 'take', item: 'key' }, { t: 'select', item: 'brush' }]);
  assert.equal(askThree(both2).step, 'A.apply');
});

test('hints retarget on a branch change and never point at a solved lock', () => {
  const s = play([{ t: 'take', item: 'brush' }, { t: 'take', item: 'key' }]);
  let h = stalled(s, { focus: 'wingL' });
  h = run(h, [{ t: 'hint' }, { t: 'hint' }]).state;
  assert.deepEqual([h.ui.hint.step, h.ui.hint.tier], ['A.apply', 2]);
  h = run(h, [{ t: 'focus', id: 'spindle' }, { t: 'hint' }]).state;
  assert.deepEqual([h.ui.hint.step, h.ui.hint.tier], ['B.apply', 1], 'new branch starts at tier 1');
  const done = stalled(play(prepAB));
  const step = run(done, [{ t: 'focus', id: 'spindle' }, { t: 'hint' }]).state.ui.hint.step;
  assert.ok(['mountL', 'mountBulb', 'mountR'].includes(step), `solved B is skipped, got ${step}`);
  const rescued = stalled(play([...fullRoute, { t: 'select', item: 'forceps' }, { t: 'use', target: 'pin' }]));
  const r3 = run(rescued, [{ t: 'hint' }, { t: 'hint' }, { t: 'hint' }]).state.ui.hint;
  assert.equal(r3.step, 'leave');
  assert.match(r3.text, /Leave together/);
});
