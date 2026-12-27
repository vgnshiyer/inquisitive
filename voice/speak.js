// The voice itself, in a process of its own (voice.js starts it when something is to be said,
// and ends it when nothing has been for a while, which gives its memory back).
//
// It is sent { say, text, voice, speed, before, after } and answers each with
// { said, sound, rate, words }: the sound as 16-bit samples, trimmed of the quiet at its ends,
// and each word's place in the text with when it is said, in seconds. { hush } forgets what is
// still waiting to be said; { wake } gets a voice ready.
const fs = require('fs');
const path = require('path');
const ort = require('onnxruntime-node');
const { sounds } = require('./sounds.js');

const folder = process.argv[2];
const RATE = 24000;
const MOST = 440; // (sounds in one go; the voice takes 510)

const letters = JSON.parse(fs.readFileSync(path.join(folder, 'tokenizer.json'), 'utf8')).model.vocab;
// Three threads speak about five times faster than the speech lasts, and leave the window its
// own; without the memory pool the process holds less than half as much between pieces.
const model = ort.InferenceSession.create(path.join(folder, 'model.onnx'), { intraOpNumThreads: 3, enableCpuMemArena: false, enableMemPattern: false });
const accents = {};
const accent = (name) => (accents[name] ??= sounds(folder, name));
const voices = {};
const voiceOf = (name) => {
  if (!voices[name]) {
    const bytes = fs.readFileSync(path.join(folder, `${name}.bin`));
    voices[name] = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  }
  return voices[name];
};

async function speak(tokens, voice, speed) {
  const ids = [0];
  const owners = [null]; // (the word each sound belongs to)
  for (const token of tokens) {
    for (const one of token.said) {
      if (letters[one] === undefined) continue;
      ids.push(letters[one]);
      owners.push(token.word ? token : null);
    }
  }
  if (!owners.some(Boolean)) return { sound: new Float32Array(0), words: [] };
  ids.push(0);
  owners.push(null);
  const style = voiceOf(voice);
  const row = Math.min(ids.length - 2, 509) * 256;
  const { waveform, durations } = await (await model).run({
    input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    style: new ort.Tensor('float32', style.slice(row, row + 256), [1, 256]),
    speed: new ort.Tensor('float32', [speed], [1]),
  });
  const wave = waveform.data;
  const long = Array.from(durations.data, Number);
  const unit = wave.length / long.reduce((sum, one) => sum + one, 0);

  // The quiet at both ends goes: how long to wait between two pieces is for the page to say.
  let from = 0;
  let to = wave.length;
  const loud = (at) => { let most = 0; for (let i = at; i < Math.min(at + 240, wave.length); i += 1) most = Math.max(most, Math.abs(wave[i])); return most > 0.012; };
  while (from < wave.length && !loud(from)) from += 240;
  while (to > from + 240 && !loud(to - 240)) to -= 240;
  from = Math.max(0, from - RATE * 0.03);
  to = Math.min(wave.length, to + RATE * 0.06);

  const words = [];
  let at = 0;
  for (let i = 0; i < ids.length; i += 1) {
    const until = at + long[i] * unit;
    const owner = owners[i];
    if (owner && words.at(-1)?.owner === owner) words.at(-1).until = until;
    else if (owner) words.push({ owner, from: at, until });
    at = until;
  }
  const when = (samples) => Math.min(Math.max(samples - from, 0), to - from) / RATE;
  return { sound: wave.slice(from, to), words: words.map(({ owner, from: start, until }) => ({ at: owner.at, to: owner.to, from: when(start), until: when(until) })) };
}

// A text too long for one go is said in parts, cut at a mark, or else between two words.
function parts(tokens) {
  const all = [];
  let part = [];
  let size = 0;
  for (const token of tokens) {
    if (size + token.said.length > MOST) {
      let cut = part.findLastIndex((one) => /[;:,.!?—…)]/.test(one.said) && !one.word) + 1;
      if (cut < part.length / 3) cut = part.findLastIndex((one) => one.said === ' ') + 1 || part.length;
      all.push(part.slice(0, cut));
      part = part.slice(cut);
      size = part.reduce((sum, one) => sum + one.said.length, 0);
    }
    part.push(token);
    size += token.said.length;
  }
  return [...all, part].filter((one) => one.length);
}

const accentOf = (voice) => (voice[0] === 'b' ? 'gb' : 'us');
async function say({ text, voice, speed, before, after }) {
  const all = [];
  for (const part of parts(accent(accentOf(voice))(text, before, after))) all.push(await speak(part, voice, speed));
  const gap = Math.round((RATE * 0.12) / speed);
  const sound = new Int16Array(all.reduce((sum, one) => sum + one.sound.length, 0) + gap * Math.max(0, all.length - 1));
  const words = [];
  let at = 0;
  for (const one of all) {
    for (let i = 0; i < one.sound.length; i += 1) sound[at + i] = Math.max(-1, Math.min(1, one.sound[i])) * 32767;
    for (const word of one.words) words.push({ ...word, from: word.from + at / RATE, until: word.until + at / RATE });
    at += one.sound.length + gap;
  }
  return { sound, rate: RATE, words };
}

let waiting = [];
let busy = false;
async function next() {
  if (busy) return;
  busy = true;
  while (waiting.length) {
    const one = waiting.shift();
    try {
      process.parentPort.postMessage({ said: one.say, ...(await say(one)) });
    } catch (error) {
      process.parentPort.postMessage({ said: one.say, why: String(error?.message || error) });
    }
  }
  busy = false;
}
process.parentPort.on('message', async ({ data }) => {
  if (data.wake) {
    accent(accentOf(data.wake));
    voiceOf(data.wake);
    return void (await model);
  }
  if (data.hush) waiting = [];
  else waiting.push(data);
  next();
});
