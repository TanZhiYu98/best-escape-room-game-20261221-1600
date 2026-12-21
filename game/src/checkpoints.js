// checkpoints.js: honest replays for the four ?shot= captures. Each is a list of real actions fed through the normal dispatch.
import { BEARINGS } from './locks.js';

const dial = (name) => ({ t: 'dial', i: BEARINGS.indexOf(name) });
const pick = (item, target) => [{ t: 'select', item }, { t: 'use', target }];
const press = (n) => ({ t: 'digit', n });

const COVER = [
  { t: 'inspect', id: 'brush' }, { t: 'take', item: 'brush' },
  { t: 'inspect', id: 'key' }, { t: 'take', item: 'key' },
  ...pick('brush', 'wingL'),
  press(2), press(3),
];
const FLIGHT = [
  press(4),
  ...pick('key', 'spindle'),
  dial('NE'), { t: 'stamp' }, dial('W'), { t: 'stamp' },
];
const FOLD = [
  dial('SE'), { t: 'stamp' },
  ...pick('bulb', 'socketBulb'), ...pick('glassL', 'socketL'), ...pick('glassR', 'socketR'),
  { t: 'fold' },
  { t: 'shape', shape: 'diamond' }, press(9), { t: 'shape', shape: 'moon' }, press(4),
];
const FREE = [
  { t: 'shape', shape: 'drop' }, press(3), { t: 'pull' },
  ...pick('forceps', 'pin'),
  { t: 'leave' },
];

// Each capture starts fresh and replays everything before it.
export const SHOT_STEPS = {
  cover: COVER,
  flight: [...COVER, ...FLIGHT],
  fold: [...COVER, ...FLIGHT, ...FOLD],
  free: [...COVER, ...FLIGHT, ...FOLD, ...FREE],
};

/** Replay a named capture on a fresh game, then settle. Returns false for an unknown name. */
export function replayShot(name, game) {
  const steps = SHOT_STEPS[name];
  if (!steps) return false;
  game.reset();
  for (const action of steps) {
    game.dispatch(action);
    game.advanceTime(300);
  }
  game.settle();
  return true;
}
