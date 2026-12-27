// Reading aloud: a word looked up, said; and a book or an article read from the page you are
// on, each word marked as it is said, the pages turning with it.
//
// The voice is voice.js's, in the main process: it is given a sentence or two at a time and
// gives back the sound, and when in it each word is said. The sound is played here, a piece
// after a piece, the next one or two always asked for ahead of time. A place is always a
// section of the book and a place in its words (as find and the highlights have them: textOf
// in app.js), never a thing on the page, since a section's words may be taken off the page
// and set out again. (app.js is loaded after this: what is used of it here is used later.)

// The voices, by what they are kept as; the first is the one used until another is chosen.
const VOICES = [
  { id: 'af_heart', name: 'Heart', from: 'American' },
  { id: 'af_bella', name: 'Bella', from: 'American' },
  { id: 'am_michael', name: 'Michael', from: 'American' },
  { id: 'am_fenrir', name: 'Fenrir', from: 'American' },
  { id: 'bf_emma', name: 'Emma', from: 'British' },
  { id: 'bm_george', name: 'George', from: 'British' },
];
const voiceNow = () => VOICES.find(({ id }) => id === localStorage.getItem('voice')) ?? VOICES[0];

// ---------- having the voice ----------

let voiced = { state: 'none', size: 0 }; // whether it is here, or how much of it has come (voice.js)
const voiceWaits = new Set(); // what is told when that changes
function voiceHeard(now) {
  voiced = now;
  for (const tell of [...voiceWaits]) tell();
}
window.api.voice.state().then(voiceHeard);
window.api.voice.onState(voiceHeard);

/** A line that stands where the voice is wanted and is not here yet: a button that fetches
    it, then how much of it has come. Once it is here the line goes, and `then` is run. */
function voiceLine(then) {
  const made = el('div', 'voice-line');
  let shown = '';
  const draw = () => {
    if (shown && !made.isConnected) return void voiceWaits.delete(draw); // (put away meanwhile)
    if (voiced.state === 'ready') {
      voiceWaits.delete(draw);
      made.remove();
      return then();
    }
    if (shown !== voiced.state) {
      shown = voiced.state;
      const get = () => window.api.voice.get();
      if (shown === 'fetching') made.replaceChildren(el('span', '', 'Getting the voice'), el('span', 'voice-part'));
      else if (shown === 'failed') made.replaceChildren(el('span', '', 'The voice could not be fetched.'), pill('Try again', get));
      else made.replaceChildren(el('span', '', `A voice is needed first (${voiced.size} MB).`), pill('Download', get));
    }
    if (shown === 'fetching') made.lastChild.textContent = Math.floor((voiced.part ?? 0) * 100) + '%';
  };
  voiceWaits.add(draw);
  draw();
  return made;
}

// ---------- the sound ----------

const RATE = 24000; // samples in a second, as the voice gives them
// Two ways to the Mac's sound, each opened when there is first something to play on it: one
// for what is read aloud, which stops where it is when it is paused, and one for a word said by itself.
let speakers = null;
let besides = null;
const soundOn = () => (speakers ??= new AudioContext({ sampleRate: RATE })).resume();
function soundOf({ sound, rate }, on) {
  const made = on.createBuffer(1, sound.length, rate);
  const to = made.getChannelData(0);
  for (let i = 0; i < sound.length; i++) to[i] = sound[i] / 32768;
  const source = on.createBufferSource();
  source.buffer = made;
  source.connect(on.destination);
  return source;
}

let uttering = null; // the word or line being said by itself
function stopUttering() {
  uttering?.stop();
  uttering = null;
}
/** Says something by itself: a word looked up, a voice's few words in Settings. `hear` is told
    how it goes: 'wait', 'on', then '' when it is over (or 'failed'). */
