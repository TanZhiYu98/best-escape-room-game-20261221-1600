// clues.js: the twelve clues, where each lives, when it can be read, and what inspecting any target says.
import { BEARINGS, FLIGHT_ORDER, GOLD, SHAPE_LABEL, SILVER, WINDOW_ORDER } from './locks.js';

const always = () => true;

export const CLUES = [
  { id: 1, target: 'wingL', title: 'Moon gold spots', when: (c) => c.A === 'applied' || c.A === 'open', data: () => GOLD.moon },
  { id: 2, target: 'wingL', title: 'Drop gold spots', when: (c) => c.A === 'applied' || c.A === 'open', data: () => GOLD.drop },
  { id: 3, target: 'wingL', title: 'Diamond gold spots', when: (c) => c.A === 'applied' || c.A === 'open', data: () => GOLD.diamond },
  { id: 4, target: 'plaqueA', title: 'Dotted count symbol and Drop, Diamond, Moon windows', when: always, data: () => WINDOW_ORDER },
  { id: 5, target: 'wingR', title: 'Moon ring trail, small to large', when: always, data: () => SILVER.moon },
  { id: 6, target: 'wingR', title: 'Drop ring trail, small to large', when: always, data: () => SILVER.drop },
  { id: 7, target: 'wingR', title: 'Diamond ring trail, small to large', when: always, data: () => SILVER.diamond },
  { id: 8, target: 'legend', title: 'Box legend: rings read small to large', when: always, data: () => null },
  { id: 9, target: 'strip', title: 'Flight strip unfurled by winding', when: (c) => c.B === 'applied' || c.B === 'open', data: () => FLIGHT_ORDER },
  { id: 10, target: 'hinge', title: 'Hinge pictogram: right glass folds onto left', when: always, data: () => null },
  { id: 11, target: 'etch', title: 'Socket etching: gold dot inside silver ring', when: always, data: () => null },
  { id: 12, target: 'template', title: 'Backlit template: keypad numbering, in flight order', when: (c) => c.folded && c.c === 'closed', data: () => FLIGHT_ORDER },
];

export const visibleClues = (core) => CLUES.filter((k) => k.when(core));

const shutterLine = (core) => (core.A === 'open' && core.B === 'open' ? 'The shutter has retracted.' : 'A steel shutter covers it. Rods run from the drawer and the box.');

/** What a click on a target says when nothing is selected. Never reveals a code; it points at the evidence. */
export function inspectText(id, core) {
  switch (id) {
    case 'brush': return 'A boar-bristle brush. Its bristles match a swipe mark in the dust on the left wing.';
    case 'key': return 'A brass key with a square head. It would fit a square spindle.';
    case 'wingL':
      return core.A === 'applied' || core.A === 'open'
        ? 'Left wing, swept clean. Solid gold spots mark Moon, Drop and Diamond. Count them.'
        : 'The left wing is gray with dust. A bristle swipe crosses the patches. The marks below are hidden.';
    case 'wingR': return 'Right wing. Silver rings grow along a trail in each patch. Small to large gives a heading.';
    case 'plaqueA': return 'Drawer plaque: a dotted symbol means count the solid spots. Windows, left to right: Drop, Diamond, Moon.';
    case 'drawer': return core.A === 'open' ? 'The drawer is empty. A rod runs from it to the door shutters.' : 'A gold drawer, locked by its keypad. A rod runs from it along the floor to the door.';
    case 'box': return core.B === 'open' ? 'The flight box lid is up and empty. A rod runs from it to the door shutters.' : 'The flight box. A rod runs from it along the floor to the door.';
    case 'spindle':
      return core.B === 'untouched' || core.B === 'taken' ? 'A square spindle, unwound. It needs the right turn.' : 'The spindle is wound. The dial clicks through eight headings.';
    case 'legend': return 'Box legend: a small ring, an arrow, a large ring. Read rings from small to large.';
    case 'strip':
      return core.B === 'applied' || core.B === 'open'
        ? `Flight strip: ${FLIGHT_ORDER.map((s) => SHAPE_LABEL[s]).join(', ')}. Latched headings show above it.`
        : 'An empty slot for a paper strip. Winding the spindle may unfurl it.';
    case 'moth': return 'An owl moth, pinned through the chest to the only door. Its eyespots watch like windows.';
    case 'pin': return core.c === 'closed' ? 'A crooked pin through the chest. It is out of reach while the bolt holds the door.' : core.c === 'open' ? 'The pin is exposed. Something fine could grip it.' : 'The pin is out. The moth is free.';
    case 'socketL': return core.mount.L ? 'Left glass is seated.' : `Left socket, gold-edged glass slot. ${shutterLine(core)}`;
    case 'socketBulb': return core.mount.bulb ? 'The bulb is seated and ready to glow.' : `Middle socket, round screw thread. ${shutterLine(core)}`;
    case 'socketR': return core.mount.R ? 'Right glass is seated beside its hinge.' : `Right socket, silver-edged glass slot, hinged on its inner edge. ${shutterLine(core)}`;
    case 'hinge': return 'Hinge pictogram: the right glass swings inward onto the left.';
    case 'etch': return 'Etching: a gold dot sits inside a silver ring.';
    case 'bolt': return core.folded ? 'Pick a shape, press its keypad number, stamp three pairs, then pull.' : 'A heavy bolt holds the door. It wants shape and number pairs, and the glass is dark.';
    case 'template': return 'Backlit template: positions are numbered like the keypad. It reads in flight order.';
    case 'shapeDiamond': case 'shapeMoon': case 'shapeDrop': return 'Pick this shape, then press the number where gold meets a ring.';
    case 'dial': return `The dial points ${BEARINGS[0]}.`;
    default: return '';
  }
}
