// The voice that reads aloud: having it, and having it say things.
//
// It speaks on this Mac, with nothing sent anywhere. It is too big to come with the app
// (about 112 MB), so it is fetched once, when it is first wanted, and kept in the app's own
// folder. Each file is of one fixed version, and is only taken when it is exactly that. What
// it is made of:
//   - Kokoro 82M (Apache-2.0), the voice itself, in the form ONNX Runtime opens
//   - the dictionaries of Misaki (Apache-2.0), and Carnegie Mellon's (its own licence, much
//     like BSD's), for how words are said (voice/sounds.js)
// The speaking is done in a process of its own (voice/speak.js), started when something is to
// be said, and ended once nothing has been for a while.
const { app, ipcMain, utilityProcess } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KOKORO = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/dd4401a9add81ac692d20e240d22ec9dda82cc29/';
const MISAKI = 'https://raw.githubusercontent.com/hexgrad/misaki/fba1236595f2d2bf21d414ba6e57d25256afada3/misaki/data/';
const CMU = 'https://raw.githubusercontent.com/cmusphinx/cmudict/74790861f652b15e4ac49015a90074ad62a27690/';
// [what it is kept as, where it comes from, its size, its SHA-256]
const FILES = [
  ['tokenizer.json', KOKORO + 'tokenizer.json', 3497, '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'],
  ['us_gold.json', MISAKI + 'us_gold.json', 3000469, 'dc414872a49a28ae6c141463d502fd945f3b2fde040484fdc47d00cc4612686f'],
  ['us_silver.json', MISAKI + 'us_silver.json', 3099517, 'de8f67be911bb6c659187b4a65fd966b6a30e56350e0f790d763210b053ac475'],
  ['gb_gold.json', MISAKI + 'gb_gold.json', 2838552, '29e62f4b60261c88f7f3c2c7811ca3825978948090b72d2b27d565b729282f71'],
  ['gb_silver.json', MISAKI + 'gb_silver.json', 3663898, '48131e2d92ccc41655f4543e87e0f938e71463eb5a54be7f0693bb712ebb6bce'],
  ['cmudict.dict', CMU + 'cmudict.dict', 3618488, '81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22'],
  ['af_heart.bin', KOKORO + 'voices/af_heart.bin', 522240, 'd583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b'],
  ['af_bella.bin', KOKORO + 'voices/af_bella.bin', 522240, 'f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b'],
  ['am_michael.bin', KOKORO + 'voices/am_michael.bin', 522240, '1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1'],
  ['am_fenrir.bin', KOKORO + 'voices/am_fenrir.bin', 522240, 'c27989f741f7ee34d273a39d8a595cc0837d35f5ced9a29b7cc162614616df43'],
  ['bf_emma.bin', KOKORO + 'voices/bf_emma.bin', 522240, '669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73'],
  ['bm_george.bin', KOKORO + 'voices/bm_george.bin', 522240, 'c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc'],
  ['model.onnx', KOKORO + 'onnx/model_quantized.onnx', 92361055, 'c0c02b3299fd97c34ea92a98e6d41eaa1a739c8f77bf685aac34bd7b34c1132c'],
];
const WHOLE = FILES.reduce((sum, [, , size]) => sum + size, 0);
const VOICES = FILES.map(([name]) => name).filter((name) => /^[ab][fm]_/.test(name)).map((name) => name.slice(0, -4));

// A test run says where its voice is (INQUISITIVE_VOICE), and fetches from nowhere unless it
// is told where the stand-in for these addresses is (INQUISITIVE_VOICE_FROM).
const testing = Boolean(process.env.INQUISITIVE_HEADLESS || process.env.INQUISITIVE_LIBRARY);
const folder = () => process.env.INQUISITIVE_VOICE || path.join(app.getPath('userData'), 'voice');
const from = (name, address) => (testing ? process.env.INQUISITIVE_VOICE_FROM && `${process.env.INQUISITIVE_VOICE_FROM}/${name}` : address);

const have = ([name, , size]) => {
  try {
    return fs.statSync(path.join(folder(), name)).size === size;
  } catch {
    return false;
  }
};