async function utter(what, hear) {
  stopUttering();
  pauseAloud();
  let source = null;
  const mine = (uttering = {
    stop() {
      if (source) (source.onended = null), source.stop();
      hear('');
    },
  });
  const over = (how) => {
    if (uttering !== mine) return;
    uttering = null;
    besides.suspend();
    hear(how);
  };
  window.api.voice.hush();
  hear('wait');
  const [had] = await Promise.all([window.api.voice.say({ voice: voiceNow().id, speed: 1, ...what }), (besides ??= new AudioContext({ sampleRate: RATE })).resume()]);
  if (uttering !== mine) return;
  if (!had.sound?.length) return over(had.why ? 'failed' : '');
  source = soundOf(had, besides);
  source.onended = () => over('');
  source.start();
  hear('on');
}

/** The button that says some words, to stand after them. `about` is what is said: { text }, and
    the word on either side of it, which can settle how it is said. `wait` is given the line
    that fetches the voice, if it is not here yet. */
function hearButton(about, wait) {
  const made = el('button', 'hear');
  made.type = 'button';
  made.setAttribute('aria-label', 'Hear it');
  made.append(el('span', 'menu-icon'));
  const say = () => made.isConnected && utter({ ...about }, (how) => (made.dataset.now = how));
  let line = null;
  made.addEventListener('click', () => {
    if (made.dataset.now === 'on' || made.dataset.now === 'wait') return stopUttering();
    if (voiced.state === 'ready') return say();
    if (line?.isConnected) return;
    wait((line = voiceLine(() => (say(), wait(null)))));
  });
  return made;
}

// ---------- what is read, cut into sentences ----------

