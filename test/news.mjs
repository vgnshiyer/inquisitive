// What's new: the dialog at the foot of Settings that lists what changed in each version, from the notes the app carries (CHANGELOG.md). Real presses, the wheel and Escape; no one is asked for anything.
import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import os from 'node:os';
import { startMock } from './helpers/aimock.mjs';
import { start } from './helpers/base.mjs';
const S = import.meta.dirname, out = S + '/out/news';
const STATE = S + '/out/fake'; mkdirSync(STATE, { recursive: true }); process.env.INQUISITIVE_TEST_STATE = STATE; // where the stand-ins note down how they were run
rmSync(out, { recursive: true, force: true }); cpSync(S + '/fixtures/library', out + '/library', { recursive: true }); mkdirSync(out + '/claude-config');
const profile = os.tmpdir() + '/inquisitive-test';
for (const f of ['assistant.json', 'connections.json']) rmSync(profile + '/' + f, { force: true });
// (Settings looks this Mac over for Claude Code each time it is opened: the stand-in answers, not the real one.)
const fake = S + '/fake/claude'; writeFileSync(STATE + '/state.json', JSON.stringify({})); chmodSync(fake, 0o755);
const mock = await startMock();
Object.assign(process.env, { INQUISITIVE_AI_ISSUER: mock.base, INQUISITIVE_AI_RESOURCE: mock.base + '/v1', INQUISITIVE_AI_CODEX: mock.base + '/codex', INQUISITIVE_AI_ANTHROPIC: mock.base + '/anthropic', INQUISITIVE_AI_CLAUDE: fake, CLAUDE_CONFIG_DIR: out + '/claude-config', INQUISITIVE_AI_SDK: S + '/fake/agent-sdk.mjs' });
const { wait, run, send, stop, logs, tab } = await start(S + '/..', out, { sample: false });
const show = (name, value) => console.log(name + '	' + JSON.stringify(value));
const box = (sel) => run(`JSON.stringify((() => { const n = document.querySelector(${JSON.stringify(sel)}); if (!n) return null; const r = n.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10); })())`).then(JSON.parse);
const press = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };
const click = async (sel) => { const b = await box(sel); if (!b) throw new Error('nothing to click: ' + sel); await press(b[0] + b[2] / 2, b[1] + b[3] / 2); };
const key = async (k) => { const base = { key: k, code: k, windowsVirtualKeyCode: k === 'Escape' ? 27 : 0 }; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }); };
const there = () => run(`JSON.stringify({ dialog: Boolean(document.querySelector('.modal.news')), focus: document.activeElement?.className || document.activeElement?.tagName })`).then(JSON.parse);
// The link is at the foot of the page: it is brought into view, then pressed where it is.
const open = async () => { await run(`document.querySelector('.set-news').scrollIntoView({ block: 'center' })`); await wait(300); await click('.set-news'); await wait(600); };
// What the app carries, as the file has it: its versions in order, and this version's number.
const notes = readFileSync(S + '/../CHANGELOG.md', 'utf8');
const versions = [...notes.matchAll(/^## (\S+)(?: - \d{4}-\d\d-\d\d)?$/gm)].map((m) => m[1]);
const version = JSON.parse(readFileSync(S + '/../package.json', 'utf8')).version;
try {
  for (let i = 0; i < 40 && !(await run(`typeof choose === 'function' && document.readyState === 'complete' && items.length > 0`)); i++) await wait(100);
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await tab('settings'); await wait(1200);
  show('0 the link', await run(`JSON.stringify({ says: document.querySelector('.set-news').textContent, after: document.querySelector('.set-foot .version').textContent === ${JSON.stringify(version)} })`).then(JSON.parse));

  // 1. Pressed, it opens the dialog: this version first, then every one the file has, each with its day and its words.
  await open();
  const listed = await run(`JSON.stringify([...document.querySelectorAll('.modal.news .news-release')].map((r) => ({ version: r.querySelector('.news-version').firstChild.textContent, day: Boolean(r.querySelector('.news-day')?.textContent), words: r.querySelector('.news-words').textContent.trim().length > 0, changes: r.querySelectorAll('.news-words li').length })))`).then(JSON.parse);
  show('1 opened', { ...(await there()), title: await run(`document.querySelector('.modal.news .modal-title').textContent`), labelled: await run(`document.querySelector('.modal.news').getAttribute('aria-labelledby') === document.querySelector('.modal.news .modal-title').id`) });
  show('1 versions', { 'this version first': listed[0]?.version === version, 'as the file has them': JSON.stringify(listed.map((l) => l.version)) === JSON.stringify(versions), 'each has a day': listed.every((l) => l.day), 'each has words': listed.every((l) => l.words), 'each lists changes': listed.every((l) => l.changes > 0) });
  show('1 nothing of it leaves the app', await run(`JSON.stringify({ links: document.querySelectorAll('.modal.news a').length, pictures: document.querySelectorAll('.modal.news img').length })`).then(JSON.parse));

  // 2. The list runs to the dialog's own edges under the title, and is what scrolls: the wheel turns it, the title stays.
  const modal = await box('.modal.news'), list = await box('.news-list'), title = await box('.modal.news .modal-title');
  show('2 laid out', { wide: modal[2], 'list to the edges': Math.abs(list[2] - (modal[2] - 2)) < 0.5, 'first version under the title': (await box('.news-version'))[0] === title[0], 'longer than it shows': await run(`document.querySelector('.news-list').scrollHeight > document.querySelector('.news-list').clientHeight`) });
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: list[0] + list[2] / 2, y: list[1] + list[3] / 2, deltaX: 0, deltaY: 400 }); await wait(500);
  show('2 wheel', { scrolled: await run(`document.querySelector('.news-list').scrollTop`), 'title stays': JSON.stringify(await box('.modal.news .modal-title')) === JSON.stringify(title) });

  // 3. Escape puts it away, and the link has the keys again; so does the cross; so does a press beside it.
  await key('Escape'); await wait(300);
  show('3 Escape', await there());
  await open(); await click('.modal.news .modal-close'); await wait(300);
  show('3 the cross', await there());
  await open(); await press(40, 400); await wait(300);
  show('3 a press beside it', await there());
  show('logs', JSON.stringify(logs.slice(0, 4)));
} finally { await stop(); mock.close(); for (const f of ['assistant.json', 'connections.json']) rmSync(profile + '/' + f, { force: true }); }
