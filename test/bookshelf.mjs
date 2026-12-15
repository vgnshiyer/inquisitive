// The sample books have no cover files. They should still be drawn, browsable and readable.
import { png, start } from './helpers/base.mjs';

const { run, send, on, wait, tab, stop, logs } = await start(import.meta.dirname + '/..', import.meta.dirname + '/out/bookshelf');
const show = (what, value) => console.log(what + '\t' + JSON.stringify(value));
const title = () => run(`document.querySelector('#wall .wall-title')?.textContent.trim()`);
async function until(condition, what) {
  for (let i = 0; i < 100; i++) {
    if (await condition()) return;
    await wait(50);
  }
  throw new Error('Timed out waiting for ' + what);
}
async function click(selector) {
  const [x, y] = await run(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await press(x, y);
}
async function press(x, y) {
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}
async function key(key) {
  for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 0 });
}

// Look for contrast in the middle of the scene, away from the UI. Checking the rendered
// pixels catches a blank WebGL canvas without depending on exact colours or antialiasing.
async function painted() {
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 250, y: 210, width: 500, height: 180, scale: 1 } });
  const { width, height, at } = png(Buffer.from(data, 'base64'));
  const light = (x, y) => at(x, y).reduce((a, b) => a + b);
  for (let y = 0; y < height; y += 5)
    for (let x = 0; x < width - 4; x += 4)
      if (Math.abs(light(x, y) - light(x + 4, y)) > 150) return true;
  return false;
}

async function openShelf() {
  await click('.wall-open');
  await until(() => run(`document.querySelector('#wall .wall-title')?.textContent && !!document.querySelector('#wall .wall-stand canvas')`), 'the bookshelf');
}

try {
  on('Runtime.exceptionThrown', ({ exceptionDetails }) => logs.push(exceptionDetails.exception?.description || exceptionDetails.text));
  on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') logs.push(args.map((arg) => arg.value).join(' '));
  });
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 600, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await until(() => run(`document.readyState === 'complete' && !!document.querySelector('[data-tab="library"]')`), 'the app');
  await tab('library');
  await openShelf();
  await until(painted, 'the sample covers to be drawn');
  show('library inert', await run(`document.querySelector('.wall-open').focus(); !!document.activeElement.closest('#wall')`));

  await key('Home');
  const first = await title();
  await key('ArrowRight');
  const second = await title();
  await key('ArrowLeft');
  show('arrow keys', first !== second && await title() === first);
  // At 1000 by 600 the first spine on the right sits 175px from the center.
  // A drag over the featured cover should turn it without beginning to read.
  const redraw = () => run('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
  await redraw();
  await press(675, 300);
  show('spine selection', await title() === second);
  await redraw();
  for (const [type, x] of [['mousePressed', 500], ['mouseMoved', 570], ['mouseReleased', 570]]) {
    await send('Input.dispatchMouseEvent', { type, x, y: 300, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  }
  show('drag keeps book on shelf', await title() === second);
  await key('Home');
  await click('.wall-next');
  const next = await title();
  await click('.wall-prev');
  show('buttons', next === second && await title() === first);
  await key('End');
  const last = await title();
  await key('ArrowRight');
  show('wrap', last !== first && await title() === first);

  // The second book has a different position in the other order.
  await key('ArrowRight');
  await click('.wall-order');
  const kept = await title() === second;
  await key('Home');
  await key('ArrowRight');
  show('order changes, selection stays', kept && await title() !== second);
  await click('.wall-order');
  await key('Escape');
  show('back to library', await run(`!document.querySelector('#wall') && !document.querySelector('#library').inert && document.activeElement.matches('.wall-open')`));
  await openShelf();
  const selected = await title();
  await click('.wall-open-book');
  show('opens selected book', await run(`!document.querySelector('#wall') && document.body.dataset.screen === 'reading' && document.querySelector('#crumbs .here').textContent`) === selected);
  show('logs', JSON.stringify(logs));
} finally {
  stop();
}
