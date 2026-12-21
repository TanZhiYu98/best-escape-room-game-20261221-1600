// textview.js: the room described as plain data for render_game_to_text: top-left coordinates, clues, targets, inventory, entries.
import { H, SLOT, TARGET_BY_ID, W } from './layout.js';
import { activeTargets, describeTarget } from './controls.js';
import { visibleClues } from './clues.js';
import { ITEMS, ITEM_ORDER, itemStatus } from './inventory.js';
import { hintReady } from './hints.js';
import { BEARINGS, nextWindowShape } from './locks.js';
import { openCount, viewMode } from './progress.js';

const box = (r) => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });

export function describeGame(game) {
  const { state, view } = game;
  const { core, ui } = state;
  return {
    coordinates: `origin top-left, x right, y down, canvas ${W}x${H}`,
    mode: viewMode(core),
    locksOpen: `${openCount(core)}/3`,
    flags: { A: core.A, B: core.B, mount: { ...core.mount }, folded: core.folded, bolt: core.c, ending: core.ending },
    clues: visibleClues(core).map((k) => ({ id: k.id, title: k.title, at: box(TARGET_BY_ID[k.target].rect), data: k.data() })),
    targets: activeTargets(state).map((t) => ({ id: t.id, label: describeTarget(t, state), ...box(t.rect), tab: t.tab })),
    inventory: ITEM_ORDER.map((id, i) => ({ slot: i + 1, item: id, label: ITEMS[id].label, status: itemStatus(core, id), selected: ui.selected === id, at: box(SLOT(i)) })),
    entries: { drawerDigits: ui.aKeys, nextWindow: nextWindowShape(core, ui), bearingsLatched: ui.bBearings.map((i) => BEARINGS[i]), dial: BEARINGS[ui.dial], shape: ui.shape, pairs: ui.pairs },
    feedback: { message: ui.msg, kind: ui.kind, cue: ui.cue },
    hint: { ready: hintReady(core, ui), tier: ui.hint.tier, text: ui.hint.text },
    selected: ui.selected,
    inspected: ui.inspected,
    focus: ui.focus,
    focusRing: view.kbFocus ? view.focusId : null,
    muted: view.muted,
    clockMs: Math.round(view.clock),
  };
}
