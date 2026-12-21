// layout.js: logical 1280x720 geometry, palette and the hit regions every module shares.
export const W = 1280;
export const H = 720;
export const LINTEL_H = 62;
export const SILL_Y = 608;

export const COLOR = {
  ink: '#14182B', ink2: '#1F2646', velvet: '#174047', velvetDark: '#0B2227', bone: '#FFF0CF', gold: '#FFBC54', goldDark: '#B8741A',
  silver: '#9EE7EC', silverDark: '#4C9AA3', wax: '#DC5266', steel: '#8E98B0', steelDark: '#4A5270',
};
export const FONT = {
  serif: (px) => `bold ${px}px Georgia, "Times New Roman", serif`,
  sans: (px) => `bold ${px}px "Segoe UI", system-ui, Roboto, "Helvetica Neue", Arial, sans-serif`,
};

export const rect = (x, y, w, h) => ({ x, y, w, h });
export const inside = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
export const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export const SLOT = (i) => rect(262 + i * 124, 618, 114, 92);
export const KEY_RECT = (n) => rect(28 + ((n - 1) % 3) * 70, 304 + Math.floor((n - 1) / 3) * 70, 64, 62);
export const WINDOWS_Y = 222;
export const WINDOW_RECT = (i) => rect(32 + i * 68, WINDOWS_Y, 60, 66);
export const DIAL = { cx: 1150, cy: 202, r: 80, labelR: 56 };
export const dialPoint = (i, radius) => ({ x: DIAL.cx + Math.sin((i * Math.PI) / 4) * radius, y: DIAL.cy - Math.cos((i * Math.PI) / 4) * radius });
export const LATCH_RECT = (i) => rect(1042 + i * 76, 292, 68, 44);
export const STRIP_RECT = rect(1042, 344, 216, 56);
export const PATCH = 112; // wing patch edge
export const PATCH_X = { L: 316, R: 852 };
export const PATCH_Y = { moon: 106, drop: 230, diamond: 354 };
export const EYE = { y: 262, r: 92, lx: 548, rx: 732 };
export const BOX = rect(304, 100, 672, 368); // lit glass panel when folded
export const LIGHT_PATCH = 172;
export const LIGHT_X = { diamond: 340, moon: 554, drop: 768 };
export const LIGHT_Y = 156;
export const LIGHT_SLOT_GAP = 18;
export const LIGHT_SLOT_H = 70;
export const LIGHT_COLUMN_H = LIGHT_PATCH + LIGHT_SLOT_GAP + LIGHT_SLOT_H; // a shape's patch and its answer window pick together

const ROOM = ['room'];
const ROOM_OPEN = ['room', 'open'];
const SIDES = ['room', 'fold', 'open'];
const ALL = ['room', 'fold', 'open', 'ending'];

/**
 * Hit regions, most specific first (the first match wins). `modes` says in which view a target exists,
 * `ok` narrows it by progress, `kind` is "object" (an inventory item can be tried on it) or "control".
 * `tab` is the Tab order; null means pointer and number keys only.
 */