// What is passed over in silence: a note's number, and what is not prose.
const UNSAID = 'pre, math, script, style, rt, rp, [hidden], [aria-hidden="true"]';
const MARKER = /^[\s[(]*(\d{1,4}|[*†‡§¶])([\s,]+(\d{1,4}|[*†‡§¶]))*[\s\])]*$/;
function unsaid(node) {
  const about = node.parentElement;
  if (about.closest(UNSAID)) return true;
  const mark = about.closest('sup, a');
  return Boolean(mark) && MARKER.test(mark.textContent);
}
// Where a full stop does not end a sentence. (voice/sounds.js says what these are short for.)
const SHORTENED = /(?:^|[\s(“"'‘])(?:mr|mrs|ms|dr|prof|st|mt|capt|col|gen|lt|sgt|rev|hon|messrs|vs|viz|cf|fig|vols?|ch|pp?|nos?|e\.g|i\.e|\d{1,3}|\p{L})\.\s*$/iu;
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });

/** A section's sentences: where each starts and ends in the section's words, whether it is the
    last of its paragraph, and whether that is a heading. With them the words as they are to
    be said: the same, but for what is passed over, which is blank. */
function sentencesOf(index) {
  const { text, nodes } = linesOf(rootOf(index));
  let words = text;
  const blocks = [];
  for (const [node, at] of nodes) {
    if (!node.length) continue;
    if (unsaid(node)) {
      words = words.slice(0, at) + ' '.repeat(node.length) + words.slice(at + node.length);
      continue;
    }
    const block = node.parentElement.closest(BLOCK);
    if (blocks.at(-1)?.block !== block) blocks.push({ block, start: at });
    blocks.at(-1).end = at + node.length;
  }
  const all = [];
  for (const { block, start, end } of blocks) {
    const from = all.length;
    let open = null; // (a sentence whose last full stop did not end it)
    const head = /^h[1-6]$/.test(block?.localName);
    for (const { segment, index: at } of sentences.segment(words.slice(start, end))) {
      const one = open ?? { start: start + at, end: 0, head };
      one.end = start + at + segment.length;
      open = head || SHORTENED.test(segment) ? one : null; // (a heading is said as one: "Chapter 1. Loomings")
      if (!open) all.push(one);
    }
    if (open) all.push(open);
    // (Only what has something in it to say.)
    for (let i = all.length - 1; i >= from; i--) if (!/[\p{L}\p{N}]/u.test(words.slice(all[i].start, all[i].end))) all.splice(i, 1);
    if (all.length > from) all.at(-1).last = true;
  }
  return { words, all };
}

const SHORT = 60; // letters in the first piece, which is waited for, if it can end so soon at a mark
const SOONEST = 110; // or else; and in the second (what is being made when a word is clicked has to be finished first)
const LONGEST = 220; // and in those after it, which are asked for ahead of time
/** The next piece to be said from a place on: a sentence, or a few short ones of a paragraph,
    or as much of a long one as goes to a mark in it. Nothing, at the end of the section. */
function pieceFrom({ words, all }, at, most) {
  let i = all.findIndex((one) => one.end > at);
  if (i < 0) return null;
  const start = Math.max(at, all[i].start);
  while (!all[i].last && all[i + 1].end - start <= most) i++;
  const { end, last, head } = all[i];
  if (end - start <= most * 1.3) return { start, end, text: words.slice(start, end), rest: head ? 0.7 : last ? 0.5 : 0.22 };
  const piece = words.slice(start, start + most);
  const mark = [...piece.matchAll(/[;:—–,)]["”’]?\s/g)].at(-1);
  const marked = mark && mark.index > most * 0.3;
  if (most === SHORT && !marked) return pieceFrom({ words, all }, at, SOONEST);
  const cut = marked ? mark.index + mark[0].length : piece.lastIndexOf(' ') + 1 || most;
  return { start, end: start + cut, text: piece.slice(0, cut), rest: 0.06 };
}

// ---------- reading aloud ----------

const listenTool = document.querySelector('[data-tool="listen"]');
const SPEEDS = [0.8, 1, 1.2, 1.5, 1.75, 2];
const speedNow = () => (SPEEDS.includes(Number(localStorage.getItem('speed'))) ? Number(localStorage.getItem('speed')) : 1);

// What is being read aloud, if anything is: its book, the player at the page's foot, whether
// it is going (`on`), the run of sound it is in, the word being said, and whether you have
// gone elsewhere in the book meanwhile (`strayed`), when the page is left where you put it.
let aloud = null;
const spokenMark = document.createElement('div'); // where what is being said is, behind it: its sentence, and the word
spokenMark.id = 'spoken';
spokenMark.setAttribute('aria-hidden', 'true');
const spokenLines = document.createElement('div');
const spokenWord = document.createElement('div');
spokenWord.className = 'spoken-word';
spokenMark.append(spokenLines, spokenWord);
function unmarkSpoken() {
  spokenMark.remove();
  CSS.highlights.delete('spoken');
  CSS.highlights.delete('spoken-boxed');
}

/** Whether the voice can say what is in something: it is in English, as far as it says. */
const speakable = ({ language }) => !language || /^en/i.test(language);
/** Whether something can be read aloud: a book or an article the voice can say. (A PDF's words are only laid out for the eye.) */
const listenable = (shape) => !shape.pdf && speakable(shape);

function openAloud() {
  if (!book || aloud) return;
  stopUttering();
  const node = el('div', 'player');
  node.setAttribute('role', 'toolbar');
  node.setAttribute('aria-label', 'Reading aloud');
  node.addEventListener('click', letGo);
  aloud = { book, node, on: false, run: null, word: null, strayed: false, seen: '', timer: 0 };
  listenTool.classList.add('on');
  $('reading').append(node);
  $('reading').classList.add('listening');
  node.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: SOFT });
  if (voiced.state === 'ready') return drawPlayer(), playAloud();
  const mine = aloud;
  const away = playerButton('close', 'Stop reading aloud', closeAloud);
  node.classList.add('waiting');
  node.append(voiceLine(() => {
    if (aloud !== mine) return;
    drawPlayer();
    playAloud();
  }), away);
}

function closeAloud() {
  if (!aloud) return;
  const { node } = aloud;
  silence();
  clearTimeout(aloud.resting);
  aloud = null;
  pointTo(null);
  unmarkSpoken();
  $('page').classList.remove('spoken-to');
  if (menu && node.contains(menu.owner)) closeMenu();
  hideTip();
  node.remove();
  listenTool.classList.remove('on');
  $('reading').classList.remove('listening');
  speakers?.suspend();
}
/** Lets go of a button that was pressed with the pointer, so that the space bar is the voice's again. */
const letGo = (e) => e.detail && document.activeElement?.blur();
listenTool.addEventListener('click', (e) => {
  letGo(e);
  aloud ? closeAloud() : openAloud();
});
// (The voice takes a moment to be got ready: it is, as soon as it looks to be wanted.)
listenTool.addEventListener('mouseenter', () => window.api.voice.wake(voiceNow().id));

function playerButton(icon, label, run) {
  const made = el('button', 'tool');
  made.type = 'button';
  made.dataset.does = icon;
  made.dataset.tip = label;
  made.setAttribute('aria-label', label);
  made.append(el('span', 'icon'));
  made.addEventListener('click', run);
  return made;
}

/** Sets out the player: play and pause, the speed, the way back to the voice, and the cross. */
function drawPlayer() {
  const { node } = aloud;
  node.classList.remove('waiting');
  const play = playerButton('play', 'Play', () => (aloud.on ? pauseAloud() : playAloud()));
  const speed = el('button', 'player-speed');
  speed.type = 'button';
  speed.setAttribute('aria-haspopup', 'menu');
  speed.addEventListener('click', () => {
    if (menu?.owner === speed) return closeMenu();
    openMenu(SPEEDS.map((one) => ({ name: one + '×', on: one === speedNow(), run: () => setSpeed(one) })), speed, 'slim');
  });
  const back = pill('Back to the voice', () => {
    if (!aloud?.word) return;
    aloud.strayed = false;
    aloud.seen = '';
    dressPlayer();
    followVoice();
  }, 'player-back');
  back.hidden = true;
  node.replaceChildren(play, speed, back, playerButton('close', 'Stop reading aloud', closeAloud));
  Object.assign(aloud, { play, speed, back });
  dressPlayer();
}

/** Brings what the player says into line with how things are. */
function dressPlayer() {
  if (!aloud?.play) return;
  const { play, speed, back, on, strayed, stuck } = aloud;
  const label = on ? 'Pause' : 'Play';
  play.dataset.does = on ? 'pause' : 'play';
  play.setAttribute('aria-label', label);
  play.dataset.tip = label;
  if (Boolean(stuck && on) !== Boolean(play.querySelector('.tick'))) play.replaceChildren(stuck && on ? tick() : el('span', 'icon'));
  speed.textContent = speedNow() + '×';
  speed.setAttribute('aria-label', `Speed, ${speedNow()}×`);
  back.hidden = !(strayed && on);
  if (!on) stirPlayer();
}

// The player is out of sight while the voice reads and the pointer is still, as the rest of
// the reader's tools are.
function stirPlayer() {
  if (!aloud?.play) return;
  aloud.node.classList.remove('still');
  $('reading').classList.add('listening');
  clearTimeout(aloud.resting);
  aloud.resting = setTimeout(() => {
    if (!aloud?.on || aloud.stuck || aloud.strayed || menu || aloud.node.matches(':hover, :focus-within:has(:focus-visible)')) return;
    aloud.node.classList.add('still');
    $('reading').classList.remove('listening');
  }, 2600);
}
window.addEventListener('mousemove', (e) => (e.movementX || e.movementY) && stirPlayer(), { passive: true });

/** Goes on reading: from where it was stopped, if that is in sight; or else from the page you are on. */
async function playAloud() {
  const mine = aloud;
  if (!mine || mine.on) return;
  stopUttering();
  mine.on = true;
  closePicker();
  if ($('page').contains(getSelection().anchorNode)) getSelection().removeAllRanges();
  $('page').classList.add('spoken-to');
  if (mine.word && inSight()) {
    if (!mine.run) return void readFrom({ section: mine.word.section, at: mine.word.start });
    dressPlayer();
    stirPlayer();
    await soundOn();
    if (aloud === mine && mine.on) stepAloud(mine.run), pump(mine.run);
    return;
  }
  const from = await placeInSight();
  if (aloud !== mine || !mine.on) return;
  if (!from) return closeAloud();
  readFrom(from);
}
function pauseAloud() {
  if (!aloud?.on) return;
  aloud.on = false;
  $('page').classList.remove('spoken-to');
  clearTimeout(aloud.timer);
  pointTo(null);
  speakers?.suspend();
  dressPlayer();
}
function setSpeed(speed) {
  localStorage.setItem('speed', speed);
  dressPlayer();
  if (aloud?.word && aloud.run) again();
}
/** Says what comes next afresh, from the word it had come to (in another voice, or at another speed). */
function again() {
  const { section, start } = aloud.word;
  if (aloud.on) readFrom({ section, at: start });
  else silence(); // (it starts from there when it is next played)
}

/** Stops every sound of the run there is, and forgets it. */
function silence() {
  clearTimeout(aloud.timer);
  const { run } = aloud;
  aloud.run = null;
  if (!run) return;
  for (const { source } of run.queue) source.stop();
  window.api.voice.hush();
}

/** Starts a run of sound from a place. */
async function readFrom({ section, at }) {
  const mine = aloud;
  silence();
  // (`next` is where the next piece to be asked for starts; `end` is when the last one had is over.)
  const run = (mine.run = { next: { section, at }, queue: [], end: 0, had: 0, asking: false, over: false, speed: speedNow(), voice: voiceNow().id });
  mine.strayed = false;
  mine.seen = '';
  mine.stuck = true;
  dressPlayer();
  stirPlayer();
  pump(run);
  await soundOn();
  if (mine.run === run && mine.on) stepAloud(run);
}

/** Keeps a couple of pieces ready ahead of the voice. */
async function pump(run) {
  if (run.asking) return;
  run.asking = true;
  while (aloud?.run === run && aloud.on && !run.over && run.queue.length < 3) {
    const piece = await nextPiece(run);
    if (aloud?.run !== run) break;
    if (!piece) {
      run.over = true;
      break;
    }
    const had = await window.api.voice.say({ text: piece.text, voice: run.voice, speed: run.speed });
    if (aloud?.run !== run || had.hushed) break;
    if (had.why) {
      run.failed = (run.failed ?? 0) + 1;
      if (run.failed > 1) {
        pauseAloud();
        break;
      }
      continue; // (once more: its process may have been ended)
    }
    run.failed = 0;
    run.had += 1;
    run.next = { section: piece.section, at: piece.end };
    if (!had.sound.length) continue;
    const source = soundOf(had, speakers);
    const when = Math.max(run.end, speakers.currentTime + 0.05);
    source.start(when);
    const words = had.words.map((word) => ({ section: piece.section, start: piece.start + word.at, end: piece.start + word.to, from: when + word.from }));
    run.end = when + had.sound.length / had.rate + piece.rest / run.speed;
    run.queue.push({ source, words, until: when + had.sound.length / had.rate });
  }
  run.asking = false;
}

/** The piece after the last one asked for: in this section, or in the next that has any words. */
async function nextPiece(run) {
  const mine = aloud.book;
  for (let { section, at } = run.next; section < mine.parts.length; section++, at = 0) {
    mine.sentences ??= new Map();
    await fill(section);
    if (book !== mine || aloud?.run !== run) return null;
    if (!mine.sentences.has(section)) mine.sentences.set(section, sentencesOf(section));
    const piece = pieceFrom(mine.sentences.get(section), at, [SHORT, SOONEST][run.had] ?? LONGEST);
    if (piece) return { section, ...piece };
  }
  return null;
}

/** Marks the word now being said, and waits for the next. (It goes by the sound's own clock,
    and not by the frames of the screen: it is to go on with the window out of sight.) */
function stepAloud(run) {
  if (aloud?.run !== run || !aloud.on) return;
  clearTimeout(aloud.timer);
  const now = speakers.currentTime - (speakers.outputLatency || 0);
  while (run.queue.length && run.queue[0].until < now) run.queue.shift();
  pump(run);
  if (!run.queue.length && run.over) return closeAloud(); // the end of the book
  const word = run.queue[0]?.words.findLast((one) => one.from <= now + 0.01);
  const stuck = !run.queue.length && now > run.end;
  if (stuck !== Boolean(aloud.stuck)) {
    aloud.stuck = stuck;
    dressPlayer();
    if (!stuck) stirPlayer();
  }
  if (word && word !== aloud.word) {
    aloud.word = word;
    followVoice();
  }
  const next = run.queue.flatMap(({ words }) => words).find((one) => one.from > now + 0.01);
  aloud.timer = setTimeout(stepAloud, next ? Math.min(250, Math.max(8, (next.from - now) * 1000)) : 60, run);
}

/** The stretch of the page that is the word being said, if its section is on the page. */
function spokenRange() {
  const word = aloud?.word;
  if (!word || !book.fetched.has(word.section)) return null;
  const { nodes } = linesOf(rootOf(word.section));
  return nodes.length ? rangeOf(nodes, word.start, word.end) : null;
}

/** Whether the word last said is in sight. */
function inSight() {
  const { word } = aloud;
  if (book.leaf && book.leaf.section !== word.section) return false;
  const range = spokenRange();
  const box = range?.getClientRects()[0];
  if (!box) return false;
  if (book.leaf) return pageHolding(range, book.parts[word.section]) === book.leaf.page;
  const area = $('reading').getBoundingClientRect();
  return box.bottom > area.top + 40 && box.top < area.bottom - 20;
}

/** Marks the word being said, and sees that it is in sight: the page is turned, or scrolled,
    as the voice leaves it. If you have gone elsewhere, the page is left as it is until you
    come back to the voice, or it to you. */
function followVoice() {
  const { word } = aloud;
  const was = aloud.strayed;
  if (inSight()) aloud.strayed = false;
  else if (book.leaf) aloud.strayed ||= Boolean(aloud.seen) && aloud.seen !== `${book.leaf.section} ${book.leaf.page}`;
  if (was !== aloud.strayed) dressPlayer(), stirPlayer();
  if (!aloud.strayed) {
    if (book.leaf) leafTo(word);
    else bringSpoken();
  }
  if (book.leaf && !aloud.strayed) aloud.seen = `${book.leaf.section} ${book.leaf.page}`;
  laySpoken();
}

async function leafTo(word) {
  const mine = book;
  const { leaf } = mine;
  if (leaf.busy || !mine.ready) return;
  const there = leaf.section === word.section;
  const page = there ? pageHolding(spokenRange(), mine.parts[word.section]) : 0;
  if (there && page === leaf.page) return;
  const on = there ? page === leaf.page + 1 : word.section > leaf.section && leaf.page === leaf.of - 1 && mine.parts.slice(leaf.section + 1, word.section).every(bare);
  if (on) {
    await turnPage(1);
    await leafing?.updateCallbackDone.catch(() => {});
    if (aloud && book === mine && !aloud.strayed) aloud.seen = `${leaf.section} ${leaf.page}`;
    return;
  }
  await around(word.section);
  if (book !== mine || aloud?.strayed) return;
  setLeaf(word.section, 0); // (shown, so that the place in it can be found)
  const range = spokenRange();
  if (range) setLeaf(word.section, pageHolding(range, mine.parts[word.section]));
  aloud.seen = `${leaf.section} ${leaf.page}`;
  note();
}

let scrolledTo = 0; // until when the page's scrolling is the voice's doing, and not yours
function bringSpoken() {
  const reading = $('reading');
  const box = spokenRange()?.getClientRects()[0];
  if (!box || performance.now() < scrolledTo) return;
  const area = reading.getBoundingClientRect();
  if (box.top > area.top + 60 && box.bottom < area.top + area.height * 0.82) return;
  scrolledTo = performance.now() + 900;
  const still = document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  reading.scrollTo({ top: reading.scrollTop + box.top - area.top - area.height * 0.22, behavior: still ? 'instant' : 'smooth' });
}
document.getElementById('reading').addEventListener('scroll', () => {
  if (!aloud?.word || !book || book.leaf || performance.now() < scrolledTo) return;
  const gone = !inSight();
  if (gone === aloud.strayed) return;
  aloud.strayed = gone;
  dressPlayer();
  stirPlayer();
}, { passive: true });
// Other pages are made of the book when the window changes size: that is not your going elsewhere.
new ResizeObserver(() => {
  if (!aloud) return;
  if (!aloud.strayed) aloud.seen = '';
  scrolledTo = performance.now() + 300;
  laySpoken(true);
}).observe(document.getElementById('reading'));

/** Draws the marks behind the word being said and its sentence, where they now are. The
    sentence's is worked out only when it is another, or when the page may have moved. */
function laySpoken(moved) {
  const range = aloud?.word && (!book.leaf || book.leaf.section === aloud.word.section) ? spokenRange() : null;
  if (!range) return unmarkSpoken();
  const { section, start } = aloud.word;
  const page = $('page');
  const frame = page.getBoundingClientRect();
  const half = (value) => Math.round(value * 2) / 2;
  /** A box for each line of a stretch, a little wider than its words. (The word's is less so: it is not to touch the next.) */
  const lay = (into, stretch, wider) => {
    const shown = daubLines(stretch).filter((line) => !book.leaf || (line.right > frame.left + 38 && line.left < frame.right - 38));
    while (into.children.length > shown.length) into.lastChild.remove();
    while (into.children.length < shown.length) into.append(el('div'));
    shown.forEach((line, i) => {
      into.children[i].style.cssText = `width:${half(line.right - line.left) + 2 * wider}px;height:${half(line.bottom - line.top)}px;transform:translate(${half(line.left - frame.left) - wider}px,${half(line.top - frame.top)}px)`;
    });
  };
  lay(spokenWord, range, 2);
  const { all } = (book.sentences ??= new Map()).get(section) ?? book.sentences.set(section, sentencesOf(section)).get(section);
  const around = all.findLast((one) => one.start <= start);
  if (moved || spokenMark.parentNode !== page || aloud.around !== around) {
    aloud.around = around;
    const { nodes, text } = linesOf(rootOf(section));
    const end = around ? around.start + text.slice(around.start, around.end).trimEnd().length : 0;
    if (end > start) lay(spokenLines, rangeOf(nodes, around.start, end), 4);
    else spokenLines.replaceChildren();
  }
  // The word itself is turned to the paper's colour. (On a ground of its own, a boxed passage
  // of the book's, where a mark behind it would be hidden, its ground is turned with it.)
  const boxed = onBacking(range.startContainer.parentElement, book.parts[section]);
  spokenMark.classList.toggle('over-words', boxed);
  CSS.highlights.delete(boxed ? 'spoken' : 'spoken-boxed');
  CSS.highlights.set(boxed ? 'spoken-boxed' : 'spoken', new Highlight(range));
  if (spokenMark.parentNode !== page) page.append(spokenMark);
}

// ---------- reading from a word that is clicked ----------
// While the voice reads, the page is only for clicking: a click on a word, highlighted or not,
// has it go on from there, and the pointer over the words is a hand. Nothing is selected,
// highlighted or written there until it is paused, when all is as ever. (A link is followed
// still, and a click that puts something away does only that.)

const WORDLIKE = /[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu;
/** The word under a point of the window, as a place in the book; or the one before it, in the
    space after a word. Nothing where there are no words, or where a click has other work. */
function wordAt(x, y, on) {
  const part = !on.closest('a') && on.closest('#page .part');
  const section = part ? book.parts.indexOf(part) : -1;
  const caret = section >= 0 && document.caretPositionFromPoint(x, y);
  if (!caret || caret.offsetNode.nodeType !== Node.TEXT_NODE || !part.contains(caret.offsetNode) || unsaid(caret.offsetNode)) return null;
  const { text, nodes } = linesOf(rootOf(section));
  const at = offsetOf({ text, nodes }, caret.offsetNode, caret.offset);
  const from = Math.max(0, at - 60);
  const word = [...text.slice(from, at + 60).matchAll(WORDLIKE)].findLast((one) => from + one.index <= at);
  if (!word) return null;
  const start = from + word.index;
  const end = start + word[0].length;
  // (The caret is the nearest there is: the point has to be on the word, or in the space round it.)
  const near = [...rangeOf(nodes, start, Math.min(text.length, end + 1)).getClientRects()].some((box) => x >= box.left - 3 && x <= box.right + 6 && y >= box.top - 5 && y <= box.bottom + 5);
  return near ? { section, start, end } : null;
}

let pointed = null; // what of the page has the hand: only the element pointed at, so that the page is not styled afresh
function pointTo(node) {
  if (node === pointed) return;
  pointed?.removeAttribute('data-say');
  pointed = node;
  pointed?.setAttribute('data-say', '');
}

let clicking = null; // a press that may come to a click on a word: where it was
document.addEventListener('mousedown', (e) => {
  const busy = noter || menu || panel || finder || lister || dialog;
  clicking = aloud?.on && !busy && e.button === 0 && e.detail === 1 && !(e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) && $('page').contains(e.target) ? { x: e.clientX, y: e.clientY } : null;
}, true);
document.addEventListener('mouseup', (e) => {
  const from = clicking;
  clicking = null;
  if (!from || !aloud?.on || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) return;
  const word = wordAt(from.x, from.y, e.target);
  if (!word) return;
  aloud.word = word; // (marked at once, before there is any sound)
  laySpoken();
  readFrom({ section: word.section, at: word.start });
});
document.addEventListener('mousemove', (e) => {
  if (aloud?.on) pointTo($('page').contains(e.target) && wordAt(e.clientX, e.clientY, e.target) ? e.target : null);
}, { passive: true });
document.addEventListener('selectstart', (e) => {
  const at = e.target.nodeType === Node.ELEMENT_NODE ? e.target : e.target.parentElement;
  if (aloud?.on && (!at || at === document.body || $('reading').contains(at))) e.preventDefault();
});

/** Where to begin: the first sentence that starts on the page in sight; or, if none does, its first word. */
async function placeInSight() {
  const mine = book;
  let { section } = placeNow();
  await around(section);
  if (book !== mine) return null;
  if (!mine.leaf || !bare(mine.parts[section])) {
    const { text, nodes } = linesOf(rootOf(section));
    const part = mine.parts[section];
    const top = $('reading').getBoundingClientRect().top + 48;
    /** Whether a place in the words is on this page or after it: 0 on it, 1 after, -1 before. */
    const side = (at) => {
      while (at < text.length - 1 && !text[at].trim()) at++;
      const range = rangeOf(nodes, at, at + 1);
      if (mine.leaf) return Math.sign(pageHolding(range, part) - mine.leaf.page);
      const box = range.getClientRects()[0];
      return box && box.top < top ? -1 : 0;
    };
    if (nodes.length && text.trim()) {
      let low = 0;
      let high = text.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (side(middle) < 0) low = middle + 1;
        else high = middle;
      }
      const { all } = sentencesOf(section);
      const first = all.find((one) => one.start >= low);
      if (first && side(first.start) === 0) return { section, at: first.start };
      if (all.some((one) => one.end > low)) return { section, at: low && text[low - 1].trim() ? low + (/\s/.exec(text.slice(low))?.index ?? 0) : low };
    }
  }
  return section + 1 < mine.parts.length ? { section: section + 1, at: 0 } : null;
}

// The space bar stops the voice and starts it again, while the player is there; Escape puts it away (app.js).
window.addEventListener('keydown', (e) => {
  if (e.key !== ' ' || !aloud?.play || e.metaKey || e.ctrlKey || e.altKey || menu || dialog || panel || finder || lister) return;
  if (e.target.isContentEditable || e.target.closest?.('input, textarea, button')) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) aloud.on ? pauseAloud() : playAloud();
}, true);
