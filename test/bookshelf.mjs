// The sample books have no cover files. Inspecting them should never start a reading session.
import { png, start } from './helpers/base.mjs';

const { run, send, on, wait, tab, stop, logs } = await start(import.meta.dirname + '/..', import.meta.dirname + '/out/bookshelf');
const show = (what, value) => console.log(what + '\t' + JSON.stringify(value));
const title = () => run(`document.querySelector('#wall .wall-caption:not([hidden]) .wall-title')?.textContent.trim()`);
const allSpines = () => run(`document.querySelector('#wall .wall-caption')?.getClientRects().length === 0`);
const readingHistory = () => run('JSON.stringify(items.map(({ id, opened, progress }) => [id, opened, progress]))');
const coverX = () => run(`(() => { const box = document.querySelector('#wall .wall-caption').getBoundingClientRect(); return box.left + box.width / 2; })()`);
const redraw = () => run('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
const scheme = (value, motion = 'reduce') => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }, { name: 'prefers-color-scheme', value }] });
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

// Find each row's outer spines on the light panel, clear of the controls. This also
// catches a blank WebGL canvas without depending on exact colours or antialiasing.
async function rows(clip = { x: 0, y: 48, width: 1000, height: 460 }) {
  await redraw();
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
  const { width, height, at } = png(Buffer.from(data, 'base64'));
  const found = [];
  let row;
  for (let y = 0; y < height; y += 3) {
    let x = 0;
    while (x < width && at(x, y).every((channel) => channel > 135)) x += 2;
    if (x >= width) {
      row = null;
      continue;
    }
    let right = width - 1;
    while (right > x && at(right, y).every((channel) => channel > 135)) right -= 2;
    if (!row) {
      row = { x, right, start: y };
      found.push(row);
    }
    row.x = Math.min(row.x, x);
    row.right = Math.max(row.right, right);
    row.end = y;
  }
  if (!found.length) throw new Error('No book spines rendered');
  return found.map(({ x, right, start, end }) => {
    const y = clip.y + (start + end) / 2;
    return { first: [clip.x + x + 6, y], last: [clip.x + right - 6, y], width: right - x };
  });
}

// Check the actual background behind the books against a Home panel beneath it.
async function matchesPanel() {
  await redraw();
  const panel = await run(`getComputedStyle(document.querySelector('#library .tile.week')).backgroundColor.match(/[0-9]+/g).map(Number)`);
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 24, y: 100, width: 8, height: 8, scale: 1 } });
  return png(Buffer.from(data, 'base64')).at(4, 4).every((channel, i) => Math.abs(channel - panel[i]) < 3);
}

async function openShelf() {
  await click('.wall-open');
  await until(() => run(`!!document.querySelector('#wall .wall-stand canvas') && !!document.querySelector('.wall-keep:enabled')`), 'the bookshelf');
}

