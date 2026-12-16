// Inspecting a book leaves reading history alone until its cover is activated again.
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

// Find each row's first dark spine on the light panel, clear of the controls. This also
// catches a blank WebGL canvas without depending on exact colours or antialiasing.
async function rows() {
  await redraw();
  const top = 48;
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: top, width: 1000, height: 460, scale: 1 } });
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
    if (!row) {
      row = { x, start: y };
      found.push(row);
    }
    row.x = Math.min(row.x, x);
    row.end = y;
  }
  if (!found.length) throw new Error('No book spines rendered');
  return found.map(({ x, start, end }) => [x + 6, top + (start + end) / 2]);
}

// Check the actual background behind the books against a Home panel beneath it.
async function matchesPanel() {
  await redraw();
  const panel = await run(`getComputedStyle(document.querySelector('#library .tile.week')).backgroundColor.match(/[0-9]+/g).map(Number)`);
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 24, y: 100, width: 8, height: 8, scale: 1 } });
  return png(Buffer.from(data, 'base64')).at(4, 4).every((channel, i) => Math.abs(channel - panel[i]) < 3);
}

async function openShelf(selector = '.wall-open') {
  await click(selector);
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
  await until(() => run(`!!document.querySelector('.feature-stand[aria-busy="false"] canvas')`), 'the featured book');
  show('half-width feature beside the week', await run(`(() => {
    const [feature, week] = ['.feature', '.week'].map(s => document.querySelector(s).getBoundingClientRect());
    return Math.abs(feature.width - week.width) < 1 && feature.right < week.left &&
      feature.top === week.top && feature.bottom === week.bottom && !document.querySelector('.also');
  })()`));
  const clip = await run(`(() => {
    const r = document.querySelector('.feature-stand').getBoundingClientRect();
    return { x: Math.ceil(r.x), y: Math.ceil(r.y), width: Math.floor(r.width) - 1, height: Math.floor(r.height) - 1, scale: 1 };
  })()`);
  // Find the books across the middle of the stand by the hand the cursor becomes over
  // one: the widest of them is the raised book, and the rest stand beside it.
  const hand = () => run(`getComputedStyle(document.querySelector('.feature-stand canvas')).cursor`);
  const cy = Math.floor(clip.y + clip.height / 2);
  const middle = (list) => list[list.length >> 1];
  async function across() {
    const runs = [];
    let last = null;
    for (let x = clip.x + 3; x < clip.x + clip.width; x += 3) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: cy });
      const over = await hand() === 'grab';
      if (over && !last) runs.push(last = []);
      if (over) last.push(x);
      else last = null;
    }
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: clip.x + 2, y: clip.y + 2 });
    const grab = runs.reduce((widest, one) => (one.length > widest.length ? one : widest), []);
    return { grab, pointer: runs.filter((one) => one !== grab).map(middle) };
  }
  const raisedId = () => run(`document.querySelectorAll('.feature-read').length === 1 && document.querySelector('.feature-read').item.id`);
  const stillOnHome = async () => {
    await redraw();
    return await run(`tab.home && !wall && !open`) && await readingHistory() === before;
  };
  let books = await across();
  show('Home stands the current book among the others being read', books.grab.length > 0 && books.pointer.length > 0 &&
    await raisedId() === 'geb' && await run(`!document.querySelector('#heading-side .wall-open')`));
  await press(middle(books.pointer), cy);
  show('a press on another book brings it up without reading it', ['gene', 'hamming'].includes(await raisedId()) && await stillOnHome());
  // Home drawn again begins from the book read last.
  await run('drawShelf()');
  await until(() => run(`!!document.querySelector('.feature-stand[aria-busy="false"] canvas')`), 'the featured book again');
  books = await across();
  const cx = middle(books.grab);
  const ring = () => run(`document.activeElement.matches('.feature-stand:focus-visible')`);
  await press(clip.x + 3, clip.y + 3);
  const pointerRing = await ring();
  show('clicking beside the books stays on Home', await raisedId() === 'geb' && await stillOnHome());

  // Compare the print itself, clear of the shadow, focus outline and expand icon.
  async function jacket() {
    await redraw();
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: cx - 30, y: cy - 48, width: 60, height: 96, scale: 1 } });
    return data;
  }
  await run(`document.querySelector('.feature-stand').focus()`);
  const initial = await jacket();
  await key('ArrowRight');
  const rotated = await jacket();
  show('book focus ring is reserved for keyboard input', !pointerRing && await ring());
  await key('Escape');
  show('arrow rotates the featured book and Escape resets it', initial !== rotated && initial === await jacket() && await stillOnHome());
  await scheme('light', 'no-preference');
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy });
  const over = await hand();
  await wait(300);
  const front = await jacket();
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx + 55, y: cy + 14, button: 'left', buttons: 1 });
  const held = await hand();
  await wait(300);
  const turned = await jacket();
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx + 55, y: cy + 14, button: 'left', clickCount: 1 });
  show('featured book cursor on hover and drag', [over, held]);
  show('dragging turns the featured book without leaving Home', front !== turned && await stillOnHome());
  // Read the centre pixel on the same frame as each actual canvas resize.
  // Once the next frame is painted a temporary blank book is undetectable.
  show('book stays visible as the sidebar opens and closes', await run(`(async () => {
    const canvas = document.querySelector('.feature-stand canvas');
    const gl = canvas.getContext('webgl2');
    const pixel = new Uint8Array(4);
    const initial = canvas.width;
    let width = initial, changes = 0, visible = true;
    const observer = new ResizeObserver(() => {
      if (canvas.width === width) return;
      width = canvas.width;
      changes++;
      gl.readPixels(width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (!pixel[3]) visible = false;
    });
    observer.observe(canvas);
    for (let i = 0; i < 2; i++) {
      document.querySelector('#rail-toggle').click();
      await Promise.all(document.body.getAnimations().map(a => a.finished));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    observer.disconnect();
    return canvas.isConnected && canvas.width === initial && changes >= 2 && visible;
  })()`));
  await scheme('light');
  show('Home bookshelf tooltip and accessible label', await run(`(() => {
    const icon = document.querySelector('.feature .wall-open');
    return [icon.dataset.tip, icon.getAttribute('aria-label')];
  })()`));
  await openShelf('.feature .wall-open .icon');
  show('expand icon opens the bookshelf without reading', await run('!open') && await readingHistory() === before);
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
  const cursors = [await hover(...spines[0])];
  // A depth change along the viewing ray alone only enlarges the spine.
  // Pulling a book along its own binding also exposes more of its jacket.
  const leftEdge = async () => (await rows())[0][0];
  await wait(350);
  const still = await leftEdge();
  await scheme('light', 'no-preference');
  await hover(spines[0][0] + 12, spines[0][1]);
  await wait(450);
  const out = await leftEdge();
  await hover(32, 256);
  await wait(450);
  show('spine moves out along its binding and settles back', still === spines[0][0] && out < still - 6 && await leftEdge() === still);
  await scheme('light');
  await press(...spines[0]);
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

  // Inspecting a book and its caption leaves both the reader and reading history alone.
  await key('End');
  await redraw();
  await click('#wall .wall-title');
  show('caption is display only', await title() === last && await run(`!document.querySelector('#wall .wall-open-book, #wall .wall-caption:is(button, a), #wall .wall-caption :is(button, a)')`));
  await key('Escape');
  await redraw();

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
  await redraw();
  show('reading history unchanged', await readingHistory() === before);

  // Click the selected cover after its turn. The reader should resume the
  // same chapter, then Home should feature that book at its saved progress.
  await press(await coverX(), 256);
  show('second click resumes the selected book', await run(`!wall && !document.querySelector('#wall') && open?.id === 'gene' &&
    document.body.dataset.screen === 'reading' && document.querySelector('#crumbs .step').textContent === 'Home' &&
    document.querySelector('#page h2').textContent === CHAPTERS.gene[7]`));
  await key('Escape');
  await redraw();
  show('Home updates Continue reading without changing progress', await run(`tab.home && !open &&
    document.querySelector('.feature-read').item.id === 'gene' && document.querySelector('.feature-read .card-pct').textContent === '61%' &&
    items.find(item => item.id === 'geb').progress === .34`));

  await click('.feature-read');
  show('Continue reading opens the newly featured book', await run(`open?.id === 'gene' && document.body.dataset.screen === 'reading' && document.querySelector('#crumbs .step').textContent === 'Home'`));
  await key('Escape');
  await redraw();
  show('reader returns to Home', await run(`document.body.dataset.screen === 'library' && !!document.querySelector('.feature .wall-open')`));
  await until(() => run(`!!document.querySelector('.feature-stand[aria-busy="false"] canvas')`), 'the featured book after reading');
  await press(middle((await across()).grab), cy);
  show('a press on the raised book resumes it', await run(`open?.id === 'gene' && document.body.dataset.screen === 'reading' && document.querySelector('#crumbs .step').textContent === 'Home'`));
  await key('Escape');
  await redraw();

  await openShelf();
  await key('Enter');
  show('enter selects first book', await title() === first && await run('!open'));
  await key('Enter');
  show('second enter opens the selected book', await run(`!wall && open?.id === 'geb' && document.body.dataset.screen === 'reading'`));
  await key('Escape');
  await redraw();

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

  // The sample books have no covers. Give the current book a bright jacket
  // in the test library to check the same blur and dimming used by the flat tile.
  await run(`(async () => {
    const cover = new OffscreenCanvas(32, 48);
    const pen = cover.getContext('2d');
    pen.fillStyle = '#ffcc66';
    pen.fillRect(0, 0, cover.width, cover.height);
    const jpeg = await cover.convertToBlob({ type: 'image/jpeg' });
    const file = 'Books/featured.epub';
    await window.api.library.keepCover(file, new Uint8Array(await jpeg.arrayBuffer()));
    Object.assign(items.find(item => item.id === 'geb'), { file, cover: '#ffcc66', opened: Date.now() });
    choose('home');
  })()`);
  await until(() => run(`!!document.querySelector('.feature-stand[aria-busy="false"] canvas') &&
    !!document.querySelector('.feature-read .lead-haze.ready img')?.naturalWidth`), 'the blurred cover');
  show('current cover is blurred and dimmed behind the 3D book', await run(`(() => {
    const image = document.querySelector('.feature-read .lead-haze img');
    const canvas = document.querySelector('.feature-stand canvas');
    return image.src === 'book://c/' + encodeURIComponent(going().lead.file) &&
      getComputedStyle(image).filter.includes('blur(48px)') && parseFloat(getComputedStyle(image).getPropertyValue('--dim')) < 1 &&
      canvas.getContext('webgl2').getContextAttributes().alpha && !document.querySelector('.feature .lead-cover');
  })()`));

  await run(`items.find(item => item.id === 'shannon').opened = Date.now() + 1000; choose('home')`);
  show('PDF lead keeps the original tile and shelf access', await run(`!document.querySelector('.feature') && document.querySelector('.card.lead').item.id === 'shannon' && !!document.querySelector('#heading-side .wall-open')`));
  await run(`items = items.filter(item => item.kind !== 'book'); drawShelf()`);
  show('Home with no books keeps the PDF lead', await run(`!document.querySelector('.wall-open, .feature') && document.querySelector('.card.lead').item.id === 'shannon'`));

  // With no recent reading there is still a way to see the whole shelf.
  // The last row should be reachable without scrolling.
  await scheme('light');
  await run(`items = Array.from({ length: 36 }, (_, i) => ({ ...SAMPLE[0], id: 'book' + i, title: 'Book ' + (i + 1), added: i, progress: 0, cover: '#205448' })); drawShelf()`);
  show('Home with no reading in progress keeps shelf access only', await run(`!document.querySelector('.feature, .card.lead') && !!document.querySelector('#heading-side .wall-open')`));
  await openShelf();
  const many = await rows();
  const [x, y] = many.at(-1);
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