let state = null; // { state: 'none', 'fetching' (with part, 0 to 1), 'ready' or 'failed' }
let told = () => {};
const now = () => ({ ...(state ??= { state: FILES.every(have) ? 'ready' : 'none' }), size: Math.round(WHOLE / 1e6) });
function become(next) {
  state = next;
  told(now());
}

const sum = (file) => new Promise((done, failed) => {
  const hash = crypto.createHash('sha256');
  fs.createReadStream(file).on('error', failed).on('data', (chunk) => hash.update(chunk)).on('end', () => done(hash.digest('hex')));
});

/** Fetch what is missing of the voice. What came whole before a connection was lost is not fetched again. */
async function get(fetched) {
  if (now().state === 'fetching' || now().state === 'ready') return;
  become({ state: 'fetching', part: 0 });
  let got = 0;
  try {
    fs.mkdirSync(folder(), { recursive: true });
    for (const file of FILES) {
      const [name, address, size, exactly] = file;
      if (!have(file)) {
        const url = from(name, address);
        if (!url) throw new Error('nowhere to fetch from');
        const coming = path.join(folder(), name + '.part');
        let heard = 0;
        await fetched(url, coming, (part) => {
          if ((got + part * size) / WHOLE - heard < 0.005) return;
          heard = (got + part * size) / WHOLE;
          become({ state: 'fetching', part: heard });
        });
        if ((await sum(coming)) !== exactly) {
          fs.rmSync(coming, { force: true });
          throw new Error(`${name} is not what it should be`);
        }
        fs.renameSync(coming, path.join(folder(), name));
      }
      got += size;
      become({ state: 'fetching', part: got / WHOLE });
    }
    become({ state: 'ready' });
  } catch (error) {
    console.error('The voice was not fetched:', error.message);
    become({ state: 'failed' });
  }
}

let speaker = null;
let resting = null;
let count = 0;
const asked = new Map(); // what is being said: number → how to answer
const REST = 90 * 1000;

function start() {
  const mine = utilityProcess.fork(path.join(__dirname, 'voice', 'speak.js'), [folder()], { serviceName: 'Inquisitive Voice' });
  mine.on('message', ({ said, ...rest }) => {
    asked.get(said)?.(rest);
    asked.delete(said);
    if (!asked.size) settle();
  });
  mine.on('exit', () => {
    if (speaker !== mine) return;
    speaker = null;
    for (const answer of asked.values()) answer({ why: 'the voice stopped' });
    asked.clear();
  });
  return mine;
}
function settle() {
  clearTimeout(resting);
  resting = setTimeout(() => {
    const done = speaker;
    speaker = null;
    done?.kill();
  }, REST);
}

/** Say something: { sound, rate, words }, { why } when it could not be, or { hushed } when it was called off. */
function say({ text, voice, speed, before, after }) {
  if (now().state !== 'ready') return { why: 'no voice' };
  clearTimeout(resting);
  speaker ??= start();
  count += 1;
  const mine = count;
  return new Promise((answer) => {
    asked.set(mine, answer);
    speaker.postMessage({ say: mine, text: String(text).slice(0, 5000), voice: VOICES.includes(voice) ? voice : VOICES[0], speed: Math.min(2.5, Math.max(0.5, Number(speed) || 1)), before: String(before ?? ''), after: String(after ?? '') });
  });
}
/** Have the voice ready to answer at once: something is about to be said. */
function wake(voice) {
  if (now().state !== 'ready') return;
  speaker ??= start();
  speaker.postMessage({ wake: VOICES.includes(voice) ? voice : VOICES[0] });
  if (!asked.size) settle();
}
/** Leave unsaid what is still to be said. */
function hush() {
  speaker?.postMessage({ hush: true });
  for (const answer of asked.values()) answer({ hushed: true });
  asked.clear();
  if (speaker) settle();
}

/** Answer the window: `fetched` fetches an address into a file (main.js), `tell` passes on how that is going. */
function listen({ fetched, tell }) {
  told = tell;
  ipcMain.handle('voice:state', now);
  ipcMain.on('voice:get', () => get(fetched));
  ipcMain.handle('voice:say', (event, what) => say(what));
  ipcMain.on('voice:hush', hush);
  ipcMain.on('voice:wake', (event, voice) => wake(voice));
}

module.exports = { listen };
