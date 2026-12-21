# The Last Pin — Fold a moth’s wings to escape its case | 3 locks, 12 clues, 6 items, 2 endings

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/TanZhiYu98/best-escape-room-game-20261221-1600/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/TanZhiYu98/best-escape-room-game-20261221-1600/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

Entry for the make.fun bounty: https://make.fun/bounty/best-escape-room-game-20261221-1600

Inside a walk-in specimen case your shadow wears a pin through its chest. A living moth hangs on the only door. Fold its wing patterns to escape, then decide whether to leave it behind.

One fixed room, drawn on a single canvas: a gold drawer on the left, a silver flight box on the right, and an arched EXIT door between them with a bolt, three sockets and an owl moth pinned across it. Three locks, twelve clues, six items, two endings, 36 hint lines. No menu, no pan, no timer, no modal.

## How to play

Mouse or keyboard, desktop Chrome, no network.

- **Look** by clicking anything. The sill holds a brush and a key: click an item once to inspect it, again to take it.
- **Use** an item by clicking it in the inventory (it rides beside the pointer), then clicking where it might fit. A wrong fit says why and keeps the item.
- **Keypad and bolt entries** use the number keys 1 to 9 or the drawn keypad. **Arrow keys** turn the compass dial. **Backspace** undoes the last pending entry, **Escape** (or Cancel) clears a selection, then pending entries. Opened locks never close.
- **Keyboard only**: Tab and Shift+Tab walk the room, Enter or Space activates, with a bone outline on the focused object. Every object is also a real button with a live status line for screen readers.
- **Hints** stay hidden until the room stalls: 45 active seconds without progress, or three failed attempts. Then a *Need a hint?* button appears. Three requests deepen from attention, to relationship, to the concrete next action, aimed at the step you are working on.
- **M** or the Mute button toggles the synthesized sound. Reduced-motion is respected.

## Design in brief

Three locks form a dependency chain worked backward from the door:

| Lock | Mechanic | What you deduce from |
|---|---|---|
| A, gold drawer | symbol counting | marks on the left wing, once the brush clears its dust |
| B, flight box | path tracing and ordered coordinates | silver ring trails on the right wing, a legend, and a strip unfurled by winding |
| C, exit bolt | mirror superposition | both glasses folded together under a backlit, keypad-numbered template |

A and B are independent and can be done in either order. Between them they hand over every part C needs, including a rescue tool. Mounting the parts is free-order, but nothing fits until both rods have retracted the shutters. A wrong step never costs committed progress: it names a relevant clue and keeps the good prefix. C is only checked on a full submission, and it tells a wrong order apart from a missed overlap without revealing digits.

The ending is a choice: leave alone, with your shadow still pinned in the dark, or pull the pin with the forceps and leave together, two shadows crossing a sunrise.

<details>
<summary>Spoilers: the solution</summary>

Drawer: count solid gold spots per patch in window order Drop, Diamond, Moon: 2, 3, 4. Box: each right-wing trail runs small ring to large ring; the strip orders Diamond, Moon, Drop: NE, W, SE. Bolt: after folding, the one place gold meets a mirrored ring is Diamond 9, Moon 4, Drop 3, entered in flight order.

</details>

## Code map

`game/index.html` loads `game/src/boot.js`, which wires events and the fixed-step loop. Every other module has one job.

| File | Job |
|---|---|
| `locks.js` | wing data and the deduction checks; every code is derived from the marks |
| `clues.js` | the twelve clues and what inspecting each target says |
| `inventory.js` | the six items, their derived status, and item-on-target resolution |
| `progress.js` | one pure transition per action; committed `core` versus cosmetic `ui` |
| `hints.js` | stalled-step selection and the authored hint lines |
| `controls.js` | pointer, key and focus mapping to actions; hit testing and letterbox math |
| `layout.js` | geometry, palette and hit regions |
| `motion.js` | deterministic tweens and short effects |
| `room.js`, `specimen.js`, `mechanisms.js`, `endings.js` | painters: architecture, moth and wing grids, hardware, the two escapes |
| `feedback.js`, `glyphs.js` | inventory, status line and buttons; drawing primitives |
| `sound.js` | Web Audio synthesis, silent until the first gesture |
| `checkpoints.js` | honest replays for the four `?shot=` captures |
| `textview.js` | `window.render_game_to_text()` |

Hooks: `window.advanceTime(ms)` steps the simulation in fixed 1/60 s ticks; `window.render_game_to_text()` returns a JSON description with top-left coordinates, visible clues, targets, inventory, flags, entries and feedback. There is no randomness, clock, remote asset or dynamic import.

## Run, test, hand in

```sh
node serve.ts --port 8080            # play at http://127.0.0.1:8080/
node --test "tests/*.test.mjs"       # unit, reachability, hint, perturbation and real-input tests
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?shot=cover|flight|fold|free` replays the real actions for that capture from a fresh start, settles, and holds the frame until a real input arrives. `shots.json` pairs each screenshot with its query.

The tests build the state graph from reset by real transitions (28 states, 41 forward edges, every state able to reach both endings), derive the codes independently from the displayed wing data, check every hint tier at every state, perturb the route (B first, interleaved branches, all six mount orders, wrong item on every target, early bolt, bad digits, cancel, undo, resize, repeated clicks), and drive headless Chrome with real mouse and keyboard events. That last file needs Chrome (set `CHROME` to override the path) and skips itself without it.
