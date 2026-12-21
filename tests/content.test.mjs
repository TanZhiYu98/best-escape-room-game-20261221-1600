import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { explore } from './support.mjs';
import { CLUES, inspectText, visibleClues } from '../game/src/clues.js';
import { ITEMS, ITEM_ORDER } from '../game/src/inventory.js';
import { H, TARGETS, W, center, inside } from '../game/src/layout.js';
import { activeTargets, hitTest } from '../game/src/controls.js';
import { GOLD, SILVER, mirrorPos, overlapOf } from '../game/src/locks.js';

const src = fileURLToPath(new URL('../game/src/', import.meta.url));
const files = readdirSync(src).filter((f) => f.endsWith('.js'));

test('twelve clues, six items, three locks worth of targets', () => {
  assert.equal(CLUES.length, 12);
  assert.equal(new Set(CLUES.map((c) => c.id)).size, 12);
  assert.equal(ITEM_ORDER.length, 6);
  assert.equal(Object.keys(ITEMS).length, 6);
  for (const c of CLUES) assert.ok(TARGETS.some((t) => t.id === c.target), `clue ${c.id} has a target`);
});

test('wing data: congruent patches, mirrored rings meet gold exactly once per shape', () => {
  for (const shape of Object.keys(GOLD)) {
    assert.equal(SILVER[shape].length, 3);
    assert.equal(overlapOf(shape).length, 1);
    assert.equal(new Set([...GOLD[shape], ...SILVER[shape]]).size > 3, true);
    for (const p of [...GOLD[shape], ...SILVER[shape]]) assert.ok(p >= 1 && p <= 9);
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(mirrorPos), [3, 2, 1, 6, 5, 4, 9, 8, 7]);
});

test('clues appear when their evidence does, and every state has readable ones', () => {
  const { seen } = explore();
  for (const state of seen.values()) {
    const ids = visibleClues(state.core).map((c) => c.id);
    for (const always of [4, 5, 6, 7, 8, 10, 11]) assert.ok(ids.includes(always));
    assert.equal(ids.includes(1), state.core.A === 'applied' || state.core.A === 'open');
    assert.equal(ids.includes(9), state.core.B === 'applied' || state.core.B === 'open');
    assert.equal(ids.includes(12), state.core.folded && state.core.c === 'closed');
    for (const t of activeTargets(state)) assert.ok(t.rect.x >= 0 && t.rect.y >= 0 && t.rect.x + t.rect.w <= W && t.rect.y + t.rect.h <= H, t.id);
  }
});

test('every object target answers an inspect, and its center hits an active target', () => {
  const { seen } = explore();
  for (const state of seen.values()) {
    for (const t of activeTargets(state)) {
      if (t.kind === 'object' && t.id !== 'pullpin') assert.ok(inspectText(t.id, state.core).length > 10, t.id);
      const c = center(t.rect);
      const hit = hitTest(c.x, c.y, state);
      assert.ok(hit && inside(hit.rect, c.x, c.y), `${t.id} center is hittable`);
    }
  }
});

test('the key controls win their own hit regions over the panels they sit on', () => {
  const { seen } = explore();
  const room = [...seen.values()][0];
  for (const id of ['brush', 'key', 'kp1', 'kp5', 'kp9', 'stamp', 'dial3', 'socketL', 'socketBulb', 'socketR', 'bolt', 'hinge', 'wingL', 'wingR', 'pin', 'slot0', 'slot5', 'undo', 'cancel', 'sound']) {
    const t = TARGETS.find((x) => x.id === id);
    const c = center(t.rect);
    assert.equal(hitTest(c.x, c.y, room)?.id, id, id);
  }
});

test('source hygiene: static relative imports only, no randomness, clocks or network', () => {
  assert.ok(files.length >= 15);
  for (const f of files) {
    const text = readFileSync(join(src, f), 'utf8');
    assert.ok(text.startsWith('// '), `${f} opens with a one-line job comment`);
    assert.doesNotMatch(text, /Math\.random|Date\.now|performance\.now|new Date|import\(|fetch\(|XMLHttpRequest|WebSocket|https?:\/\/|eval\(/, f);
    for (const m of text.matchAll(/from '([^']+)'/g)) assert.match(m[1], /^\.\/[a-z]+\.js$/, `${f} imports ${m[1]}`);
  }
  const html = readFileSync(join(src, '..', 'index.html'), 'utf8');
  assert.doesNotMatch(html, /https?:\/\//);
  assert.match(html, /<script type="module" src="src\/boot\.js">/);
});
