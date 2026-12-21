import test from 'node:test';
import assert from 'node:assert/strict';
import { explore, derivedBearings, derivedCode, derivedPairs, fullRoute, play, run } from './support.mjs';
import { BEARING_CODE, BOLT_CODE, KEYPAD_CODE, GOLD, SILVER } from '../game/src/locks.js';
import { initialState, openCount, stateKey } from '../game/src/progress.js';
import { itemStatuses } from '../game/src/inventory.js';

test('derived deductions match the codes the locks accept', () => {
  assert.deepEqual(derivedCode, [2, 3, 4]);
  assert.deepEqual(KEYPAD_CODE, derivedCode);
  assert.deepEqual(BEARING_CODE, derivedBearings);
  assert.deepEqual(derivedBearings, [1, 6, 3], 'NE, W, SE');
  assert.deepEqual(BOLT_CODE, derivedPairs);
  assert.deepEqual(derivedPairs, [{ shape: 'diamond', digit: 9 }, { shape: 'moon', digit: 4 }, { shape: 'drop', digit: 3 }]);
});

test('every wing patch has the marks the clues promise', () => {
  assert.deepEqual(GOLD, { moon: [1, 4, 8, 9], drop: [3, 8], diamond: [2, 6, 9] });
  assert.deepEqual(SILVER, { moon: [6, 5, 4], drop: [1, 5, 9], diamond: [7, 5, 3] });
});

test('BFS from reset finds exactly 28 states and 41 forward edges', () => {
  const { seen, edges } = explore();
  assert.equal(seen.size, 28);
  assert.equal(edges.length, 41);
  const keys = [...seen.keys()];
  assert.equal(new Set(keys).size, 28);
  const both = keys.filter((k) => k.startsWith('open|open|') && k.endsWith('|flat|closed|none'));
  assert.equal(both.length, 8, 'both open plus the 8 mount subsets');
  assert.equal(keys.filter((k) => k.split('|')[0] !== 'open' || k.split('|')[1] !== 'open').length, 15, 'branch pairs other than both open');
  assert.equal(keys.filter((k) => k.endsWith('|folded|closed|none')).length, 1);
  assert.equal(keys.filter((k) => k.endsWith('|folded|open|none')).length, 1);
  assert.equal(keys.filter((k) => k.endsWith('|folded|rescued|none')).length, 1);
  assert.equal(keys.filter((k) => k.endsWith('|none') === false).length, 2, 'two endings');
});

test('reverse flood from both wins covers every state without a reset', () => {
  const { seen, edges } = explore();
  const wins = [...seen.keys()].filter((k) => !k.endsWith('|none'));
  assert.equal(wins.length, 2);
  const reached = new Set(wins);
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of edges) if (reached.has(e.to) && !reached.has(e.from)) { reached.add(e.from); grew = true; }
  }
  assert.equal(reached.size, 28);
});

test('the full witness route reaches the pinned ending and the rescue ending', () => {
  const alone = run(play(fullRoute), [{ t: 'leave' }]).state;
  assert.equal(alone.core.ending, 'alone');
  const together = play([...fullRoute, { t: 'select', item: 'forceps' }, { t: 'use', target: 'pin' }, { t: 'leave' }]);
  assert.equal(together.core.ending, 'together');
  assert.equal(openCount(together.core), 3);
  assert.deepEqual(itemStatuses(together.core), ['used', 'used', 'mounted', 'mounted', 'mounted', 'used']);
});

test('replay from either ending returns the first state', () => {
  const start = stateKey(initialState().core);
  for (const tail of [[{ t: 'leave' }], [{ t: 'select', item: 'forceps' }, { t: 'use', target: 'pin' }, { t: 'leave' }]]) {
    const ended = play([...fullRoute, ...tail]);
    assert.ok(ended.core.ending);
    const back = run(ended, [{ t: 'replay' }]).state;
    assert.equal(stateKey(back.core), start);
    assert.deepEqual(back, initialState());
    assert.equal(openCount(play([...fullRoute, ...tail, { t: 'replay' }, ...fullRoute]).core), 3, 'replay, then the route opens all three locks again');
  }
});