export const TARGETS = [
  { id: 'undo', label: 'Undo last entry', rect: rect(686, 12, 84, 38), modes: ALL, kind: 'control', tab: 90 },
  { id: 'cancel', label: 'Cancel selection or pending entries', rect: rect(778, 12, 100, 38), modes: ALL, kind: 'control', tab: 91 },
  { id: 'sound', label: 'Mute or unmute sound', rect: rect(886, 12, 104, 38), modes: ALL, kind: 'control', tab: 92 },
  { id: 'replay', label: 'Replay from the start', rect: rect(520, 520, 240, 70), modes: ['ending'], kind: 'control', tab: 1 },
  { id: 'leave', label: 'Leave', rect: rect(330, 520, 300, 70), modes: ['open'], kind: 'control', tab: 5 },
  { id: 'pullpin', label: 'Pull pin with forceps', rect: rect(650, 520, 300, 70), modes: ['open'], ok: (c) => c.c === 'open', kind: 'object', tab: 6 },
  { id: 'hint', label: 'Request a hint', rect: rect(18, 656, 232, 48), modes: ALL, kind: 'control', tab: 80 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `slot${i}`, label: `Inventory slot ${i + 1}`, rect: SLOT(i), modes: ALL, kind: 'control', tab: 70 + i })),
  // The painted "Take" tags only exist once the item is inspected; clicking one takes the item.
  { id: 'takeBrush', label: 'Take the brush', rect: rect(82, 536, 100, 34), modes: ROOM, ok: (c) => c.A === 'untouched', okUi: (u) => u.inspected === 'brush', kind: 'control', tab: null },
  { id: 'takeKey', label: 'Take the key', rect: rect(1098, 536, 100, 34), modes: ROOM, ok: (c) => c.B === 'untouched', okUi: (u) => u.inspected === 'key', kind: 'control', tab: null },
  { id: 'brush', label: 'Brush on the sill', rect: rect(30, 566, 204, 38), modes: ROOM, ok: (c) => c.A === 'untouched', kind: 'object', tab: 10 },
  { id: 'key', label: 'Key on the sill', rect: rect(1046, 566, 204, 38), modes: ROOM, ok: (c) => c.B === 'untouched', kind: 'object', tab: 11 },
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ id: `kp${n}`, label: `Keypad ${n}`, rect: KEY_RECT(n), modes: SIDES, kind: 'control', tab: null })),
  { id: 'plaqueA', label: 'Drawer plaque and windows', rect: rect(26, 98, 208, 196), modes: SIDES, kind: 'object', tab: 20 },
  { id: 'drawer', label: 'Gold drawer', rect: rect(14, 90, 232, 466), modes: SIDES, kind: 'object', tab: 21 },
  ...Array.from({ length: 8 }, (_, i) => {
    const p = dialPoint(i, DIAL.labelR);
    return { id: `dial${i}`, label: `Dial heading ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i]}`, rect: rect(p.x - 21, p.y - 21, 42, 42), modes: SIDES, kind: 'control', tab: null };
  }),
  { id: 'stamp', label: 'Stamp dial heading', rect: rect(1120, 172, 60, 60), modes: SIDES, kind: 'control', tab: 40 },
  { id: 'strip', label: 'Flight strip', rect: rect(1042, 288, 216, 116), modes: SIDES, kind: 'object', tab: 41 },
  { id: 'legend', label: 'Box legend', rect: rect(1042, 408, 216, 62), modes: SIDES, kind: 'object', tab: 42 },
  { id: 'spindle', label: 'Square spindle', rect: rect(1046, 474, 200, 80), modes: SIDES, kind: 'object', tab: 43 },
  { id: 'box', label: 'Flight box', rect: rect(1034, 90, 232, 466), modes: SIDES, kind: 'object', tab: 44 },
  { id: 'shapeDiamond', label: 'Diamond on the glass', rect: rect(LIGHT_X.diamond, LIGHT_Y, LIGHT_PATCH, LIGHT_COLUMN_H), modes: ['fold'], kind: 'control', tab: 50 },
  { id: 'shapeMoon', label: 'Moon on the glass', rect: rect(LIGHT_X.moon, LIGHT_Y, LIGHT_PATCH, LIGHT_COLUMN_H), modes: ['fold'], kind: 'control', tab: 51 },
  { id: 'shapeDrop', label: 'Drop on the glass', rect: rect(LIGHT_X.drop, LIGHT_Y, LIGHT_PATCH, LIGHT_COLUMN_H), modes: ['fold'], kind: 'control', tab: 52 },
  { id: 'template', label: 'Backlit template', rect: BOX, modes: ['fold'], kind: 'object', tab: 53 },
  { id: 'hinge', label: 'Fold hinge', rect: rect(886, 476, 94, 38), modes: ['room', 'fold'], kind: 'control', tab: 35 },
  { id: 'etch', label: 'Socket etching', rect: rect(296, 476, 70, 38), modes: ['room', 'fold'], kind: 'object', tab: 36 },
  { id: 'bolt', label: 'Door bolt', rect: rect(374, 478, 504, 34), modes: ['room', 'fold'], kind: 'control', tab: 37 },
  { id: 'socketL', label: 'Left socket', rect: rect(300, 518, 130, 78), modes: ROOM, kind: 'object', tab: 30 },
  { id: 'socketBulb', label: 'Middle socket', rect: rect(584, 518, 112, 78), modes: ROOM, kind: 'object', tab: 31 },
  { id: 'socketR', label: 'Right socket', rect: rect(850, 518, 130, 78), modes: ROOM, kind: 'object', tab: 32 },
  { id: 'wingL', label: 'Left wing', rect: rect(298, 92, 150, 390), modes: ROOM_OPEN, kind: 'object', tab: 22 },
  { id: 'wingR', label: 'Right wing', rect: rect(832, 92, 150, 390), modes: ROOM_OPEN, kind: 'object', tab: 23 },
  { id: 'pin', label: 'Pin in the moth', rect: rect(606, 236, 76, 242), modes: ROOM_OPEN, kind: 'object', tab: 24 },
  { id: 'moth', label: 'Moth', rect: rect(448, 100, 384, 380), modes: ROOM_OPEN, kind: 'object', tab: 25 },
];

export const TARGET_BY_ID = Object.fromEntries(TARGETS.map((t) => [t.id, t]));
