// The model in use, named in the chat's field: in a row of its own under what is typed, with a menu of the others. Against stand-ins for ChatGPT and Claude Code, on a fresh start of the app, with real presses.
import { cpSync, rmSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import os from 'node:os';
import { startMock } from './helpers/aimock.mjs';
import { start } from './helpers/base.mjs';
const S = import.meta.dirname, out = S + '/out/model';
const STATE = S + '/out/fake'; mkdirSync(STATE, { recursive: true }); process.env.INQUISITIVE_TEST_STATE = STATE; // where the stand-ins note down how they were run
rmSync(out, { recursive: true, force: true }); cpSync(S + '/fixtures/library', out + '/library', { recursive: true }); mkdirSync(out + '/claude-config');
const profile = os.tmpdir() + '/inquisitive-test';
for (const f of ['assistant.json', 'connections.json']) rmSync(profile + '/' + f, { force: true });
const fake = S + '/fake/claude'; writeFileSync(STATE + '/state.json', JSON.stringify({ signedIn: true })); rmSync(STATE + '/calls.jsonl', { force: true }); chmodSync(fake, 0o755);
const mock = await startMock();
Object.assign(process.env, { INQUISITIVE_AI_ISSUER: mock.base, INQUISITIVE_AI_RESOURCE: mock.base + '/v1', INQUISITIVE_AI_CODEX: mock.base + '/codex', INQUISITIVE_AI_ANTHROPIC: mock.base + '/anthropic', INQUISITIVE_AI_CLAUDE: fake, CLAUDE_CONFIG_DIR: out + '/claude-config', INQUISITIVE_AI_SDK: S + '/fake/agent-sdk.mjs' });
const show = (name, value) => console.log(name + '	' + JSON.stringify(value));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let app = null; // the app as it is running now: started twice here, the second time afresh
const begin = async () => { app = await start(S + '/..', out, { sample: false }); for (let i = 0; i < 40 && !(await app.run(`typeof choose === 'function' && document.readyState === 'complete' && items.length > 0`)); i++) await app.wait(100); await app.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false }); };
const run = (expression) => app.run(expression), wait = (ms) => app.wait(ms);
const api = (call) => run(`window.api.${call}.then((r) => JSON.stringify(r ?? null), (e) => JSON.stringify({ threw: e.message }))`).then(JSON.parse);
const box = (sel) => run(`JSON.stringify((() => { const n = document.querySelector(${JSON.stringify(sel)}); if (!n) return null; const r = n.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10); })())`).then(JSON.parse);
const press = async (x, y) => { await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await app.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await app.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };
const click = async (sel) => { const b = await box(sel); if (!b) throw new Error('nothing to click: ' + sel); await press(b[0] + b[2] / 2, b[1] + b[3] / 2); };
const label = () => run(`JSON.stringify({ shown: !document.querySelector('#chat-model').hidden, says: document.querySelector('#chat-model').textContent, open: document.querySelector('#chat-model').getAttribute('aria-expanded') === 'true', arrow: getComputedStyle(document.querySelector('#chat-model .menu-icon')).rotate })`).then(JSON.parse);
const menu = () => run(`JSON.stringify([...document.querySelectorAll('.menu > *')].map((n) => n.textContent + (n.classList.contains('on') ? '*' : '')))`).then(JSON.parse);
const offered = () => run(`JSON.stringify({ whole: linked ? !linked.quick : null, 'in use': linked?.model?.name ?? null, models: (linked?.providers ?? []).filter((p) => p.enabled).map((p) => [p.name, p.models.length]) })`).then(JSON.parse);
// Chooses a row of the open menu, with a press where it is.
const pick = async (name) => { const at = await run(`JSON.stringify((() => { const n = [...document.querySelectorAll('.menu .menu-item')].find((n) => n.textContent === ${JSON.stringify(name)}); const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())`).then(JSON.parse); await press(at[0], at[1]); await wait(600); };
// A book, and the chat beside it; then until the model's name has come (or it is plain that it will not).
const chat = async () => { await run(`[...document.querySelectorAll('.card')].find((c) => c.item.kind === 'book').click()`); await wait(1800); await run(`document.body.dataset.bar = 'shown'`); await wait(250); await click('[data-tool="ask"]'); for (let i = 0; i < 30 && (await run(`document.querySelector('#chat-model').hidden`)); i++) await wait(100); await wait(500); };
try {
  // 0. ChatGPT is signed in to and Claude connected, in one run of the app. Then the app is quit.
  await begin();
  await run(`(window.__signed = undefined, window.api.assistant.signIn('codex').then((r) => (window.__signed = r)), 0)`);
  { let url = null; for (let i = 0; i < 40 && !url; i++) { await wait(50); url = await run(`window.api.assistant.pending()`); } await (await fetch(url)).text(); for (let i = 0; i < 60 && (await run(`window.__signed === undefined`)); i++) await wait(50); }
  show('0 connected', [(await api(`connections.connect('k1')`)).ok, await api(`connections.view()`).then((v) => [v.model?.name, v.providers.filter((p) => p.enabled).map((p) => [p.name, p.models.length])])]);
  show('0 logs of the first run', JSON.stringify(app.logs.slice(0, 4)));
  await app.stop(); await pause(1500);

  // 1. A fresh start: what is known at once leaves ChatGPT's models out, so no model is named yet. Settings is never opened.
  await begin();
  show('1 at the start', { ...(await offered()), label: await label() });
  // Opening the chat asks for what is connected in full: the model in use is named, and its menu lists both connections' models.
  await chat();
  show('1 the chat opened', { ...(await offered()), label: await label() });

  // 2. The field has two rows: what is typed across the first; under it the model at the left, where the typing starts, and the button that asks at the right.
  const form = await box('#chat-form'), field = await box('#chat-field'), model = await box('#chat-model'), name = await box('#chat-model > span'), ask = await box('#chat-send');
  show('2 two rows', { tall: form[3], 'the typing has the width': field[2] === form[2] - 12, 'the model under it': model[1] >= field[1] + field[3], 'its name starts with the typing': name[0] === field[0] + 10, 'the button at the right': ask[0] + ask[2] === field[0] + field[2], 'in one row': model[1] === ask[1] && model[3] === ask[3] });

  // 3. Pressed, its menu opens over the field, clear of it, its left edge on the field's: every model, the one in use marked. The arrow turns to point down.
  await click('#chat-model'); await wait(450);
  const list = await box('.menu');
  show('3 its menu', { rows: await menu(), label: await label(), 'left edge on the field': list[0] === form[0], 'over it, clear': Math.round((form[1] - (list[1] + list[3])) * 10) / 10 });
  // One chosen is the model in use from then on, here and as the app keeps it.
  await pick('Claude Sonnet');
  show('3 chosen', { label: await label(), kept: (await api(`connections.view()`)).model, menu: await run(`Boolean(document.querySelector('.menu'))`) });
  // Pressed while its menu is open, it closes it.
  await click('#chat-model'); await wait(350); const once = await run(`Boolean(document.querySelector('.menu'))`); await click('#chat-model'); await wait(350);
  show('3 pressed twice', [once, await run(`Boolean(document.querySelector('.menu'))`), (await label()).open]);

  // 4. With one model to choose from there is nothing to name: Claude switched off, the field is one row again; on again, two.
  await run(`window.api.connections.enable('claude', false).then(relinked).then(() => 0)`); await wait(400);
  show('4 one model', { ...(await offered()), label: await label(), tall: (await box('#chat-form'))[3] });
  await run(`window.api.connections.enable('claude', true).then(relinked).then(() => 0)`); await wait(400);
  show('4 several again', { label: await label(), tall: (await box('#chat-form'))[3] });

  // 5. Settings names the same model, and its own menu still opens under its button, right edge on right edge.
  await run(`(showLibrary(), 0)`); await wait(1200); await app.tab('settings'); await wait(1200);
  await run(`document.querySelector('.set-button.select:not(.voice-pick)').scrollIntoView({ block: 'center' })`); await wait(300);
  const select = await box('.set-button.select:not(.voice-pick)'); await click('.set-button.select:not(.voice-pick)'); await wait(450);
  const under = await box('.menu');
  show('5 in Settings', { says: await run(`document.querySelector('.set-button.select:not(.voice-pick)').textContent`), rows: await menu(), 'under its button': Math.round((under[1] - (select[1] + select[3])) * 10) / 10, 'right edges together': Math.abs(under[0] + under[2] - (select[0] + select[2])) < 0.5 });
  show('logs', JSON.stringify(app.logs.slice(0, 4)));
} finally { await app?.stop(); mock.close(); for (const f of ['assistant.json', 'connections.json']) rmSync(profile + '/' + f, { force: true }); }