try {
  on('Runtime.exceptionThrown', ({ exceptionDetails }) => logs.push(exceptionDetails.exception?.description || exceptionDetails.text));
  on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') logs.push(args.map((arg) => arg.value).join(' '));
  });
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 600, deviceScaleFactor: 1, mobile: false });
  await scheme('light');
  await until(() => run(`document.readyState === 'complete' && !!document.querySelector('[data-tab="library"]')`), 'the app');
  await tab('home');
  const before = await readingHistory();
  await until(() => run(`!!document.querySelector('.feature-stand[aria-busy="false"] canvas')`), 'the Home shelf');
  // Sample only the middle of the shelf so the expand button and caption
  // cannot be mistaken for a book. The sample's first book is the lead.
  const strip = await run(`(() => {
    const r = document.querySelector('.feature-stand canvas').getBoundingClientRect();
    return { x: Math.ceil(r.x), y: Math.round(r.y + r.height / 2) - 6, width: Math.floor(r.width) - 1, height: 13 };
  })()`);
  const [featured] = await rows(strip);
  await press(...featured.first);
  const [returned] = await rows(strip);
  show('Home starts with the current cover facing out', featured.width > returned.width && await run(`document.querySelector('.feature-read').item.id === 'geb' && document.querySelector('.feature-caption').hidden`));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: returned.last[0], y: returned.last[1] });
  const hand = await run(`getComputedStyle(document.querySelector('.feature-stand canvas')).cursor === 'grab'`);
  await press(...returned.last);
  show('Home picks another book without changing the reading target', hand && await run(`!open && document.querySelector('.feature-caption:not([hidden])')?.textContent.includes('The Art of Doing Science and Engineering') && document.querySelector('.feature-read').item.id === 'geb'`));
  show('Home inspection preserves reading history', await readingHistory() === before);
  await openShelf();
  show('Home inert', await run(`document.querySelector('.wall-open').focus(); !!document.activeElement.closest('#wall')`));
  show('bookshelf controls', await run(`['#wall #crumbs .step', '#wall #crumbs .here', '.wall-bar .seg .pill:first-child', '.wall-bar .seg .pill:last-child', '.wall-keep'].map(selector => document.querySelector(selector)?.textContent.trim())`));
  await click('.wall-bar .pill:first-child');
  const spines = await rows();
  show('opens spine out', spines.length === 1 && await allSpines());
  const cursor = () => run(`getComputedStyle(document.querySelector('#wall canvas')).cursor`);
  const hover = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    return cursor();
  };
  const cursors = [await hover(...spines[0].first)];
  await press(...spines[0].first);
  show('spine selection', await title() === 'Gödel, Escher, Bach');
  await redraw();
  const centre = await coverX();
  cursors.push(await hover(centre, 256));
  for (const [type, x] of [['mousePressed', centre], ['mouseMoved', centre + 70], ['mouseReleased', centre + 70]]) {
    await send('Input.dispatchMouseEvent', { type, x, y: 256, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    if (type !== 'mousePressed') cursors.push(await cursor());
  }
  show('drag keeps book on shelf', await title() === 'Gödel, Escher, Bach');
  show('cursor over spine, cover, drag, release and empty space', [...cursors, await hover(32, 256)]);
  await press(32, 256);
  show('blank space puts book back', await allSpines());
  const light = await matchesPanel();
  await scheme('dark');
  show('light and dark backgrounds', light && await matchesPanel());

  await key('Home');
  const first = await title();
  await key('ArrowRight');
  const second = await title();
  await key('ArrowLeft');
  show('arrow keys', first !== second && await title() === first);
  show('no arrow buttons', await run(`!document.querySelector('.wall-prev, .wall-next')`));
  await key('End');
  const last = await title();
  await key('ArrowRight');
  show('wrap', last !== first && await title() === first);

  // The second book has a different position in the other order.
  await key('ArrowRight');
  await click('.wall-bar .pill:last-child');
  const kept = await title() === second && await run(`document.querySelector('.wall-bar .pill[aria-pressed="true"]').textContent === 'Author'`);
  await key('Home');
  await key('ArrowRight');
  show('order changes, selection stays', kept && await title() !== second);
  await click('.wall-bar .pill:first-child');
  await key('Escape');
  show('escape puts book back', await allSpines());
  await key('Escape');
  show('back to Home', await run(`!document.querySelector('#wall') && !document.querySelector('#library').inert && document.activeElement.matches('.feature .wall-open')`));
  await openShelf();
  await key('Enter');
  show('enter selects first book', await title() === first);
  await key('Enter');
  show('enter puts book back', await allSpines());

  // Inspecting a book and its caption leaves both the reader and reading history alone.
  await key('End');
  await redraw();
  await click('#wall .wall-title');
  show('caption is display only', await title() === last && await run(`!document.querySelector('#wall .wall-open-book, #wall .wall-caption:is(button, a), #wall .wall-caption :is(button, a)')`));
  await press(await coverX(), 256);
  await redraw();
  show('cover puts book back', await allSpines() && await run(`!open && document.body.dataset.screen === 'library'`));

  // Sample the shadow just below the books. Stay over empty space so
  // a spine's hover animation can't account for the shift.
  await scheme('light', 'no-preference');
  await run(`Promise.all(document.querySelector('#wall').getAnimations().map(a => a.finished)).then(() => true)`);
  async function shadowCentre(x) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 256 });
    await wait(450);
    await redraw();
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 455, width: 1000, height: 1, scale: 1 } });
    const { at } = png(Buffer.from(data, 'base64'));
    let sum = 0, weighted = 0;
    const paper = at(0, 0)[1];
    for (let i = 0; i < 1000; i++) {
      const shade = paper - at(i, 0)[1];
      sum += shade;
      weighted += i * shade;
    }
    return weighted / sum;
  }
  show('shadow falls away from pointer', await shadowCentre(30) > await shadowCentre(970) + 10);

  // Reverse the sort while the middle pair are swapping. Hit the second
  // spine on the canvas to verify the actual landing position.
  const sorting = () => run(`!!document.querySelector('#wall .wall-stand.turning')`);
  await click('.wall-bar .pill:last-child');
  await until(sorting, 'sort to start');
  await wait(300);
  await click('.wall-bar .pill:first-child');
  await until(async () => !(await sorting()), 'books to settle');
  await press(470, 256);
  show('reversing a sort restores the second spine', await title() === second);
  await scheme('light');
  await key('Escape');
  show('reading history unchanged', await readingHistory() === before);
  await key('Escape');

  await click('.feature-read');
  show('Continue reading opens the original book', await run(`open?.id === 'geb' && document.body.dataset.screen === 'reading' && document.querySelector('#crumbs .step').textContent === 'Home'`));
  await key('Escape');
  await redraw();
  show('reader returns to Home', await run(`document.body.dataset.screen === 'library' && !!document.querySelector('.feature .wall-open')`));

  await run(`choose('collections', 'math')`);
  await openShelf();
  const single = await allSpines();
  await key('Enter');
  show('one book in collection', single && await title() === 'Gödel, Escher, Bach' && await run(`![...document.querySelectorAll('.wall-bar .seg')].some(el => el.offsetWidth)`));
  await key('Escape');
  await run(`document.querySelector('#wall #crumbs .step').focus()`);
  await click('#wall #crumbs .step');
  await run(`choose('collections', 'computing')`);
  show('no books in collection', await run(`!document.querySelector('#wall') && document.querySelector('.wall-open').hidden`));
  await tab('library');
  show('no bookshelf on Library', await run(`!document.querySelector('.wall-open, .feature-stand')`));
  await click('#shelf-body .card');
  const direct = await run(`document.body.dataset.screen === 'reading' && document.querySelector('#crumbs .step').textContent === 'Library'`);
  await key('Escape');
  await redraw();
  show('ordinary reader returns to library', direct && await run(`document.body.dataset.screen === 'library' && !document.querySelector('#wall')`));

  await run(`items.find(item => item.id === 'shannon').opened = Date.now() + 1000; choose('home')`);
  show('Home keeps the PDF lead beside the shelf', await run(`document.querySelector('.feature-read').item.id === 'shannon' && !!document.querySelector('.feature .wall-open')`));
  await run(`items = items.filter(item => item.kind !== 'book'); drawShelf()`);
  show('Home with no books keeps the PDF lead', await run(`!document.querySelector('.wall-open, .feature') && document.querySelector('.card.lead').item.id === 'shannon'`));

  // With no recent reading there is still a way to see the whole shelf.
  // The last row should be reachable without scrolling.
  await scheme('light');
  await run(`items = Array.from({ length: 36 }, (_, i) => ({ ...SAMPLE[0], id: 'book' + i, title: 'Book ' + (i + 1), added: i, progress: 0, cover: '#205448' })); drawShelf()`);
  show('Home with no reading in progress features the newest book', await run(`document.querySelector('.feature-read').item.id === 'book35' && !document.querySelector('.feature').textContent.includes('Continue reading')`));
  await openShelf();
  const many = await rows();
  const [x, y] = many.at(-1).first;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 40, y, button: 'left', buttons: 1 });
  await redraw();
  const inspecting = await run(`!!document.querySelector('#wall .wall-stand.turning')`);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + 40, y, button: 'left', clickCount: 1 });
  await redraw();
  const picked = await title();
  show('drag from last row', inspecting && many.length > 1 && /^Book [0-9]+$/.test(picked) && picked !== 'Book 1');
  show('logs', JSON.stringify(logs));
} finally {
  stop();
}
