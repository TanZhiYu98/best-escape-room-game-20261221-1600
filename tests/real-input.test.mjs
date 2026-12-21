// Drives headless Chrome over the DevTools protocol with real mouse and key events (Playwright is not installed here).
// Skips itself when Chrome is missing. Set CHROME=/path/to/chrome to override the default location.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { get } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const SERVE = fileURLToPath(new URL('../serve.ts', import.meta.url));
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () => new Promise((resolve) => {
  const s = createServer();
  s.listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => resolve(port));
  });
});

const getJson = (url) => new Promise((resolve, reject) => {
  get(url, (res) => {
    let body = '';
    res.on('data', (c) => (body += c));
    res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
  }).on('error', reject);
});

const KEYS = {
  Tab: { code: 'Tab', vk: 9 }, Enter: { code: 'Enter', vk: 13, text: '\r' }, Escape: { code: 'Escape', vk: 27 }, Backspace: { code: 'Backspace', vk: 8 },
  ArrowLeft: { code: 'ArrowLeft', vk: 37 }, ArrowRight: { code: 'ArrowRight', vk: 39 }, ' ': { code: 'Space', vk: 32, text: ' ' },
};

async function launch() {
  const [serverPort, debugPort] = [await freePort(), await freePort()];
  const server = spawn(process.execPath, [SERVE, '--port', String(serverPort)], { cwd: ROOT, stdio: 'ignore' });
  const profile = mkdtempSync(join(tmpdir(), 'lastpin-'));
  const chrome = spawn(CHROME, ['--headless', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try { target = (await getJson(`http://127.0.0.1:${debugPort}/json/list`)).find((t) => t.type === 'page'); } catch { /* chrome still starting */ }
    if (!target) await sleep(100);
  }
  assert.ok(target, 'chrome exposes a page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id) { pending.get(msg.id)?.(msg); pending.delete(msg.id); } else listeners.forEach((l) => l(msg));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const base = `http://127.0.0.1:${serverPort}/`;
  const problems = [];
  const requests = [];
  listeners.push((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') problems.push(`exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) problems.push(`console.${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
    if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(msg.params.entry.level)) problems.push(`log.${msg.params.entry.level}: ${msg.params.entry.text} ${msg.params.entry.url ?? ''}`);
    if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
  });
  for (const d of ['Page', 'Runtime', 'Network', 'Log']) await send(`${d}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  const api = {
    base, problems, requests, send,
    async open(query = '') {
      await send('Page.navigate', { url: `${base}${query}` });
      for (let i = 0; i < 100; i++) {
        if ((await api.eval('typeof window.advanceTime === "function" && typeof window.render_game_to_text === "function"')) === true) break;
        await sleep(50);
      }
      await api.advance(200);
    },
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
      return r.result.value;
    },
    advance: (ms) => api.eval(`advanceTime(${ms})`),
    async text() { return JSON.parse(await api.eval('window.render_game_to_text()')); },
    async click(idName) {
      const t = (await api.text()).targets.find((x) => x.id === idName);
      assert.ok(t, `target ${idName} is active`);
      const [x, y] = [t.x + t.w / 2, t.y + t.h / 2];
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      await api.advance(120);
      return api.text();
    },
    parkMouse: () => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1275, y: 5 }),
    async sendKey(key, { repeat = false, shift = false } = {}) {
      const k = KEYS[key] ?? { code: `Digit${key}`, vk: key.charCodeAt(0), text: key };
      const base = { key, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk, modifiers: shift ? 8 : 0 };
      await send('Input.dispatchKeyEvent', { ...base, type: k.text ? 'keyDown' : 'rawKeyDown', text: k.text, autoRepeat: repeat });
      await send('Input.dispatchKeyEvent', { ...base, type: 'keyUp' });
    },
    async press(key, opts) {
      await api.sendKey(key, opts);
      await api.advance(60);
      return api.text();
    },
    async tabTo(idName) {
      for (let i = 0; i < 90; i++) {
        await api.sendKey('Tab');
        if ((await api.eval('document.activeElement?.dataset?.id')) === idName) return;
      }
      assert.fail(`Tab never reached ${idName}`);
    },
    shot: async () => (await send('Page.captureScreenshot', { format: 'png' })).data,
    async close() {
      ws.close();
      chrome.kill();
      server.kill();
      await sleep(200);
      rmSync(profile, { recursive: true, force: true });
    },
  };
  return api;
}

const ready = existsSync(CHROME);

test('mouse only: inspect, take, select, wrong target, cancel, reselect, use, unlock, escape; pixels match the cover capture', { skip: !ready, timeout: 120000 }, async () => {
  const b = await launch();
  try {
    await b.open('?shot=cover');
    const coverShot = await b.shot();
    const coverText = await b.text();
    assert.equal(coverText.feedback.message, 'Two counts matched.');
    await b.open('');
    let t = await b.text();
    assert.equal(t.locksOpen, '0/3');
    assert.equal(t.targets.find((x) => x.id === 'sound').label.length > 0, true);
    t = await b.click('brush');
    assert.equal(t.inspected, 'brush');
    assert.match(t.feedback.message, /boar-bristle/);
    t = await b.click('brush');
    assert.equal(t.inventory[0].status, 'held');
    await b.click('key');
    t = await b.click('key');
    assert.equal(t.inventory[1].status, 'held');
    t = await b.click('slot0');
    assert.equal(t.selected, 'brush');
    t = await b.click('spindle');
    assert.equal(t.feedback.message, "Square spindle. Brush won't turn it.");
    assert.equal(t.selected, 'brush', 'wrong fit keeps the item');
    assert.equal(t.flags.B, 'taken');
    t = await b.click('cancel');
    assert.equal(t.selected, null);
    await b.click('slot0');
    t = await b.click('wingL');
    assert.equal(t.flags.A, 'applied');
    assert.ok(t.clues.some((c) => c.id === 1), 'swept wing shows its gold clues');
    await b.click('kp2');
    t = await b.click('kp3');
    assert.deepEqual(t.entries.drawerDigits, [2, 3]);
    assert.equal(t.feedback.message, 'Two counts matched.');
    assert.equal(t.entries.nextWindow, 'moon', 'the cover pairs the Moon window with the Moon patch');
    await b.parkMouse();
    await b.advance(1500);
    const playShot = await b.shot();
    assert.equal(playShot === coverShot, true, 'real play at the cover checkpoint is pixel-identical to ?shot=cover');
    await b.click('kp4');
    t = await b.click('slot1');
    assert.equal(t.flags.A, 'open');
    assert.equal(t.inventory[2].status, 'held');
    t = await b.click('spindle');
    assert.equal(t.flags.B, 'applied');
    for (const i of [1, 6, 3]) {
      await b.click(`dial${i}`);
      t = await b.click('stamp');
    }
    assert.equal(t.flags.B, 'open');
    assert.equal(t.inventory[4].status, 'held');
    for (const [slot, socket] of [['slot3', 'socketBulb'], ['slot2', 'socketL'], ['slot4', 'socketR']]) {
      await b.click(slot);
      t = await b.click(socket);
    }
    assert.deepEqual(t.flags.mount, { L: true, bulb: true, R: true });
    t = await b.click('hinge');
    assert.equal(t.flags.folded, true);
    t = await b.click('bolt');
    assert.match(t.feedback.message, /three stamped pairs/);
    for (const [shape, digit] of [['shapeDiamond', 9], ['shapeMoon', 4], ['shapeDrop', 3]]) {
      await b.click(shape);
      t = await b.click(`kp${digit}`);
    }
    t = await b.click('bolt');
    assert.equal(t.flags.bolt, 'open');
    await b.click('slot5');
    t = await b.click('pullpin');
    assert.equal(t.flags.bolt, 'rescued');
    t = await b.click('leave');
    assert.equal(t.flags.ending, 'together');
    assert.equal(t.locksOpen, '3/3');
    t = await b.click('replay');
    assert.equal(t.flags.A, 'untouched');
    assert.deepEqual(b.problems, [], 'no console errors or warnings');
    assert.ok(b.requests.length > 0 && b.requests.every((u) => u.startsWith(b.base) || u.startsWith('data:')), `offline: ${b.requests.filter((u) => !u.startsWith(b.base)).join(', ')}`);
  } finally {
    await b.close();
  }
});

test('keyboard only: Tab, Shift+Tab, Enter, number keys, arrows, Backspace, Escape, repeat ignored; escape alone', { skip: !ready, timeout: 120000 }, async () => {
  const b = await launch();
  try {
    await b.open('');
    let t;
    await b.tabTo('brush');
    t = await b.press('Enter');
    assert.equal(t.inspected, 'brush');
    t = await b.press('Enter');
    assert.equal(t.inventory[0].status, 'held');
    await b.tabTo('key');
    await b.press('Enter');
    t = await b.press(' ');
    assert.equal(t.inventory[1].status, 'held', 'Space activates too');
    await b.tabTo('slot0');
    assert.equal((await b.text()).focusRing, 'slot0', 'inventory focus is outlined');
    t = await b.press('Enter');
    assert.equal(t.selected, 'brush');
    t = await b.press('Escape');
    assert.equal(t.selected, null);
    await b.press('Tab', { shift: true });
    await b.tabTo('slot0');
    await b.press('Enter');
    await b.tabTo('wingL');
    t = await b.press('Enter');
    assert.equal(t.flags.A, 'applied');
    t = await b.press('2');
    t = await b.press('2', { repeat: true });
    assert.deepEqual(t.entries.drawerDigits, [2], 'key repeat is ignored');
    t = await b.press('Backspace');
    assert.deepEqual(t.entries.drawerDigits, []);
    for (const k of ['2', '3', '4']) t = await b.press(k);
    assert.equal(t.flags.A, 'open');
    await b.tabTo('slot1');
    await b.press('Enter');
    await b.tabTo('spindle');
    t = await b.press('Enter');
    assert.equal(t.flags.B, 'applied');
    await b.tabTo('stamp');
    t = await b.press('ArrowRight');
    assert.equal(t.entries.dial, 'NE');
    t = await b.press('Enter');
    assert.deepEqual(t.entries.bearingsLatched, ['NE']);
    for (let i = 0; i < 5; i++) t = await b.press('ArrowRight');
    t = await b.press('Enter');
    for (let i = 0; i < 3; i++) t = await b.press('ArrowLeft');
    t = await b.press('Enter');
    assert.equal(t.flags.B, 'open');
    for (const [slot, socket] of [['slot3', 'socketBulb'], ['slot2', 'socketL'], ['slot4', 'socketR']]) {
      await b.tabTo(slot);
      await b.press('Enter');
      await b.tabTo(socket);
      t = await b.press('Enter');
    }
    await b.tabTo('hinge');
    assert.equal((await b.text()).focusRing, 'hinge', 'hinge focus is outlined');
    const ringed = await b.shot();
    await b.eval('document.activeElement.blur()');
    await b.advance(60);
    assert.equal((await b.text()).focusRing, null);
    assert.notEqual(await b.shot(), ringed, 'the focus outline is painted');
    await b.tabTo('hinge');
    t = await b.press('Enter');
    assert.equal(t.flags.folded, true);
    for (const [shape, digit] of [['shapeDiamond', '9'], ['shapeMoon', '4'], ['shapeDrop', '3']]) {
      await b.tabTo(shape);
      await b.press('Enter');
      t = await b.press(digit);
    }
    assert.equal(t.entries.pairs.length, 3);
    await b.tabTo('bolt');
    assert.equal((await b.text()).focusRing, 'bolt', 'bolt focus is outlined');
    t = await b.press('Enter');
    assert.equal(t.flags.bolt, 'open');
    await b.tabTo('undo');
    assert.equal((await b.text()).focusRing, 'undo', 'utility button focus is outlined');
    await b.tabTo('leave');
    t = await b.press('Enter');
    assert.equal(t.flags.ending, 'alone');
    await b.tabTo('replay');
    t = await b.press('Enter');
    assert.equal(t.flags.ending, null);
    assert.deepEqual(b.problems, []);
  } finally {
    await b.close();
  }
});
