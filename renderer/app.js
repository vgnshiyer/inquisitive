'use strict';

// A rail of tabs, the library beside it, and a page that takes the window when something is
// opened. The library is kept by the main process (library.js): the books in a folder, and a
// file of what is known about them. EPUBs and PDFs can be added and read, and articles saved
// from the web. Opened with ?sample the app shows the stand-ins below instead, and keeps
// nothing: that is for working on how it looks.
// The stand-in books' chapters, for the reader's contents.
const CHAPTERS = {
  geb: ['The MU-puzzle', 'Meaning and Form in Mathematics', 'Figure and Ground', 'Consistency, Completeness, and Geometry', 'Recursive Structures and Processes', 'The Location of Meaning', 'The Propositional Calculus', 'Typographical Number Theory', 'Mumon and Gödel', 'Levels of Description, and Computer Systems', 'Brains and Thoughts', 'Minds and Thoughts', 'BlooP and FlooP and GlooP', 'On Formally Undecidable Propositions of TNT and Related Systems', 'Jumping out of the System', 'Self-Ref and Self-Rep', 'Church, Turing, Tarski, and Others', 'Artificial Intelligence: Retrospects', 'Artificial Intelligence: Prospects', 'Strange Loops, Or Tangled Hierarchies'],
  state: ['Nature and Space', 'Cities, People, and Language', 'Authoritarian High Modernism', 'The High-Modernist City', 'The Revolutionary Party', 'Soviet Collectivization, Capitalist Dreams', 'Compulsory Villagization in Tanzania', 'Taming Nature', 'Thin Simplifications and Practical Knowledge', 'Conclusion'],
  gene: ['Why Are People?', 'The Replicators', 'Immortal Coils', 'The Gene Machine', 'Aggression: Stability and the Selfish Machine', 'Genesmanship', 'Family Planning', 'Battle of the Generations', 'Battle of the Sexes', 'You Scratch My Back, I’ll Ride on Yours', 'Memes: The New Replicators', 'Nice Guys Finish First', 'The Long Reach of the Gene'],
  hamming: ['Orientation', 'Foundations of the Digital Revolution', 'History of Computers: Hardware', 'History of Computers: Software', 'History of Computer Applications', 'Limits of Computer Applications: AI I', 'Artificial Intelligence II', 'Artificial Intelligence III', 'n-Dimensional Space', 'Coding Theory I', 'Coding Theory II', 'Error-Correcting Codes', 'Information Theory', 'Digital Filters I', 'Digital Filters II', 'Digital Filters III', 'Digital Filters IV', 'Simulation I', 'Simulation II', 'Simulation III', 'Fiber Optics', 'Computer-Aided Instruction', 'Mathematics', 'Quantum Mechanics', 'Creativity', 'Experts', 'Unreliable Data', 'Systems Engineering', 'You Get What You Measure', 'You and Your Research'],
};
// The stand-in items. A book also has its chapters, and the one it is open at. Their dates
// are written as days ago, and turned into times when they are used.
const SAMPLE = [
  { id: 'geb', kind: 'book', title: 'Gödel, Escher, Bach', author: 'Douglas Hofstadter', pages: 777, progress: 0.34, added: 40, opened: 0, collection: 'math', chapters: CHAPTERS.geb, chapter: 7 },
  { id: 'shannon', kind: 'pdf', title: 'A Mathematical Theory of Communication', author: 'Claude Shannon', pages: 55, progress: 0.12, added: 12, opened: 3, collection: 'math' },
  { id: 'research', kind: 'article', title: 'You and Your Research', author: 'Richard Hamming', minutes: 45, progress: 1, added: 30, opened: 20, finished: 20, collection: 'science' },
  { id: 'state', kind: 'book', title: 'Seeing Like a State', author: 'James C. Scott', pages: 445, progress: 0, added: 2, collection: 'society', chapters: CHAPTERS.state, chapter: 1 },
  { id: 'bitter', kind: 'article', title: 'The Bitter Lesson', author: 'Rich Sutton', minutes: 6, progress: 1, added: 9, opened: 9, finished: 9, collection: 'computing' },
  { id: 'gene', kind: 'book', title: 'The Selfish Gene', author: 'Richard Dawkins', pages: 360, progress: 0.61, added: 25, opened: 1, collection: 'science', chapters: CHAPTERS.gene, chapter: 8 },
  { id: 'attention', kind: 'pdf', title: 'Attention Is All You Need', author: 'Ashish Vaswani and others', pages: 15, progress: 0, added: 1, collection: 'computing' },
  { id: 'hamming', kind: 'book', title: 'The Art of Doing Science and Engineering', author: 'Richard Hamming', pages: 376, progress: 0.08, added: 5, opened: 6, chapters: CHAPTERS.hamming, chapter: 3 }, // in no collection
];

const KINDS = { book: 'Book', pdf: 'PDF', article: 'Article' };
// The collections: each a name and a colour (a number from style.css), which its items wear.
// Both can be changed on the Collections page. Nothing is kept between runs yet.
const collections = [
  { id: 'math', name: 'Mathematics', hue: 1 },
  { id: 'science', name: 'Science', hue: 0 },
  { id: 'society', name: 'Society', hue: 6 },
  { id: 'computing', name: 'Computing', hue: 3 },
];
// The colours, by number (a collection keeps its colour's number, and the stylesheet knows
// each by it). 7 is the plain one, of an item in no collection; the rest are a collection's
// to take, and TINTS is those in the order they are offered.
const HUES = ['Green', 'Violet', 'Yellow', 'Blue', 'Tan', 'Pink', 'Orange', 'Plain', 'Red', 'Teal', 'Indigo', 'Plum', 'Slate'];
const PLAIN = 7; // the colour of an item in no collection
const TINTS = HUES.map((_, hue) => hue).filter((hue) => hue !== PLAIN);

// On Library and Collections: the kinds that can be shown (as a button says it, and as a
// sentence does), and the orders the items can be put in, in the groups the sort menu shows.
const FILTERS = [
  ['all', 'All', 'items'],
  ['book', 'Books', 'books'],
  ['pdf', 'PDFs', 'PDFs'],
  ['article', 'Articles', 'articles'],
];
const when = (time) => time ?? 0; // something never opened was opened longest ago
const SORTS = [
  ['Last opened', [['opened', 'Recently opened', (a, b) => when(b.opened) - when(a.opened)], ['unopened', 'Longest unopened', (a, b) => when(a.opened) - when(b.opened)]]],
  ['Date added', [['added', 'Recently added', (a, b) => b.added - a.added], ['oldest', 'Oldest added', (a, b) => a.added - b.added]]],
  ['Title', [['az', 'A → Z', (a, b) => a.title.localeCompare(b.title)], ['za', 'Z → A', (a, b) => b.title.localeCompare(a.title)]]],
  ['Progress', [['most', 'Most read', (a, b) => b.progress - a.progress], ['least', 'Least read', (a, b) => a.progress - b.progress]]],
];
/** The order with this name: [its name, what a button calls it, how it compares two items]. */
const sortOf = (id) => SORTS.flatMap(([, orders]) => orders).find(([key]) => key === id);

const RECENT = 4; // how many lines a list under Home's tiles shows at the least (it shows as many as fit the window)
const MORE = 2; // how many started books stand on Home after the one to carry on with
const STALE = 30; // days unopened after which a started item leaves Home (it stays in Library)
const NEAR = 0.8; // how far through a thing is close to finishing

// The tabs on the rail (their buttons are in index.html). Home is a page of its own: what to
// carry on with, and what is new. Library, Finished and Collections are ways of looking at
// the library; Collections is a page of shelves, one for each collection.
const TABS = [
  { id: 'home', name: 'Home', home: true },
  { id: 'library', name: 'Library', test: () => true, tools: true },
  { id: 'finished', name: 'Finished', test: (item) => item.progress >= 1, dated: true, empty: 'What you finish reading is kept here.' },
  { id: 'highlights', name: 'Highlights', lights: true }, // all that is highlighted, on one sheet that has the whole window: not on the rail, but reached from Home's highlight
  { id: 'collections', name: 'Collections', shelves: true },
  { id: 'settings', name: 'Settings', settings: true }, // a page of its own: the app's settings
];

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const DAY = 864e5;
/** How many days ago a time was, by the calendar: 0 for today, 1 for yesterday. */
const daysSince = (time) => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / DAY);

// Opened with ?sample (main.js does it when INQUISITIVE_SAMPLE is set), the app shows the
// stand-ins and keeps nothing. Otherwise its items and collections are the library's, which
// arrive a moment after the window opens (see the foot of this file) and are kept as they
// change (save).
const SAMPLING = new URLSearchParams(location.search).has('sample');
// The window is glass, but in a run off the screen (main.js), and the desktop shows through
// it unless that is turned off in Settings: then the page lays its own ground over it.
const GLASS = new URLSearchParams(location.search).has('glass');
let glazed = GLASS && localStorage.getItem('glass') !== 'off';
document.documentElement.toggleAttribute('data-glass', glazed);
const past = (days) => (days == null ? undefined : Date.now() - days * DAY);
let items = SAMPLING ? SAMPLE.map((item) => ({ ...item, added: past(item.added), opened: past(item.opened), finished: past(item.finished) })) : [];
if (!SAMPLING) collections.length = 0;

let kept = null; // the library as it was last kept: nothing, until it has arrived
let keeping = 0;

/** Keeps the library, a moment after it last changed; at once, if asked. Nothing is kept
    before the library has arrived: until then what the window holds is not the library but
    an empty place for it, and keeping that would write over the real one. */
function save(now) {
  if (SAMPLING) return;
  clearTimeout(keeping);
  const write = () => {
    if (kept === null) return;
    const state = JSON.stringify({ items, collections, read: spent });
    if (state === kept) return;
    kept = state;
    window.api.library.save(JSON.parse(state));
  };
  if (now) write();
  else keeping = setTimeout(write, 400);
}
window.addEventListener('beforeunload', () => save(true));

// ---------- how long you read ----------
// Kept by the day, in seconds: { '2026-11-26': 1840 }, in the library's own file (as `read`). The clock
// runs while something is open in the reader, the window is in front, and there has been
// some sign of you (a scroll, a key, the pointer) in the last few minutes.
const TICK = 15; // seconds between one count and the next
const IDLE = 180; // seconds without a sign of you after which the clock stops
const dayOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
/** A day so many days back from today. */
const daysBack = (n) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - n);
  return date;
};
// (With the stand-ins: a week of made-up reading, so that Home has something to show.)
let spent = SAMPLING ? Object.fromEntries([12, 20, 41, 88, 0, 62, 35].map((minutes, n) => [dayOf(daysBack(n)), minutes * 60]).filter(([, seconds]) => seconds)) : {};
let stirred = 0; // when you last did anything
for (const sign of ['keydown', 'mousedown', 'mousemove', 'wheel', 'scroll']) window.addEventListener(sign, () => (stirred = Date.now()), { passive: true, capture: true });
const attending = () => Boolean(open) && ((!document.hidden && document.hasFocus() && Date.now() - stirred < IDLE * 1000) || Boolean(aloud?.on)); // (listening is reading, wherever you look)
/** Adds to today's reading. */
function count(seconds) {
  const day = dayOf(new Date());
  spent[day] = (spent[day] ?? 0) + seconds;
  save();
}
setInterval(() => attending() && count(TICK), TICK * 1000);

/** A length of time, in hours and minutes: "42 min", "3 h 12 min". */
function span(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  return hours ? (minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`) : `${minutes} min`;
}

/** The seven days of this week, each with how long was read on it. (A week begins on the day
    it does where you are: Monday in most places, Sunday in some.) */
function week() {
  let first = 1; // 1 is Monday, 7 Sunday
  try {
    const locale = new Intl.Locale(navigator.language);
    first = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1;
  } catch {
    // not somewhere that says: Monday
  }
  const gone = (new Date().getDay() - (first % 7) + 7) % 7; // days of this week before today
  return Array.from({ length: 7 }, (_, n) => {
    const date = daysBack(gone - n);
    return { date, seconds: spent[dayOf(date)] ?? 0, ahead: n > gone };
  });
}

// How long you mean to read each day, in minutes: half an hour until you say otherwise (from
// Home's tile, or in Settings). There is always one.
const GOAL = { first: 30, most: 1440 };
let goal = (() => {
  const kept = Number(localStorage.getItem('goal'));
  return Number.isInteger(kept) && kept >= 1 && kept <= GOAL.most ? kept : GOAL.first;
})();

/** The dialog that sets the day's goal: a number of minutes. */
function openGoal() {
  const form = el('form', 'modal details');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'goal-title');
  const heading = el('h2', 'modal-title', 'Daily goal');
  heading.id = 'goal-title';
  const head = el('div', 'modal-head');
  head.append(heading);

  const field = el('input', 'add-field details-field');
  field.type = 'text';
  field.inputMode = 'numeric';
  field.maxLength = 4;
  field.value = String(goal);
  field.placeholder = String(GOAL.first);
  field.spellcheck = false;
  field.autocomplete = 'off';
  const named = el('label', 'details-name', 'Minutes a day');
  named.append(field);

  const set = (minutes) => {
    localStorage.setItem('goal', String((goal = minutes)));
    closeDialog();
    if (tab.settings) settled?.();
    else drawShelf();
  };
  const cancel = el('button', 'set-button', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', closeDialog);
  const keep = el('button', 'set-button filing-go', 'Save');
  const able = () => (keep.disabled = !(Number(field.value) >= 1 && Number(field.value) <= GOAL.most)); // a goal is a number of minutes in a day
  field.addEventListener('input', () => {
    field.value = field.value.replace(/\D/g, '');
    able();
  });
  able();
  const foot = el('div', 'filing-foot');
  foot.append(cancel, keep);
  form.append(head, named, foot);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!keep.disabled) set(Number(field.value));
  });
  openDialog(form, false);
  field.focus();
  field.select();
}

/** Today's reading against the day's goal, as a ring: as much of it drawn as has been read,
    from the top round, and all of it once the goal is met. In its middle, how long today. */
function goalRing(seconds, aim) {
  const NS = 'http://www.w3.org/2000/svg';
  const R = 42; // (in a square of 96, with a line of 8: style.css)
  const circle = (name) => {
    const made = document.createElementNS(NS, 'circle');
    made.setAttribute('class', name);
    made.setAttribute('cx', '48');
    made.setAttribute('cy', '48');
    made.setAttribute('r', String(R));
    return made;
  };
  const drawn = document.createElementNS(NS, 'svg');
  drawn.setAttribute('class', 'goal-ring');
  drawn.setAttribute('viewBox', '0 0 96 96');
  drawn.setAttribute('aria-hidden', 'true'); // (the button it is in says it)
  drawn.append(circle('ring-track'));
  const done = Math.min(1, seconds / aim);
  if (done > 0) {
    // (The line's round ends reach half its width past the arc at either end: see ring.)
    const round = 2 * Math.PI * R;
    const arc = circle('ring-done');
    arc.setAttribute('stroke-dasharray', done >= 1 ? 'none' : `${Math.max(0.01, done * round - 8)} ${round}`);
    drawn.append(arc);
  }
  const minutes = seconds ? Math.max(1, Math.round(seconds / 60)) : 0;
  const now = el('div', 'goal-now');
  now.append(
    el('span', 'goal-count', minutes < 60 ? String(minutes) : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`),
    el('span', 'goal-unit', minutes < 60 ? 'min' : 'h'),
  );
  const made = el('div', 'goal');
  made.append(drawn, now);
  return made;
}

/** On Home, two tiles across: how long you have read this week, and under it a bar for each
    of its days, each over its day's letter. Today's is in the ink; a day with nothing read is
    a mark on the line, and a day still to come a fainter one. Today stands beside the week
    as a ring that fills towards the day's goal; a dot under a day's letter says the goal was
    met on it, and beside the tile's name is on how many days of the week it was. The ring
    and the goal under it are a button, which opens the dialog that sets the goal. */
function weekTile() {
  const days = week();
  const all = days.reduce((sum, day) => sum + day.seconds, 0);
  const most = Math.max(1, ...days.map((day) => day.seconds));
  const today = dayOf(new Date());
  const aim = goal * 60;
  const made = el('section', 'tile week wide');
  const head = el('div', 'tile-head');
  head.append(el('span', 'tile-label', 'This week'), el('span', 'tile-label', `${days.filter((day) => day.seconds >= aim).length} of 7 days`));
  const bars = el('div', 'week-bars');
  for (const day of days) {
    const column = el('span', dayOf(day.date) === today ? 'today' : day.ahead ? 'ahead' : day.seconds ? '' : 'none');
    const bar = el('i');
    if (day.seconds) bar.style.setProperty('--share', Math.max(0.08, day.seconds / most).toFixed(3));
    column.append(bar, el('b', '', day.date.toLocaleDateString(undefined, { weekday: 'narrow' })), el('em', day.seconds >= aim ? 'met' : ''));
    if (!day.ahead) column.dataset.tip = `${day.date.toLocaleDateString(undefined, { weekday: 'long' })}: ${day.seconds ? span(day.seconds) : 'nothing read'}`;
    bars.append(column);
  }
  const now = el('button', 'week-now');
  now.type = 'button';
  now.dataset.tip = 'Change goal';
  now.setAttribute('aria-label', `${spent[today] ? span(spent[today]) : 'Nothing'} read today, of ${span(aim)}. Change goal`);
  now.append(goalRing(spent[today] ?? 0, aim), el('span', 'tile-label', `of ${span(aim)} today`));
  now.addEventListener('click', openGoal);
  const rest = el('div', 'week-rest');
  rest.append(head, el('span', 'week-sum', all ? span(all) : '0 min'), bars);
  made.append(now, rest);
  return made;
}

/** What Home says in place of its name: the time of day. */
const greeting = (hour = new Date().getHours()) => (hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening');

// What an empty library shows in place of items: a line worth reading. It is one of those
// kept in quotes.js, picked when the app opens and kept for as long as it is open. (A test
// run shows the first of them, so that its pictures are the same each time; and if the file
// cannot be read, there is still this one.)
const QUOTE = (() => {
  const kept = (typeof SAYINGS === 'undefined' || !Array.isArray(SAYINGS) ? [] : SAYINGS).filter((said) => typeof said?.text === 'string' && said.text.trim());
  const said = kept[new URLSearchParams(location.search).has('quiet') ? 0 : Math.floor(Math.random() * kept.length)] ?? { text: 'The only true wisdom is in knowing you know nothing.', by: 'Socrates' };
  return { text: said.text.trim(), by: String(said.by ?? '').trim() };
})();
let tab = TABS[0]; // the tab chosen on the rail
let seaOnly = null; // the one item whose highlights the sheet shows, when it was asked for one's
let seaFrom = null; // where the sheet was come to from, and goes back to: { tab, shelf, item (what was being read) }
let seaSought = null; // what is being looked for on the sheet and which match it is at ({ words, at }), kept while a match is read
let seaFind = null; // the sheet's find, while the sheet is up: open(), close(), and whether it is open (on())
let shelfOnly = null; // on the Collections page: the one collection shown by itself (its id), if it was chosen by name on the rail
let open = null; // the item being read, if any
// Which kinds Library and Collections each show, and in what order. Each keeps its own.
const looks = { library: { kind: 'all', sort: 'opened' }, collections: { kind: 'all', sort: 'opened' } };
// How those two pages lay their items out: as a list, or as a grid of cards. (Kept.)
const LAYS = [['list', 'List'], ['grid', 'Grid']];
let lay = localStorage.getItem('lay') === 'grid' ? 'grid' : 'list';
let wall = null; // The full-window bookshelf, while open.
let featureScene = null; // The book on Home, and those beside it, while visible.
let featureAvailable = true;
/** Of these items, the ones a page is showing, in the order it has them in. */
const shown = (list, look) => list.filter((item) => look.kind === 'all' || item.kind === look.kind).sort(sortOf(look.sort)[2]);
let palette = null; // the collection whose colours are laid out to choose from, if any

/** How far along an item is, in words: "New", "34%" or "Finished". */
function placeOf(item) {
  if (!item.progress) return 'New';
  if (item.progress >= 1) return 'Finished';
  return Math.round(item.progress * 100) + '%';
}

/** An item's colour: its collection's, or the plain one if it is in none. */
const hueOf = (item) => collections.find((c) => c.id === item.collection)?.hue ?? PLAIN;

// ---------- tips ----------
// A small label that appears beside something pointed at, to say what it is or does. Anything
// with a data-tip gets one: under it, or above if there is no room (or, with
// data-tip-side="right", to its right). It waits a moment before showing, unless another tip
// was showing just before.

const tip = el('div', 'tip');
tip.setAttribute('role', 'tooltip');
document.body.append(tip);
let tipFor = null; // what the tip is for, or is waiting to be shown for
let tipWait = 0;
let tipGone = 0; // when a tip was last taken away

function hideTip() {
  clearTimeout(tipWait);
  if (tip.classList.contains('on')) tipGone = performance.now();
  tip.classList.remove('on');
  tipFor = null;
}

function showTip(target) {
  tip.textContent = target.dataset.tip;
  const box = target.getBoundingClientRect();
  const mine = tip.getBoundingClientRect();
  const right = target.dataset.tipSide === 'right';
  const x = right ? box.right + 10 : box.left + (box.width - mine.width) / 2;
  const under = box.bottom + 8;
  const y = right ? box.top + (box.height - mine.height) / 2 : under + mine.height > innerHeight - 8 ? box.top - mine.height - 8 : under;
  tip.style.left = Math.round(Math.max(8, Math.min(x, innerWidth - mine.width - 8))) + 'px';
  tip.style.top = Math.round(y) + 'px';
  tip.classList.add('on');
}

document.addEventListener('mouseover', (e) => {
  const target = e.target.closest?.('[data-tip]') ?? null;
  if (target === tipFor) return;
  hideTip();
  if (!target || document.body.classList.contains('dragging')) return;
  tipFor = target;
  tipWait = setTimeout(() => target.isConnected && showTip(target), performance.now() - tipGone < 500 ? 0 : 450);
});
// A press, a key, a scroll, or the pointer leaving the window takes the tip away.
document.addEventListener('mousedown', hideTip, true);
document.addEventListener('keydown', hideTip, true);
document.addEventListener('scroll', hideTip, true);
document.documentElement.addEventListener('mouseleave', hideTip);
window.addEventListener('blur', hideTip);

// ---------- menus ----------
// One kind of menu serves everywhere: hung from a button (the sort menu) or opened where
// the pointer is (a right click on a card).

let menu = null; // the open menu, if any: its element, and the button it hangs from

/** What shows while the app is busy with something: the asterisk of its name, which turns a
    fifth of a turn, rests, and turns again (style.css). */
function tick(className) {
  const made = el('span', className ? 'tick ' + className : 'tick', '*');
  made.setAttribute('aria-hidden', 'true');
  return made;
}

/** While what is to be read is being opened, the asterisk ticks in the middle of the window
    (if opening takes long enough to be noticed: style.css). */
function waiting(on) {
  $('reading').querySelector(':scope > .tick')?.remove();
  if (on) $('reading').append(tick('wait'));
}

// How things come to rest, everywhere something arrives or moves to a new place: off at
// once and a long while slowing, so that the end of a movement is never seen to stop.
const SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** A menu, or one of the reader's panels, comes into sight: slightly, from the corner it
    hangs by (its top right under a button, which is where they all hang but a menu at a point). */
function easeIn(node, corner = '100% 0') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.style.transformOrigin = corner;
  node.animate([{ opacity: 0, transform: 'translateY(-6px) scale(0.985)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: SOFT });
}

/** And goes: it fades, quicker than it came, from however much of it was in sight, and is
    out of reach from the moment it starts. */
function easeOut(node, time = 150) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return node.remove();
  node.inert = true;
  node.style.pointerEvents = 'none';
  const gone = () => node.remove();
  node.animate([{ opacity: getComputedStyle(node).opacity }, { opacity: 0 }], { duration: time, easing: 'ease', fill: 'forwards' }).finished.then(gone, gone);
  setTimeout(gone, time + 150); // (a window that is not being drawn does not finish a fade: it goes all the same)
}

function closeMenu() {
  if (!menu) return;
  easeOut(menu.node);
  menu.owner?.setAttribute('aria-expanded', 'false');
  if (menu.owner?.matches('.tool')) menu.owner.dataset.tip = menu.owner.getAttribute('aria-label'); // its tip was put away
  menu = null;
  settle();
}

/** Open a menu. Of its entries, a string is a group's label, null is a dividing line, and
    the rest are things to choose: { name, run } with, if wanted, an icon, a collection's
    colour (hue; null for none), a lead (a number before the name), a page (a number after
    it, at the row's end), on (it is the current choice), tick, danger, face (what its name is
    set in), or indent (how deep it is nested). `at` is a button to hang the
    menu from, or the point { x, y }
    to open it at. A long menu is only so tall, and scrolls, opening at the current choice.
    Hung from a button it has its right edge on the button's; or, if the button is part of a
    `frame` (the chat's field), its left edge on the frame's, and it stands clear of the frame. */
function openMenu(entries, at, long, frame) {
  closeMenu();
  if (!(at instanceof Element && panel?.contains(at))) closePanel(); // (one of the panel's own menus opens over it)
  closeFind();
  closeLights();
  const node = el('div', long ? `menu ${long === true ? 'long' : long}` : 'menu');
  node.setAttribute('role', 'menu');
  for (const entry of entries) {
    if (entry === null) {
      node.append(el('div', 'menu-line'));
    } else if (typeof entry === 'string') {
      node.append(el('div', 'menu-label', entry));
    } else {
      const item = el('button', 'menu-item');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      if (entry.on) item.classList.add('on');
      if (entry.danger) item.classList.add('danger');
      const icon = (name, className) => {
        const made = el('span', className);
        made.dataset.icon = name;
        return made;
      };
      if (entry.icon) item.append(icon(entry.icon, 'menu-icon'));
      if (entry.hue !== undefined) {
        const dot = el('span', 'menu-dot');
        if (entry.hue !== null) dot.dataset.hue = entry.hue;
        item.append(dot);
      }
      if (entry.indent) item.style.paddingLeft = 7 + 14 * entry.indent + 'px'; // one nested under another
      if (entry.lead) item.append(el('span', 'menu-lead', entry.lead));
      const name = el('span', 'menu-name', entry.name);
      if (entry.face) name.style.fontFamily = entry.face;
      item.append(name);
      if (entry.page !== undefined) item.append(el('span', 'menu-page', entry.page));
      if (entry.tick) item.append(icon('tick', 'menu-icon'));
      item.addEventListener('click', () => {
        closeMenu();
        entry.run();
      });
      node.append(item);
    }
  }
  document.body.append(node);
  // Under the button, its right edge on the button's; or at the point. Either way, on screen.
  const owner = at instanceof Element ? at : null;
  const box = node.getBoundingClientRect();
  const from = (frame ?? owner)?.getBoundingClientRect();
  const x = owner ? (frame ? from.left : from.right - box.width) : at.x;
  // (A button too low in the window for the menu to fit under it has the menu over it instead.)
  const over = owner && from.bottom + 6 + box.height > innerHeight - 8 && from.top - 6 - box.height >= 8;
  const y = over ? from.top - 6 - box.height : owner ? from.bottom + 6 : at.y;
  node.style.left = Math.max(8, Math.min(x, innerWidth - box.width - 8)) + 'px';
  node.style.top = Math.max(8, Math.min(y, innerHeight - box.height - 8)) + 'px';
  easeIn(node, `${owner && !frame ? '100%' : '0'} ${over ? '100%' : '0'}`);
  owner?.setAttribute('aria-expanded', 'true');
  const on = long && node.querySelector('.on');
  if (on) node.scrollTop = on.offsetTop - (node.clientHeight - on.offsetHeight) / 2;
  menu = { node, owner };
  settle();
}

// A press anywhere else closes the menu (a press on its own button is left to that button).
document.addEventListener('mousedown', (e) => {
  if (menu && !menu.node.contains(e.target) && !menu.owner?.contains(e.target)) closeMenu();
}, true);
window.addEventListener('blur', closeMenu);
window.addEventListener('resize', closeMenu);
document.addEventListener('scroll', (e) => {
  if (!menu?.node.contains(e.target)) closeMenu(); // a long menu's own scrolling aside
}, true);

// ---------- the path in the top bar ----------

/** Empty in the library (the heading says where you are); while reading, the tab, which
    leads back to it, and then the title. */
/** Shows the sheet of highlights: all of them, or one item's. Where it was come to from (a
    page of the library, or what was being read) is where it goes back to. */
function showLights(item = null) {
  if (!tab.lights) seaFrom = { tab: tab.id, shelf: shelfOnly, item: open };
  seaOnly = item;
  seaSought = null;
  if (!open) return tab.lights ? (drawShelf(), drawCrumbs()) : choose('highlights');
  tab = TABS.find((entry) => entry.lights); // (from a book: the book is put away, and the sheet is the page behind it)
  shelfOnly = null;
  showLibrary();
  $('library').scrollTop = 0;
}

/** Leaves the sheet for where it was come to from. */
function leaveLights() {
  const { tab: id = TABS[0].id, shelf = null, item = null } = seaFrom ?? {};
  choose(id, shelf);
  if (item && items.includes(item)) read(item);
}

function drawCrumbs() {
  // (The sheet of highlights has the window, as a book has: the way back from it is here.)
  if (!open && tab.lights) {
    const back = el('button', 'step long', seaFrom?.item?.title ?? TABS.find((entry) => entry.id === seaFrom?.tab)?.name ?? TABS[0].name);
    back.addEventListener('click', leaveLights);
    return $('crumbs').replaceChildren(back, el('span', 'sep', '/'), el('span', 'here', tab.name));
  }
  if (!open && !wall) return $('crumbs').replaceChildren();
  const back = el('button', 'step', tab.name);
  back.addEventListener('click', wall ? closeWall : showLibrary);
  $('crumbs').replaceChildren(back, el('span', 'sep', '/'), el('span', 'here', wall ? 'Bookshelf' : open.title));
}

// ---------- the rail ----------

let wide = localStorage.getItem('rail') === 'wide'; // the rail shows names beside its icons

// The mark's word makes room for itself by degrees as the rail opens (style.css), up to its own
// width, and its letters come one after another as the asterisk gets past each. Both are told
// here, once its face has loaded and it can be measured: the width, and for each letter the
// part of the whole time at which the word's end reaches it, opening (--on) and closing (--off).
document.fonts.ready.then(() => {
  const word = document.querySelector('#rail-mark .word');
  const from = word.getBoundingClientRect().left;
  const ends = [...word.children].map((letter) => letter.getBoundingClientRect().right - from);
  const whole = ends[ends.length - 1];
  // (How far through its time the slide is when it is `part` of the way along: its curve,
  // cubic-bezier(0.3, 0, 0.2, 1), read backwards.)
  const when = (part) => {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const s = (low + high) / 2;
      if (3 * (1 - s) * s * s + s * s * s < part) low = s;
      else high = s;
    }
    return 3 * (1 - low) * (1 - low) * low * 0.3 + 3 * (1 - low) * low * low * 0.2 + low * low * low;
  };
  $('rail-mark').style.setProperty('--mark-word', whole + 'px');
  [...word.children].forEach((letter, i) => {
    // (the last letter does not wait for the very end, where the slide has all but stopped)
    letter.style.setProperty('--on', when(Math.min(ends[i] / whole, 0.94)).toFixed(3));
    // (closing, each is gone before the asterisk, which grows as it comes, is upon it: so it
    // starts 3px and a fifth of the time early, or at once where that is before the start)
    letter.style.setProperty('--off', Math.max(0, when(1 - Math.min(1, (ends[i] + 3) / whole)) - 0.2).toFixed(3));
  });
});

function drawRail() {
  document.body.dataset.rail = wide ? 'wide' : 'slim';
  document.body.dataset.view = tab.id;
  const toggle = $('rail-toggle');
  toggle.dataset.tip = wide ? 'Collapse sidebar' : 'Expand sidebar';
  toggle.setAttribute('aria-label', toggle.dataset.tip);
  toggle.setAttribute('aria-expanded', String(wide));
  for (const button of document.querySelectorAll('#rail .tab')) {
    // Slim, a tab's name is its tip, beside it; wide, the name is written beside the icon.
    if (wide) delete button.dataset.tip;
    else button.dataset.tip = button.getAttribute('aria-label');
    button.dataset.tipSide = 'right';
    // (Where one collection is shown by itself and its name is there on the rail to be
    // seen, it is that name that is marked, not the Collections tab.)
    if (button.dataset.tab === tab.id && !(tab.shelves && shelfShown())) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
  drawRailShelves();
}

/** The collection shown by itself, if its row on the rail can be seen (the rail is wide, and
    the list is not folded away). */
const shelfShown = () => (wide && !shelvesFolded && collections.find((c) => c.id === shelfOnly)) || null;

function choose(id, shelf = null) {
  const was = tab;
  const wasOnly = shelfOnly;
  tab = TABS.find((entry) => entry.id === id);
  shelfOnly = tab.shelves ? shelf : null; // (one collection by itself, if it was asked for by name on the rail)
  // Going to the Collections page opens the list of them on the rail, if it was folded away.
  const unfolds = tab.shelves && shelvesFolded;
  if (unfolds) {
    shelvesFolded = false;
    localStorage.setItem('shelves', 'open');
  }
  if (unfolds) slideShelves(drawRail);
  else drawRail();
  $('library').scrollTop = 0;
  if (tab === was && shelfOnly === wasOnly) return; // (the page you are on goes back to its top and is not made afresh: its books would come in again)
  drawShelf();
  drawCrumbs();
  if (!tab.lights) seaSought = seaFind = seaOnly = seaFrom = null; // (find on the sheet of highlights is over when the sheet is left)
  if (Boolean(tab.lights) !== Boolean(was.lights)) shy(Boolean(tab.lights));
  arrive();
}

// A page of the library arrives: its heading, then each line of it down the window, fades
// in while rising a little, each line a moment after the one above. It is slight and slow
// to settle, to be felt more than seen. A page arrives when you turn to it from another, when you come
// back to the library from reading, and when the app opens; not when it is drawn again
// where it stands (a book added, a filter chosen), which would be a flicker.
const ARRIVING = '#heading, #heading-under, #heading-side > *, #shelf-body :is(.cards-head, .band-head, .card:not(.tile .card, .timeline .card), .tile, .band-none, .set-head, .set-sub, .set-lead, .set-sample, .set-row, .set-prompts, .set-foot, .isle, .begin > *)';

function arrive() {
  rise(ARRIVING);
  trace();
}

/** How far along SOFT is, `x` of the way through its time (both from 0 to 1). */
function soft(x) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3; // (a curve from 0 to 1 by way of a and b)
  let low = 0;
  let high = 1;
  for (let n = 0; n < 24; n++) {
    const mid = (low + high) / 2;
    if (at(0.22, 0.36, mid) < x) low = mid;
    else high = mid;
  }
  return at(1, 1, (low + high) / 2);
}

/** What has been finished arrives along its line: the line is drawn up the page, from the
    foot of the last month in sight to the first month's mark (from the earliest to the
    latest). A month's name and its cards show, where they stand and with no travel of their
    own (the line is what moves), as soon as the line begins on their row, at its foot; and
    its mark grows as the line reaches it.
    Only the months in sight; the line is the page's own, drawn row by row (style.css), so
    each row's part of it is let out, from its foot, as the whole line passes through. */
function trace() {
  const line = document.querySelector('#shelf-body .timeline');
  if (!line || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rows = [...line.querySelectorAll('.era')].map((era) => ({ era, box: era.getBoundingClientRect() })).filter(({ box }) => box.height && box.bottom > 0 && box.top < innerHeight);
  if (!rows.length) return;
  const TIME = 900; // the line, from the lowest of it in sight to its top
  const WAIT = 80; // after the heading has begun to arrive
  const STEPS = 30;
  const from = Math.min(rows.at(-1).box.bottom, innerHeight);
  const span = Math.max(1, from - Math.max(rows[0].box.top, 0));
  const reach = [...Array(STEPS + 1)].map((_, n) => from - span * soft(n / STEPS)); // where the line's end is, step by step
  // When the line's end comes to a place up the page: the time of the first step that is past it.
  const when = (y) => {
    if (y >= from) return 0;
    const n = reach.findIndex((end) => end <= y);
    if (n < 1) return n ? TIME : 0;
    return (TIME * (n - 1 + (reach[n - 1] - y) / Math.max(0.001, reach[n - 1] - reach[n]))) / STEPS;
  };
  const showing = [{ opacity: 0 }, { opacity: 1 }];
  for (const { era, box } of rows) {
    const mark = era.querySelector('.era-mark');
    const look = getComputedStyle(mark);
    const size = parseFloat(look.getPropertyValue('--mark'));
    const top = parseFloat(look.getPropertyValue('--mark-top'));
    // The line in this row is two lengths, one above the mark and one below it (style.css):
    // each is let out from its foot, so it is placed as well as sized.
    const above = era.matches(':first-child') ? 0 : Math.max(0, top - 5);
    const below = top + size + 5;
    const high = mark.getBoundingClientRect().height;
    const drawn = reach.map((end) => {
      const up = end - box.top; // (where the line's end is, down this row)
      const a = Math.min(above, Math.max(0, above - Math.max(up, 0)));
      const b = Math.min(high - below, Math.max(0, high - Math.max(up, below)));
      return { backgroundSize: `${above ? 1 : 0}px ${a}px, 1px ${b}px`, backgroundPosition: `center ${above - a}px, center ${high - b}px` };
    });
    mark.animate(drawn, { duration: TIME, delay: WAIT, fill: 'backwards' });
    // The month shows as the line begins on its row, and its mark grows as the line reaches
    // the mark's middle.
    const begun = WAIT + when(box.bottom);
    const then = WAIT + when(box.top + top + size / 2);
    mark.animate([{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'none' }], { pseudoElement: '::before', duration: 320, delay: then, easing: SOFT, fill: 'backwards' });
    era.querySelector('.era-when, .era-year')?.animate(showing, { duration: 420, delay: begun, easing: SOFT, fill: 'backwards' });
    for (const card of era.querySelectorAll('.card')) {
      const at = card.getBoundingClientRect();
      if (at.bottom > 0 && at.top < innerHeight) card.animate(showing, { duration: 420, delay: begun + 30, easing: SOFT, fill: 'backwards' });
    }
  }
}

/** The parts of the page that `which` picks out rise into place, a line at a time. */
function rise(which) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Only what is in sight, taken from the top of the window down.
  const parts = [...document.querySelectorAll(which)]
    .map((part) => ({ part, box: part.getBoundingClientRect() }))
    .filter(({ box }) => box.height && box.bottom > 0 && box.top < innerHeight)
    .sort((a, b) => a.box.top - b.box.top);
  let line = -1;
  let last = -Infinity;
  for (const { part, box } of parts) {
    // Things that begin about level are one line, and arrive together.
    if (box.top > last + 8) {
      line++;
      last = box.top;
    }
    part.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: Math.min(line, 6) * 40, easing: SOFT, fill: 'backwards' });
  }
}

// (The opening says when it begins to uncover the window: opening.js.)
window.addEventListener('uncover', arrive);

// A page drawn again where it stands does not arrive, but what is on it need not jump
// either. For a change you make to the page itself (a filter, an order, a collection's
// colours laid out or put away, a colour chosen) the page is drawn through this: what was
// there before glides to where it now belongs, what is new rises in as a page's lines do,
// the colours laid out arrive one after another, and a colour that has changed washes over.
// The page is made afresh each time, so things are told apart by what they stand for.
const GLIDING = '#shelf-body :is(.card, .band-head, .band-dot, .band-none)';

function gliding(draw) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return draw();
  const seen = (box) => box.height && box.bottom > 0 && box.top < innerHeight;
  const bands = () => [...document.querySelectorAll('#shelf-body .band')];
  const nameOf = (part, all) => {
    if (part.classList.contains('card')) return 'card ' + part.item?.id;
    return part.className.split(' ')[0] + ' ' + all.indexOf(part.closest('.band'));
  };
  const was = new Map();
  let all = bands();
  for (const part of document.querySelectorAll(GLIDING)) was.set(nameOf(part, all), { box: part.getBoundingClientRect(), colour: getComputedStyle(part).backgroundColor });
  const tray = document.querySelector('#shelf-body .palette');
  const trayBox = tray?.getBoundingClientRect();
  const trayOf = tray?.closest('.band').dataset.id;

  draw();

  all = bands();
  let fresh = 0;
  for (const part of document.querySelectorAll(GLIDING)) {
    const old = was.get(nameOf(part, all));
    const box = part.getBoundingClientRect();
    if (!old) {
      // New to the page: it rises in, each a moment after the last.
      if (seen(box) && !part.classList.contains('band-dot')) part.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: Math.min(fresh++, 6) * 36, easing: SOFT, fill: 'backwards' });
      continue;
    }
    if (!seen(box) && !seen(old.box)) continue;
    const dx = old.box.left - box.left;
    const dy = old.box.top - box.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) part.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 460, easing: SOFT });
    const colour = getComputedStyle(part).backgroundColor;
    if (colour !== old.colour) part.animate([{ backgroundColor: old.colour }, { backgroundColor: colour }], { duration: 400, easing: 'ease' });
  }
  // The colours laid out: the tray comes into sight and its colours arrive in turn. Put
  // away, a picture of it fades where it stood, as the page closes over the place. From one
  // collection to another, it does both.
  const laid = document.querySelector('#shelf-body .palette');
  const moved = laid?.closest('.band').dataset.id !== trayOf;
  if (laid && moved) {
    laid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease' });
    // (It keeps under its collection's name, if that is on its way to another place.)
    const head = laid.previousElementSibling;
    const by = (was.get(nameOf(head, all))?.box.top ?? NaN) - (laid.getBoundingClientRect().top + head.offsetTop - laid.offsetTop); // (not where the name is drawn: it has set off already)
    if (Math.abs(by) > 0.5) laid.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 460, easing: SOFT });
    [...laid.children].forEach((swatch, n) => swatch.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 60 + n * 24, easing: SOFT, fill: 'backwards' }));
  }
  if (tray && moved && seen(trayBox)) {
    const ghost = tray.cloneNode(true);
    ghost.inert = true;
    Object.assign(ghost.style, { position: 'fixed', left: trayBox.left + 'px', top: trayBox.top + 'px', margin: '0', pointerEvents: 'none' });
    $('library').append(ghost);
    const gone = () => ghost.remove();
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease', fill: 'forwards' }).finished.then(gone, gone);
    setTimeout(gone, 400); // (a window that is not being drawn does not finish a fade: it goes all the same)
  }
}

// ---------- the shelf ----------

/** How long an item is: pages if it has them, else minutes of reading. */
const lengthOf = (item) => (item.pages ? item.pages + ' pages' : item.minutes ? item.minutes + ' min' : '');

/** The day an item was finished, in words: "16 Nov". (Its month's heading says the rest.) */
function finishedOf(item) {
  if (item.finished == null) return '';
  return new Date(item.finished).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** How much has been finished, in words: "5 this year · 12 in all". */
function finishedSoFar() {
  const done = items.filter((item) => item.progress >= 1);
  const year = new Date().getFullYear();
  const now = done.filter((item) => item.finished != null && new Date(item.finished).getFullYear() === year).length;
  return [now ? `${now} this year` : '', done.length > now ? `${done.length} in all` : ''].filter(Boolean).join(' · ');
}

/** What has been finished, the latest first, as a line down the page: a mark on it for each
    month something was finished in, that month's name and how many beside the mark, and
    across from them the month's cards. Where the year changes, the earlier year is named on
    the line. What has no day to it comes last, as "Earlier". */
function finishedByMonth(list) {
  const months = new Map();
  for (const item of [...list].sort((a, b) => when(b.finished) - when(a.finished))) {
    const on = item.finished == null ? null : new Date(item.finished);
    const key = on ? on.getFullYear() + ' ' + on.getMonth() : 'earlier';
    if (!months.has(key)) months.set(key, { name: on ? on.toLocaleDateString(undefined, { month: 'long' }) : 'Earlier', year: on ? on.getFullYear() : null, among: [] });
    months.get(key).among.push(item);
  }
  const made = el('div', 'timeline');
  let year = new Date().getFullYear();
  for (const { name, year: of, among } of months.values()) {
    if (of != null && of !== year) {
      // The year turns: its number on the line, over the months of it.
      year = of;
      const turn = el('div', 'era era-turn');
      turn.append(el('span', 'era-year', String(of)), el('span', 'era-mark'));
      made.append(turn);
    }
    const era = el('section', 'era');
    const said = el('div', 'era-when');
    said.append(el('span', 'era-name', name), el('span', 'count', String(among.length)));
    era.append(said, el('span', 'era-mark'), grid(among, true));
    made.append(era);
  }
  return [made];
}

/** When an item was last opened, in words: "Today", "Yesterday", the day of the week within
    the last week, and before that the date ("28 Nov", with its year if that is not this one).
    Nothing, for what has never been opened. */
function openedOf(item) {
  if (item.opened == null) return '';
  const days = daysSince(item.opened);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const on = new Date(item.opened);
  if (days < 7) return on.toLocaleDateString(undefined, { weekday: 'short' });
  return on.toLocaleDateString(undefined, on.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A card: one line of a list. Its title and who wrote it; what kind of thing it is and how
    long; its collection, after a dot of its colour; when it was last opened; and a ring
    showing how far you are. Where there is less room (a tile on Home, a narrow window) the
    later parts drop away, the kind first (style.css). As a `slab` it is a card in a grid
    instead: its kind's icon and how long it is, its title large, who wrote it, and the ring
    at its foot. A dated card (always a slab) says at its foot the day it was finished, before the word. */
function card(item, dated, slab) {
  const made = el('button', slab ? 'card slab' : 'card');
  made.type = 'button';
  made.dataset.hue = hueOf(item);
  const name = el('span', 'card-name');
  name.append(el('span', 'card-title', item.title), el('span', 'card-author', item.author));
  const head = el('span', 'card-head');
  // The kind, as a word and as an icon: a line of a list says the word, a card in a grid
  // shows the icon (style.css).
  const kind = el('span', 'card-kind');
  kind.dataset.kind = item.kind;
  kind.append(el('span', 'icon'), el('span', 'card-kind-name', KINDS[item.kind]));
  head.append(kind);
  if (lengthOf(item)) head.append(el('span', '', lengthOf(item))); // a real book has no count of pages
  const shelf = el('span', 'card-shelf');
  const among = collections.find((c) => c.id === item.collection);
  if (among) shelf.append(el('span', 'card-dot'), el('span', 'card-shelf-name', among.name));
  const foot = el('span', 'card-foot');
  const on = el('span', 'card-when', dated ? finishedOf(item) : openedOf(item));
  // (A line has its day in a column of its own; Finished's cards say theirs at the foot.)
  // What is new or finished says so in a word, in place of the ring. (Not on the Finished
  // page, where the day stands alone: everything there is finished, and the page says so.)
  const state = !item.progress ? 'New' : item.progress >= 1 ? 'Finished' : '';
  if (dated) foot.append(on);
  const place = state ? el('span', 'card-state', state) : placed(item);
  if (!dated || state !== 'Finished') foot.append(place);
  // (In a grid the name and the kind are on the book's face, a cover made for it, which the
  // cover its file has takes the place of.)
  if (slab) {
    const face = el('span', 'card-face');
    // (The ring, or the word, is on the book, at its corner, and shows while the book is
    // pointed at: on the Finished page, the day it was finished.)
    face.append(name, head, foot);
    made.append(face, shelf, ...(dated ? [] : [on]));
    if (item.kind !== 'book') pieced(made, item);
    covered(made, item);
  } else made.append(name, head, shelf, ...(dated ? [] : [on]), foot);
  wire(made, item);
  return made;
}

/** An article is not a book: its card in a grid is wider and dark, with a picture from it
    where it has one. Over its title, the site it is from, in place of its kind's icon; and
    who wrote it under the title, unless that is the site again. A PDF has the same card:
    the top of its first page across the card's top, as it is, and that it is a PDF where
    the site would be. */
function pieced(made, item) {
  if (made.classList.contains('piece')) return;
  made.classList.add('piece');
  made.classList.toggle('printed', item.kind === 'pdf');
  const site = item.kind === 'pdf' ? KINDS.pdf : siteOf(item);
  if (site) made.querySelector('.card-kind').after(el('span', 'card-site', site));
  made.querySelector('.card-author').hidden = !item.author || item.author === site;
}

/** Whether a kept first page lies on its side: a slide, not a sheet. */
const lying = (picture) => picture.naturalWidth >= picture.naturalHeight * 1.2;

/** The site an article is from: its name as the page gave it, or the address's. */
function siteOf(item) {
  if (item.site) return item.site;
  try {
    return new URL(item.address).hostname.replace(/^www\./, '');
  } catch {
    return item.author || '';
  }
}

/** How far through a started item you are, in a number and as a ring: the number, and the
    ring to its right. (Never 0% or 100%: something begun is at 1% at the least, and what is
    not yet finished at 99% at the most.) */
function placed(item) {
  const made = el('span', 'card-place');
  const drawn = ring(item);
  drawn.removeAttribute('role'); // (the number beside it says what the ring shows)
  drawn.removeAttribute('aria-label');
  drawn.setAttribute('aria-hidden', 'true');
  made.append(el('span', 'card-pct', Math.min(99, Math.max(1, Math.round(item.progress * 100))) + '%'), drawn);
  return made;
}

/** How far through an item you are, as a ring: as much of it drawn as has been read, from
    the top round; none of it for what is new, and all of it for what is finished. */
function ring(item) {
  const NS = 'http://www.w3.org/2000/svg';
  const R = 7.5; // (in a square of 20, with a line of 2.5: style.css)
  const circle = (name) => {
    const made = document.createElementNS(NS, 'circle');
    made.setAttribute('class', name);
    made.setAttribute('cx', '10');
    made.setAttribute('cy', '10');
    made.setAttribute('r', String(R));
    return made;
  };
  const made = document.createElementNS(NS, 'svg');
  made.setAttribute('class', 'card-ring');
  made.setAttribute('viewBox', '0 0 20 20');
  made.setAttribute('role', 'img');
  made.setAttribute('aria-label', placeOf(item));
  made.append(circle('ring-track'));
  const done = Math.min(1, item.progress || 0);
  if (done > 0) {
    // The line's round ends reach half its width past the arc at either end: the arc is
    // drawn that much shorter, so that what shows is as long as what has been read.
    const round = 2 * Math.PI * R;
    const arc = circle('ring-done');
    arc.setAttribute('stroke-dasharray', done >= 1 ? 'none' : `${Math.max(0.01, done * round - 2.5)} ${round}`);
    made.append(arc);
  }
  return made;
}

/** What a card does: a click opens its item, a right click offers what can be done with it,
    and on the Collections page it can be dragged to another shelf. */
function wire(made, item) {
  made.item = item; // so a card on the page can be asked what it is a card for
  made.addEventListener('click', () => read(item));
  made.addEventListener('pointerdown', (down) => {
    // On the Collections page a card can be dragged to another shelf. A press becomes a drag
    // once the pointer has moved a little; until then it is still a click.
    if (!tab.shelves || down.button !== 0) return;
    const move = (now) => {
      if (Math.hypot(now.clientX - down.clientX, now.clientY - down.clientY) < 6) return;
      done();
      dragCard(item, made, down, now);
    };
    const done = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', done);
      window.removeEventListener('pointercancel', done);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', done);
    window.addEventListener('pointercancel', done);
  });
  made.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    openMenu(cardMenu(item), { x: e.clientX, y: e.clientY });
  });
}

/** What a right click on a card offers: open it, change its title and author, mark it read or unread, move it to another
    collection (or out of them all), or take it out of the library. */
function cardMenu(item) {
  const change = (how) => () => (how(), drawShelf());
  const done = item.progress >= 1;
  return [
    { name: 'Open', icon: 'open', run: () => read(item) },
    { name: 'Edit details', icon: 'details', run: () => openDetails(item) },
    ...((keptLights.get(item.id) ?? []).some((light) => typeof light?.text === 'string' && light.text.trim()) ? [{ name: 'Highlights', icon: 'lights', run: () => showLights(item) }] : []),
    // A book marked unread opens at its start again; one marked finished, at its end.
    done
      ? { name: 'Mark as unread', icon: 'restart', run: change(() => ((item.progress = 0), delete item.finished, delete item.at)) }
      : { name: 'Mark as finished', icon: 'finished', run: change(() => ((item.progress = 1), (item.finished = Date.now()), item.sections && (item.at = { section: item.sections - 1, part: 1 }))) },
    null,
    'Move to',
    ...collections.map((c) => ({ name: c.name, hue: c.hue, tick: item.collection === c.id, run: change(() => (item.collection = c.id)) })),
    { name: 'No collection', hue: null, tick: !collections.some((c) => c.id === item.collection), run: change(() => delete item.collection) },
    null,
    // Taken out of the library, a book's file goes to the Trash: so it is asked about first.
    { name: 'Remove from library', icon: 'bin', danger: true, run: () => openRemoval(item) },
  ];
}

/** Asks whether an item is to be taken out of the library, and takes it out on a yes: its
    file goes to the Trash with its highlights, and what was asked about it is deleted. */
function openRemoval(item) {
  const form = el('form', 'modal removal');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'removal-title');
  const heading = el('h2', 'modal-title', 'Remove from library?');
  heading.id = 'removal-title';
  const head = el('div', 'modal-head');
  head.append(heading);
  const cancel = el('button', 'set-button', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', closeDialog);
  const foot = el('div', 'filing-foot');
  foot.append(cancel, el('button', 'set-button removal-go', 'Remove'));
  form.append(head, el('p', 'modal-line', `“${item.title}” and its highlights go to the Trash. Chats about it are deleted.`), foot);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    closeDialog();
    items = items.filter((other) => other !== item);
    if (item.file) window.api.library.discard(item.file);
    drawShelf();
  });
  openDialog(form);
  cancel.focus(); // (Return keeps it: removing takes a press of its own)
}

/** Items, as cards: one under another as the lines of a list, or (`deck`) side by side as a
    grid of them. What is dated (the Finished page's) is always a grid. */
function grid(list, dated, deck) {
  const made = el('div', dated ? 'cards deck dated' : deck ? 'cards deck' : 'cards');
  made.append(...list.map((item) => card(item, dated, dated || deck)));
  return made;
}

// ---------- the bookshelf ----------

const WALL_BY = [['collection', 'Collection'], ['author', 'Author']];
let wallBy = localStorage.getItem('wall') === 'author' ? 'author' : 'collection';

// When a single collection is open, keep the shelf inside it too.
const onWall = (item) => item.kind === 'book'; // (the bookshelf is opened from Home, and holds every book)

function wallBooks() {
  const order = new Map(collections.map(({ id }, index) => [id, index]));
  const place = (item) => wallBy === 'author' ? 0 : order.get(item.collection) ?? collections.length;
  const compare = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
  return items.filter(onWall).sort((a, b) =>
    place(a) - place(b) || !a.author - !b.author || compare.compare(a.author ?? '', b.author ?? '') || compare.compare(a.title, b.title));
}

function wallButton(label) {
  const button = el('button', 'wall-open');
  button.type = 'button';
  button.dataset.tip = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-haspopup', 'dialog');
  button.append(el('span', 'icon'));
  button.addEventListener('click', openWall);
  return button;
}

// The native dialog keeps keyboard focus and clicks inside it, including
// while the books are still being built.
async function openWall(event) {
  const from = event.currentTarget;
  if (wall || from.disabled) return;
  wallLeft?.(); // (one still fading away is gone at once)
  closeMenu();
  hideTip();
  from.disabled = true;
  try {
    const { shelf3d } = await import('./shelf3d.js');
    if (wall || !from.isConnected || from.hidden || open || dialog || !items.some(onWall)) return;
    const made = el('dialog');
    made.id = 'wall';
    made.setAttribute('aria-label', 'Bookshelf');
    const stand = el('div', 'wall-stand');
    const step = (by) => {
      const { books, selected } = wall;
      const start = selected ? books.indexOf(selected) : by > 0 ? -1 : 0;
      select(books[(start + by + books.length) % books.length]);
    };

    // The caption is informational. Activate the book itself again to read it.
    const caption = el('div', 'wall-caption');
    caption.setAttribute('aria-live', 'polite');
    caption.setAttribute('aria-atomic', 'true');
    stand.append(caption);

    const bar = el('div', 'wall-bar');
    const by = el('div', 'seg');
    by.setAttribute('role', 'group');
    by.setAttribute('aria-label', 'Arrange by');
    for (const [id, name] of WALL_BY) {
      const pill = el('button', 'pill', name);
      pill.type = 'button';
      pill.setAttribute('aria-pressed', String(id === wallBy));
      pill.addEventListener('click', () => {
        if (wallBy === id) return;
        wallBy = id;
        localStorage.setItem('wall', id);
        [...by.children].forEach((other) => other.setAttribute('aria-pressed', String(other === pill)));
        drawWall();
      });
      by.append(pill);
    }
    const keep = el('button', 'wall-keep');
    keep.type = 'button';
    keep.append(el('span', 'icon'), el('span', '', 'Save picture'));
    keep.disabled = true;
    keep.addEventListener('click', () => wall.scene.save());
    bar.append(by);
    bar.append(keep);

    const select = (item) => {
      const { books } = wall;
      wall.selected = item;
      wall.scene.show(books, books.indexOf(item));
      caption.hidden = !item;
      if (!item) return;
      caption.dataset.hue = hueOf(item);
      caption.title = [item.title, item.author].filter(Boolean).join(' · ');
      const progress = item.progress > 0 && item.progress < 1 ? placed(item) : el('span', 'card-state', placeOf(item));
      caption.replaceChildren(el('span', 'wall-title', item.title), progress);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        caption.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 240, duration: 200, fill: 'backwards' });
      }
    };
    const openSelected = () => {
      const { selected } = wall;
      closeWall(true);
      read(selected);
    };
    made.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const { books } = wall;
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'Home') select(books[0]);
      else if (e.key === 'End') select(books.at(-1));
      else if (e.key === 'Enter' && e.target === stand) {
        e.preventDefault();
        if (!e.repeat) wall.selected ? openSelected() : select(books[0]);
        return;
      } else return;
      e.preventDefault();
      stand.focus({ preventScroll: true });
    });
    made.addEventListener('cancel', closeWall);
    stand.tabIndex = 0;
    stand.setAttribute('role', 'group');
    stand.setAttribute('aria-label', 'Use left and right arrows to browse. Press Enter to inspect a book and again to read it. Escape puts it back.');
    // Bring the app's own top bar into the modal so the path stays keyboard accessible.
    stand.autofocus = true;
    made.append($('top'), stand, bar);
    document.body.append(made);
    wall = { made, from, select, selected: null };
    drawCrumbs();
    shy(true);
    made.showModal();
    wall.scene = shelf3d(stand, { select, openSelected, wantCover, onReady: () => (keep.disabled = false) });
    drawWall();
  } catch (error) {
    closeWall(true);
    console.error('Bookshelf unavailable', error);
    window.api.library.notify('The bookshelf could not start. Check that 3D graphics are available.');
  } finally {
    from.disabled = false;
  }
}

function drawWall() {
  const books = wallBooks();
  if (!books.length) return closeWall();
  wall.books = books;
  wall.select(books.includes(wall.selected) ? wall.selected : null);
}

let wallLeft = null; // ends the fading away of a bookshelf that has been closed, while it lasts

/** Puts the bookshelf away. The page it was opened from is itself again at once; over it
    the shelves fade away, and the page's parts arrive as they do when a book is put away.
    With `now` (a book is being opened from the shelf), or where movement is not wanted,
    the shelves are simply gone. */
function closeWall(now) {
  if (!wall) return;
  const { made, scene, from } = wall;
  wall = null;
  const gone = () => {
    wallLeft = null;
    scene?.dispose();
    made.remove();
  };
  made.close();
  $('mist').after($('top'));
  if (now === true || matchMedia('(prefers-reduced-motion: reduce)').matches || document.visibilityState !== 'visible') gone();
  else {
    // Closed, a dialog is not shown: this one is, as a picture of itself, until it has faded.
    made.classList.add('leaving');
    made.inert = true;
    wallLeft = gone;
    // (The books go first, and quickly, so that they are not seen through the page under them.)
    for (const part of made.querySelectorAll('.wall-stand, .wall-bar')) part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' });
    made.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease' }).finished.then(() => wallLeft === gone && gone(), () => wallLeft === gone && gone());
  }
  shy(Boolean(tab.lights));
  drawCrumbs();
  from.focus({ preventScroll: true });
  if (now !== true) arrive();
}

/** Over the Library's list: what each part of a line is. (Its parts are named as a card's
    are, so that each drops away with the part it stands over.) */
function listHead() {
  const made = el('div', 'cards-head');
  made.setAttribute('aria-hidden', 'true');
  made.append(el('span', 'card-name', 'Title'), el('span', 'card-head', 'Kind'), el('span', 'card-shelf', 'Collection'), el('span', 'card-when', 'Last read'), el('span', 'card-foot', 'Progress'));
  return made;
}

/** What to carry on with: the started item you had open last (one left unopened for a month
    is not it). While that is a book, a few more books go with it: the ones you had open
    before it come first, the latest first, and if there is room left, what is close to
    finishing, the furthest first, however long ago it was opened. */
function going() {
  const started = items.filter((item) => item.progress > 0 && item.progress < 1).sort((a, b) => when(b.opened) - when(a.opened));
  const [lead] = started.filter((item) => daysSince(when(item.opened)) <= STALE);
  if (lead?.kind !== 'book') return { lead, more: [] };
  const books = started.filter((item) => item !== lead && item.kind === 'book');
  const late = books.filter((item) => daysSince(when(item.opened)) <= STALE);
  const near = books.filter((item) => !late.includes(item) && item.progress >= NEAR).sort((a, b) => b.progress - a.progress);
  return { lead, more: [...late, ...near].slice(0, MORE) };
}

/** What a page shows while there is nothing for it to show: a quotation, set large under an
    opening mark, and a line under it. Home and Library, while the library has nothing in
    it, say how to begin, and have the button that adds something; with `line` given (the
    Finished page, while nothing has been finished), that line is said and there is no button. */
function begin(line) {
  const made = el('div', 'begin');
  const mark = el('span', 'begin-mark', '“');
  mark.setAttribute('aria-hidden', 'true');
  made.append(mark, el('p', 'begin-quote', QUOTE.text), ...(QUOTE.by ? [el('p', 'begin-by', QUOTE.by)] : []), el('p', 'begin-line', line ?? 'Add a book, a PDF or an article to begin.'));
  if (line) return made;
  const add = el('button', 'begin-add', 'Add to library');
  add.type = 'button';
  add.addEventListener('click', openAdd);
  made.append(add);
  return made;
}

/** Only the text side of the featured tile resumes the book. */
function leadTile(item, featured = false) {
  const made = el('button', featured ? 'card lead feature-read' : 'card tile lead');
  made.type = 'button';
  made.dataset.hue = hueOf(item);
  const foot = el('span', 'lead-foot');
  foot.append(el('span', 'lead-by', [item.author, KINDS[item.kind], lengthOf(item)].filter(Boolean).join(' · ')), placed(item));
  made.append(el('span', 'tile-label', 'Continue reading'), el('span', 'lead-title', item.title), foot);
  wire(made, item);
  tinted(made, item);
  return made;
}

/** Home's largest tile while the last thing read is a book: that book stands raised, with
    the other books being read (`more`) beside it. A press on one of those brings it up in
    the raised one's place, and the tile's words and ground become its own; a press on the
    raised book, or on the words, resumes it. */
function featureTile(lead, more) {
  const made = el('section', 'tile wide tall feature');
  const stand = el('div', 'feature-stand');
  // The book to carry on with stands first, the others after it.
  const books = [lead, ...more];
  let up = lead;
  let said = leadTile(lead, true);
  const name = () => stand.setAttribute('aria-label', 'Inspect ' + up.title + '. Drag or use the arrow keys to rotate. Escape resets the view.');
  stand.tabIndex = 0;
  stand.setAttribute('role', 'group');
  stand.setAttribute('aria-busy', 'true');
  name();
  made.append(said, stand, wallButton('View bookshelf'));
  showFeature(stand, books, books.indexOf(lead), {
    openSelected: () => read(up),
    select(item) {
      if (item === up || !books.includes(item)) return;
      up = item;
      name();
      featureScene?.show(books, books.indexOf(item));
      // The words of the book that came up take the place of the last one's.
      const last = said;
      said = leadTile(item, true);
      last.after(said);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return last.remove();
      // The last title goes before the next one comes, so the two are never read through each
      // other, and the next ground comes in over the last one, which leaves once it is covered.
      const words = (card) => card.querySelectorAll(':scope > .lead-title, :scope > .lead-foot');
      last.inert = true;
      for (const part of words(last)) part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' });
      for (const part of words(said)) part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 110, easing: 'ease-out', fill: 'backwards' });
      said.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
      last.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: 200, easing: 'ease', fill: 'forwards' }).finished.then(() => last.remove(), () => last.remove());
    },
  });
  return made;
}

async function showFeature(stand, books, at, does) {
  try {
    const { shelf3d } = await import('./shelf3d.js');
    if (!stand.isConnected || open) return;
    featureScene = shelf3d(stand, {
      ...does, featured: books[at], wantCover, onReady: () => stand.setAttribute('aria-busy', 'false'),
    });
    if (books.length > 1) featureScene.show(books, at);
  } catch (error) {
    if (!stand.isConnected || open) return;
    console.warn('Falling back to the reading tile', error);
    featureAvailable = false;
    drawShelf();
  }
}

function clearFeature() {
  featureScene?.dispose();
  featureScene = null;
}

/** A tile that lists items under a name: as many of them as fit its height, and never fewer
    than `least` (or all there are). */
function listTile(name, list, size = '', least = 3) {
  const made = el('section', ('tile list ' + size).trim());
  const lines = grid(list.slice(0, least));
  lines.style.setProperty('--least', least);
  made.append(el('span', 'tile-label', name), lines);
  // (The room for lines does not go by how many are in it: see .tile.list .cards.)
  const watch = new ResizeObserver(() => {
    if (!lines.isConnected) return watch.disconnect();
    const line = lines.firstElementChild?.getBoundingClientRect().height;
    if (!line) return;
    const fit = Math.min(list.length, Math.max(least, Math.floor(lines.clientHeight / line)));
    while (lines.children.length > fit) lines.lastElementChild.remove();
    if (lines.children.length < fit) lines.append(...list.slice(lines.children.length, fit).map((item) => card(item)));
  });
  watch.observe(lines);
  return made;
}

/** The reading tile sits beside the week and a highlight or other reading. */
function home() {
  if (!items.length) {
    const made = el('div', 'home-empty');
    made.append(begin());
    return [made];
  }
  const { lead, more } = going();
  const featured = featureAvailable && lead?.kind === 'book';
  // What is already on the page is not shown a second time.
  const under = featured ? [lead, ...more] : [lead];
  const recent = items.filter((item) => !under.includes(item)).sort((a, b) => b.added - a.added);
  const recall = recallTile();
  const made = el('div', 'tiles');
  if (featured) made.append(featureTile(lead, more));
  else {
    if (lead) made.append(leadTile(lead));
    if (featureAvailable && items.some(onWall)) $('heading-side').append(wallButton('Bookshelf'));
  }
  const week = weekTile();
  made.append(week);
  if (recall) made.append(recall);
  else if (lead) week.classList.add('tall');
  // Under those, across the page: what was added lately. (With nothing for there, the tiles
  // share the window's height between them.)
  if (!recent.length) return [made];
  const rest = el('div', 'tiles-rest');
  rest.append(listTile('Recently added', recent, '', RECENT));
  const page = el('div', 'tiles-page');
  page.append(made, rest);
  return [page];
}

// ---------- covers ----------
// A card in a grid is its book's cover, and Home's largest tile shows the cover over a ground made of it. A
// PDF's cover is its first page. Each is made once from the file itself, the first time its
// card or that tile is drawn, and kept in the library (Covers/, library.js); the item is told
// what came of it (`cover`): the cover's colour ('#1c2541'); 'plain' for a cover with no
// colour to speak of, a page of words; 'none' where the book has no cover. What has none
// keeps the cover made for it: its name on its collection's colour. An article's is the
// first picture in it large enough to be one, and its card shows it over the card's own
// dark, not as a book's cover (an article with no such picture has the dark alone).

const COVER_HEIGHT = 640; // how tall a kept cover is, in pixels: a little over twice as tall as it is shown
const covering = []; // the items whose covers are yet to be made: one at a time
const coverTried = new Set(); // those asked for in this run, so that none is asked for twice
let coverBusy = false;

/** Gives a card in a grid its item's cover, and asks for the cover to be made if it has not
    been yet (the card is given it when it has). */
function covered(made, item) {
  if (item.cover === undefined) return void wantCover(item);
  if (item.cover === 'none' || !item.file || made.querySelector('.card-cover')) return;
  const picture = el('img', 'card-cover');
  picture.alt = '';
  picture.draggable = false;
  if (item.kind === 'book') whole(picture, item); // (an article's picture, and a PDF's first page, fill their place from the top)
  picture.src = 'book://c/' + encodeURIComponent(item.file);
  // A cover that is no longer where it was kept is made again, and the card shown as it
  // would be without one until then.
  picture.addEventListener('error', () => {
    picture.remove();
    made.classList.remove('covered', 'bound');
    made.removeAttribute('aria-label');
    delete item.cover;
    wantCover(item);
  });
  made.querySelector('.card-face').prepend(picture);
  made.classList.add('covered');
  made.classList.toggle('bound', item.kind === 'book'); // (a book has a spine, and a PDF's first page none)
  made.setAttribute('aria-label', [item.title, item.author].filter(Boolean).join(', ')); // (the cover says it to the eye only)
}

/** Gives Home's largest tile its item's picture (and asks for it to be made if it has not
    been yet). An article's is the tile's ground. A book's cover, or a PDF's first page,
    stands at the tile's right, and the tile's ground is the same picture out of focus:
    unless it is a PDF's page and most of it has no colour, a page of words, which stands
    on the tile's own dark. */
function tinted(made, item) {
  if (item.cover === undefined) return void wantCover(item);
  if (item.cover === 'none' || !item.file || made.querySelector('.lead-haze, .lead-scene')) return;
  const from = 'book://c/' + encodeURIComponent(item.file);
  const shown = (name) => {
    const picture = el('img', name);
    picture.alt = '';
    picture.draggable = false;
    picture.src = from;
    return picture;
  };
  // The interactive book stands over the same blur as a flat cover.
  // Only the flat version needs a second image in front.
  const article = item.kind === 'article';
  const background = shown(article ? 'lead-scene' : '');
  const scene = article ? background : el('span', 'lead-haze');
  const cover = article || made.classList.contains('feature-read') ? null : shown('lead-cover');
  if (cover) {
    whole(cover, item);
    // (A first page kept before it was asked which way it lies is asked now, once.)
    if (item.kind === 'pdf' && !item.across) {
      cover.addEventListener('load', () => {
        if (!lying(cover)) return;
        item.across = true;
        save();
        made.classList.add('across');
      });
    }
  }
  if (!article) {
    scene.append(background);
    // (Shown once it is known how far to dim it: at once, if it has been worked out before.
    // A cover with no colour to speak of is not shown at all.)
    const lay = (dim) => {
      if (!dim) return;
      scene.style.setProperty('--dim', dim);
      scene.classList.add('ready');
    };
    if (shades.has(item.file)) lay(shades.get(item.file));
    else shadeOf(item).then(lay, () => lay('0.5'));
  }
  // A picture that is no longer where it was kept is made again, and the tile shown as it
  // would be without one until then.
  (cover ?? background).addEventListener('error', () => {
    scene.remove();
    cover?.remove();
    made.classList.remove('scenic', 'pictured', 'bound', 'across');
    shades.delete(item.file);
    delete item.cover;
    wantCover(item);
  });
  made.append(scene, ...(cover ? [cover] : []));
  made.classList.add('scenic');
  made.classList.toggle('pictured', !article);
  made.classList.toggle('bound', Boolean(cover && item.kind === 'book'));
  made.classList.toggle('across', Boolean(cover && item.across)); // (a slide stands as it lies)
}

const shades = new Map(); // a cover's file, and how far it is dimmed as the ground of Home's largest tile
const GREY = 0.5; // how much of a PDF's first page has no colour, of the whole, for it to be left out of that ground

/** How far a cover is dimmed to be that ground: a pale cover a good deal, so that what is
    written on it in a light colour reads, and a dark one not at all; '' for a PDF's page
    most of which has no colour, which out of focus is only grey. (Taken from the kept bytes, as
    a wide cover's ground is: the window cannot read a picture it shows.) */
async function shadeOf(item) {
  const from = await createImageBitmap(new Blob([await window.api.library.cover(item.file)], { type: 'image/jpeg' }));
  const few = new OffscreenCanvas(16, 16);
  const pen = few.getContext('2d', { willReadFrequently: true });
  pen.drawImage(from, 0, 0, few.width, few.height);
  const tall = from.height > from.width;
  from.close?.();
  const { data } = pen.getImageData(0, 0, few.width, few.height);
  // (Of a cover that stands taller than the tile is wide, it is the middle half that fills the tile.)
  let [light, grey] = [0, 0];
  const [first, last] = tall ? [4, 12] : [0, 16];
  for (let at = first * few.width * 4; at < last * few.width * 4; at += 4) {
    light += 0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2];
    if (Math.max(data[at], data[at + 1], data[at + 2]) - Math.min(data[at], data[at + 1], data[at + 2]) < 0.08 * 255) grey++;
  }
  const count = (last - first) * few.width;
  const dim = item.kind === 'pdf' && grey / count > GREY ? '' : Math.min(1, Math.max(0.34, 92 / Math.max(1, light / count))).toFixed(2);
  shades.set(item.file, dim);
  return dim;
}

const grounds = new Map(); // a wide cover's file, and the colour it stands on

/** Has a cover much wider than its place shown whole, where it would lose its sides: it
    stands in the middle, on the colour of its own top and bottom edges. (The window cannot
    read a picture it shows from the library, so the colour is taken from the kept bytes.) */
function whole(picture, item) {
  picture.addEventListener('load', async () => {
    if (picture.naturalWidth / picture.naturalHeight <= 0.8) return;
    picture.classList.add('broad');
    if (!grounds.has(item.file)) {
      try {
        const from = await createImageBitmap(new Blob([await window.api.library.cover(item.file)], { type: 'image/jpeg' }));
        const few = new OffscreenCanvas(16, 16);
        const pen = few.getContext('2d', { willReadFrequently: true });
        pen.drawImage(from, 0, 0, few.width, few.height);
        from.close?.();
        const { data } = pen.getImageData(0, 0, few.width, few.height);
        const sum = [0, 0, 0];
        for (const row of [0, few.height - 1]) for (let x = 0; x < few.width; x++) for (let part = 0; part < 3; part++) sum[part] += data[(row * few.width + x) * 4 + part];
        grounds.set(item.file, `rgb(${sum.map((one) => Math.round(one / (few.width * 2))).join(' ')})`);
      } catch {
        return; // (it stands on what is behind it)
      }
    }
    picture.style.setProperty('--ground', grounds.get(item.file));
  });
}

function wantCover(item) {
  if (SAMPLING || !item.file || coverTried.has(item)) return;
  coverTried.add(item);
  covering.push(item);
  if (!coverBusy) makeCovers();
}

async function makeCovers() {
  coverBusy = true;
  for (let item; (item = covering.shift()); ) {
    if (!items.includes(item)) continue; // taken out of the library meanwhile
    try {
      item.cover = await makeCover(item);
    } catch {
      continue; // (could not be read this time: asked for again in another run)
    }
    save();
    for (const shown of document.querySelectorAll('.card.slab')) if (shown.item === item) covered(shown, item);
    wall?.scene?.covered(item);
    featureScene?.covered(item);
    for (const shown of document.querySelectorAll('.card.lead')) if (shown.item === item) tinted(shown, item);
  }
  coverBusy = false;
}

/** Makes an item's cover and has it kept; gives what the item is told of it. */
async function makeCover(item) {
  let from; // the cover as the file has it: something a canvas can draw
  if (item.kind === 'pdf') from = await Pdf.cover(item, COVER_HEIGHT);
  else if (item.kind === 'article') {
    from = await Article.cover(item);
    if (!from) return 'none';
  } else {
    const found = await Book.cover(item);
    if (!found) return 'none';
    from = await createImageBitmap(new Blob([await window.api.library.picture(item.file, found.path)], { type: found.kind }));
  }
  if (!from.width || !from.height) return 'none';
  if (item.kind === 'pdf' && from.width >= from.height * 1.2) item.across = true; // (a slide, not a sheet: `lying`)
  const height = Math.min(COVER_HEIGHT, from.height);
  const small = new OffscreenCanvas(Math.max(1, Math.round((from.width * height) / from.height)), height);
  const pen = small.getContext('2d');
  pen.fillStyle = '#fff'; // (under a picture that is clear in places)
  pen.fillRect(0, 0, small.width, small.height);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(from, 0, 0, small.width, small.height);
  from.close?.();
  const kept = await small.convertToBlob({ type: 'image/jpeg', quality: 0.86 });
  await window.api.library.keepCover(item.file, new Uint8Array(await kept.arrayBuffer()));
  return coverColour(small);
}

/** The colour of a cover: the one there is most of. Its coloured parts are sorted by hue,
    twelve ways round the wheel, each counted by how much colour is in it, so that white and
    black and grey (paper, lettering) count for nothing; the colour is what the fullest of the
    twelve comes to. A cover with next to no colour in it has none: 'plain'. */
function coverColour(picture) {
  const few = new OffscreenCanvas(24, 36);
  const pen = few.getContext('2d', { willReadFrequently: true });
  pen.drawImage(picture, 0, 0, few.width, few.height);
  const { data } = pen.getImageData(0, 0, few.width, few.height);
  const wheel = Array.from({ length: 12 }, () => [0, 0, 0, 0, 0]); // red, green, blue, how many, how much colour
  let colour = 0;
  for (let at = 0; at < data.length; at += 4) {
    const [red, green, blue] = [data[at], data[at + 1], data[at + 2]];
    const most = Math.max(red, green, blue);
    const chroma = (most - Math.min(red, green, blue)) / 255;
    colour += chroma;
    if (chroma < 0.08) continue;
    const turn = most === red ? ((green - blue) / (chroma * 255) + 6) % 6 : most === green ? (blue - red) / (chroma * 255) + 2 : (red - green) / (chroma * 255) + 4;
    const part = wheel[Math.floor(turn * 2) % 12];
    part[0] += red;
    part[1] += green;
    part[2] += blue;
    part[3]++;
    part[4] += chroma;
  }
  if (colour / (data.length / 4) < 0.05) return 'plain';
  const fullest = wheel.reduce((a, b) => (b[4] > a[4] ? b : a));
  return '#' + fullest.slice(0, 3).map((sum) => Math.round(sum / fullest[3]).toString(16).padStart(2, '0')).join('');
}

// ---------- one of your highlights, on Home ----------
// Home shows one thing you highlighted, a different one each day: the words washed with their
// colour as they are on the page, a note written on them, and what they are from, with an
// arrow: it opens the book there (and so where you are in the book becomes that place).

const keptLights = new Map(); // what is highlighted in each item, by the item's id: read as the library arrives, and kept up as highlights change
const LINE_WORDS = 40; // more words than this is a passage, not a line for Home

/** Reads what is highlighted in every item of the library. */
async function readMarked() {
  await Promise.all(items.filter((item) => item.file).map(async (item) => {
    const kept = await window.api.library.highlights(item.file).catch(() => []);
    keptLights.set(item.id, Array.isArray(kept) ? kept : []);
  }));
}

/** A number made of a word's letters: always the same for the same word, and well scattered. */
function scatter(word) {
  let made = 2166136261;
  for (const letter of word) made = Math.imul(made ^ letter.charCodeAt(0), 16777619);
  return made >>> 0;
}

/** The highlight Home shows today: { item, light, text }, or nothing if there is none short
    enough. They are taken in an order of their own, shuffled but always the same, one a day,
    so that each has its turn before any comes round again. */
function recalled() {
  const lines = [];
  for (const item of items) {
    for (const light of keptLights.get(item.id) ?? []) {
      const text = typeof light?.text === 'string' ? light.text.replace(/\s+/g, ' ').trim() : '';
      if (text) lines.push({ item, light, text, short: text.split(' ').length <= LINE_WORDS, order: scatter(String(light.id ?? text)) });
    }
  }
  if (!lines.length) return null;
  // (With none short enough, a long one is shown as far as it fits: the tile is the way to the rest.)
  if (lines.some((line) => line.short)) lines.splice(0, lines.length, ...lines.filter((line) => line.short));
  lines.sort((a, b) => a.order - b.order);
  const now = new Date();
  return lines[Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / DAY) % lines.length];
}

function recallTile() {
  const line = recalled();
  if (!line) return null;
  // At its head, its name and the way to all of them; the rest of it is a button, which
  // opens the book at the highlight.
  const made = el('section', 'tile recall wide');
  const head = el('div', 'tile-head');
  const all = el('button', 'recall-all', 'All highlights');
  all.type = 'button';
  all.addEventListener('click', () => showLights());
  head.append(el('span', 'tile-label', 'From your highlights'), all);
  const there = el('button', 'recall-open');
  there.type = 'button';
  const quote = el('span', 'recall-quote');
  const words = el('span', 'lights-words', line.text);
  words.dataset.hue = line.light.hue;
  quote.append(words);
  there.append(quote);
  if (line.light.note) there.append(el('span', 'recall-note', line.light.note));
  const from = el('span', 'recall-from');
  from.append(el('span', '', [line.item.title, line.item.author].filter(Boolean).join(' · ')), el('span', 'recall-go'));
  there.append(from);
  there.addEventListener('click', () => readAt(line.item, line.light));
  made.append(head, there);
  return made;
}

/** Opens an item at one of its highlights: once the book is open and its highlights are read. */
async function readAt(item, light) {
  read(item);
  for (let waited = 0; waited < 200; waited++) {
    if (open !== item) return; // left meanwhile
    const there = book?.item === item && book.ready && book.lights.find((other) => other.id === light.id);
    if (there) return void goLight(there);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

// ---------- the sheet of highlights ----------
// All that you have highlighted, on one sheet far larger than the window, which it has the
// whole of, as a book has: the rail slides away, and the bar says the way back. It is
// reached from Home's highlight ("All highlights"). Each thing with
// highlights in it has a block: its name, and under that its marked lines as they are on
// the page, in columns, in the order they come in the book. The blocks stand in rows, what
// was open last first. The sheet is moved about with two fingers, or dragged; pinched, or
// with the buttons in its corner, it is made smaller, to see more of it at once. A line
// opens its book at that place, and a block's name opens the book.

const SEA = { least: 0.3, most: 1, gap: 96, step: 1.25, side: 48, head: 56, foot: 52, read: 0.6 }; // (least: or as small as shows the whole sheet, if that is smaller)
let seaAt = null; // where the sheet stands and how large ({ x, y, k }), kept while the app is open
let seaOne = null; // the same for one item's sheet, kept while that sheet is up: { id, view }

function lightsPage() {
  const blocks = items
    .map((item) => ({
      item,
      lights: (keptLights.get(item.id) ?? []).filter((light) => typeof light?.text === 'string' && light.text.trim()).sort((a, b) => (a.section ?? 0) - (b.section ?? 0) || (a.start ?? 0) - (b.start ?? 0)),
    }))
    .filter(({ lights }) => lights.length)
    .sort((a, b) => when(b.item.opened) - when(a.item.opened));
  const others = seaOnly && blocks.some(({ item }) => item !== seaOnly); // (one item's sheet: whether anything else has highlights)
  if (seaOnly) blocks.splice(0, blocks.length, ...blocks.filter(({ item }) => item === seaOnly));
  seaFind = null;
  if (!blocks.length) return begin('What you highlight while reading is gathered here.');

  const made = el('div', 'sea');
  const sheet = el('div', 'sea-sheet');
  const stops = []; // what find looks through, in the order it is read: each a thing to go to, and the words in it
  const isles = blocks.map(({ item, lights }) => {
    const isle = el('section', 'isle');
    // (As many columns as keep a block about the shape of a window, however much is in it.)
    isle.style.setProperty('--cols', Math.max(1, Math.ceil(Math.sqrt(lights.length * 0.6))));
    const name = el('button', 'isle-name', item.title);
    name.type = 'button';
    name.addEventListener('click', () => read(item));
    const by = el('p', 'isle-by');
    const author = item.author ? el('span', '', item.author) : null;
    by.append(...(author ? [author, ' · '] : []), lights.length === 1 ? '1 highlight' : `${lights.length} highlights`);
    // One item's sheet has the way to the whole of it here.
    if (others) {
      const all = el('button', 'isle-all', 'All highlights');
      all.type = 'button';
      all.addEventListener('click', () => showLights());
      by.append(' · ', all);
    }
    const head = el('div', 'isle-head');
    head.append(name, by);
    stops.push({ node: head, aim: name, parts: [[name, item.title], ...(author ? [[author, item.author]] : [])] });
    const lines = el('div', 'isle-lines');
    for (const light of lights) {
      const line = el('button', 'isle-line');
      line.type = 'button';
      const said = light.text.replace(/\s+/g, ' ').trim();
      const words = el('span', 'lights-words', said);
      words.dataset.hue = light.hue;
      const quote = el('span', 'isle-words');
      quote.append(words);
      line.append(quote);
      const note = light.note ? el('span', 'isle-note', light.note) : null;
      if (note) line.append(note);
      line.addEventListener('click', () => readAt(item, light));
      lines.append(line);
      stops.push({ node: line, aim: line, parts: [[words, said], ...(note ? [[note, light.note]] : [])] });
    }
    isle.append(head, lines);
    return isle;
  });
  sheet.append(...isles);

  // In the corner: smaller, how large the sheet is now (pressed: its full size), larger.
  const zoom = el('div', 'sea-zoom');
  const button = (words, label, run) => {
    const one = el('button', '', words);
    one.type = 'button';
    one.setAttribute('aria-label', label);
    one.addEventListener('click', run);
    return one;
  };
  const view = (seaOnly ? seaOne?.id === seaOnly.id && seaOne.view : seaAt) || { x: SEA.side, y: SEA.head, k: 1 };
  let bounds = { w: 0, h: 0 };
  let least = SEA.least;
  const put = () => {
    // The sheet stops at its own edges, a margin in from the window's. Where the whole of it
    // fits, across or down, it sits in the middle that way.
    const held = (at, room, long, near, far) =>
      long <= room - near - far ? near + (room - near - far - long) / 2 : Math.min(near, Math.max(room - far - long, at));
    view.x = held(view.x, made.clientWidth, bounds.w * view.k, SEA.side, SEA.side);
    view.y = held(view.y, made.clientHeight, bounds.h * view.k, SEA.head, SEA.foot);
    sheet.style.transform = `translate(${view.x.toFixed(2)}px, ${view.y.toFixed(2)}px) scale(${view.k.toFixed(4)})`;
    size.textContent = Math.round(view.k * 100) + '%';
    less.disabled = view.k <= least + 0.001;
    more.disabled = view.k >= SEA.most - 0.001;
    if (seaOnly) seaOne = { id: seaOnly.id, view };
    else seaAt = view;
  };
  /** Makes the sheet `k` large, keeping what is at (x, y) of the page where it is. */
  const scale = (k, x = made.clientWidth / 2, y = made.clientHeight / 2) => {
    k = Math.min(SEA.most, Math.max(least, k));
    view.x = x - (x - view.x) * (k / view.k);
    view.y = y - (y - view.y) * (k / view.k);
    view.k = k;
    put();
  };
  const eased = (k) => {
    sheet.classList.add('easing');
    scale(k);
    setTimeout(() => sheet.classList.remove('easing'), 220);
  };
  const less = button('\u2212', 'Smaller', () => eased(view.k / SEA.step));
  const size = button('', 'Full size', () => eased(1));
  const more = button('+', 'Larger', () => eased(view.k * SEA.step));
  size.className = 'sea-size';
  zoom.append(less, size, more);

  // Find, beside it. What is typed is looked for in the highlights, the notes on them, and
  // the names of what they are from and who wrote it. Nothing on the sheet moves: what does
  // not match dims, the words that match are marked, and Return goes from one match to the
  // next, bringing each to the middle of the window.
  const finding = el('div', 'sea-find');
  finding.setAttribute('role', 'search');
  const glass = button('', 'Find in highlights', () => (finding.classList.contains('open') ? shut() : seek()));
  glass.className = 'sea-find-glass';
  const field = el('input', 'sea-find-field');
  field.type = 'text';
  field.placeholder = 'Find in highlights';
  field.spellcheck = false;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', field.placeholder);
  const count = el('span', 'sea-find-count');
  count.setAttribute('aria-live', 'polite');
  const before = button('', 'Previous match', () => hop(-1));
  before.className = 'sea-find-step before';
  const after = button('', 'Next match', () => hop(1));
  after.className = 'sea-find-step';
  const cross = button('', 'Close find', () => shut());
  cross.className = 'sea-find-shut';
  for (const one of [glass, before, after, cross]) one.append(el('span', 'icon'));
  const rest = el('div', 'sea-find-rest');
  rest.append(field, count, before, after, cross);
  finding.append(glass, rest);
  let hits = []; // the stops that match, in order
  let at = -1; // which of them has been gone to
  const tell = () => {
    const sought = field.value.trim();
    count.textContent = !sought ? '' : !hits.length ? 'No matches' : at < 0 ? hits.length.toLocaleString('en-US') : `${at + 1} of ${hits.length.toLocaleString('en-US')}`;
    before.disabled = after.disabled = !hits.length;
    seaSought = finding.classList.contains('open') ? { words: field.value, at } : null;
  };
  /** Marks what matches the words typed, and dims the lines that do not. */
  const sift = () => {
    const sought = field.value.trim().replace(/\s+/g, ' ');
    const like = sought && new RegExp('(' + sought.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+') + ')', 'gi');
    hits[at]?.node.classList.remove('now');
    hits = [];
    at = -1;
    for (const stop of stops) {
      let any = false;
      for (const [node, said] of stop.parts) {
        const pieces = like ? said.split(like) : [said];
        if (pieces.length === 1) {
          if (node.childElementCount) node.textContent = said;
          continue;
        }
        any = true;
        node.replaceChildren(...pieces.map((piece, i) => (i % 2 ? el('mark', 'sea-hit', piece) : piece)));
      }
      stop.node.classList.toggle('hit', any);
      if (any) hits.push(stop);
    }
    made.classList.toggle('finding', Boolean(sought));
    tell();
  };
  /** Brings a match to the middle of the window, large enough to read. */
  const bring = (node) => {
    // (Where it is on the sheet is worked out from where it is drawn now, which may be part
    // of the way through an earlier move.)
    const drawn = new DOMMatrix(getComputedStyle(sheet).transform);
    const frame = made.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    const k = view.k < SEA.read ? 1 : view.k;
    sheet.classList.add('easing');
    view.k = k;
    view.x = made.clientWidth / 2 - ((box.left + box.width / 2 - frame.left - drawn.e) / drawn.a) * k;
    view.y = made.clientHeight / 2 - ((box.top + box.height / 2 - frame.top - drawn.f) / drawn.d) * k;
    put();
    clearTimeout(bring.wait);
    bring.wait = setTimeout(() => sheet.classList.remove('easing'), 220);
  };
  /** Goes to the next match (or the one before). The first gone to is one in sight, if any is. */
  const hop = (step) => {
    if (!hits.length) return;
    hits[at]?.node.classList.remove('now');
    if (at < 0) {
      const frame = made.getBoundingClientRect();
      const seen = hits.findIndex(({ node }) => {
        const box = node.getBoundingClientRect();
        return box.top >= frame.top && box.bottom <= frame.bottom && box.left >= frame.left && box.right <= frame.right;
      });
      at = seen < 0 ? (step > 0 ? 0 : hits.length - 1) : seen;
    } else at = (at + step + hits.length) % hits.length;
    hits[at].node.classList.add('now');
    bring(hits[at].aim); // (a block's heading is as wide as the block: its name is what is gone to)
    tell();
  };
  const seek = () => {
    finding.classList.add('open');
    tell();
    field.select();
  };
  const shut = () => {
    if (!finding.classList.contains('open')) return;
    finding.classList.remove('open');
    field.value = '';
    sift();
    field.blur();
  };
  field.addEventListener('input', sift);
  field.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    hop(e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : 1);
  });
  seaFind = { open: seek, close: shut, on: () => finding.classList.contains('open') };
  // Come back from reading a match, find is as it was left: the words, and which match.
  if (seaSought?.words.trim()) {
    const { words, at: was } = seaSought;
    finding.classList.add('open');
    field.value = words;
    sift();
    if (hits[was]) (at = was), hits[at].node.classList.add('now');
    tell();
    setTimeout(() => made.isConnected && field.focus(), 0);
  }
  made.append(sheet, finding, zoom);

  // The blocks are set out once they can be measured: in rows, as wide together as makes
  // the whole sheet about the shape of a window.
  const lay = () => {
    const sizes = isles.map((isle) => ({ isle, w: isle.offsetWidth, h: isle.offsetHeight }));
    const area = sizes.reduce((sum, { w, h }) => sum + (w + SEA.gap) * (h + SEA.gap), 0);
    const wide = Math.max(Math.sqrt(area * 1.6), ...sizes.map(({ w }) => w));
    let x = 0;
    let y = 0;
    let tall = 0;
    bounds = { w: 0, h: 0 };
    for (const { isle, w, h } of sizes) {
      if (x && x + w > wide) {
        x = 0;
        y += tall + SEA.gap;
        tall = 0;
      }
      isle.style.left = x + 'px';
      isle.style.top = y + 'px';
      x += w + SEA.gap;
      tall = Math.max(tall, h);
      bounds.w = Math.max(bounds.w, x - SEA.gap);
    }
    bounds.h = y + tall;
  };
  const fit = () => (least = Math.max(0.05, Math.min(SEA.least, (made.clientWidth - SEA.side * 2) / bounds.w, (made.clientHeight - SEA.head - SEA.foot) / bounds.h)));
  let laid = false;
  const watch = new ResizeObserver(() => {
    if (!made.isConnected) return watch.disconnect();
    if (!made.clientWidth) return;
    if (!laid) lay();
    laid = true;
    fit();
    put();
  });
  watch.observe(made);
  document.fonts?.ready.then(() => made.isConnected && (lay(), fit(), put())); // (a face that comes late changes how tall the blocks are)

  made.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const box = made.getBoundingClientRect();
      if (e.ctrlKey) return scale(view.k * Math.exp(-e.deltaY * 0.01), e.clientX - box.left, e.clientY - box.top); // a pinch
      view.x -= e.deltaX;
      view.y -= e.deltaY;
      put();
    },
    { passive: false },
  );
  // Dragged with the pointer, the sheet comes with it; a press that goes nowhere is a click.
  let drag = null;
  let dragged = false;
  made.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.sea-zoom, .sea-find')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: { ...view }, moved: false };
  });
  made.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      made.setPointerCapture(drag.id);
      made.classList.add('panning');
    }
    view.x = drag.at.x + e.clientX - drag.x;
    view.y = drag.at.y + e.clientY - drag.y;
    put();
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      made.classList.remove('panning');
      dragged = true;
      setTimeout(() => (dragged = false), 0);
    }
    drag = null;
  };
  made.addEventListener('pointerup', drop);
  made.addEventListener('pointercancel', drop);
  // (The click that ends a drag opens nothing.)
  made.addEventListener('click', (e) => dragged && (e.stopPropagation(), e.preventDefault()), true);
  return made;
}

// ---------- the Collections page ----------

/** What a page says when the kind it is showing has nothing in it. */
const none = (look, where) => el('p', 'band-none', `No ${FILTERS.find(([id]) => id === look.kind)[2]} ${where}`);

/** The row above a page's items: which kinds to show, and what order to put them in. */
function shelfTools(look) {
  const made = el('div', 'shelf-tools');
  const kinds = el('div', 'seg kinds');
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', 'Show');
  for (const [id, name] of FILTERS) {
    const pill = el('button', 'pill', name);
    pill.type = 'button';
    pill.setAttribute('aria-pressed', String(id === look.kind));
    pill.addEventListener('click', () => {
      look.kind = id;
      gliding(drawShelf);
    });
    kinds.append(pill);
  }
  made.append(kinds);
  const button = el('button', 'sort');
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-label', 'Sort: ' + sortOf(look.sort)[1]);
  button.append(el('span', 'sort-icon'), el('span', '', sortOf(look.sort)[1]));
  button.addEventListener('click', () => {
    if (menu?.owner === button) return closeMenu();
    const pick = (id) => () => ((look.sort = id), gliding(drawShelf));
    openMenu(SORTS.flatMap(([label, orders], i) => [...(i ? [null] : []), label, ...orders.map(([id, name]) => ({ name, on: id === look.sort, run: pick(id) }))]), button);
  });
  made.append(button);
  // How the items are laid out, a list or a grid: an icon each, named by its tip. Library
  // and Collections share the choice, and it is kept.
  const lays = el('div', 'seg lays');
  lays.setAttribute('role', 'group');
  lays.setAttribute('aria-label', 'Lay out as');
  for (const [id, name] of LAYS) {
    const pill = el('button', 'pill');
    pill.type = 'button';
    pill.dataset.lay = id;
    pill.dataset.tip = name;
    pill.setAttribute('aria-label', name);
    pill.setAttribute('aria-pressed', String(id === lay));
    pill.append(el('span', 'icon'));
    pill.addEventListener('click', () => {
      if (lay === id) return;
      lay = id;
      localStorage.setItem('lay', id);
      drawShelf();
      rise('#shelf-body :is(.cards-head, .card)'); // (the items come in afresh; the rest stands)
    });
    lays.append(pill);
  }
  made.append(lays);
  // The page is drawn again at each choice, but these stay where they are and are only
  // brought into line with it: so the strip's dark piece slides to the kind chosen, as
  // Settings' do.
  made.look = look;
  made.sync = () => {
    [...lays.children].forEach((pill) => pill.setAttribute('aria-pressed', String(pill.dataset.lay === lay)));
    [...kinds.children].forEach((pill, i) => pill.setAttribute('aria-pressed', String(FILTERS[i][0] === look.kind)));
    button.setAttribute('aria-label', 'Sort: ' + sortOf(look.sort)[1]);
    button.lastChild.textContent = sortOf(look.sort)[1];
  };
  return made;
}

/** The colours a collection can take, laid out to choose from. */
function swatches(collection) {
  const made = el('div', 'palette');
  made.setAttribute('role', 'group');
  made.setAttribute('aria-label', 'Colour');
  TINTS.forEach((hue) => {
    const name = HUES[hue];
    const swatch = el('button', 'swatch');
    swatch.type = 'button';
    swatch.dataset.hue = hue;
    swatch.dataset.tip = name;
    swatch.setAttribute('aria-label', name);
    swatch.setAttribute('aria-pressed', String(hue === collection.hue));
    swatch.addEventListener('click', () => {
      collection.hue = hue;
      palette = null;
      gliding(drawShelf);
    });
    made.append(swatch);
  });
  return made;
}

/** Put the collection at one place in the order into another. */
function moveCollection(from, to) {
  collections.splice(to, 0, collections.splice(from, 1)[0]);
}

/** Carry something across the page. A copy of it goes with the pointer; the thing itself
    stays on the page, faded, wherever `place` puts it (`place` is asked again and again,
    with where the pointer is). Near the top or bottom of the page, the page moves along (or
    whatever else is named as the `scroller`).
    Letting go calls `drop`, and the copy settles onto the faded thing. Escape, or the
    pointer being taken away, puts everything back. `down` is the press that took hold of
    it, and `now` the pointer's latest move, if it has moved since. Afterwards the page is
    drawn afresh (or `redraw` is called in place of that). */
function carry(down, held, place, drop, now = down, { scroller: page = $('library'), redraw = drawShelf } = {}) {
  const from = held.getBoundingClientRect();
  const grab = { x: down.clientX - from.left, y: down.clientY - from.top }; // where on it the pointer took hold
  let at = { x: now.clientX, y: now.clientY };
  let frame = 0;

  const ghost = held.cloneNode(true);
  ghost.classList.add('ghost');
  ghost.inert = true;
  ghost.style.width = from.width + 'px';
  ghost.style.height = from.height + 'px';
  document.body.append(ghost);
  const follow = () => {
    ghost.style.left = at.x - grab.x + 'px';
    ghost.style.top = at.y - grab.y + 'px';
  };

  const tick = () => {
    const box = page.getBoundingClientRect();
    const edge = 64; // how near an edge the pointer must be for the page to move
    const past = at.y < box.top + edge ? at.y - (box.top + edge) : at.y > box.bottom - edge ? at.y - (box.bottom - edge) : 0;
    if (past) page.scrollTop += past * 0.3;
    place(at);
    frame = requestAnimationFrame(tick);
  };
  const move = (ev) => {
    at = { x: ev.clientX, y: ev.clientY };
    follow();
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    hold.removeEventListener('pointermove', move);
    hold.removeEventListener('pointerup', release);
    hold.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    document.body.classList.remove('dragging');
    // Letting go may count as a click on whatever is under the pointer: it is not one.
    const hush = (ev) => (ev.stopPropagation(), ev.preventDefault());
    window.addEventListener('click', hush, true);
    setTimeout(() => window.removeEventListener('click', hush, true), 0);
  };
  const release = () => {
    stop();
    drop();
    // The copy settles onto the faded thing, and then the page is drawn afresh.
    const to = held.getBoundingClientRect();
    ghost.classList.add('settling');
    ghost.style.left = to.left + 'px';
    ghost.style.top = to.top + 'px';
    setTimeout(() => {
      ghost.remove();
      redraw();
    }, 170);
  };
  const cancel = () => {
    stop();
    ghost.remove();
    drawShelf(); // as it was
  };
  const key = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    cancel();
  };

  // The pointer is held by the page itself, not by what is carried: that moves about the
  // page, and an element taken out of the page lets go of the pointer.
  const hold = document.body;
  hold.setPointerCapture(down.pointerId);
  hold.addEventListener('pointermove', move);
  hold.addEventListener('pointerup', release);
  hold.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
  document.body.classList.add('dragging');
  held.classList.add('held');
  follow();
  frame = requestAnimationFrame(tick);
}

/** Drag a shelf, by its grip, to another place among the shelves. The faded shelf steps
    from place to place as the pointer passes the others, which slide to make room, so it
    always shows where letting go would put it. */
function dragRailShelf(held, down, now) {
  const list = $('rail-shelves');
  const rows = () => [...list.querySelectorAll('.rail-shelf')];
  let settling = 0; // until when the rows are still sliding into their new places

  /** Move the faded row, and slide the others from where they were to where they now are. */
  const step = (move) => {
    const was = new Map(rows().map((row) => [row, row.getBoundingClientRect().top]));
    move();
    for (const row of rows()) {
      const by = was.get(row) - row.getBoundingClientRect().top;
      if (by) row.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' });
    }
    settling = performance.now() + 190;
  };

  /** Put the faded row before the first of the others that the pointer is above the middle of. */
  const place = (at) => {
    if (performance.now() < settling) return; // wait for the last step to finish sliding
    const others = rows().filter((row) => row !== held);
    const next = others.find((row) => ((box) => at.y < box.top + box.height / 2)(row.getBoundingClientRect()));
    if (next ? held.nextElementSibling !== next : others.length && others.at(-1).nextElementSibling !== held) step(() => (next ? next.before(held) : others.at(-1).after(held)));
  };

  /** The order is now the one on the rail. */
  const drop = () => {
    const order = rows().map((row) => row.dataset.id);
    collections.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  };

  // (The list is what moves along near its top and bottom; and the page, if it is showing
  // the shelves, glides into the new order.)
  carry(down, held, place, drop, now, { scroller: list, redraw: () => gliding(drawShelf) });
}

// ---------- the collections, on the rail ----------
// Wide, the rail lists the collections under their tab, in their order: each its colour and
// its name. A click on one shows its shelf by itself on the Collections page; dragging one
// moves it among the others, as a shelf was once dragged on the page (the grip that shelf
// had shows beside it when it is pointed at), and so sets the order of the shelves. Under
// them is the way to make another, which asks its name and colour. The arrow on the tab
// folds the list away. (A collection is named again, coloured again and taken away on the
// page.)

let shelvesFolded = localStorage.getItem('shelves') === 'folded'; // the list is folded away

/** The list opens from its top down: its height grows, so what is under it on the rail moves
    with it, and its names come in one after another, each settling down into its place. It
    closes the other way, the last name first. `draw` draws the rail as it is to be. One begun
    while another runs carries on from where that one had come to. */
let shelvesSliding = null; // ends the movement under way, while there is one
function slideShelves(draw) {
  const list = $('rail-shelves');
  const high = list.hidden ? 0 : list.getBoundingClientRect().height;
  const seen = list.hidden ? [] : [...list.children].map((row) => Number(getComputedStyle(row).opacity));
  shelvesSliding?.();
  draw();
  if (!wide || !collections.length || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const opening = !shelvesFolded;
  list.hidden = false; // (still to be seen while it closes)
  const full = list.getBoundingClientRect().height;
  const rows = [...list.children];
  const apart = Math.min(opening ? 32 : 18, 220 / rows.length); // (a long list takes no longer than a short one)
  const last = (rows.length - 1) * apart;
  const at = (shown) => ({ opacity: shown, transform: `translateY(${(shown - 1) * 8}px)` });
  const runs = rows.map((row, n) => row.animate([at(seen[n] ?? (opening ? 0 : 1)), at(opening ? 1 : 0)], { duration: opening ? 320 : 140, delay: opening ? n * apart : last - n * apart, easing: opening ? SOFT : 'ease', fill: 'both' }));
  // (Closing, the height waits for the last name to have all but gone, so that none is cut.)
  runs.push(list.animate([{ height: high + 'px' }, { height: (opening ? full : 0) + 'px' }], { duration: opening ? last + 320 : last + 40, delay: opening ? 0 : 100, easing: opening ? SOFT : 'ease-in-out', fill: 'both' }));
  const done = (shelvesSliding = () => {
    if (shelvesSliding !== done) return;
    shelvesSliding = null;
    list.hidden = shelvesFolded && collections.length > 0;
    runs.forEach((run) => run.cancel());
  });
  Promise.allSettled(runs.map((run) => run.finished)).then(done);
}

function drawRailShelves() {
  if (document.body.classList.contains('dragging')) return; // (not from under something being carried)
  const list = $('rail-shelves');
  const fold = $('rail-fold');
  fold.hidden = !collections.length; // (nothing to fold away)
  fold.inert = !wide;
  fold.setAttribute('aria-expanded', String(!shelvesFolded));
  fold.setAttribute('aria-label', shelvesFolded ? 'Show collections' : 'Hide collections');
  list.hidden = shelvesFolded && collections.length > 0; // (with none yet, there is still the way to make one)
  list.inert = !wide;
  list.replaceChildren(...collections.map((collection) => {
    const made = el('button', 'rail-shelf');
    made.type = 'button';
    made.dataset.id = collection.id;
    if (tab.shelves && shelfShown() === collection) made.setAttribute('aria-current', 'true');
    const grip = el('span', 'rail-shelf-grip'); // the sign that it can be dragged: there when it is pointed at
    grip.setAttribute('aria-hidden', 'true');
    const dot = el('span', 'rail-shelf-dot');
    dot.dataset.hue = collection.hue;
    made.append(grip, dot, el('span', 'rail-shelf-name', collection.name));
    made.addEventListener('click', () => goShelf(collection));
    // A press becomes a drag once the pointer has moved a little; until then it is a click.
    made.addEventListener('pointerdown', (down) => {
      if (down.button !== 0) return;
      const move = (now) => {
        if (Math.hypot(now.clientX - down.clientX, now.clientY - down.clientY) < 6) return;
        done();
        dragRailShelf(made, down, now);
      };
      const done = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', done);
        window.removeEventListener('pointercancel', done);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', done);
      window.addEventListener('pointercancel', done);
    });
    return made;
  }));
  // Under them, the way to make another.
  const add = el('button', 'rail-shelf-new');
  add.type = 'button';
  const plus = el('span', 'icon');
  plus.setAttribute('aria-hidden', 'true');
  add.append(plus, 'New collection');
  add.addEventListener('click', openNewCollection);
  list.append(add);
}

/** Shows one collection's shelf by itself on the Collections page (the page's own tab shows
    them all again). */
function goShelf(collection) {
  choose('collections', collection.id);
}

/** Drag a card to another shelf, to move its item into that collection (or, onto the shelf
    of items in no collection, out of them all). The faded card moves to whichever shelf the
    pointer is over, into the place the page's order gives it there. */
function dragCard(item, held, down, now) {
  const order = sortOf(looks.collections.sort)[2];
  const place = (at) => {
    // The shelf the pointer is on, or under: each one's ground runs down to the next.
    const shelves = [...$('shelf-body').querySelectorAll('.band')];
    const over = shelves.filter((shelf) => shelf.getBoundingClientRect().top <= at.y).at(-1) ?? shelves[0];
    const from = held.closest('.band');
    if (!over || over === from) return;
    let cards = over.querySelector('.cards');
    if (!cards) over.append((cards = el('div', lay === 'grid' ? 'cards deck' : 'cards')));
    cards.insertBefore(held, [...cards.children].find((other) => order(item, other.item) < 0) ?? null);
    // A shelf says it is empty only while it is.
    for (const shelf of [over, from]) {
      const none = shelf.querySelector('.band-none');
      if (none) none.hidden = shelf.querySelectorAll('.card').length > 0;
    }
  };
  const drop = () => {
    const id = held.closest('.band').dataset.id;
    if (id) item.collection = id;
    else delete item.collection;
  };
  carry(down, held, place, drop, now);
}

/** One collection's shelf: a dot that changes its colour, its name (type over it to rename
    it), how many of its items are showing, a rule, and those items as cards. Items in
    no collection get a shelf too, which has no dot and no name to change. (The shelves are
    put in another order on the rail.) */
function shelf(collection, list) {
  const made = el('section', 'band');
  const head = el('div', 'band-head');
  if (collection) {
    made.dataset.id = collection.id;
    const dot = el('button', 'band-dot');
    dot.type = 'button';
    dot.dataset.hue = collection.hue;
    dot.dataset.tip = 'Change colour';
    dot.setAttribute('aria-label', 'Change colour');
    dot.setAttribute('aria-expanded', String(palette === collection.id));
    dot.addEventListener('click', () => {
      palette = palette === collection.id ? null : collection.id;
      gliding(drawShelf);
    });
    const name = el('span', 'band-name', collection.name);
    name.contentEditable = 'plaintext-only';
    name.spellcheck = false;
    name.setAttribute('role', 'textbox');
    name.setAttribute('aria-label', 'Collection name');
    // The name is kept as it is typed, so nothing is lost if the page is redrawn meanwhile.
    let before = collection.name;
    name.addEventListener('focus', () => (before = collection.name));
    name.addEventListener('input', () => ((collection.name = name.textContent.trim() || before), save(), drawRailShelves())); // a name cannot be emptied (and the rail lists it)
    name.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        // From the keyboard: Option with an up or down arrow moves the shelf one place.
        e.preventDefault();
        const from = collections.indexOf(collection);
        const to = from + (e.key === 'ArrowUp' ? -1 : 1);
        if (to < 0 || to >= collections.length) return;
        moveCollection(from, to);
        drawShelf();
        document.querySelector(`.band[data-id="${collection.id}"] .band-name`).focus();
        return;
      }
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault();
      if (e.key === 'Escape') (collection.name = before), save(); // Escape leaves the name as it was
      name.blur();
    });
    name.addEventListener('blur', () => (name.textContent = collection.name));
    head.append(dot, name);
  } else {
    head.append(el('span', '', 'No collection'));
  }
  head.append(el('span', 'count', String(list.length)));
  if (!collection && list.length && canAsk()) head.append(filingButton(list));
  if (collection && !items.some((item) => item.collection === collection.id)) {
    // With nothing in it, a collection can be deleted: a bin at the end of its line.
    const bin = el('button', 'band-bin');
    bin.type = 'button';
    bin.dataset.tip = 'Delete collection';
    bin.setAttribute('aria-label', 'Delete collection');
    bin.addEventListener('click', () => {
      collections.splice(collections.indexOf(collection), 1);
      drawShelf();
    });
    head.append(bin);
  }
  made.append(head);
  if (collection && palette === collection.id) made.append(swatches(collection));
  if (list.length) made.append(grid(list, false, lay === 'grid'));
  else if (collection && !items.some((item) => item.collection === collection.id)) made.append(el('p', 'band-none', 'Nothing in this collection yet'));
  else made.append(none(looks.collections, 'here'));
  return made;
}

/** Making a collection: a dialog asks its name and its colour (to begin with, the first not
    yet in use). Kept, it is there on the rail and on the page, last. */
function openNewCollection() {
  const form = el('form', 'modal details');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'shelf-new-title');
  const heading = el('h2', 'modal-title', 'New collection');
  heading.id = 'shelf-new-title';
  const head = el('div', 'modal-head');
  head.append(heading);

  const name = el('input', 'add-field details-field');
  name.type = 'text';
  name.placeholder = 'Name';
  name.maxLength = 60;
  name.spellcheck = false;
  name.autocomplete = 'off';
  const named = el('label', 'details-name', 'Name');
  named.append(name);

  const used = new Set(collections.map((c) => c.hue));
  let chosen = TINTS.find((hue) => !used.has(hue)) ?? TINTS[collections.length % TINTS.length];
  const colours = el('div', 'shelf-new-colours');
  colours.setAttribute('role', 'group');
  colours.setAttribute('aria-label', 'Colour');
  const swatches = TINTS.map((hue) => {
    const title = HUES[hue];
    const swatch = el('button', 'swatch');
    swatch.type = 'button';
    swatch.dataset.hue = hue;
    swatch.dataset.tip = title;
    swatch.setAttribute('aria-label', title);
    swatch.addEventListener('click', () => {
      chosen = hue;
      mark();
    });
    return swatch;
  });
  const mark = () => swatches.forEach((swatch) => swatch.setAttribute('aria-pressed', String(swatch.dataset.hue === String(chosen))));
  mark();
  colours.append(...swatches);
  const coloured = el('div', 'details-name', 'Colour');
  coloured.append(colours);

  const cancel = el('button', 'set-button', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', closeDialog);
  const keep = el('button', 'set-button filing-go', 'Create');
  const able = () => (keep.disabled = !name.value.trim()); // a collection has a name
  name.addEventListener('input', able);
  able();
  const foot = el('div', 'filing-foot');
  foot.append(cancel, keep);
  form.append(head, named, coloured, foot);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const called = name.value.replace(/\s+/g, ' ').trim();
    if (!called) return;
    collections.push({ id: 'c' + Date.now(), name: called, hue: chosen });
    closeDialog();
    gliding(drawShelf); // (it is on the rail now, and on the page if the page shows them all)
  });
  openDialog(form, false);
  name.focus();
}

/** The Collections page: the tools, a shelf for each collection, one for what is in none,
    and the way to make another. */
function shelves() {
  const list = shown(items, looks.collections);
  // One collection by itself, if its name was chosen on the rail: its shelf, and nothing else.
  const alone = collections.find((c) => c.id === shelfOnly);
  if (alone) return [shelf(alone, list.filter((item) => item.collection === alone.id))];
  const loose = list.filter((item) => !collections.some((c) => c.id === item.collection));
  // A collection is made on the rail, under the others. With none yet, the page says what
  // one is.
  return [
    ...collections.map((c) => shelf(c, list.filter((item) => item.collection === c.id))),
    ...(loose.length ? [shelf(null, loose)] : []),
    ...(collections.length ? [] : [el('p', 'band-none first', 'A collection gathers related items under one name and colour.')]),
  ];
}

// ---------- sorting into collections ----------
// The model in use can file what is in no collection. Asked from that shelf's line, it is
// sent the titles and authors of those items (and of a few already in each collection, to
// show what the collection is for; nothing of what is written in any of them), and says
// which collection each would go in, or a new one that two or more of them would share. A
// dialog lists what it said, each item with a tick. Nothing moves until the dialog's button
// is pressed.

const FILING = `You sort a reader's library into collections by subject.

You are given the collections there are, each with a label and some of what it already holds, and a numbered list of the items that are in no collection, each with its title, its author or source, and its kind.

Rules:
- Put an item in a collection there is when it fits that collection's subject.
- Propose a new collection only when two or more of the items share a subject that no collection covers. Name it in one to three words, in the manner of the names there are.
- Leave out any item whose subject you cannot tell from its title and author, and any that fits nowhere. Do not guess, and make no collection for odds and ends.
- Each item goes in one place at most.

Reply with JSON only, with no words around it, in this form:
{"existing": {"C1": [1, 4]}, "new": [{"name": "Name", "items": [2, 3]}]}`;

let relinking = false; // whether what is connected has been asked for in full on this page's account

/** Whether there is a model to ask. As the app starts only what is already known is held, in
    which a sign-in to ChatGPT has no models yet: so the first time this is wanted, what is
    connected is asked for in full, and the page drawn again if that changes the answer. */
function canAsk() {
  if (!window.api.connections?.once) return false;
  const can = () => Boolean(linked?.model);
  if (!relinking) {
    relinking = true;
    const had = can();
    relink().then(() => can() !== had && tab.shelves && !open && !dialog && !document.activeElement?.closest?.('.band-name') && drawShelf(), () => {});
  }
  return can();
}

/** Asks the model in use where each of `loose` would go. Gives { text } (what it said),
    { error } (why it could not be asked) or { cancelled }. */
async function askFiling(key, loose) {
  const holds = (c) => items.filter((item) => item.collection === c.id).slice(0, 8).map((item) => item.title).join('; ');
  const text = [
    'Collections:',
    ...(collections.length ? collections.map((c, at) => `C${at + 1}. ${c.name}${holds(c) ? ' (holds: ' + holds(c) + ')' : ''}`) : ['(none yet)']),
    '',
    'Items in no collection:',
    ...loose.map((item, at) => `${at + 1}. ${item.title}${item.author || item.site ? ' — ' + (item.author || item.site) : ''} (${KINDS[item.kind].toLowerCase()})`),
  ].join('\n');
  const said = await window.api.connections.once(key, { system: FILING, text });
  return said?.ok ? { text: String(said.text ?? '') } : said?.cancelled ? { cancelled: true } : { error: said?.error || 'The model gave no answer.' };
}

/** What the model said, made into what the dialog lists: { groups, left }. A group is
    { collection, list } for a collection there is, or { name, hue, list } for a new one;
    `left` is what goes nowhere. Anything that cannot be meant is dropped: an item named
    twice goes where it was first put, and a new collection needs two items. Null if what
    it said cannot be read at all. */
function filingOf(text, loose) {
  let said = null;
  try {
    said = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
  if (!said || typeof said !== 'object') return null;
  const taken = new Set();
  const free = (numbers) => [...new Set((Array.isArray(numbers) ? numbers : []).map((n) => loose[Number(n) - 1]))].filter((item) => item && !taken.has(item));
  const take = (list) => list.forEach((item) => taken.add(item));
  const groups = [];
  collections.forEach((collection, at) => {
    const list = free(said.existing?.['C' + (at + 1)]);
    if (!list.length) return;
    take(list);
    groups.push({ collection, list });
  });
  const used = new Set(collections.map((c) => c.hue));
  for (const one of Array.isArray(said.new) ? said.new : []) {
    const name = String(one?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const list = free(one?.items);
    if (!name || !list.length) continue;
    // One called what a collection is already called goes in that collection.
    const same = (group) => (group.collection?.name ?? group.name).toLowerCase() === name.toLowerCase();
    const known = collections.find((c) => c.name.toLowerCase() === name.toLowerCase());
    const into = groups.find(same) ?? (known ? { collection: known, list: [] } : null);
    if (!into && list.length < 2) continue;
    take(list);
    if (into) {
      if (!groups.includes(into)) groups.push(into);
      into.list.push(...list);
      continue;
    }
    const hue = TINTS.find((at) => !used.has(at));
    if (hue != null) used.add(hue);
    groups.push({ name, hue: hue ?? TINTS[(collections.length + groups.length) % TINTS.length], list });
  }
  return { groups, left: loose.filter((item) => !taken.has(item)) };
}

/** The button at the end of the line of what is in no collection. */
function filingButton(loose) {
  const made = el('button', 'band-filing');
  made.type = 'button';
  const mark = el('span', 'icon asterisk', '*');
  mark.setAttribute('aria-hidden', 'true');
  made.append(mark, 'Sort into collections');
  made.addEventListener('click', () => openFiling(loose));
  return made;
}

/** The dialog: it says it is reading the titles, then lists what was said, each item with a tick, under
    the collection it would go in; what goes nowhere is listed last. Its button moves what is
    ticked. Closed while still asking, the asking is called off. */
function openFiling(loose) {
  const key = 'filing' + Date.now();
  if (!linked?.model) return; // (as it stands now: what is connected may have changed since the page was drawn)
  let open = true;
  let asking = true;
  const form = el('form', 'modal filing');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'filing-title');
  const title = el('h2', 'modal-title', 'Sort into collections');
  title.id = 'filing-title';
  const line = el('p', 'modal-line', 'Reading the titles…');
  line.prepend(tick());
  const body = el('div', 'filing-body');
  const cancel = el('button', 'set-button', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', closeDialog);
  const go = el('button', 'set-button filing-go');
  go.hidden = true;
  const foot = el('div', 'filing-foot');
  foot.append(cancel, go);
  form.append(title, line, body, foot);
  openDialog(form, true, () => {
    open = false;
    if (asking) window.api.connections.cancel(key);
  });
  cancel.focus();

  /** Nothing to tick: one line says why, and the dialog can only be closed. */
  const only = (words, wrong) => {
    line.textContent = words;
    line.classList.toggle('wrong', Boolean(wrong));
    cancel.textContent = 'Close';
  };

  askFiling(key, loose).then((answer) => {
    asking = false;
    if (!open || answer.cancelled) return;
    if (answer.error) return only(answer.error, true);
    const said = filingOf(answer.text, loose.filter((item) => items.includes(item)));
    if (!said) return only('That did not work. Close this and try again.', true);
    if (!said.groups.length) return only('Nothing here clearly belongs in a collection.');

    line.textContent = 'Untick anything you would rather leave.';
    const ticks = new Map(); // each item listed, and its tick
    const count = () => {
      const n = [...ticks.values()].filter((box) => box.checked).length;
      go.textContent = n === 1 ? 'Sort 1 item' : `Sort ${n} items`;
      go.disabled = !n;
    };
    const heading = (hue, name, fresh) => {
      const head = el('div', 'filing-head');
      const dot = el('span', 'filing-dot');
      if (hue != null) dot.dataset.hue = hue;
      head.append(dot, el('span', '', name));
      if (fresh) head.append(el('span', 'count', 'new'));
      return head;
    };
    const words = (item) => {
      const made = el('span', 'filing-what');
      made.append(el('span', '', item.title));
      const by = item.author || item.site;
      if (by) made.append(el('span', 'filing-by', by));
      return made;
    };
    for (const group of said.groups) {
      body.append(heading(group.collection?.hue ?? group.hue, group.collection?.name ?? group.name, !group.collection));
      for (const item of group.list) {
        const row = el('label', 'filing-row');
        const box = el('input');
        box.type = 'checkbox';
        box.checked = true;
        box.addEventListener('change', count);
        ticks.set(item, box);
        row.append(box, words(item));
        body.append(row);
      }
    }
    if (said.left.length) {
      body.append(heading(null, 'Left where it is'));
      for (const item of said.left) {
        const row = el('div', 'filing-row left');
        row.append(words(item));
        body.append(row);
      }
    }
    count();
    go.hidden = false;
    go.focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const made = [];
      for (const group of said.groups) {
        const list = group.list.filter((item) => ticks.get(item).checked && items.includes(item));
        if (!list.length) continue;
        let { collection } = group;
        if (!collection || !collections.includes(collection)) {
          collection = { id: 'c' + Date.now() + made.length, name: group.collection?.name ?? group.name, hue: group.collection?.hue ?? group.hue };
          collections.push(collection);
          made.push(collection);
        }
        for (const item of list) item.collection = collection.id;
      }
      closeDialog();
      gliding(drawShelf);
    });
  });
}

// ---------- an item's details ----------
// What an item is called and who it is by can be put right: many a PDF gives no title of its
// own and is called by its file's name. A dialog has a field for each. With a model in use
// it can fill them in itself, from the words the item opens with (which is all it is sent):
// what it says goes into the fields, to be changed or put back, and nothing is kept until
// the dialog's button is pressed.

const DETAILS = `You are given the opening of a book, a paper or an article, as the words taken from its first pages, and what it is called at present, which is often only a file's name. Say what its title is and who wrote it.

Rules:
- Give the title as it is printed there, in ordinary capitals even if it is printed all in capitals. Leave a subtitle out unless the title is not clear without it.
- Give one author's name in full; two as "A and B"; more than two as the first, then "and others".
- If the words do not show the title, give an empty string for it; the same for the author. Do not guess from the file's name.

Reply with JSON only, with no words around it, in this form:
{"title": "", "author": ""}`;

/** The words an item opens with, up to `most` letters of them: a PDF's first pages, or the
    first sections of a book or an article. */
async function opening(item, most = 3000) {
  let words = '';
  if (item.kind === 'pdf') {
    const pdf = await Pdf.open(item);
    try {
      for (let page = 1; page <= Math.min(pdf.pages, 3) && words.length < most; page++) words += (await Pdf.text(pdf.doc, page)) + '\n';
    } finally {
      Pdf.close(pdf);
    }
  } else {
    const book = await Book.open(item);
    for (let at = 0; at < Math.min(book.sections.length, 6) && words.length < most; at++) words += (await Book.text(item, book, at)).textContent.replace(/\s+/g, ' ').trim() + '\n';
  }
  return words.trim().slice(0, most);
}

/** Asks the model in use what an item is called and who it is by. Gives { title, author }
    (either may be empty: not to be told), { error } or { cancelled }. */
async function askDetails(key, item) {
  let words = '';
  try {
    words = await opening(item);
  } catch {
    return { error: 'It could not be opened to be read.' };
  }
  if (!words) return { error: 'Its title and author could not be found.' };
  const text = `Called at present: ${item.title}\nBy, at present: ${item.author || '(no one)'}\n\nIt opens:\n${words}`;
  const said = await window.api.connections.once(key, { system: DETAILS, text });
  if (!said?.ok) return said?.cancelled ? { cancelled: true } : { error: said?.error || 'That did not work. Try again.' };
  return detailsOf(String(said.text ?? '')) ?? { error: 'That did not work. Try again.' };
}

/** What the model said, as { title, author }; null if it cannot be read. */
function detailsOf(text) {
  try {
    const answer = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const tidy = (words) => (typeof words === 'string' ? words.replace(/\s+/g, ' ').trim().slice(0, 200) : '');
    return { title: tidy(answer?.title), author: tidy(answer?.author) };
  } catch {
    return null;
  }
}

/** The dialog: a field for the title and one for the author, and, beside its own title, with
    a model in use and something to read, the way to have them filled in. Its button keeps
    what the fields say. */
function openDetails(item) {
  const form = el('form', 'modal details');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'details-title');
  const heading = el('h2', 'modal-title', 'Edit details');
  heading.id = 'details-title';
  const field = (name, value, none) => {
    const input = el('input', 'add-field details-field');
    input.type = 'text';
    input.value = value ?? '';
    input.placeholder = none;
    input.spellcheck = false;
    input.autocomplete = 'off';
    const label = el('label', 'details-name', name);
    label.append(input);
    return { label, input };
  };
  const title = field('Title', item.title, 'No title');
  const author = field('Author', item.author, 'No author');
  const cancel = el('button', 'set-button', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', closeDialog);
  const keep = el('button', 'set-button filing-go', 'Save');
  const able = () => (keep.disabled = !title.input.value.trim()); // a title cannot be emptied
  title.input.addEventListener('input', able);
  const foot = el('div', 'filing-foot');
  foot.append(cancel, keep);
  const head = el('div', 'modal-head');
  head.append(heading);
  form.append(head, title.label, author.label);

  // What is finished says the day it was, and that day can be changed (to any up to today).
  const ended = item.progress >= 1 ? dayField('Finished', item.finished) : null;
  if (ended) form.append(ended.node);

  // Filling them in, from beside the dialog's title: asked for, it reads; answered, the fields say what it said, and the
  // same line puts back what they said before.
  let open = true;
  let key = null;
  if (item.file && canAsk()) {
    const fill = el('button', 'details-fill');
    fill.type = 'button';
    const mark = el('span', 'icon asterisk', '*');
    mark.setAttribute('aria-hidden', 'true');
    const words = el('span', '', 'Fill in');
    fill.append(mark, words);
    const said = el('p', 'add-said wrong details-said');
    said.setAttribute('aria-live', 'polite');
    said.hidden = true;
    let before = null; // what the fields said before they were filled in, while that can be put back
    const rest = (now) => {
      fill.classList.remove('busy');
      fill.disabled = false;
      words.textContent = now;
      key = null;
    };
    fill.addEventListener('click', async () => {
      said.hidden = true;
      if (before) {
        [title.input.value, author.input.value] = before;
        before = null;
        able();
        return rest('Fill in');
      }
      key = 'details' + Date.now();
      fill.classList.add('busy');
      fill.disabled = true;
      words.textContent = 'Reading…';
      const answer = await askDetails(key, item);
      if (!open || answer.cancelled) return;
      if (answer.error || !(answer.title || answer.author)) {
        said.textContent = answer.error || 'Its title and author could not be found.';
        said.hidden = false;
        return rest('Fill in');
      }
      before = [title.input.value, author.input.value];
      if (answer.title) title.input.value = answer.title;
      if (answer.author) author.input.value = answer.author;
      able();
      rest('Undo');
    });
    head.append(fill);
    form.append(said);
  }
  form.append(foot);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!title.input.value.trim()) return;
    item.title = title.input.value.replace(/\s+/g, ' ').trim();
    item.author = author.input.value.replace(/\s+/g, ' ').trim();
    // (A day that was changed: that day, at the hour it had, or at noon where it had none.)
    if (ended?.value && ended.value !== ended.was) {
      const [y, m, d] = ended.value.split('-').map(Number);
      const at = item.finished == null ? new Date(y, m - 1, d, 12) : new Date(item.finished);
      at.setFullYear(y, m - 1, d);
      item.finished = at.getTime();
    }
    closeDialog();
    drawShelf();
  });
  openDialog(form, false, () => {
    open = false;
    if (key) window.api.connections.cancel(key);
  });
  title.input.focus();
  title.input.select();
}

/** A field in a dialog that holds a day: it says the day in words, and pressed, a calendar
    opens under it (over it, where there is no room under), a month at a time, to choose
    another from: any day up to today. Arrow keys move among its days, Escape puts it away.
    Gives the field's node, the day it was given (`was`) and the day it holds now (`value`),
    each as 2026-11-25, or '' for none. */
function dayField(name, time) {
  const today = dayOf(new Date());
  const was = time == null ? '' : dayOf(new Date(time));
  let value = was;
  let shown = null; // the calendar, while it is open: its node, and the month it shows
  const dateOf = (day) => new Date(...day.split('-').map((n, i) => (i === 1 ? n - 1 : Number(n))));
  const node = el('div', 'details-name details-when');
  const label = el('span', '', name);
  label.id = 'details-when-name';
  const field = el('button', 'add-field details-field details-day');
  field.type = 'button';
  field.setAttribute('aria-haspopup', 'dialog');
  field.setAttribute('aria-expanded', 'false');
  field.setAttribute('aria-labelledby', 'details-when-name details-when-day');
  const words = el('span', 'details-day-name');
  words.id = 'details-when-day';
  const say = () => (words.textContent = value ? dateOf(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No day');
  say();
  field.append(words, el('span', 'icon'));
  node.append(label, field);

  const close = (back) => {
    if (!shown) return;
    easeOut(shown.node);
    shown = null;
    field.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', away, true);
    if (back) field.focus();
  };
  // A press anywhere else puts the calendar away, and does no more than that where it lands on the veil.
  const away = (e) => {
    if (node.contains(e.target)) return;
    if (e.target.matches?.('.veil')) e.stopPropagation();
    close();
  };
  /** Draws a month: its name, the way to the months beside it, and its days. */
  const draw = (year, month, focus) => {
    const first = new Date(year, month, 1);
    const head = el('div', 'days-head');
    const turn = (by, says) => {
      const made = el('button', 'days-turn');
      made.type = 'button';
      made.dataset.turn = by;
      made.setAttribute('aria-label', says);
      made.append(el('span', 'icon'));
      made.addEventListener('click', () => draw(year, month + by, by));
      return made;
    };
    const later = turn(1, 'Later month');
    later.disabled = dayOf(new Date(year, month + 1, 1)) > today; // (nothing is finished after today)
    head.append(el('span', 'days-month', first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })), turn(-1, 'Earlier month'), later);
    const grid = el('div', 'days-grid');
    // (The week starts where it does for the reader: on Sunday where that is not told.)
    const place = new Intl.Locale(navigator.language);
    const starts = ((place.getWeekInfo?.() ?? place.weekInfo)?.firstDay ?? 7) % 7;
    for (let n = 0; n < 7; n++) grid.append(el('span', 'days-week', new Date(2023, 0, 1 + starts + n).toLocaleDateString(undefined, { weekday: 'narrow' }))); // (1 January 2023 was a Sunday)
    for (let n = (first.getDay() - starts + 7) % 7; n > 0; n--) grid.append(el('span'));
    for (let d = 1; d <= new Date(year, month + 1, 0).getDate(); d++) {
      const day = dayOf(new Date(year, month, d));
      const made = el('button', 'days-day', String(d));
      made.type = 'button';
      made.dataset.day = day;
      made.disabled = day > today;
      if (day === value) made.classList.add('on'), made.setAttribute('aria-pressed', 'true');
      if (day === today) made.classList.add('now'), made.setAttribute('aria-current', 'date');
      made.addEventListener('click', () => {
        value = day;
        say();
        close(true);
      });
      grid.append(made);
    }
    shown.node.replaceChildren(head, grid);
    // What the keys are on: the day asked for, or the arrow that was pressed (the other, where that one has gone out of use).
    if (typeof focus === 'string') shown.node.querySelector(`[data-day="${focus}"]`)?.focus();
    else if (focus) (shown.node.querySelector(`[data-turn="${focus}"]:not(:disabled)`) ?? shown.node.querySelector('.days-turn')).focus();
  };
  const open = () => {
    const made = el('div', 'days');
    made.setAttribute('role', 'dialog');
    made.setAttribute('aria-label', 'Choose a day');
    shown = { node: made };
    const at = dateOf(value || today);
    draw(at.getFullYear(), at.getMonth());
    node.append(made);
    // Under the field; over it where the window has no room under.
    const box = made.getBoundingClientRect();
    if (box.bottom > innerHeight - 8 && field.getBoundingClientRect().top - box.height - 6 > 8) made.classList.add('up');
    easeIn(made, made.matches('.up') ? '0 100%' : '0 0');
    field.setAttribute('aria-expanded', 'true');
    document.addEventListener('mousedown', away, true);
  };
  field.addEventListener('click', () => (shown ? close() : open()));
  node.addEventListener('keydown', (e) => {
    if (!shown) return;
    if (e.key === 'Escape') {
      e.stopPropagation(); // (the calendar goes, not the dialog it is in)
      return close(true);
    }
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!by) return;
    e.preventDefault();
    // From the field, the keys go to the day that is chosen (or today); from a day, to the one that many days on.
    const from = e.target.dataset?.day;
    const to = from ? dateOf(from) : dateOf(shown.node.querySelector('.on')?.dataset.day ?? shown.node.querySelector('.days-day:not(:disabled)')?.dataset.day ?? today);
    if (from) to.setDate(to.getDate() + by);
    if (dayOf(to) > today) return;
    if (shown.node.querySelector(`[data-day="${dayOf(to)}"]`)) shown.node.querySelector(`[data-day="${dayOf(to)}"]`).focus();
    else draw(to.getFullYear(), to.getMonth(), dayOf(to));
  });
  return { node, was, get value() { return value; } };
}

/** Adds books and PDFs to the library: they are chosen in a dialog, or are the files dropped
    on the window; they are copied into the library's folder and read for their title and
    author. What cannot be read is named, and its copy thrown away. Gives how many were added. */
async function addToLibrary(paths, dropped) {
  if (SAMPLING) return 0; // the stand-ins are all there is
  const { added, failed } = await (dropped ? window.api.library.drop(dropped) : window.api.library.add(paths)); // (only a test run may name the files)
  let kept = 0;
  for (const { file, name, kind } of added) {
    const item = { id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind, file, title: name, author: '', added: Date.now(), progress: 0 };
    try {
      if (kind === 'pdf') {
        const pdf = await Pdf.open(item);
        item.title = pdf.title || name; // many PDFs give no title of their own
        item.author = pdf.author;
        item.pages = item.sections = pdf.pages;
        Pdf.close(pdf);
      } else {
        const book = await Book.open(item);
        item.title = book.title || name;
        item.author = book.author;
        item.sections = book.sections.length;
      }
      items.push(item);
      kept++;
    } catch {
      failed.push(name);
      window.api.library.discard(file);
    }
  }
  if (kept) drawShelf();
  addToLibrary.failed = failed; // (for a test run to see)
  if (failed.length) window.api.library.notify(`${failed.join(', ')} could not be added. Only PDFs, and EPUB books without copy protection, can be read for now.`);
  return kept;
}

// A dialog lies over the library, on a veil that dims the window. There are two: one adds to
// the library, one searches it. Escape, or a press on the veil, closes whichever is open.
let dialog = null; // the dialog that is open, if any: its veil, what lies behind it, and what was in hand before

function closeDialog() {
  if (!dialog) return;
  easeOut(dialog.node, 200); // (it fades where it stood, already out of reach)
  for (const part of dialog.behind) part.inert = false;
  dialog.from?.focus();
  const { shut } = dialog;
  dialog = null;
  shut?.();
}

/** Puts a dialog up: in the middle of the window, or, if it will grow as it is used, high in
    it, so that its top stays where it is. `shut` is called when it closes, however it does. */
function openDialog(inside, high, shut) {
  closeMenu();
  closePanel();
  closeDialog();
  hideTip();
  for (const old of document.querySelectorAll('.veil')) old.remove(); // (one still fading away goes at once)
  const node = el('div', high ? 'veil high' : 'veil');
  node.append(inside);
  node.addEventListener('mousedown', (e) => e.target === node && closeDialog()); // a press on the veil closes it
  // What lies behind cannot be reached while it is open.
  const behind = [$('top'), $('rail'), $('library')];
  const from = document.activeElement === document.body ? null : document.activeElement;
  for (const part of behind) part.inert = true;
  document.body.append(node);
  // The veil fades in, and the dialog with it (style.css), rising a little into its place.
  // (It has no fade of its own: two at once would let the dimmed page show through it.)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) inside.animate([{ transform: 'translateY(10px)' }, { transform: 'none' }], { duration: 420, easing: SOFT });
  dialog = { node, behind, from, shut };
}

// Add: in the dialog a field for a link, to save an article from the web, and under that a
// place to drop books and PDFs, with a button that chooses them instead.
const addTool = document.querySelector('[data-tool="add"]');

/** Opens the dialog. Return in the field, or the button beside it, saves the article at that
    address; while it is being saved the dialog says so, and if it cannot be, why. Saved, the
    dialog goes and the article is on the shelf. Files dropped on it, or chosen, are added as
    books and PDFs are. */
function openAdd() {
  const form = el('form', 'modal');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'add-title');

  const title = el('h2', 'modal-title', 'Add to library');
  title.id = 'add-title';
  const close = el('button', 'tool modal-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.append(el('span', 'icon'));
  close.addEventListener('click', closeDialog);
  const head = el('div', 'modal-head');
  head.append(title, close);

  const field = el('input', 'add-field');
  field.type = 'text';
  field.inputMode = 'url';
  field.placeholder = 'Paste a link';
  field.spellcheck = false;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', 'Link to an article');
  const save = el('button', 'fill', 'Add link');
  save.type = 'submit';
  const row = el('div', 'add-row');
  row.append(field, save);
  const said = el('p', 'add-said');
  said.setAttribute('aria-live', 'polite');
  said.hidden = true;
  const say = (words, wrong) => {
    said.textContent = words;
    said.hidden = !words;
    said.classList.toggle('wrong', Boolean(wrong));
  };
  field.addEventListener('input', () => say('')); // a new address: what was wrong with the last is forgotten
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!field.value.trim() || field.readOnly) return field.focus();
    const mine = dialog;
    field.readOnly = true;
    say('Saving…');
    said.prepend(tick());
    const { item, why } = await addArticle(field.value);
    if (dialog !== mine) return; // closed meanwhile: it is saved all the same
    if (item) return closeDialog();
    field.readOnly = false;
    say(why, true);
    field.focus();
    field.select();
  });

  const or = el('div', 'modal-or');
  or.append(el('span', '', 'or add files from this Mac'));
  const choose = el('button', 'fill');
  choose.type = 'button';
  const icon = el('span', 'menu-icon');
  icon.dataset.icon = 'files';
  choose.append(icon, 'Choose files');
  // The dialog stays while the files are chosen, and goes once something has been added. If
  // nothing is (the choosing was given up, or none of the files could be read) it is still there.
  const add = async (...from) => {
    const mine = dialog;
    if ((await addToLibrary(...from)) && dialog === mine) closeDialog();
  };
  choose.addEventListener('click', () => add());
  const drop = el('div', 'add-drop');
  drop.append(el('p', '', 'Drop books and PDFs here'), choose);
  // Files dragged over it show that it will take them; dropped, they are added.
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', (e) => drop.contains(e.relatedTarget) || drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    const files = [...e.dataTransfer.files];
    if (files.length) add(null, files);
  });

  form.append(head, el('p', 'modal-line', 'Save an article from its link, or add EPUB books and PDFs.'), row, said, or, drop);
  openDialog(form);
  field.focus();
}

addTool.addEventListener('click', openAdd);

// Search: a field, and under it what in the library matches, by title, by who wrote it, by
// the site it is from or the collection it is in. The arrow keys move through the list and
// Return opens the one marked; so does a click.

/** Text as it is compared: without accents or capitals. */
const plainOf = (text) => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The items that match what is asked for, the best first. Every word asked for must be
    found in the item; a word found at the start of the title counts for most, then at the
    start of a word in it, then anywhere in it, then at the start of a word of the author's
    name, then of the rest. Equal matches come in the order they were last opened. */
function matching(query) {
  const starts = (text, word) => text.split(/[^\p{L}\p{N}]+/u).some((part) => part.startsWith(word));
  const asked = plainOf(query).split(/\s+/).filter(Boolean);
  if (!asked.length) return [];
  const found = [];
  for (const item of items) {
    const title = plainOf(item.title);
    const by = plainOf(item.author);
    const rest = plainOf([item.site, collections.find((c) => c.id === item.collection)?.name].filter(Boolean).join(' '));
    let score = 0;
    for (const word of asked) {
      const worth = title.startsWith(word) ? 5 : starts(title, word) ? 4 : title.includes(word) ? 3 : starts(by, word) ? 2 : starts(rest, word) ? 1 : 0;
      if (!worth) {
        score = 0;
        break;
      }
      score += worth;
    }
    if (score) found.push({ item, score });
  }
  return found.sort((a, b) => b.score - a.score || when(b.item.opened ?? b.item.added) - when(a.item.opened ?? a.item.added)).map(({ item }) => item);
}

function openSearch() {
  const form = el('form', 'modal search');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-label', 'Search library');
  const field = el('input', 'search-field');
  field.type = 'text';
  field.placeholder = 'Search your library';
  field.spellcheck = false;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', 'Search your library');
  const head = el('label', 'search-head');
  head.append(el('span', 'icon'), field);
  const list = el('div', 'search-list');
  list.hidden = true;
  form.append(head, list);

  let found = [];
  let at = 0; // the one marked
  const mark = (index, show) => {
    at = index;
    [...list.children].forEach((row, i) => row.classList.toggle('on', i === at));
    if (show) list.children[at]?.scrollIntoView({ block: 'nearest' });
  };
  const choose = (item) => {
    closeDialog();
    read(item);
  };
  field.addEventListener('input', () => {
    found = matching(field.value).slice(0, 50);
    list.hidden = !field.value.trim();
    list.scrollTop = 0;
    if (!found.length) return list.replaceChildren(el('p', 'search-none', 'Nothing in your library matches.'));
    list.replaceChildren(...found.map((item, index) => {
      const row = el('button', 'search-row');
      row.type = 'button';
      const name = el('span', 'search-name');
      name.append(el('span', 'search-title', item.title), el('span', 'search-by', item.author));
      row.append(name, el('span', 'search-kind', KINDS[item.kind]));
      row.addEventListener('click', () => choose(item));
      row.addEventListener('pointermove', () => at === index || mark(index));
      return row;
    }));
    mark(0);
  });
  form.addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !found.length) return;
    e.preventDefault();
    mark((at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length, true);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (found[at]) choose(found[at]);
  });
  openDialog(form, true);
  field.focus();
}

document.querySelector('[data-tool="search"]').addEventListener('click', openSearch);

/** Saves the article at a web address into the library: the page is fetched, the article
    found in it and cleaned (article.js), and it and its pictures kept in a folder of their
    own. Gives { item }, or { why } saying what went wrong. An address already saved gives
    the item there is. */
async function addArticle(address) {
  if (SAMPLING) return { why: 'Nothing is kept while the stand-ins are showing.' };
  let asked;
  try {
    asked = new URL(/^[a-z][a-z0-9+.-]*:/i.test(address.trim()) ? address.trim() : 'https://' + address.trim());
    if (!/^https?:$/.test(asked.protocol) || !asked.hostname.includes('.') && asked.hostname !== 'localhost') throw new Error();
  } catch {
    return { why: 'That is not a web address.' };
  }
  const page = await window.api.library.page(asked.href);
  if (page.error) return { why: page.error === 'not a page' ? 'That address is not a web page.' : 'That page could not be reached.' };
  const already = items.find((item) => item.address === page.address);
  if (already) return { item: already };
  let found;
  try {
    found = Article.read(page.html, page.address);
  } catch {
    return { why: 'No article was found on that page.' };
  }
  const { file, error } = await window.api.library.keep({ title: found.title, html: found.html, pictures: found.pictures });
  if (error) return { why: 'The article could not be saved.' };
  const item = { id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'article', file, title: found.title, author: found.author || found.site, site: found.site, address: page.address, minutes: found.minutes, sections: 1, added: Date.now(), progress: 0 };
  items.push(item);
  drawShelf();
  return { item };
}

/** Draws the page the rail has chosen. Whatever changes the library draws it again, so this
    is also where the library is kept. */
function drawShelf() {
  clearFeature();
  save();
  drawRail(); // (the collections may have changed: the rail lists them, and marks the one shown by itself)
  if (wall) drawWall();
  // Home greets you in place of its name, with the day beside the greeting. Beside
  // Library's and Collections' names are the kinds to show and the order to put them in
  // (with nothing in the library there is nothing to filter or sort).
  $('heading').textContent = tab.home ? greeting() : tab.name;
  const beside = [];
  if (tab.home && items.length) beside.push(el('span', 'today', new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })));
  const look = (tab.tools || tab.shelves) && items.length ? looks[tab.id] : null;
  const side = $('heading-side');
  const kept = side.querySelector(':scope > .shelf-tools');
  if (look && kept?.look === look) {
    kept.sync();
    for (const child of [...side.children]) if (child !== kept) child.remove();
    kept.before(...beside);
  } else side.replaceChildren(...beside, ...(look ? [shelfTools(look)] : []));
  // Under Finished's name, a line of how much has been (made when it is first wanted).
  const line = tab.dated ? finishedSoFar() : '';
  let under = $('heading-under');
  if (line && !under) {
    under = el('p');
    under.id = 'heading-under';
    $('heading').after(under);
  }
  if (line) under.textContent = line;
  else under?.remove();
  if (tab.home) return $('shelf-body').replaceChildren(...home());
  if (tab.shelves) return $('shelf-body').replaceChildren(...shelves());
  if (tab.settings) return $('shelf-body').replaceChildren(settings());
  if (tab.lights) return $('shelf-body').replaceChildren(lightsPage());
  if (!tab.tools) {
    const list = items.filter(tab.test);
    if (!list.length && tab.empty) return $('shelf-body').replaceChildren(begin(tab.empty)); // (a quotation, and what the page is for)
    return $('shelf-body').replaceChildren(...(tab.dated ? finishedByMonth(list) : [grid(list)])); // Finished: month by month
  }
  // Library: everything, of the kinds chosen, in the order chosen.
  if (!items.length) return $('shelf-body').replaceChildren(begin());
  const list = shown(items.filter(tab.test), looks.library);
  $('shelf-body').replaceChildren(...(!list.length ? [none(looks.library, 'in your library')] : lay === 'grid' ? [grid(list, false, true)] : [listHead(), grid(list)]));
}

function showLibrary() {
  closePanel();
  shut();
  open = null;
  drawShelf(); // how far you got shows on the shelf
  wear();
  shy(Boolean(tab.lights)); // (back on the sheet of highlights, the bar stays out of sight)
  document.body.dataset.screen = 'library';
  $('reading').hidden = true;
  $('library').hidden = false;
  drawCrumbs();
  arrive();
}

// ---------- reading ----------

// Until there is a reader, every item opens on the same few paragraphs.
const TEXT = [
  'This is stand-in text. It is here so the page has words on it while the reader is being designed, and it will go when real books, PDFs and articles can be opened.',
  'A page asks for very little. It wants a column narrow enough that the eye finds the start of the next line without hunting for it, and lines far enough apart that each can be read on its own. It wants margins, so the words are not pressed against the edge of anything. Past that, most of what can be added to a page takes something away from it.',
  'So the window is kept quiet. The list of tabs slides out of the way when something is opened, and the bar along the top goes with it. Move the pointer up to the top of the window and the bar comes back: the way back to the library, the name of what you are reading, and two buttons, one for the contents and one for how the text is set.',
  'How far through you are is kept out of sight in the same way. Move the pointer down to the foot of the window and a number appears in the corner. Move it away and the number goes. Nothing else is down there.',
  'The column does not grow with the window. Make the window wider and the margins take the extra room; the lines stay the length they were. A line of sixty to seventy-five characters is about what a reader can take in without losing the way back to the left edge, and that holds whether the screen is small or very large.',
  'Reading on a screen is mostly scrolling, and scrolling has no pages to turn. That is a loss of one kind, because a page is a small unit of progress and turning it is a small reward. It is a gain of another, because nothing is ever split across a turn. Which of the two this reader should be is still to be decided.',
  'Whatever is decided, the text comes first. Everything around it should be easy to find when it is wanted and easy to forget when it is not.',
  'The paragraphs that follow are only here so that there is enough on the page to scroll.',
  'A library is a record of intentions as much as of reading. Some of what is in it has been finished, some was put down halfway, and some has never been opened and may never be. The shelves do not mind. They hold all of it the same way, and the line on each card says how far you got.',
  'Coming back to a book after a week away, the first thing wanted is the place where you stopped. The second is some sense of what came just before it. A reader that opens where you left off answers the first; the heading above the text goes some way toward the second.',
  'That is the end of the stand-in text.',
];

/** A stand-in for one page of a PDF: a sheet, and on it a leaf drawn as the PDF would draw it,
    black on white (style.css gives it the theme's paper and ink): bars where its lines would
    be, here and there a box where a figure would be, and its number at the foot. The first
    has a title. */
function sheet(number) {
  const sheet = el('div', 'sheet');
  const made = el('div', 'leaf');
  sheet.append(made);
  const bar = (width, kind) => {
    const line = el('span', kind ? 'ink ' + kind : 'ink');
    line.style.width = width + '%';
    return line;
  };
  let seed = number * 7 + 3; // the same page is always the same shape
  const next = () => (seed = (seed * 73 + 41) % 101);
  const figure = number % 3 === 2;
  if (number === 1) made.append(bar(72, 'big'), bar(30, 'gap'));
  for (let paragraph = 0; paragraph < (figure || number === 1 ? 5 : 7); paragraph++) {
    const lines = 4 + (next() % 3);
    for (let i = 0; i < lines; i++) made.append(i < lines - 1 ? bar(100) : bar(30 + (next() % 55), 'gap'));
    if (figure && paragraph === 1) made.append(el('span', 'figure'));
  }
  made.append(el('span', 'folio', String(number)));
  return sheet;
}

/** Sets out the page of what is open. A PDF is its own pages, as sheets one under another. A
    stand-in book opens at its chapter, a stand-in article under its title and author; both
    have the same words. */
function drawPage() {
  const item = open;
  const pdf = item.kind === 'pdf';
  $('page').className = pdf ? 'sheets' : !item.file ? '' : item.kind === 'article' ? 'book article' : 'book';
  $('reading').scrollTop = 0;
  if (item.file) return void (pdf ? bindPdf(item) : bind(item)); // a real book, article or PDF
  if (pdf) return $('page').replaceChildren(...Array.from({ length: item.pages }, (_, i) => sheet(i + 1)));
  const head = item.chapters ? [el('p', 'over', 'Chapter ' + item.chapter), el('h2', '', item.chapters[item.chapter - 1])] : [el('h2', '', item.title), el('p', 'byline', item.author)];
  $('page').replaceChildren(...head, ...TEXT.map((words) => el('p', 'text', words)));
}

function read(item) {
  clearFeature();
  shut();
  open = item;
  item.opened = Date.now();
  save();
  $('place').textContent = Math.round(item.progress * 100) + '%';
  contentsTool.hidden = !item.chapters; // only what has chapters has contents (a real book says, once it is open)
  listenTool.hidden = !item.file || item.kind === 'pdf'; // (and once it is open, if it is in a language there is no voice for)
  findTool.hidden = lightsTool.hidden = askTool.hidden = !item.file; // a stand-in has no words of its own to look through, to highlight, or to ask about
  wear();
  zone = 'none';
  // What is being read has no bar until the pointer asks for one. Left to fade when the
  // book is opened (style.css), the bar would be seen for a moment with the book's name on
  // it, and then go: so it, and the mist under it, are out of sight at once, and held so
  // until that fading would be over.
  if (document.body.dataset.screen !== 'reading') for (const part of [$('top'), $('mist')]) part.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 300 });
  reveal(false, false);
  window.api.watchPointer(true);
  document.body.dataset.screen = 'reading';
  $('library').hidden = true;
  $('reading').hidden = false;
  waiting(false);
  drawPage();
  drawCrumbs();
}

// ---------- a real book ----------
// The whole book is one long page: a part for each of its sections, one under another. A
// part is empty, and about as tall as its section is long, until the page comes near it;
// then its words are fetched and it takes its true height. Where you are is the part at
// the reading line (a little below the top of the window) and how far down that part the
// line is, which holds whatever the size of the text.

// The reading line: as far below the top of the window as the page's own top margin, which is
// less for a PDF's sheets than for a book's text.
const lineOf = () => (book.pdf ? 64 : 92);
let book = null; // the book open: its sections, contents and parts, and whether it has found its place

/** Opens a real book on the page, at the place it was left. (Or a saved article, which is
    read as a book of one section.) */
async function bind(item) {
  const page = $('page');
  page.replaceChildren();
  waiting(true);
  let shape;
  try {
    shape = await (item.kind === 'article' ? Article : Book).open(item);
  } catch {
    if (open === item) {
      waiting(false);
      page.replaceChildren(el('p', 'book-none', `This ${item.kind === 'article' ? 'article' : 'book'} could not be opened.`));
    }
    return;
  }
  if (open !== item) return; // left while it was opening
  const parts = shape.sections.map((section, index) => {
    const part = el('section', 'part');
    part.dataset.index = index;
    part.style.minHeight = Math.max(200, Math.round(section.size * 0.4)) + 'px'; // a guess at its height
    return part;
  });
  page.replaceChildren(...parts);
  // How much of the book lies before each section, by size.
  const before = [0];
  for (const section of shape.sections) before.push(before.at(-1) + section.size);
  const mine = (book = { item, ...shape, parts, before, fetched: new Map(), spare: new Set(), dressed: new Set(), sheet: new CSSStyleSheet(), lights: [], ready: false });
  readLights(mine);
  pace(); // read by scrolling, or in pages
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, mine.sheet]; // the book's own styling, such of it as is kept
  contentsTool.hidden = !shape.toc.length;
  listenTool.hidden = !listenable(shape);
  item.sections = parts.length;
  const at = item.at ?? { section: 0, part: 0 };
  await around(Math.min(at.section, parts.length - 1));
  if (book !== mine) return;
  seek(at);
  mine.ready = true;
  waiting(false);
  // From here the page fetches whatever it comes near.
  mine.watch = new IntersectionObserver((seen) => seen.forEach((entry) => entry.isIntersecting && fill(Number(entry.target.dataset.index))), { root: $('reading'), rootMargin: '1400px 0px' });
  parts.forEach((part) => mine.watch.observe(part));
}

/** Reads what is highlighted in the book just opened. */
async function readLights(mine) {
  const kept = await window.api.library.highlights(mine.item.file).catch(() => []);
  if (book !== mine) return;
  mine.lights = kept.filter((light) => light && typeof light.text === 'string' && Number.isInteger(light.section) && light.section >= 0 && light.section < mine.parts.length && Number.isInteger(light.start) && Number.isInteger(light.end));
  keptLights.set(mine.item.id, mine.lights); // (Home shows one of them)
  relight();
}

/** Opens a real PDF on the page, at the place it was left. It is a book of another kind: each
    page is a part, a sheet the shape of the page, blank until the page comes near it and
    then drawn (and blank again once it is far away, so a long PDF does not fill the memory). */
async function bindPdf(item) {
  const page = $('page');
  page.replaceChildren();
  waiting(true);
  let pdf;
  try {
    pdf = await Pdf.open(item);
  } catch {
    if (open === item) {
      waiting(false);
      page.replaceChildren(el('p', 'book-none', 'This PDF could not be opened.'));
    }
    return;
  }
  if (open !== item) return void Pdf.close(pdf); // left while it was opening
  const parts = Array.from({ length: pdf.pages }, (_, index) => {
    const sheet = el('div', 'sheet');
    sheet.dataset.index = index;
    sheet.style.aspectRatio = String(pdf.shapes[index]);
    sheet.append(el('div', 'leaf'));
    return sheet;
  });
  page.replaceChildren(...parts);
  const mine = (book = { item, pdf, sections: parts.map(() => ({ size: 1 })), toc: pdf.toc, parts, before: Array.from({ length: parts.length + 1 }, (_, i) => i), fetched: new Map(), lights: [], ready: false });
  readLights(mine);
  contentsTool.hidden = !pdf.toc.length;
  item.pages = item.sections = parts.length;
  seek(item.at ?? { section: 0, part: 0 });
  mine.ready = true;
  waiting(false);
  mine.watch = new IntersectionObserver((seen) => seen.forEach((entry) => (entry.isIntersecting ? fill : blank)(Number(entry.target.dataset.index))), { root: $('reading'), rootMargin: '1400px 0px' });
  parts.forEach((part) => mine.watch.observe(part));
}

/** Draws a PDF's page onto its sheet, once. */
function drawSheet(mine, index) {
  if (!mine.fetched.has(index)) {
    const sheet = mine.parts[index];
    const done = ({ canvas, words, links, shape }) => {
      if (book !== mine || mine.fetched.get(index) !== drawing) return; // shut, or put away, or drawn afresh meanwhile
      canvas.className = 'leaf';
      sheet.style.aspectRatio = String(shape);
      // Over the words, an unseen area for each of the page's links, where the page draws it.
      const over = el('div', 'links');
      for (const { box, out, dest } of links) {
        const link = el('a');
        [link.style.left, link.style.top, link.style.width, link.style.height] = box.map((part) => part * 100 + '%');
        if (out) link.dataset.out = out;
        else link.dataset.dest = JSON.stringify(dest);
        over.append(link);
      }
      sheet.replaceChildren(canvas, words, over);
      arrived(index);
    };
    sheet.dataset.drawn = sheet.clientWidth; // how wide it was drawn for
    const drawing = Pdf.draw(mine.pdf.doc, index + 1, sheet.clientWidth).then(done, () => {});
    mine.fetched.set(index, drawing);
  }
  return mine.fetched.get(index);
}

/** Makes a PDF's sheet blank again. */
function blank(index) {
  if (!book?.pdf || !book.fetched.has(index)) return;
  book.fetched.delete(index);
  book.parts[index].replaceChildren(el('div', 'leaf'));
  marks.delete(index);
  lightPart(index);
  layNotes();
}

/** Draws again the pages now drawn whose sheets have changed width. (One that has not is left
    alone, and whatever is selected on it stays selected.) */
function redraw() {
  if (!book?.pdf) return;
  for (const index of [...book.fetched.keys()]) {
    if (Number(book.parts[index].dataset.drawn) === book.parts[index].clientWidth) continue;
    book.fetched.delete(index);
    drawSheet(book, index);
  }
}
let widening = 0;
window.addEventListener('resize', () => {
  clearTimeout(widening);
  widening = setTimeout(redraw, 250);
});

/** Fetches a section's words into its part, once. (For a PDF: draws the page.) A section
    fetched only to have its pages counted (`counted`) is spare, and is taken off the page
    again once it has been; unless, meanwhile, it is fetched to be read. */
function fill(index, counted = false) {
  const mine = book;
  if (!mine) return Promise.resolve();
  if (mine.pdf) return drawSheet(mine, index);
  if (!counted) mine.spare.delete(index);
  else if (!mine.fetched.has(index)) mine.spare.add(index);
  if (!mine.fetched.has(index)) {
    const part = mine.parts[index];
    // A part has its true height only once its pictures have come (or failed to): it is
    // not called fetched until then, though never kept waiting more than a couple of seconds.
    const done = (content) => {
      if (content) part.replaceChildren(content);
      part.style.minHeight = '';
      if (book === mine) arrived(index);
      mine.watch?.unobserve(part);
      const pictures = [...part.querySelectorAll('img')].filter((picture) => !picture.complete).map((picture) => new Promise((come) => (picture.onload = picture.onerror = come)));
      return Promise.race([Promise.all(pictures), new Promise((enough) => setTimeout(enough, 2000))]);
    };
    const fetch = async () => {
      const { content, sheets, written } = await Book.section(mine.item, mine, index);
      await dress(mine, sheets, written);
      return content;
    };
    mine.fetched.set(index, fetch().then(done, () => done()));
  }
  return mine.fetched.get(index);
}

/** Takes a section's words off the page again, leaving its part as it was before they were
    fetched. (A book whose pages have been counted has had every section on the page. Left
    there, all of them would be laid out together when the book is next read by scrolling:
    tens of thousands of things, in a long book.) */
function putAway(mine, index) {
  const part = mine.parts[index];
  mine.fetched.delete(index);
  part.replaceChildren();
  part.style.minHeight = Math.max(200, Math.round(mine.sections[index].size * 0.4)) + 'px';
  lines.delete(part);
  marks.delete(index);
  lightPart(index);
  mine.watch?.observe(part);
}

/** Lets in a section's styling: the stylesheets it asks for and what is written in its head,
    each once for the book, tamed (book.js) and kept to the book's own parts. */
async function dress(mine, sheets, written) {
  const wear = (css) => {
    const rules = Book.tame(css);
    if (rules.length) mine.sheet.insertRule('@scope (.part) {\n' + rules.join('\n') + '\n}', mine.sheet.cssRules.length);
  };
  for (const path of sheets) {
    if (mine.dressed.has(path)) continue;
    mine.dressed.add(path);
    wear(await window.api.library.text(mine.item.file, path).catch(() => ''));
  }
  if (written.trim() && !mine.dressed.has(written)) {
    mine.dressed.add(written);
    wear(written);
  }
}

/** Fetches a section and the one on either side of it. A place is only found truly once
    what is in sight around it has its real height; a part still empty there would grow
    afterwards and push the place away. */
const around = (index) => Promise.all([index - 1, index, index + 1].filter((i) => i >= 0 && i < book.parts.length).map((i) => fill(i)));

/** How far down the page a thing is, from the top of all there is to scroll. */
const depthOf = (node) => node.getBoundingClientRect().top - $('reading').getBoundingClientRect().top + $('reading').scrollTop;

/** Where the reading line is: which section, and how far through that section. */
function placeNow() {
  if (book.leaf) return { section: book.leaf.section, part: book.leaf.part }; // read in pages: the page, out of the section's
  const line = $('reading').scrollTop + lineOf();
  let section = 0;
  for (let i = 0; i < book.parts.length && depthOf(book.parts[i]) <= line + 1; i++) section = i; // (a pixel of leeway: a part brought exactly to the line is the one you are in)
  const part = book.parts[section];
  return { section, part: Math.max(0, Math.min(1, (line - depthOf(part)) / (part.offsetHeight || 1))) };
}

/** Brings a place to the reading line. */
function seek({ section, part }) {
  if (book.leaf) return setLeaf(Math.min(section, book.parts.length - 1), { part });
  const to = book.parts[Math.min(section, book.parts.length - 1)];
  $('reading').scrollTop = depthOf(to) + part * to.offsetHeight - lineOf();
}

/** A named place within a section of the book, if it is on the page. */
const named = (section, place) => (place && !book.pdf ? book.parts[section].querySelector('#' + CSS.escape('b-' + place)) : null);

/** Goes to a section, or to a named place within it: from the contents, or from a link. */
async function go(section, place) {
  const mine = book;
  if (!mine.pdf) await around(section); // (a PDF's sheets have their true height already)
  if (book !== mine) return;
  const to = named(section, place) || mine.parts[section];
  if (mine.leaf) {
    setLeaf(section, 0); // (shown, so that the place in it can be found)
    setLeaf(section, pageHolding(to, mine.parts[section]));
    around(section);
    note();
  } else $('reading').scrollTop = depthOf(to) - lineOf();
  $('page').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' }); // it arrives as a page does
}

/** Whether something on the page lies further on than where you are (it must be in the
    section you are in). */
const beyond = (thing) => (book.leaf ? pageHolding(thing, book.parts[book.leaf.section]) > book.leaf.page : depthOf(thing) > $('reading').scrollTop + lineOf() + 1);

/** Notes where you are: on the item (to come back to), in the corner, and in the library. How
    far through the book that is goes by the sizes of its sections. At the very foot of the
    last one, the book is finished. */
function note() {
  if (!book?.ready) return;
  const { item, sections, before } = book;
  const at = placeNow();
  const reading = $('reading');
  const end = book.leaf ? book.leaf.end : reading.scrollTop + reading.clientHeight >= reading.scrollHeight - 4;
  item.at = { section: at.section, part: Math.round(at.part * 1e6) / 1e6 };
  item.progress = end ? 1 : Math.min(0.999, (before[at.section] + at.part * sections[at.section].size) / before.at(-1));
  if (end) item.finished ??= Date.now();
  else delete item.finished;
  if (!book.leaf) $('place').textContent = Math.round(item.progress * 100) + '%'; // (read in pages, the corner says how much of the chapter is left)
  save();
}

/** Puts a real book away, noting where you were. */
function shut() {
  closeChat();
  stopUttering();
  closeAloud();
  if (!book) return;
  note();
  closeFind();
  find = null;
  remark();
  drawFound();
  closePicker();
  closeNote();
  closeLights();
  if (writing) wrote();
  book.watch?.disconnect();
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== book.sheet);
  Pdf.close(book.pdf);
  book = null;
  pace();
  relight();
  layNow();
  save(true);
}

let noting = false;
$('reading').addEventListener('scroll', () => {
  if (!book?.ready || noting) return;
  noting = true;
  requestAnimationFrame(() => {
    noting = false;
    note();
  });
}, { passive: true });

// A book's own notes. A link to one shows it at its number, in place of going to it. Such a
// link is one the book calls a note's number; or one that leads to a stretch of the book
// which has a link back to where it came from, as a note has.
let noter = null; // the note, when one is up: its element, and the link it is for (or, for a looked-up meaning, whether it is still in sight, and what calls the asking off)
let dropped = null; // the link whose note the press now under way put away (pressing a number again closes its note)
const MOST_NOTE = 4000; // letters: what is longer is no note, or is better read where it is
const NUMBER = /^[[(]?[\w*†‡§¶‖#]{1,6}[\])]?[.:]?$/; // a way back that is the note's own number: "1", "[12]", "*"

function closeNote() {
  if (!noter) return;
  if (noter.node.querySelector('.hear')) stopUttering();
  noter.node.remove();
  noter.shut?.(); // (a looked-up meaning still being asked for is called off: see lookUp)
  noter = null;
}

/** The note a link on the page leads to, if it leads to one: a copy of it, without its ways
    back (one that is the note's number stays, as a number). */
async function noteOf(link, section) {
  const mine = book;
  const home = mine.parts.findIndex((part) => part.contains(link));
  const block = link.closest(BLOCK);
  if (!link.dataset.place || home < 0 || !block) return null;
  // What the note is in is read from the page if it is there, and apart from it if not (as
  // it must be for what the book keeps out of its reading order, which is never on the page).
  let root = mine.parts[section];
  if (mine.fetched.has(section)) await fill(section);
  else root = (await Book.piece(mine.item, link.dataset.to)).content;
  if (book !== mine || !link.isConnected) return null;
  let note = root.querySelector('#' + CSS.escape('b-' + link.dataset.place));
  while (note && !BLOCKS.has(note.localName)) note = note.parentElement; // (a name on a word or two: the note is the paragraph they are in)
  if (!note || note === root || note.contains(link)) return null;
  const copy = lift(note);
  // A way back leads to the link, or to somewhere in the same paragraph as it.
  const path = mine.sections[home].path;
  const ways = [...copy.querySelectorAll('a')].map((way) => way.dataset.to === path && Boolean(way.dataset.place) && block.contains(named(home, way.dataset.place)));
  if (link.dataset.bNote === undefined && !ways.includes(true)) return null;
  let number = '';
  [...copy.querySelectorAll('a')].forEach((way, index) => {
    if (!ways[index]) return;
    const text = way.textContent.trim();
    if (NUMBER.test(text) && !/^(back|return|up|top)$/i.test(text)) {
      const shown = el('span', 'notepop-number', text);
      way.replaceWith(shown);
      // (A stop written after the number, outside the link, belongs with it: "1." and not "1 .")
      const stop = shown.nextSibling?.nodeType === Node.TEXT_NODE ? shown.nextSibling.data.match(/^[.):\]]+/) : null;
      if (stop) {
        shown.textContent += stop[0];
        shown.nextSibling.data = shown.nextSibling.data.slice(stop[0].length);
      }
      number += shown.textContent;
      return;
    }
    let left = way.parentElement; // whatever held nothing but the way back goes with it
    way.remove();
    while (left && left !== copy && !left.textContent.trim() && !left.querySelector('img, svg, math')) {
      const next = left.parentElement;
      left.remove();
      left = next;
    }
  });
  for (const called of copy.querySelectorAll('[id]')) called.removeAttribute('id');
  for (const styled of copy.querySelectorAll('[style]')) styled.removeAttribute('style');
  const letters = copy.textContent.replace(/\s+/g, '').length;
  if (letters > MOST_NOTE || (letters <= number.length && !copy.querySelector('img, svg, math'))) return null;
  return copy;
}

/** A copy of a note, as one block of its own. Mostly that is the block as it stands. But
    where a book sets its notes out in a table, the note is the whole of the row its name is
    in, number and words; and in a list of terms, it is the term and what is said of it. */
function lift(note) {
  /** What a cell or a term holds, out of it. */
  const held = (from) => {
    const made = el(from.querySelector(BLOCK) ? 'div' : 'span');
    made.append(...from.cloneNode(true).childNodes);
    return made;
  };
  const together = (parts) => {
    const made = el('div');
    parts.forEach((part, index) => made.append(...(index ? [' '] : []), held(part)));
    // (A number that leads nowhere is the note's number all the same.)
    const first = made.firstElementChild;
    if (!first.querySelector('a') && NUMBER.test(first.textContent.trim())) first.className = 'notepop-number';
    return made;
  };
  const row = note.localName === 'tr' ? note : note.localName === 'td' || note.localName === 'th' ? note.closest('tr') : null;
  if (row) return together([...row.cells]);
  // A term, with what follows it up to the next term; or what is said, with its term.
  const term = note.localName === 'dt' ? note : note.localName === 'dd' && note.previousElementSibling?.localName === 'dt' ? note.previousElementSibling : null;
  if (term) {
    const parts = [term];
    for (let next = term.nextElementSibling; next?.localName === 'dd'; next = next.nextElementSibling) parts.push(next);
    return together(parts);
  }
  return note.cloneNode(true);
}

/** Puts a note up at the link to it: under the link's line, centred on it; over the line if
    there is no room beneath. Either way, in the window. */
function openNote(link, note) {
  closeNote();
  closePicker();
  const node = el('div', 'notepop');
  node.setAttribute('role', 'note');
  node.append(...note.childNodes);
  node.addEventListener('click', (e) => {
    const within = e.target.closest('a');
    if (!within) return;
    e.preventDefault();
    closeNote();
    follow(within);
  });
  document.body.append(node);
  const at = link.getBoundingClientRect();
  const mine = node.getBoundingClientRect();
  node.style.left = Math.max(12, Math.min(at.left + at.width / 2 - mine.width / 2, innerWidth - mine.width - 12)) + 'px';
  node.style.top = (at.bottom + 8 + mine.height <= innerHeight - 12 ? at.bottom + 8 : Math.max(12, at.top - mine.height - 8)) + 'px';
  noter = { node, link };
}

/** Follows a link in a book or a PDF: to a note of the book's (shown where the link is), to
    another place in it, or out to the web. */
async function follow(link) {
  if (link.dataset.out) return window.api.library.out(link.dataset.out);
  const mine = book;
  if (mine.pdf) {
    // In a PDF: to the page the link names, and as far down it as it says.
    const at = link.dataset.dest ? await Pdf.place(mine.pdf.doc, JSON.parse(link.dataset.dest)) : null;
    if (book !== mine || !at) return;
    seek(at);
    $('page').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' }); // it arrives as a page does
    return;
  }
  const section = mine.sections.findIndex((entry) => entry.path === link.dataset.to);
  if (section < 0 && !mine.aside?.includes(link.dataset.to)) return;
  const note = $('page').contains(link) ? await noteOf(link, section).catch(() => null) : null;
  if (book !== mine) return;
  if (note) return openNote(link, note);
  closeNote();
  if (section >= 0) go(section, link.dataset.place);
}

$('page').addEventListener('click', (e) => {
  const link = book && e.target.closest('a');
  if (!link) return;
  e.preventDefault();
  if (e.detail) link.blur(); // (pressed with the pointer: it is not left ringed when a key is next pressed)
  if (link === dropped) return; // (its note was up, and this press put it away)
  follow(link);
});

// A press anywhere but on the note puts it away; so do scrolling and a change in the window's
// size. (A looked-up meaning goes with its words when the page is scrolled, and is put away
// only once it is out of sight: lookUp.)
document.addEventListener('mousedown', (e) => {
  dropped = null;
  if (!noter || noter.node.contains(e.target)) return;
  if (e.target.closest?.('a') === noter.link) dropped = noter.link;
  closeNote();
}, true);
$('reading').addEventListener('scroll', () => noter?.seen?.() || closeNote(), { passive: true });
window.addEventListener('resize', closeNote);

// The contents: a book's chapters, in a menu hung from the top bar's contents button, open at
// the chapter being read. Choosing one goes to it.
const contentsTool = document.querySelector('[data-tool="contents"]');

contentsTool.addEventListener('click', () => {
  if (menu?.owner === contentsTool) return closeMenu();
  // A real book's contents are its own: titles, some nested under others. The one being
  // read is the last that starts at or before where you are: in an earlier section, or in
  // this one at or above the reading line (or, read in pages, on this page or one before).
  const at = book?.ready ? placeNow().section : -1;
  const here = book?.ready ? book.toc.findLast((entry) => entry.section < at || (entry.section === at && !(named(at, entry.place) && beyond(named(at, entry.place))))) : null;
  // Each has the page it begins on at its end, where there are pages: in a PDF, and in a
  // book read in pages (as far as they have been counted: the rest come as they are).
  const paged = Boolean(book && (book.pdf || book.leaf));
  const chapters = book ? book.toc.map((entry) => ({ name: entry.title, indent: entry.depth, on: entry === here, ...(paged ? { page: folioOf(entry) } : {}), run: () => go(entry.section, entry.place) })) : open.chapters.map((name, i) => ({
    lead: String(i + 1),
    name,
    on: i + 1 === open.chapter,
    run: () => {
      open.chapter = i + 1;
      drawPage();
      $('page').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' }); // it arrives as a page does
    },
  }));
  delete contentsTool.dataset.tip; // open, the menu says what the button is for
  hideTip();
  openMenu(chapters, contentsTool, true);
  if (!paged || book.pdf) return;
  const mine = book;
  const pages = [...menu.node.querySelectorAll('.menu-page')];
  menu.renumber = () => book === mine && pages.forEach((page, i) => (page.textContent = folioOf(mine.toc[i])));
});

// ---------- pages ----------
// A book or an article can be read a page at a time instead of as one long scroll (the
// text panel says which). Then only the section being read is shown, set in columns the
// height of the window, of which one is in sight: a page. Turning shows the next column;
// past a section's last page comes the next section's first, and before its first the one
// before's last. (The way of it follows foliate-js's paginator: MIT.) A PDF's pages are
// sheets already, and stay as they are.
//
// A turn is drawn as a sheet of paper is turned: going on, the page in sight slides away
// to the left off the next, which lies under it in its shadow; going back, the page before
// slides in from the left over this one. The browser draws it (a view transition: it takes
// a picture of the window as it was, and style.css says how that and the new page move).
//
// Where you are is kept as it is when scrolling: the section, and how far through it,
// which here is the page out of however many the section makes at this size of window and
// of text.

const GUTTER = 80; // between one page and the next: the page's side margins, together (style.css)

/** How far across one page is from the next. */
const stride = (part) => part.clientWidth + GUTTER;

/** How many pages a section makes (it must be the one shown). */
const pagesOf = (part) => Math.max(1, Math.round((part.scrollWidth + GUTTER) / stride(part)));

/** Where something on the page begins. A thing with no place of its own there (an empty
    marker, which is what many a contents entry points at) begins where what follows it does. */
function boxOf(thing) {
  let box = thing.getClientRects()[0];
  if (box || !(thing instanceof Element)) return box;
  const walker = document.createTreeWalker(thing.closest('.part') ?? $('page'), NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  walker.currentNode = thing;
  const range = document.createRange();
  for (let node = walker.nextNode(); node && !box; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) box = node.getClientRects()[0];
    else if (node.nodeValue.trim()) (range.selectNodeContents(node), (box = range.getClientRects()[0]));
  }
  return box;
}

/** Which of its section's pages something on the page is on (its section must be shown). */
function pageHolding(thing, part) {
  const box = boxOf(thing);
  return box ? Math.max(0, Math.floor((box.left - part.getBoundingClientRect().left + 1) / stride(part))) : 0;
}

/** Shows a page of a section, at once: by its number (too high a one is the last), or by how
    far through the section it is. */
function setLeaf(section, page) {
  const leaf = book.leaf;
  const part = book.parts[section];
  for (const other of book.parts) other.classList.toggle('now', other === part);
  const of = pagesOf(part);
  leaf.section = section;
  leaf.of = of;
  leaf.page = Math.max(0, Math.min(typeof page === 'number' ? page : Math.floor(page.part * of + 0.01), of - 1));
  // How far through the section that is: just as far as was asked for, if that was how the
  // page was chosen (so that it is come back to, whatever the pages become meanwhile).
  leaf.part = typeof page === 'number' ? leaf.page / of : page.part;
  leaf.end = section === book.parts.length - 1 && leaf.page === of - 1;
  part.style.transform = `translateX(${-leaf.page * stride(part)}px)`;
  closePicker();
  closeNote();
  layNow();
  recount();
  furnish();
}

// Around the page, read in pages: the chapter it is in, above it; its number in the book,
// under it; and how many pages of the chapter are left, in the corner.
//
// A page's number takes knowing how many pages every section before it makes, which is
// only known by setting each out. That is done behind the page, a section at a time while
// nothing else is happening, once the book is open and again whenever the pages change
// (the text is set anew, or the window changes size). Until it has got as far as the page
// in sight, there is no number to show. A section fetched only to be counted is taken off
// the page again once it has been.
//
// The contents show the page each chapter begins on, from the same count: as each section
// is set out, the page of it that each of the contents' entries in it begins on is noted.

/** Counts the book's pages afresh, if they are not as they were when last counted. */
function recount() {
  const mine = book;
  const leaf = mine.leaf;
  const part = mine.parts[leaf.section];
  const key = [part.clientWidth, part.clientHeight, setting.face, setting.size, setting.spacing].join(' ');
  if (leaf.count?.key !== key) {
    leaf.count = { key, pages: [], starts: new Map(), told: new Set() }; // how many pages each section makes, as far as is known; and where in them the contents' entries begin
    counting(mine, leaf.count);
  }
  leaf.count.pages[leaf.section] = leaf.of; // (the one in sight is known already)
  chapterPages(leaf.count, leaf.section);
}

/** Notes which of a section's pages each of the contents' entries in it begins on, once.
    (The section must be set out.) */
function chapterPages(count, index) {
  if (count.told.has(index)) return;
  count.told.add(index);
  const part = book.parts[index];
  for (const entry of book.toc) {
    if (entry.section !== index || !entry.place) continue;
    const mark = named(index, entry.place);
    count.starts.set(entry, mark ? pageHolding(mark, part) : 0);
  }
}

/** The number of the page one of the contents' entries begins on. A PDF's is its own. A
    book's, read in pages, is as the pages are counted, and is not known until the count has
    come as far as its section; read by scrolling, it has none. */
function folioOf(entry) {
  if (book.pdf) return String(entry.section + 1);
  const count = book.leaf?.count;
  const within = entry.place ? count?.starts.get(entry) : 0;
  if (!count || within === undefined) return '';
  let before = 0;
  for (let index = 0; index < entry.section; index++) {
    if (count.pages[index] === undefined) return '';
    before += count.pages[index];
  }
  return String(before + within + 1);
}

async function counting(mine, count) {
  const idle = () => new Promise((go) => requestIdleCallback(go, { timeout: 400 }));
  for (let index = 0; index < mine.parts.length; index++) {
    if (count.pages[index] !== undefined) continue;
    await idle();
    await fill(index, true);
    while (leafing) await leafing.finished.catch(() => {}); // (not in the middle of a turn)
    if (book !== mine || mine.leaf?.count !== count) return void mine.spare.delete(index); // shut, or the pages have changed again
    if (count.pages[index] === undefined) {
      // Set out as a page is, but unseen, for as long as it takes to count its pages.
      const part = mine.parts[index];
      part.classList.add('sizing');
      count.pages[index] = bare(part) ? 0 : pagesOf(part);
      chapterPages(count, index);
      part.classList.remove('sizing');
    }
    if (mine.spare.delete(index)) putAway(mine, index);
    furnish();
  }
}

/** Writes what goes around the page. */
function furnish() {
  menu?.renumber?.(); // (the contents, if they are open, show the pages as they are counted)
  const leaf = book?.leaf;
  if (!leaf) return void ($('running').textContent = $('folio').textContent = '');
  const pages = leaf.count?.pages ?? [];
  /** How many pages a run of sections makes; nothing, if any of them is yet to be counted. */
  const run = (from, to) => {
    let sum = 0;
    for (let index = from; index < to; index++) {
      if (pages[index] === undefined) return null;
      sum += pages[index];
    }
    return sum;
  };
  const before = run(0, leaf.section);
  $('folio').textContent = before === null ? '' : String(before + leaf.page + 1);

  // The chapter: the last of the contents' entries to start at or before this page. It
  // runs to the next entry at its own depth or a shallower one.
  const at = leaf.section;
  const part = book.parts[at];
  const ahead = (entry) => entry.section > at || (entry.section === at && Boolean(named(at, entry.place)) && beyond(named(at, entry.place)));
  const here = book.toc.findLast((entry) => !ahead(entry));
  const next = book.toc.slice(book.toc.indexOf(here) + 1).find((entry) => ahead(entry) && (!here || entry.depth <= here.depth));
  $('running').textContent = here?.title ?? '';
  let left; // pages of the chapter after this one
  if (next?.section === at) {
    // It starts in this section: on a page of its own, if it starts at the head of one.
    const mark = named(at, next.place);
    const head = (boxOf(mark)?.top ?? 0) - part.getBoundingClientRect().top < 48;
    left = Math.max(0, pageHolding(mark, part) - leaf.page - (head ? 1 : 0));
  } else {
    const between = run(at + 1, next ? next.section : book.parts.length);
    left = between === null ? null : leaf.of - 1 - leaf.page + between;
  }
  // (Before the first chapter of a book that has chapters, there is no chapter to speak of.)
  const where = here ? (left ? ' left in chapter' : ' of chapter') : left ? ' left' : '';
  $('place').textContent = left === null || (!here && book.toc.length) ? '' : left ? `${left} ${left === 1 ? 'page' : 'pages'}${where}` : 'Last page' + where;
}

/** Whether a section has nothing in it to read or to look at. */
const bare = (part) => !part.textContent.trim() && !part.querySelector('img, svg');

let leafing = null; // the turn of the page now being drawn

/** Turns the page: on by one, or back by one. */
async function turnPage(by) {
  const mine = book;
  const leaf = mine?.leaf;
  if (!leaf || !mine.ready || leaf.busy) return;
  let to = leaf.section;
  let page = leaf.page + by;
  if (page < 0 || page >= pagesOf(mine.parts[to])) {
    // Out of this section: into the next that has anything in it, or the one before.
    leaf.busy = true;
    for (to += by; to >= 0 && to < mine.parts.length; to += by) {
      await fill(to);
      if (book !== mine || !mine.leaf) return;
      if (!bare(mine.parts[to])) break;
    }
    leaf.busy = false;
    if (to < 0 || to >= mine.parts.length) {
      // There is no further to go. Forwards, that is the end of the book.
      if (by > 0 && !leaf.end) (leaf.end = true), note();
      return;
    }
    page = by > 0 ? 0 : Infinity;
    around(to); // what lies either side is made ready
  }
  const show = () => {
    leaf.busy = false;
    if (book !== mine || !mine.leaf) return;
    setLeaf(to, page);
    note();
  };
  // Drawn as a turn where it can be seen, and where movement is wanted. (One turn is drawn
  // at a time: a turn asked for while another is being drawn cuts that one short.)
  if (!document.startViewTransition || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  const root = document.documentElement;
  leafing?.skipTransition();
  root.dataset.turn = by > 0 ? 'on' : 'back';
  leaf.busy = true; // (until the picture of this page has been taken: a moment)
  const turn = (leafing = document.startViewTransition(show));
  const done = () => {
    if (leafing !== turn) return;
    leafing = null;
    delete root.dataset.turn;
  };
  turn.finished.then(done, done);
}

/** Sets the reader to pages or to scrolling, as is chosen for the kind of thing this is: a
    book or an article. A PDF always scrolls. */
function pace() {
  const on = Boolean(book && !book.pdf && setting[paceOf(book.item)] === 'pages');
  $('reading').classList.toggle('paged', on);
  $('page').classList.toggle('paged', on);
  if (!book || Boolean(book.leaf) === on) return;
  if (on) return void (book.leaf = { section: 0, page: 0, of: 1, part: 0, end: false, busy: false });
  delete book.leaf;
  for (const part of book.parts) {
    part.classList.remove('now');
    part.style.transform = '';
  }
  furnish();
  $('place').textContent = Math.round(book.item.progress * 100) + '%';
}

// A page is turned by a click in the margin to either side (or on the arrow that shows
// there), by a swipe or a turn of the wheel, and by the keys (further down).
$('reading').addEventListener('click', (e) => {
  if (!book?.leaf || !getSelection().isCollapsed) return;
  const arrow = e.target.closest('.turner');
  if (arrow) return turnPage(Number(arrow.dataset.by));
  if (![$('reading'), $('page'), $('margin')].includes(e.target)) return;
  const box = $('page').getBoundingClientRect();
  if (e.clientX < box.left + GUTTER / 2) turnPage(-1);
  else if (e.clientX > box.right - GUTTER / 2) turnPage(1);
});

// The arrow at either side shows while the pointer is in that margin.
$('reading').addEventListener('mousemove', (e) => {
  const box = $('page').getBoundingClientRect();
  $('reading').dataset.side = e.clientX < box.left + GUTTER / 2 ? 'back' : e.clientX > box.right - GUTTER / 2 ? 'on' : '';
});
$('reading').addEventListener('mouseleave', () => ($('reading').dataset.side = ''));

// One swipe of the trackpad or turn of the wheel, either way, is one page: once it has
// turned the page, the rest of it is let go, as it runs on and dies away. The window is
// told how far a swipe has gone but not when the fingers are put down or lifted, so where
// one swipe ends and the next begins has to be judged from the run of it. Another swipe is
// taken to have begun when nothing has come for a tenth of a second; or, a third of a
// second or more after the turn, when the run had fallen to a fifth of its height (or all
// but stopped) and then climbs again, each of four steps bigger than the last. (Coasting
// only ever falls away; fingers setting off again climb.)
const pushed = { sum: 0, when: 0, spent: false, since: 0, peak: 0, low: Infinity, last: [0, 0, 0] };
$('reading').addEventListener('wheel', (e) => {
  if (!book?.leaf || e.ctrlKey) return;
  const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  const size = Math.abs(by);
  const [a, b, c] = pushed.last;
  const climbing = a < b && b < c && c < size && size >= 20;
  const fallen = pushed.low <= Math.max(3, pushed.peak / 5);
  if (e.timeStamp - pushed.when > 100 || (pushed.spent && e.timeStamp - pushed.since > 350 && fallen && climbing)) (pushed.sum = 0), (pushed.spent = false);
  pushed.when = e.timeStamp;
  pushed.last = [b, c, size];
  if (pushed.spent) {
    pushed.peak = Math.max(pushed.peak, size);
    pushed.low = Math.min(pushed.low, size);
    return;
  }
  pushed.sum += by;
  if (Math.abs(pushed.sum) < 50) return;
  pushed.spent = true;
  pushed.since = e.timeStamp;
  pushed.peak = size;
  pushed.low = size;
  turnPage(pushed.sum > 0 ? 1 : -1);
}, { passive: true });

// The window changing size makes other pages of the section: the one shown is the one that
// holds where you were.
new ResizeObserver(() => {
  if (book?.leaf && book.ready && !book.leaf.busy) setLeaf(book.leaf.section, { part: book.leaf.part });
}).observe($('reading'));

// ---------- finding in what is open ----------
// Find looks through the whole of the book, article or PDF that is open, a section at a
// time, reading each one's words as they are wanted and keeping them while it stays open.
// What is found is listed in a panel hung from the top bar's find button, each with the
// words around it, under the chapter it is in (or, in a PDF, the page); choosing one goes to
// it. Those on the page are marked there, until the field is emptied.
//
// The way of it follows foliate-js (search.js and text-walker.js, MIT, by John Factotum):
// the words of a section are its text nodes laid end to end, a match is found in that one
// string, and is turned back into the stretch of the page it came from.

// Where one of these ends, so does a word.
const BLOCKS = new Set('address article aside blockquote br dd div dl dt figcaption figure footer h1 h2 h3 h4 h5 h6 header hr li ol p pre section table td th tr ul'.split(' '));
const BLOCK = [...BLOCKS].join(', '); // (as a selector)

/** The words under a node as one string: its text nodes end to end, with a space wherever a
    block or a line ends. With it, each text node and where in the string it starts, and
    where each named element starts. */
function textOf(root) {
  let text = '';
  let gap = false;
  const nodes = [];
  const names = new Map();
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (gap && text) text += ' ';
        gap = false;
        nodes.push([child, text.length]);
        text += child.nodeValue;
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const block = BLOCKS.has(child.localName);
        if (block) gap = true;
        if (child.id) names.set(child.id, text.length);
        walk(child);
        if (block) gap = true;
      }
    }
  };
  walk(root);
  return { text, nodes, names };
}

const QUOTES = { '‘': "'", '’': "'", '“': '"', '”': '"' };

/** Text as it is searched: without accents or capitals, its curled quotes straightened, what
    cannot be seen (a soft hyphen, say) left out, and each run of space as one space. With it,
    for each letter, where in the text it came from, and where that ended. */
function folded(text) {
  let out = '';
  let spaced = true; // no space is wanted next: at the start, or after one
  const from = [];
  const to = [];
  for (let i = 0, size; i < text.length; i += size) {
    const code = text.charCodeAt(i);
    size = code >= 0xd800 && code <= 0xdbff ? 2 : 1;
    let piece;
    if (code < 128) {
      piece = code === 32 || (code >= 9 && code <= 13) ? ' ' : code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : text[i];
    } else {
      const letter = text.slice(i, i + size);
      piece = /\s/.test(letter) ? ' ' : QUOTES[letter] ?? plainOf(letter).replace(/\p{Cf}/gu, '');
    }
    if (!piece || (piece === ' ' && spaced)) continue;
    spaced = piece === ' ';
    for (let k = 0; k < piece.length; k++) from.push(i), to.push(i + size);
    out += piece;
  }
  return { text: out, from, to };
}

/** Where folded text holds what is asked for: each a start and an end in the text it was
    folded from. */
function hits(fold, asked) {
  const found = [];
  for (let at = fold.text.indexOf(asked); at >= 0; at = fold.text.indexOf(asked, at + asked.length)) found.push([fold.from[at], fold.to[at + asked.length - 1]]);
  return found;
}

/** The stretch of the page between two places in a node's words (as textOf gave them). */
function rangeOf(nodes, start, end) {
  const holding = (place) => {
    let low = 0;
    let high = nodes.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (nodes[mid][1] <= place) low = mid;
      else high = mid - 1;
    }
    return nodes[low];
  };
  const [first, began] = holding(start);
  const [last, begun] = holding(end - 1);
  const range = document.createRange();
  range.setStart(first, Math.min(start - began, first.length));
  range.setEnd(last, Math.min(end - begun, last.length));
  return range;
}

/** One section's words, read once: the text, where its named places are, and the text
    folded for searching. */
function wordsOf(mine, index) {
  mine.words ??= new Map();
  if (!mine.words.has(index)) {
    const read = mine.pdf ? Pdf.text(mine.pdf.doc, index + 1).then((text) => ({ text, names: new Map() })) : Book.text(mine.item, mine, index).then(textOf);
    mine.words.set(index, read.then(({ text, names }) => ({ text, names, fold: folded(text) })));
  }
  return mine.words.get(index);
}

/** What is found, with a few of the words before it and rather more of those after, each
    cut at the edge of a word. */
function quoted(text, start, end) {
  const LEAD = 28;
  const TAIL = 72;
  const squeezed = (words) => words.replace(/\s+/g, ' ');
  let pre = squeezed(text.slice(Math.max(0, start - LEAD * 3), start)).trimStart();
  if (pre.length > LEAD) pre = '…' + pre.slice(-LEAD).replace(/^\S*\s/, '');
  let post = squeezed(text.slice(end, end + TAIL * 3)).trimEnd();
  if (post.length > TAIL) post = post.slice(0, TAIL).replace(/\s\S*$/, '') + '…';
  return { pre, hit: squeezed(text.slice(start, end)), post };
}

/** What a find is listed under: in a PDF its page, otherwise the last of the contents'
    entries to start at or before it (none, if it comes before them all). */
function headOf(mine, section, start, names) {
  if (mine.pdf) return 'Page ' + (section + 1);
  return mine.toc.findLast((entry) => entry.section < section || (entry.section === section && (names.get(entry.place) ?? 0) <= start))?.title ?? '';
}

const MOST = 1000; // as many as are listed
let find = null; // what is being looked for in what is open: the words asked for, what has been found so far, and which of those has been gone to
const findTool = document.querySelector('[data-tool="find"]');

/** Looks for what is asked through the whole of what is open, listing what is found as it
    goes. Asking for nothing puts the find away. */
async function look(query) {
  const mine = book;
  const asked = folded(query).text.trim();
  if (find) find.query = query;
  if (asked === (find?.asked ?? '')) return;
  const run = (find = asked ? { query, asked, found: [], at: -1, done: false, more: false } : null);
  remark();
  drawFound();
  if (!run) return;
  let drawn = performance.now();
  for (let section = 0; section < mine.parts.length && !run.more; section++) {
    const words = await wordsOf(mine, section).catch(() => null);
    if (book !== mine || find !== run) return; // shut, or something else asked for, meanwhile
    const before = run.found.length;
    for (const [start, end] of words ? hits(words.fold, asked) : []) {
      if (run.found.length === MOST) {
        run.more = true;
        break;
      }
      run.found.push({ section, nth: run.found.length - before, head: headOf(mine, section, start, words.names), ...quoted(words.text, start, end) });
    }
    if (run.found.length > before && performance.now() - drawn > 100) {
      drawFound();
      drawn = performance.now();
    }
  }
  run.done = true;
  drawFound();
}

// What is found is marked on the page as the selection is, by stretches of it that the
// stylesheet colours (::highlight): nothing on the page is changed. A part's are worked out
// when its words arrive, and again when what is asked for changes.
const marks = new Map(); // for each part that has any, its stretches, in order
const lines = new WeakMap(); // the words of a part on the page, worked out once

/** Works out the marks of one part of the page. */
function markPart(index) {
  marks.delete(index);
  const root = find && rootOf(index);
  if (!root) return;
  const words = linesOf(root);
  words.fold ??= folded(words.text);
  const ranges = hits(words.fold, find.asked).map(([start, end]) => rangeOf(words.nodes, start, end));
  if (ranges.length) marks.set(index, ranges);
}

/** Shows the marks: the one gone to apart from the rest. */
function paint() {
  const here = find?.found[find.at];
  const now = here && marks.get(here.section)?.[here.nth];
  const rest = new Highlight();
  for (const ranges of marks.values()) for (const range of ranges) if (range !== now) rest.add(range);
  const one = now ? new Highlight(now) : new Highlight();
  rest.priority = 1; // over a highlight, a mark of find's shows
  one.priority = 2;
  CSS.highlights.set('found', rest);
  CSS.highlights.set('found-here', one);
}

/** Marks afresh every part now on the page. */
function remark() {
  marks.clear();
  if (book && find) for (const index of book.fetched.keys()) markPart(index);
  paint();
}

/** A part's words have just arrived on the page (or arrived again): what find has found
    in it is marked, and what is highlighted in it washed. */
function arrived(index) {
  lines.delete(book.parts[index]);
  if (find) {
    markPart(index);
    paint();
  }
  lightPart(index);
  paintLights();
  layNotes();
}

/** Goes to one of what was found. */
async function goFound(at) {
  const mine = book;
  const run = find;
  const hit = run.found[at];
  run.at = at;
  if (finder) clearTimeout(finder.wait), (finder.wait = 0); // (anything typed since is let go)
  closeFind();
  await (mine.pdf ? fill(hit.section) : around(hit.section));
  if (book !== mine || find !== run) return;
  paint();
  bring(marks.get(hit.section)?.[hit.nth], hit.section);
}

/** Brings a stretch of the page a third of the way down the window; or, if it is not to be
    seen there (the book hides its words, say), its part to the reading line. */
function bring(range, section) {
  const reading = $('reading');
  if (book.leaf) {
    // Read in pages: the page it is on. (Its section is shown first, so that it can be found there.)
    setLeaf(section, 0);
    if (range?.getClientRects().length) setLeaf(section, pageHolding(range, book.parts[section]));
    around(section);
    note();
  } else if (range?.getClientRects().length) reading.scrollTop += range.getBoundingClientRect().top - reading.getBoundingClientRect().top - reading.clientHeight * 0.3;
  else reading.scrollTop = depthOf(book.parts[section]) - lineOf();
  $('page').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' }); // it arrives as a page does
}

let finder = null; // the find panel, when it is open: its parts, the find it shows, and the row marked

/** Marks a row of the list, the one Return goes to, and if asked brings it into view. */
function markRow(index, show) {
  finder.rows[finder.mark]?.classList.remove('on');
  finder.mark = index;
  const row = finder.rows[index];
  row?.classList.add('on');
  if (!row || !show) return;
  // Into view in the list: in the middle of it, or only as far as it must come.
  const box = row.getBoundingClientRect();
  const frame = finder.list.getBoundingClientRect();
  if (show === 'middle') finder.list.scrollTop += box.top - frame.top - (frame.height - box.height) / 2;
  else if (box.top < frame.top) finder.list.scrollTop += box.top - frame.top;
  else if (box.bottom > frame.bottom) finder.list.scrollTop += box.bottom - frame.bottom;
}

/** Lists what has been found so far: only what is new since it was last drawn is added. */
function drawFound() {
  findTool.classList.toggle('on', Boolean(find));
  if (!finder) return;
  const { list, rows } = finder;
  const fresh = finder.shown !== find;
  if (fresh) {
    finder.shown = find;
    finder.mark = -1;
    rows.length = 0;
    list.replaceChildren();
  }
  const found = find?.found ?? [];
  list.querySelector('.finder-none')?.remove();
  for (let index = rows.length; index < found.length; index++) {
    const hit = found[index];
    if (hit.head && hit.head !== found[index - 1]?.head) list.append(el('div', 'finder-label', hit.head));
    const row = el('button', 'finder-row');
    row.type = 'button';
    const words = el('span', 'finder-words');
    words.append(hit.pre, el('b', '', hit.hit), hit.post);
    row.append(words);
    row.addEventListener('click', () => goFound(index));
    row.addEventListener('pointermove', () => finder.mark === index || markRow(index));
    rows.push(row);
    list.append(row);
  }
  const kind = open.kind === 'pdf' ? 'PDF' : open.kind;
  if (find?.done && !found.length) list.append(el('p', 'finder-none', `Nothing in this ${kind} matches.`));
  if (find?.more) list.append(el('p', 'finder-none', `Only the first ${MOST.toLocaleString('en-US')} are listed.`));
  list.hidden = !find;
  finder.count.textContent = found.length ? found.length.toLocaleString('en-US') + (find.more ? '+' : '') : '';
  finder.busy.hidden = !find || find.done; // still looking through the book
  finder.clear.hidden = !finder.field.value;
  // The row marked to begin with is the one last gone to, in the middle of the list, or else the first.
  if (finder.mark < 0 && found.length) markRow(Math.max(0, find.at), fresh && find.at > 0 ? 'middle' : null);
}

function closeFind() {
  if (!finder) return;
  const { node, field, wait } = finder;
  finder = null;
  easeOut(node);
  if (wait) look(field.value); // what was typed last is what is looked for
  clearTimeout(wait);
  findTool.setAttribute('aria-expanded', 'false');
  findTool.dataset.tip = findTool.getAttribute('aria-label');
  settle();
}

/** Puts find away whole, as Escape does: its panel, and what it marked on the page. */
function endFind() {
  if (finder) clearTimeout(finder.wait), (finder.wait = 0); // (what was typed last is not looked for)
  closeFind();
  look('');
}

function openFind() {
  if (!book) return;
  if (finder) return finder.field.select();
  closeNote();
  closeMenu();
  closePanel();
  closeLights();
  hideTip();
  const kind = open.kind === 'pdf' ? 'PDF' : open.kind;
  const node = el('form', 'menu finder');
  node.setAttribute('role', 'dialog');
  node.setAttribute('aria-label', `Find in this ${kind}`);
  const field = el('input', 'finder-field');
  field.type = 'text';
  field.placeholder = `Find in this ${kind}`;
  field.spellcheck = false;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', field.placeholder);
  field.value = find?.query ?? '';
  const count = el('span', 'finder-count');
  const clear = el('button', 'finder-clear');
  clear.type = 'button';
  clear.setAttribute('aria-label', 'Clear');
  clear.append(el('span', 'icon'));
  const busy = tick('late');
  busy.hidden = true;
  const head = el('label', 'finder-head');
  head.append(el('span', 'icon'), field, busy, count, clear);
  const list = el('div', 'finder-list');
  node.append(head, list);
  finder = { node, field, busy, count, clear, list, rows: [], shown: null, mark: -1, wait: 0 };

  const ask = () => {
    clearTimeout(finder.wait);
    finder.wait = 0;
    look(field.value);
  };
  field.addEventListener('input', () => {
    clear.hidden = !field.value;
    clearTimeout(finder.wait);
    if (field.value.trim()) finder.wait = setTimeout(ask, 150); // once the typing pauses
    else ask();
  });
  clear.addEventListener('click', () => {
    field.value = '';
    ask();
    field.focus();
  });
  node.addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !finder.rows.length) return;
    e.preventDefault();
    markRow((Math.max(0, finder.mark) + (e.key === 'ArrowDown' ? 1 : -1) + finder.rows.length) % finder.rows.length, 'nearest');
  });
  // Return looks at once for what has just been typed; then it goes to the row marked.
  node.addEventListener('submit', (e) => {
    e.preventDefault();
    if (finder.wait) ask();
    else if (finder.rows[finder.mark]) goFound(finder.mark);
  });

  document.body.append(node);
  // Under its button, their right edges together, as a menu hangs.
  const from = findTool.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  node.style.left = Math.max(8, Math.min(from.right - box.width, innerWidth - box.width - 8)) + 'px';
  node.style.top = from.bottom + 6 + 'px';
  easeIn(node);
  findTool.setAttribute('aria-expanded', 'true');
  delete findTool.dataset.tip; // open, the panel says what the button is for
  drawFound();
  field.select();
  settle();
}

findTool.addEventListener('click', () => (finder ? closeFind() : openFind()));
// A press anywhere else closes it, as does the window changing size or losing the keyboard.
document.addEventListener('mousedown', (e) => {
  if (finder && !finder.node.contains(e.target) && !findTool.contains(e.target)) closeFind();
}, true);
window.addEventListener('blur', closeFind);
window.addEventListener('resize', closeFind);

// ---------- highlights and notes ----------
// Selecting words on the page brings up a row of colours; choosing one highlights them. A
// highlight may have a note, which is written in the margin beside it: on the right, or on
// the left where the right is taken. A click on a highlight brings the row back, to change
// its colour, write its note, or take it away.
//
// A highlight is kept as a place in its section's words (as find reads them: textOf), with
// the words themselves, so that it can be found again should the place ever shift. They
// are kept in a file of the item's own (library.js). Nothing on the page is changed for
// them: each is drawn behind its words, a line of it at a time, as a box with its corners
// rounded, or for an underline a line with round ends (drawDaubs). The stylesheet's own way
// of colouring a stretch (::highlight, as find's marks are) draws only square ones, so it
// is kept for the one case the drawing cannot serve: words that stand on a ground of their
// own (a boxed passage of the book's), which would hide what is drawn behind the page.

const LIGHTS = [2, 0, 3, 5, 1]; // the colours a highlight can take, of the collections' (HUES): yellow, green, blue, pink, violet
const UNDER = 8; // and one mark that is not a wash: a red line under the words (kept as the collections' Red)
const MARKS = [...LIGHTS, UNDER]; // every way of marking, in the order the tray offers them
const lit = new Map(); // for each highlight now on the page, its stretch of it
const squared = new Set(); // those of them (by id) on a ground of their own, which the stylesheet colours
let backed = new WeakMap(); // for an element of the page, whether it has a ground of its own
const daubs = el('div'); // what is drawn behind the page's words: a box for each line of each highlight
daubs.id = 'daubs';
daubs.setAttribute('aria-hidden', 'true');
let daubed = ''; // what is drawn there now, so that it is drawn again only when something has moved

/** The words of a part on the page, worked out once (until its words arrive again). */
function linesOf(root) {
  if (!lines.has(root)) {
    const { text, nodes } = textOf(root);
    lines.set(root, { text, nodes, fold: null });
  }
  return lines.get(root);
}

/** Where a part's words are on the page: the part itself, or in a PDF the words laid over its picture. */
const rootOf = (index) => (book.pdf ? book.parts[index].querySelector('.words') : book.parts[index]);

/** Works out where one part's highlights are on the page. */
function lightPart(index) {
  for (const light of book.lights) if (light.section === index) (lit.delete(light.id), squared.delete(light.id));
  const root = book.fetched.has(index) && rootOf(index);
  if (!root) return;
  const { text, nodes } = linesOf(root);
  if (!nodes.length) return;
  for (const light of book.lights) {
    if (light.section !== index) continue;
    const at = spanOf(light, text);
    if (!at) continue;
    const range = rangeOf(nodes, at[0], at[1]);
    lit.set(light.id, range);
    if (!book.pdf && onBacking(range.startContainer.parentElement, root)) squared.add(light.id);
  }
}

/** Whether an element of a part stands on a ground of its own: it or something round it,
    short of the part itself, has a colour or a picture behind it. */
function onBacking(from, root) {
  for (let at = from; at && at !== root; at = at.parentElement) {
    let has = backed.get(at);
    if (has === undefined) {
      const style = getComputedStyle(at);
      has = style.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\)|.*\/ 0\))$/.test(style.backgroundColor);
      backed.set(at, has);
    }
    if (has) return true;
  }
  return false;
}

/** Where a highlight's words are in its section's text: where it says they start and end;
    or, if they are not there now (the section is read a little differently, say), where
    they next appear, nearest to there. Nothing, if they are nowhere in it. */
function spanOf(light, text) {
  if (text.slice(light.start, light.end) === light.text) return [light.start, light.end];
  let near = -1;
  for (let at = text.indexOf(light.text); at >= 0; at = text.indexOf(light.text, at + 1)) if (near < 0 || Math.abs(at - light.start) < Math.abs(near - light.start)) near = at;
  return near < 0 ? null : [near, near + light.text.length];
}

/** The highlights of a section that a stretch of it runs into, each with where it is. */
function meeting(place) {
  const root = book.fetched.has(place.section) && rootOf(place.section);
  if (!root) return [];
  const { text } = linesOf(root);
  return book.lights.filter((light) => light.section === place.section).map((light) => ({ light, at: spanOf(light, text) })).filter(({ at }) => at && at[0] < place.end && at[1] > place.start);
}

/** Shows the highlights: they are drawn (drawDaubs, when the page is next laid out), but for
    those on a ground of their own, which the stylesheet colours, each colour's together. */
function paintLights() {
  for (const hue of MARKS) {
    const washed = new Highlight();
    for (const light of book?.lights ?? []) if (light.hue === hue && squared.has(light.id)) washed.add(lit.get(light.id));
    CSS.highlights.set('light-' + hue, washed);
  }
  layNotes();
}

/** The lines a stretch of the page's words lies on: a box for each, in the window, round
    the words of the stretch that are on that line. (Its words are asked a text at a time:
    asked whole, a stretch that takes in a whole paragraph answers with the paragraph's box.) */
function daubLines(range, loose) {
  const lines = [];
  const piece = document.createRange();
  const within = range.commonAncestorContainer;
  const walk = document.createTreeWalker(within.nodeType === Node.TEXT_NODE ? within.parentNode : within, NodeFilter.SHOW_TEXT);
  walk.currentNode = range.startContainer;
  for (let node = range.startContainer; node; node = walk.nextNode()) {
    const from = node === range.startContainer ? range.startOffset : 0;
    const to = node === range.endContainer ? range.endOffset : node.length;
    if (to > from) {
      piece.setStart(node, from);
      piece.setEnd(node, to);
      for (const box of piece.getClientRects()) {
        if (box.width < 0.5 || box.height < 1) continue;
        // (It joins a line it stands on, where it meets what is there or all but: in a PDF
        // the words of a line are set apart, each in its own place.)
        const reach = loose ? box.height * 0.6 : 2;
        const line = lines.find((one) => Math.min(one.bottom, box.bottom) - Math.max(one.top, box.top) > Math.min(one.bottom - one.top, box.height) / 2 && box.left <= one.right + reach && box.right >= one.left - reach);
        if (!line) lines.push({ left: box.left, top: box.top, right: box.right, bottom: box.bottom });
        else Object.assign(line, { left: Math.min(line.left, box.left), top: Math.min(line.top, box.top), right: Math.max(line.right, box.right), bottom: Math.max(line.bottom, box.bottom) });
      }
    }
    if (node === range.endContainer) break;
  }
  return lines;
}

/** Draws the highlights behind the page's words (over them in a PDF, whose words are laid
    unseen over a picture of the page): for a wash a box round each line of it, a little
    wider than the words; for an underline a line under each. Read in pages, only what is on
    the page in sight. Called whenever the page is laid out afresh (layNow). */
function drawDaubs() {
  const page = $('page');
  const frame = page.getBoundingClientRect();
  const half = (value) => Math.round(value * 2) / 2;
  const drawn = [];
  if (book) for (const light of book.lights) {
    const range = lit.get(light.id);
    if (!range || squared.has(light.id)) continue;
    if (book.leaf) {
      // (Read in pages, only the section in sight is on the page, and of it one page: a
      // highlight wholly on another is passed by, without asking after each of its lines.)
      if (light.section !== book.leaf.section) continue;
      const about = range.getBoundingClientRect();
      if (about.right < frame.left + 38 || about.left > frame.right - 38) continue;
    }
    for (const line of daubLines(range, Boolean(book.pdf))) {
      if (book.leaf && (line.right < frame.left + 38 || line.left > frame.right - 38)) continue;
      const high = line.bottom - line.top;
      if (light.hue === UNDER) drawn.push([UNDER, half(line.left - frame.left), half(Math.min(line.top + high * 0.88, line.bottom - 2) - frame.top), half(line.right - line.left), 2]);
      else drawn.push([light.hue, half(line.left - frame.left) - 2, half(line.top - frame.top), half(line.right - line.left) + 4, half(high)]);
    }
  }
  const now = (book?.pdf ? 'over ' : '') + drawn.join(' ');
  if (now === daubed && (daubs.parentNode === page || !drawn.length)) return;
  daubed = now;
  daubs.classList.toggle('over-words', Boolean(book?.pdf));
  daubs.replaceChildren(...drawn.map(([hue, left, top, width, height]) => {
    const daub = el('div', 'daub');
    daub.dataset.hue = hue;
    daub.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    return daub;
  }));
  if (drawn.length && daubs.parentNode !== page) page.append(daubs); // (what the page holds is put in afresh for each thing opened)
}

/** Works out afresh every highlight on the page. */
function relight() {
  lit.clear();
  squared.clear();
  backed = new WeakMap(); // (the page may be set anew, in other colours)
  if (book) for (const index of book.fetched.keys()) lightPart(index);
  paintLights();
  layNotes();
}

const keepLights = () => (keptLights.set(book.item.id, book.lights), window.api.library.keepHighlights(book.item.file, book.item.title, book.lights)); // (Home shows one of them)

/** Where in a part's words a place on the page is: within a text node, or, at the edge of an
    element, where the next of the words after it starts. */
function offsetOf({ text, nodes }, node, offset) {
  const held = node.nodeType === Node.TEXT_NODE && nodes.find(([one]) => one === node);
  if (held) return held[1] + offset;
  const point = document.createRange();
  point.setStart(node, offset);
  const next = nodes.find(([one]) => point.comparePoint(one, 0) >= 0);
  return next ? next[1] : text.length;
}

/** What is selected on the page, as a place in one part's words (the part it starts in),
    without the space at either end of it. Nothing, if nothing there is selected. */
function chosen() {
  const selection = getSelection();
  if (!book || !selection.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const from = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
  const part = from?.closest('.part, .sheet');
  const index = book.parts.indexOf(part);
  const root = index >= 0 && rootOf(index);
  if (!root) return null;
  const words = linesOf(root);
  if (!words.nodes.length) return null;
  let start = root.contains(range.startContainer) ? offsetOf(words, range.startContainer, range.startOffset) : 0;
  let end = root.contains(range.endContainer) ? offsetOf(words, range.endContainer, range.endOffset) : words.text.length;
  while (start < end && /\s/.test(words.text[start])) start++;
  while (end > start && /\s/.test(words.text[end - 1])) end--;
  return start < end ? { section: index, start, end, text: words.text.slice(start, end) } : null;
}

/** Highlights a place in a colour. Highlights it runs into are taken into it: what is made
    is one highlight, from where the first of them starts to where the last ends, in this
    colour, with whatever notes they had (one after another). */
function addLight(place, hue) {
  const met = meeting(place).sort((a, b) => a.at[0] - b.at[0]);
  const start = Math.min(place.start, ...met.map(({ at }) => at[0]));
  const end = Math.max(place.end, ...met.map(({ at }) => at[1]));
  const text = met.length ? linesOf(rootOf(place.section)).text.slice(start, end) : place.text;
  for (const { light } of met) {
    if (light === writing) wrote();
    book.lights.splice(book.lights.indexOf(light), 1);
    lit.delete(light.id);
  }
  const light = { id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), section: place.section, start, end, text, hue, note: met.map(({ light }) => light.note).filter(Boolean).join('\n\n'), made: Date.now() };
  book.lights.push(light);
  lightPart(light.section);
  paintLights();
  layNotes();
  keepLights();
  return light;
}

/** Takes a highlight away, and its note with it. */
function removeLight(light) {
  book.lights.splice(book.lights.indexOf(light), 1);
  lit.delete(light.id);
  paintLights();
  layNotes();
  keepLights();
}

/** The highlight under a point of the window, if there is one: the shortest, where they overlap. */
function lightAt(x, y) {
  let under = null;
  for (const light of book.lights) {
    const range = lit.get(light.id);
    if (!range || (under && under.end - under.start <= light.end - light.start)) continue;
    if ([...range.getClientRects()].some((box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) under = light;
  }
  return under;
}

// The row of colours: a pill of them as a collection's are shown, then a line, then the way
// to a note; for a few words, the way to look them up; and, for a highlight already made,
// the way to take it away.
let picker = null; // the row, when it is up

function closePicker() {
  if (!picker) return;
  picker.remove();
  picker = null;
  hideTip();
}

/** Puts the row up by a stretch of the page: for a place selected (to highlight it), or
    for a highlight (to change it). `within` is what is selected inside that highlight, if
    the row came up for a selection there. */
function openPicker(range, place, light, within) {
  closePicker();
  closeMenu();
  closePanel();
  closeFind();
  closeLights();
  const node = el('div', 'picker');
  node.setAttribute('role', 'toolbar');
  node.setAttribute('aria-label', 'Highlight');
  const tool = (icon, label, run) => {
    const made = el('button', 'picker-tool');
    made.type = 'button';
    made.dataset.tip = label;
    made.setAttribute('aria-label', label);
    const drawn = el('span', 'menu-icon');
    drawn.dataset.icon = icon;
    made.append(drawn);
    made.addEventListener('click', () => {
      closePicker();
      run();
    });
    return made;
  };
  const last = () => MARKS.find((hue) => String(hue) === localStorage.getItem('hue')) ?? LIGHTS[0];
  /** The highlight this is for: made now, in the colour last used, if it is yet to be. */
  const made = () => {
    getSelection().removeAllRanges();
    return light ?? addLight(place, last());
  };
  for (const hue of MARKS) {
    const name = hue === UNDER ? 'Underline' : HUES[hue];
    const swatch = el('button', hue === UNDER ? 'swatch ruled' : 'swatch');
    swatch.type = 'button';
    swatch.dataset.hue = hue;
    swatch.dataset.tip = name;
    swatch.setAttribute('aria-label', name);
    swatch.setAttribute('aria-pressed', String(light?.hue === hue));
    swatch.addEventListener('click', () => {
      closePicker();
      localStorage.setItem('hue', hue);
      const one = made();
      if (one.hue === hue) return;
      one.hue = hue;
      paintLights();
      keepLights();
    });
    node.append(swatch);
  }
  node.append(el('span', 'picker-line'), tool('pen', light?.note ? 'Edit note' : 'Add a note', () => writeNote(made())));
  // A word, a name or a short phrase can be looked up, where there is a model to ask, and
  // heard on the same card; where there is none, it can be heard. (Inside a highlight, it is
  // the words selected that are looked up and asked about, not the whole of the highlight.)
  const at = place ?? within ?? light;
  if (lookable(at)) {
    if (canAsk()) node.append(tool('look', 'Look up', () => lookUp(range, at)));
    else if (speakable(book)) node.append(tool('hear', 'Hear it', () => lookUp(range, at)));
  }
  // What is chosen can be asked about, in the chat beside the page.
  const ask = tool('', 'Ask about this', () => (getSelection().removeAllRanges(), askAbout(at.text)));
  const star = el('span', 'icon asterisk', '*'); // the chat's mark, as in the top bar
  star.setAttribute('aria-hidden', 'true');
  ask.replaceChildren(star);
  node.append(ask);
  if (light) node.append(tool('bin', 'Remove highlight', () => (getSelection().removeAllRanges(), removeLight(light))));
  node.addEventListener('mousedown', (e) => e.preventDefault()); // a press on it leaves what is selected as it is
  document.body.append(node);
  // For a selection, beside the end the pointer let go of: selected forwards, as it mostly is,
  // that is under its last line, about where it ends (and so over nothing that is selected);
  // selected backwards, over its first line, about where it starts. For a highlight that was
  // clicked, over its first line, their left edges together. Where there is no room on that
  // side of the line it goes to the line's other side, and either way it is in the window.
  const boxes = range.getClientRects();
  const mine = node.getBoundingClientRect();
  const lead = boxes[0];
  const tail = boxes[boxes.length - 1];
  const chose = getSelection();
  let forwards = false;
  if ((place || within) && chose.rangeCount && !chose.isCollapsed) {
    // (A range from where the selection was begun to where it was let go is empty if that is backwards.)
    const drawn = document.createRange();
    drawn.setStart(chose.anchorNode, chose.anchorOffset);
    drawn.setEnd(chose.focusNode, chose.focusOffset);
    forwards = !drawn.collapsed;
  }
  const kept = (left) => Math.max(8, Math.min(left, innerWidth - mine.width - 8)) + 'px';
  if (forwards) {
    const under = tail.bottom + 8;
    node.style.left = kept(tail.right - mine.width / 2);
    node.style.top = (under + mine.height <= innerHeight - 8 ? under : Math.max(8, tail.top - mine.height - 8)) + 'px';
  } else {
    const above = lead.top - mine.height - 8;
    node.style.left = kept(place || within ? lead.left - mine.width / 2 : lead.left);
    node.style.top = (above >= 8 ? above : Math.min(tail.bottom + 8, innerHeight - mine.height - 8)) + 'px';
  }
  picker = node;
}

// The row comes up when a selection is finished on the page, or a highlight is clicked.
let pressed = false; // the pointer went down on the page
document.addEventListener('mousedown', (e) => {
  if (picker && !picker.contains(e.target)) closePicker();
  pressed = e.button === 0 && !aloud?.on && $('page').contains(e.target); // (while it is read aloud, there is only clicking on it: aloud.js)
}, true);
document.addEventListener('mouseup', (e) => {
  if (!pressed || !book) return;
  pressed = false;
  const { clientX: x, clientY: y } = e;
  const link = e.target.closest?.('a');
  // (Once the selection has settled: a click on what was selected takes the selection away.)
  setTimeout(() => {
    if (!book || picker) return;
    const place = chosen();
    if (place) {
      // What is selected wholly inside a highlight is that highlight's to change: the row is
      // its own, as when it is clicked, but what it looks up or asks about is what is
      // selected. (The shortest, where one lies inside another.)
      const inside = meeting(place).filter(({ at }) => at[0] <= place.start && at[1] >= place.end).sort((a, b) => a.at[1] - a.at[0] - (b.at[1] - b.at[0]))[0];
      return openPicker(rangeOf(linesOf(rootOf(place.section)).nodes, place.start, place.end), inside ? null : place, inside?.light, inside ? place : null);
    }
    const light = !link && lightAt(x, y);
    if (light) openPicker(lit.get(light.id), null, light);
  });
});
$('reading').addEventListener('scroll', closePicker, { passive: true });
window.addEventListener('blur', closePicker);
window.addEventListener('resize', closePicker);

// The notes. Each is set in the margin level with the line its highlight starts on: in the
// margin nearer to where the highlight begins (the left, if its first line lies in the left
// half of the column; otherwise the right); in the other, if the note above is in the way
// there; and if both are taken, on whichever side is free sooner, as high as it can go. Where the margins are too narrow for
// writing, a note is a dot there, which opens when it is clicked.
const asides = new Map(); // for each note on the page, its element
let writing = null; // the highlight whose note is being written, and so is shown though it may be empty
let laying = 0;

/** Sets the notes out afresh, once the page has settled. */
function layNotes() {
  cancelAnimationFrame(laying);
  laying = requestAnimationFrame(layNow);
}

function layNow() {
  cancelAnimationFrame(laying);
  drawDaubs();
  laySpoken(true);
  const reading = $('reading');
  const frame = reading.getBoundingClientRect();
  // The column of text: the page, within its side margins.
  const column = $('page').getBoundingClientRect();
  const left = column.left + GUTTER / 2 - frame.left;
  const right = column.right - GUTTER / 2 - frame.left;
  // (Read in pages, only what is on the page in sight.)
  const first = (light) => lit.get(light.id)?.getClientRects()[0];
  const shown = (book?.lights ?? []).filter((light) => (light.note || light === writing) && first(light) && (!book.leaf || (first(light).left - frame.left >= left - 1 && first(light).left - frame.left < right)));
  for (const [light, node] of asides) {
    if (shown.includes(light)) continue;
    if (light === writing) wrote(); // (its words are kept, though its place has left the page)
    node.remove();
    asides.delete(light);
  }
  if (!shown.length) return;
  const GAP = 22; // between the text and a note
  const EDGE = 16; // between a note and the window
  const LINE = 18; // a note's line
  // A note stands in the margin nearer to where its highlight begins: the left one if the
  // first line of it lies in the left half of the column, and otherwise the right.
  const middle = (left + right) / 2;
  const placed = shown.map((light) => {
    const box = first(light);
    return { light, y: box.top - frame.top + reading.scrollTop + (box.height - LINE) / 2, near: box.left + box.width / 2 - frame.left < middle ? 'left' : 'right' };
  }).sort((a, b) => a.y - b.y);
  const ends = { right: -Infinity, left: -Infinity }; // how far down each margin is taken
  for (const { light, y, near } of placed) {
    const room = Math.min(200, left - GAP - EDGE, reading.clientWidth - right - GAP - EDGE);
    const slim = room < 120;
    let node = asides.get(light);
    if (!node) {
      node = el('div', 'aside');
      node.addEventListener('click', () => light === writing || writeNote(light));
      asides.set(light, node);
      $('margin').append(node);
    }
    if (light !== writing) node.textContent = light.note;
    node.classList.toggle('slim', slim);
    node.classList.toggle('writing', light === writing);
    node.dataset.tip = slim && light !== writing ? light.note : '';
    if (!node.dataset.tip) delete node.dataset.tip;
    if (slim) {
      // A dot just beyond the text; open, a card as near to it as the window allows.
      node.classList.remove('left');
      node.style.width = '';
      node.style.left = (light === writing ? Math.max(8, Math.min(right + 12, reading.clientWidth - 236)) : Math.min(right + 12, reading.clientWidth - 14)) + 'px';
      node.style.top = y + (light === writing ? -10 : 5) + 'px';
      continue;
    }
    node.style.width = room + 'px';
    // (Where that margin is taken at this height, the other; where both are, whichever is free sooner.)
    const far = near === 'left' ? 'right' : 'left';
    const side = y >= ends[near] + 8 ? near : y >= ends[far] + 8 ? far : ends[near] <= ends[far] ? near : far;
    const top = Math.max(y, ends[side] + 8);
    node.classList.toggle('left', side === 'left');
    node.style.left = (side === 'right' ? right + GAP : left - GAP - room) + 'px';
    node.style.top = top + 'px';
    ends[side] = top + node.offsetHeight;
  }
}

/** Opens a highlight's note for writing, in its place in the margin. */
function writeNote(light) {
  pauseAloud(); // (the page is not turned under it)
  if (writing) wrote();
  writing = light;
  layNow();
  const node = asides.get(light);
  if (!node) return void (writing = null); // its highlight is not on the page
  node.contentEditable = 'plaintext-only';
  node.focus();
  getSelection().selectAllChildren(node);
  getSelection().collapseToEnd();
  node.oninput = layNotes; // as it grows, those under it make way
  node.onblur = wrote;
  node.onkeydown = (e) => {
    // Return or Escape finishes it (Shift-Return starts a new line).
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      node.blur();
    }
  };
}

/** The note being written is finished: it is kept (and one left empty is no note). */
function wrote() {
  const light = writing;
  const node = asides.get(light);
  if (!light) return;
  writing = null;
  if (node) {
    node.onblur = node.oninput = node.onkeydown = null;
    node.contentEditable = 'false';
    const words = node.textContent.trim();
    if (words !== light.note && book?.lights.includes(light)) {
      light.note = words;
      keepLights();
    }
  }
  layNow();
}

// The notes keep their places as the page changes shape: the text is set anew, the window
// changes size, a section's words or pictures arrive. (Done at once, before that shape is
// painted: a frame later, the highlights would be seen where their words had been.)
const shaped = new ResizeObserver(layNow);
shaped.observe($('page'));
shaped.observe($('reading'));
// A face that comes late moves the words too, and may leave the page the size it was.
document.fonts.addEventListener('loadingdone', layNotes);

// ---------- looking up a word ----------
// A word, a name or a short phrase that is selected (or highlighted) can be looked up: the
// model in use is sent the words, the passage around them and what is being read, and says
// what they mean there, in a sentence or three. What it says is shown under the words on a
// small card, as a note of the book's own is, and is put away as one is: by a press
// elsewhere, by Escape, or by scrolling.

const MEANING = `Someone is reading, and has marked a word, a name or a short phrase to learn what it means where it stands. You are given what they are reading, the passage around the marked words, and the marked words.

Say what the marked words mean in this passage, in one to three short, plain sentences (under fifty words in all):
- for a word, its sense here, not its every sense;
- for a name, who or what it is;
- for words in another language, what they say.

Do not begin by repeating the marked words, do not restate the passage, and use no lists or formatting. If it cannot be told, say so in one short sentence.`;

const MOST_LOOKED = 5; // words: more is a passage, not something to look up

/** The words of a stretch of the page ({ section, start, end }), each gap in them one space. */
const wordsAt = (at) => linesOf(rootOf(at.section)).text.slice(at.start, at.end).replace(/\s+/g, ' ').trim();

/** Whether a stretch of the page is a few words, which can be looked up (with a model to ask) or heard. */
function lookable(at) {
  if (!at) return false;
  const words = wordsAt(at);
  return Boolean(words) && words.length <= 80 && words.split(' ').length <= MOST_LOOKED;
}

/** What was said of some words, as the card shows it: plain, on one run of lines, and no
    longer than a card holds. */
const meant = (said) => String(said ?? '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim().slice(0, 700);

const coming = new Map(); // the meanings being asked for, by their key: what hears each as it comes
// What has been said of the words looked up since the app was opened, by where they stand
// (what is read, the section, the place in it, and the words): looked up there again, they
// are answered at once, in the same words. Only whole answers are kept, and none on disk.
const meanings = new Map();
const MOST_MEANT = 200; // of them: the oldest go first
window.api.connections?.onSaid?.((key, said) => coming.get(key)?.(said));

/** Asks the model in use what some words mean where they stand. Gives { text }, { error } or
    { cancelled }; `hear` is handed what is said as it comes, whole so far. */
async function askMeaning(key, item, around, words, hear) {
  const text = `Reading: ${item.title}${item.author ? ', by ' + item.author : ''}\n\nPassage:\n${around}\n\nMarked: ${words}`;
  coming.set(key, (said) => hear(meant(said)));
  const said = await window.api.connections.once(key, { system: MEANING, text, live: true });
  coming.delete(key);
  if (!said?.ok) return said?.cancelled ? { cancelled: true } : { error: said?.error || 'That did not work. Try again.' };
  const plain = meant(said.text);
  return plain ? { text: plain } : { error: 'That did not work. Try again.' };
}

/** Looks up a stretch of the page, shown by `range`: the card goes up under its last line
    (over its first if there is no room beneath), the words on it and the asterisk ticking
    until what they mean begins to come; it is then shown as it comes. The card lies on the
    page, and so goes with its words when the page is scrolled. */
function lookUp(range, at) {
  closeNote();
  const all = linesOf(rootOf(at.section)).text;
  const words = wordsAt(at);
  const around = all.slice(Math.max(0, at.start - 600), at.end + 600).replace(/\s+/g, ' ').trim();
  const key = 'look' + Date.now();
  const place = [book.item.id, at.section, at.start, at.end, words].join('\n');
  const kept = meanings.get(place);
  const asks = canAsk();
  const node = el('div', 'notepop lookup');
  node.setAttribute('role', 'note');
  const said = el('p', 'lookup-said');
  said.setAttribute('aria-live', 'polite');
  if (kept) said.textContent = kept;
  else {
    said.setAttribute('aria-busy', 'true'); // (read out once it is whole, not a word at a time)
    said.append(tick());
  }
  const head = el('p', 'lookup-words', words);
  node.append(head);
  if (asks) node.append(said);
  else node.classList.add('bare'); // (as wide as the words)
  // The words can be heard. (The word on either side can settle how one is said: "to read", "had read".)
  let hears = null;
  if (speakable(book)) {
    const beside = (text) => text.match(/[\p{L}'’]+/u)?.[0] ?? '';
    const before = all.slice(Math.max(0, at.start - 40), at.start).match(/([\p{L}'’]+)\s*$/u)?.[1] ?? '';
    hears = hearButton({ text: words, before, after: beside(all.slice(at.end, at.end + 40).trimStart()) }, (line) => {
      if (line) head.after(line);
      set();
    });
    head.append('\u2060', hears); // (kept on the line of the last word)
  }
  const reading = $('reading');
  reading.append(node);
  // (Which side it is on is settled once, for a card as tall as it is likely to get, so that
  // it does not change sides when what was asked for arrives.)
  const drawn = () => [...range.getClientRects()].filter((box) => box.width && box.height);
  const boxes = drawn();
  if (!boxes.length) return node.remove();
  const under = boxes[boxes.length - 1].bottom + 8 + Math.max(node.getBoundingClientRect().height, 110) <= innerHeight - 12;
  // It is placed from the corner of what scrolls, by where its words now are in the window.
  const set = () => {
    const now = drawn();
    if (!now.length) return;
    const first = now[0];
    const last = now[now.length - 1];
    const mine = node.getBoundingClientRect();
    const area = reading.getBoundingClientRect();
    const over = first.top - mine.height - 8;
    node.style.left = Math.max(area.left + 12, Math.min((under ? last : first).left, area.right - mine.width - 12)) - area.left + reading.scrollLeft + 'px';
    // (Read in pages, nothing scrolls: a card with no room over its words is kept in the window.)
    node.style.top = (under ? last.bottom + 8 : book.leaf ? Math.max(12, over) : over) - area.top + reading.scrollTop + 'px';
  };
  set();
  // Scrolled, it stays until it and its words are both out of sight.
  const seen = () => {
    const area = reading.getBoundingClientRect();
    return [...drawn(), node.getBoundingClientRect()].some((box) => box.bottom > area.top && box.top < area.bottom);
  };
  let asking = asks && !kept;
  noter = { node, link: null, seen, shut: () => asking && window.api.connections.cancel(key) };
  if (hears) window.api.voice.wake(voiceNow().id); // (so that it answers at once)
  if (!asks) return hears.click(); // (it was only to be heard)
  if (kept) return;
  // What has come of it is shown once for each frame of the screen, however fast it comes.
  let so = '';
  let due = 0;
  const hear = (text) => {
    so = text;
    due ||= requestAnimationFrame(() => {
      due = 0;
      if (!asking || noter?.node !== node || !so) return;
      said.textContent = so;
      set();
    });
  };
  askMeaning(key, book.item, around, words, hear).then((answer) => {
    asking = false;
    if (answer.text) {
      meanings.set(place, answer.text);
      if (meanings.size > MOST_MEANT) meanings.delete(meanings.keys().next().value);
    }
    if (noter?.node !== node || answer.cancelled) return;
    said.textContent = answer.text ?? answer.error;
    said.classList.toggle('wrong', !answer.text);
    said.removeAttribute('aria-busy');
    set();
  });
}

// ---------- the list of highlights ----------
// What is highlighted in what is open, listed in a panel hung from the top bar's highlights
// button as find's is: each highlight's words beside a rule of its colour, its note under
// them, under the chapter it is in (or, in a PDF, the page). Choosing one goes to it.

const lightsTool = document.querySelector('[data-tool="lights"]');
let lister = null; // the list of highlights, when it is open

function closeLights() {
  if (!lister) return;
  easeOut(lister);
  lister = null;
  lightsTool.setAttribute('aria-expanded', 'false');
  lightsTool.dataset.tip = lightsTool.getAttribute('aria-label');
  settle();
}

/** Goes to a highlight. */
async function goLight(light) {
  const mine = book;
  closeLights();
  await (mine.pdf ? fill(light.section) : around(light.section));
  if (book === mine) bring(lit.get(light.id), light.section);
}

async function openLights() {
  const mine = book;
  if (!mine) return;
  closeMenu();
  closePanel();
  closeFind();
  closePicker();
  hideTip();
  const kind = open.kind === 'pdf' ? 'PDF' : open.kind;
  const node = el('div', 'menu finder lights');
  node.setAttribute('role', 'dialog');
  node.setAttribute('aria-label', 'Highlights');
  node.tabIndex = -1;
  const list = el('div', 'finder-list');
  node.append(list);
  lister = node;
  lightsTool.setAttribute('aria-expanded', 'true');
  delete lightsTool.dataset.tip; // open, the panel says what the button is for
  settle();

  // In the order they come in the book, each under the chapter it is in: which that is
  // takes the words of its section, read once.
  const kept = [...mine.lights].sort((a, b) => a.section - b.section || a.start - b.start);
  const heads = await Promise.all(kept.map(async (light) => headOf(mine, light.section, light.start, mine.pdf ? null : ((await wordsOf(mine, light.section).catch(() => null))?.names ?? new Map()))));
  if (lister !== node) return; // closed meanwhile
  const rows = kept.map((light, index) => {
    const row = el('button', 'finder-row');
    row.type = 'button';
    const quote = el('span', 'lights-quote');
    const words = el('span', 'lights-words', light.text.replace(/\s+/g, ' ')); // washed with its colour, as on the page
    words.dataset.hue = light.hue;
    quote.append(words);
    row.append(quote);
    if (light.note) row.append(el('span', 'lights-note', light.note));
    row.addEventListener('click', () => goLight(light));
    row.addEventListener('pointermove', () => at === index || mark(index));
    if (heads[index] && heads[index] !== heads[index - 1]) list.append(el('div', 'finder-label', heads[index]));
    list.append(row);
    return row;
  });
  if (!rows.length) list.append(el('p', 'finder-none', `Nothing is highlighted in this ${kind} yet.`));
  // Under the list, the way to all of them at once: this one's sheet of highlights.
  if (rows.length) {
    const all = el('button', 'lights-all', 'View all');
    all.type = 'button';
    all.append(el('span', 'icon'));
    all.addEventListener('click', () => {
      const item = open;
      closeLights();
      showLights(item);
    });
    node.append(all);
  }
  let at = -1; // the row marked: the one Return goes to
  const mark = (index, show) => {
    rows[at]?.classList.remove('on');
    at = index;
    rows[at].classList.add('on');
    if (!show) return;
    const box = rows[at].getBoundingClientRect();
    const frame = list.getBoundingClientRect();
    // (The list's foot is under "View all" and its mist, style.css: a row is in sight above that.)
    const foot = frame.bottom - (parseFloat(getComputedStyle(list).paddingBottom) || 0);
    if (show === 'middle') list.scrollTop += box.top - frame.top - (foot - frame.top - box.height) / 2;
    else if (box.top < frame.top) list.scrollTop += box.top - frame.top;
    else if (box.bottom > foot) list.scrollTop += box.bottom - foot;
  };
  node.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'Enter') return void (e.preventDefault(), goLight(kept[at]));
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    mark((at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length, 'nearest');
  });

  document.body.append(node);
  // Under its button, their right edges together, as a menu hangs.
  const from = lightsTool.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  node.style.left = Math.max(8, Math.min(from.right - box.width, innerWidth - box.width - 8)) + 'px';
  node.style.top = from.bottom + 6 + 'px';
  easeIn(node);
  // It opens at where you are: the first highlight in the section being read, or after it.
  const here = mine.ready ? placeNow().section : 0;
  const near = kept.findIndex((light) => light.section >= here);
  if (rows.length) mark(near < 0 ? rows.length - 1 : near, 'middle');
  node.focus();
}

lightsTool.addEventListener('click', () => (lister ? closeLights() : openLights()));
// A press anywhere else closes it, as does the window changing size or losing the keyboard.
document.addEventListener('mousedown', (e) => {
  if (lister && !lister.contains(e.target) && !lightsTool.contains(e.target)) closeLights();
}, true);
window.addEventListener('blur', closeLights);
window.addEventListener('resize', closeLights);

// While reading, the top bar and the place in the corner keep out of sight until the pointer
// goes to where they are: the top of the window, the foot of it. The main process watches
// the pointer and says which it is at.
let bar = true; // the top bar is in sight

function reveal(top, foot) {
  document.body.dataset.foot = foot ? 'shown' : 'hidden';
  if (top === bar) return;
  bar = top;
  document.body.dataset.bar = top ? 'shown' : 'hidden';
  window.api.windowButtons(top); // the window buttons come and go with the bar
}

let zone = 'none'; // where the pointer is: 'top', 'foot' or 'none'

/** Shows what the pointer has gone to. The bar also stays while the text panel, the find
    panel, the highlights or the contents hang from it. */
function settle() {
  if (open) reveal(Boolean(panel || menu || finder || lister) || zone === 'top', zone === 'foot');
  else if (tab.lights || wall) reveal(zone === 'top', false);
}

/** The sheet of highlights has the whole window as a book has, and its bar keeps out of
    sight in the same way (`on`); on the library's other pages the bar is always there. */
function shy(on) {
  zone = 'none';
  window.api.watchPointer(on);
  reveal(!on, false);
}

window.api.onPointer((now) => {
  zone = now;
  settle();
});

// ---------- how the text is set ----------
// The theme the reader wears, the face and size of the text being read, the space between its
// lines and the width of its column, chosen in a panel that hangs from the top bar's text button, and kept between runs.

// The themes are the reader's own (their colours are in style.css). Until one is chosen the
// reader wears what the app wears.
const THEMES = [['white', 'White'], ['light', 'Light'], ['sepia', 'Sepia'], ['dusk', 'Dusk'], ['dark', 'Dark'], ['black', 'Black']];
// (The two sans, then the two serifs. Each has with it the face that highlights are quoted
// in, away from the page: a sans when the page is set in one, the titles' serif when not.)
const FACES = [
  ['sans', 'Schibsted Grotesk', 'var(--font)', 'var(--font)'],
  ['atkinson', 'Atkinson Hyperlegible', 'var(--font-atkinson)', 'var(--font)'],
  ['serif', 'Literata', 'var(--font-serif)', 'var(--font-title)'],
  ['iowan', 'Iowan Old Style', 'var(--font-iowan)', 'var(--font-title)'],
];
const SIZE = { least: 14, most: 24 };
const SPACINGS = [['tight', 'Tight', 1.5], ['normal', 'Normal', 1.7], ['loose', 'Loose', 1.9]];
const WIDTHS = [['narrow', 'Narrow', 540, 620], ['normal', 'Normal', 620, 760], ['wide', 'Wide', 720, 920]]; // a column of text, then a PDF's sheet
const READINGS = [['scroll', 'Scrolling'], ['pages', 'Pages']];
// (Scrolling or pages is kept twice: `reading` for books, `readingArticles` for articles.)
const setting = { theme: null, face: 'sans', size: 17, spacing: 'normal', width: 'normal', reading: 'scroll', readingArticles: 'scroll' };
/** Which of the two an item is read by. */
const paceOf = (item) => (item?.kind === 'article' ? 'readingArticles' : 'reading');
try {
  Object.assign(setting, JSON.parse(localStorage.getItem('text')));
} catch {
  // nothing kept, or nothing that can be read: the text is set as it comes
}

let worn = null; // the theme the window was last told to wear (none: the app's own colours)
let fading = null; // one paper giving way to another, while it lasts

/** The window wears the reader's theme while something is being read, and the app's own
    colours otherwise.

    One paper gives way to another by degrees. It is done with a picture: the window as it
    was is laid over the window as it now is, and fades away (style.css). The colours
    themselves changing by degrees comes to the same thing on the screen, but has everything
    in the window restyled and drawn afresh at every step, which a long chapter cannot keep
    up with: its colours then changed in three or four jumps. */
function wear() {
  const root = document.documentElement;
  const theme = open && THEMES.some(([id]) => id === setting.theme) ? setting.theme : null;
  if (theme !== worn) {
    worn = theme;
    // What has a quick fade of its own keeps step with the paper and ink for as long as
    // the change takes.
    root.classList.add('theming');
    clearTimeout(theming);
    theming = setTimeout(() => root.classList.remove('theming'), 320);
    const change = () => {
      if (theme) root.dataset.theme = theme;
      else delete root.dataset.theme;
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // (Not while a page is being turned, which is a picture of its own: then the colours
    // change by degrees themselves, as they do where there are no such pictures.)
    if (document.startViewTransition && !still && !leafing && document.visibilityState === 'visible') {
      fading?.skipTransition();
      root.dataset.fade = '';
      const fade = (fading = document.startViewTransition(() => {
        change();
        turn();
      }));
      const done = () => {
        if (fading !== fade) return;
        fading = null;
        delete root.dataset.fade;
      };
      fade.finished.then(done, done);
      return;
    }
    change();
  }
  turn();
}

/** The window turns to glass, or back to plain ground, fading over as one paper does to another. */
function glaze(on) {
  const root = document.documentElement;
  glazed = on;
  localStorage.setItem('glass', on ? 'on' : 'off');
  const change = () => root.toggleAttribute('data-glass', glazed);
  if (!document.startViewTransition || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  fading?.skipTransition();
  root.dataset.fade = 'glass';
  const fade = (fading = document.startViewTransition(change));
  const done = () => {
    if (fading !== fade) return;
    fading = null;
    delete root.dataset.fade;
  };
  fade.finished.then(done, done);
}

let tone = ''; // the paper now worn is a 'light' one or a 'dark' one
let turning = null; // a PDF's pages are being turned over for the other

/** Marks the root with whether the paper is light or dark, which is how a PDF's pages know
    which way up to lie. A page cannot be turned by degrees, so if one is in sight its marks
    fade out, it is turned while they are gone, and they fade back. The blank of the page is
    the paper throughout. */
function turn() {
  const root = document.documentElement;
  const now = getComputedStyle(root).getPropertyValue('--tone').trim() || 'light';
  if (now === tone) return;
  const first = !tone;
  tone = now;
  turning?.cancel();
  turning = null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (first || still || open?.kind !== 'pdf' || $('reading').hidden) return void (root.dataset.tone = now);
  const out = (turning = root.animate({ '--leaf-opacity': [1, 0] }, { duration: 100, fill: 'forwards' }));
  out.finished.then(() => {
    if (turning !== out) return;
    root.dataset.tone = now;
    out.cancel();
    turning = root.animate({ '--leaf-opacity': [0, 1] }, { duration: 120 });
  }, () => {});
}

// The app's own light and dark follow the system, which can change while the app is open.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', wear);

const faceNow = () => FACES.find(([id]) => id === setting.face) ?? FACES[0];

/** The button that chooses the typeface, in the text panel and on the settings page: it says
    the one in force, in that face, and opens a menu of them all, each in its own. `chosen`
    is run after a choice, and `wide` is the class of a menu with a width of its own. */
function faceButton(className, chosen, wide) {
  const made = el('button', className);
  made.type = 'button';
  const name = el('span');
  const arrow = el('span', 'menu-icon');
  arrow.dataset.icon = 'down';
  made.append(name, arrow);
  made.show = () => {
    name.textContent = faceNow()[1];
    name.style.fontFamily = faceNow()[2];
    made.setAttribute('aria-label', 'Typeface: ' + faceNow()[1]);
  };
  made.show();
  made.addEventListener('click', () => {
    if (menu?.owner === made) return closeMenu();
    openMenu(FACES.map(([id, label, face]) => ({
      name: label,
      face,
      on: id === faceNow()[0],
      run: () => {
        setting.face = id;
        setText();
        made.show();
        chosen?.();
      },
    })), made, wide);
  });
  return made;
}

/** Sets the text as `setting` says. What was being read stays where it was in the window. */
function setText() {
  const reading = $('reading');
  const room = () => reading.scrollHeight - reading.clientHeight;
  const at = room() > 0 ? reading.scrollTop / room() : 0;
  const place = book?.ready ? placeNow() : null; // in a real book, the very line
  const root = document.documentElement.style;
  root.setProperty('--read-font', faceNow()[2]);
  root.setProperty('--lights-font', faceNow()[3]);
  root.setProperty('--read-size', setting.size + 'px');
  root.setProperty('--read-leading', (SPACINGS.find(([id]) => id === setting.spacing) ?? SPACINGS[1])[2]);
  const width = WIDTHS.find(([id]) => id === setting.width) ?? WIDTHS[1];
  root.setProperty('--read-width', width[2] + 'px');
  root.setProperty('--sheet-width', width[3] + 'px');
  pace(); // scrolling, or pages
  if (place) seek(place);
  else reading.scrollTop = at * room();
  if (place && !book.leaf) layNow(); // the highlights go with their words, in the same frame (in pages, setLeaf has seen to it)
  redraw(); // a PDF's pages, at their new width
  wear();
  localStorage.setItem('text', JSON.stringify(setting));
}

let panel = null; // the text panel, when it is open
let theming = 0; // the wait until a change of theme is over (see wear)
const textTool = document.querySelector('[data-tool="text"]');

/** What the panel holds: the themes, a dot for each; the face, each choice written in itself; the size, stepped down or
    up; then the spacing and the width, each one of three. */
function drawPanel() {
  const group = (name, value, choices, strip = 'seg') => {
    const head = el('div', 'panel-head');
    head.append(el('span', '', name));
    if (value != null) head.append(el('span', typeof value === 'number' ? 'panel-value' : '', value)); // a number, in the mono
    if (choices instanceof Element) return [head, choices];
    const row = el('div', strip);
    row.append(...choices);
    return [head, row];
  };
  const choice = (label, on, run, className) => {
    const made = el('button', className, label);
    made.type = 'button';
    if (on != null) made.setAttribute('aria-pressed', String(on));
    made.addEventListener('click', () => {
      run();
      setText();
      // A size of A changes the number shown and what can be pressed, so the panel is drawn
      // afresh. A choice in a strip changes nothing else: its strip is brought up to date
      // where it stands, and the pill slides to the choice. (Drawn afresh, the new strip
      // would simply be at its new place, with nothing to slide from.)
      if (on == null) return drawPanel();
      for (const button of made.parentNode.children) button.setAttribute('aria-pressed', String(button === made));
    });
    return made;
  };
  const step = (by, label, className) => {
    const made = choice('A', null, () => (setting.size += by), className);
    made.setAttribute('aria-label', label);
    made.disabled = setting.size + by < SIZE.least || setting.size + by > SIZE.most;
    return made;
  };
  const held = panel.contains(document.activeElement) ? [...panel.querySelectorAll('button')].indexOf(document.activeElement) : -1;
  const keep = () => held >= 0 && panel.querySelectorAll('button')[held]?.focus(); // the keyboard keeps its place
  // With none chosen, the one the app is wearing is the one worn.
  const worn = setting.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  // Choosing a theme leaves the panel as it is, bar the ring and the name, so that it changes
  // colour along with everything else and is not drawn afresh in the new one.
  const dots = THEMES.map(([id, name]) => {
    const made = el('button', 'dot');
    made.type = 'button';
    made.dataset.theme = id;
    made.dataset.tip = name;
    made.setAttribute('aria-label', name);
    made.setAttribute('aria-pressed', String(worn === id));
    made.addEventListener('click', () => {
      setting.theme = id;
      setText();
      for (const dot of dots) dot.setAttribute('aria-pressed', String(dot === made));
      panel.querySelector('.panel-head span:last-child').textContent = name;
    });
    return made;
  });
  const theme = group('Theme', THEMES.find(([id]) => id === worn)[1], dots, 'dots');
  const width = group('Width', null, WIDTHS.map(([id, label]) => choice(label, setting.width === id, () => (setting.width = id))));
  // A PDF's pages are set already: only the theme around them and their width can change.
  if (open?.kind === 'pdf') return panel.replaceChildren(...theme, ...width), keep();
  panel.replaceChildren(
    ...theme,
    ...group('Typeface', null, faceButton('face-pick', null, 'faces')),
    ...group('Size', setting.size, [step(-1, 'Smaller text', 'seg-small'), step(1, 'Larger text', 'seg-large')]),
    ...group('Spacing', null, SPACINGS.map(([id, label]) => choice(label, setting.spacing === id, () => (setting.spacing = id)))),
    ...width,
    // Books and articles each keep their own: this is the one for the kind being read.
    ...group(open?.kind === 'article' ? 'Reading articles' : 'Reading books', null, READINGS.map(([id, label]) => choice(label, setting[paceOf(open)] === id, () => (setting[paceOf(open)] = id)))),
  );
  keep();
}

function closePanel() {
  if (!panel) return;
  easeOut(panel);
  panel = null;
  textTool.setAttribute('aria-expanded', 'false');
  textTool.dataset.tip = textTool.getAttribute('aria-label');
  settle();
}

function openPanel() {
  closeMenu();
  closeFind();
  closeLights();
  panel = el('div', 'menu panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Text settings');
  drawPanel();
  document.body.append(panel);
  // Under its button, their right edges together, as a menu hangs.
  const from = textTool.getBoundingClientRect();
  const box = panel.getBoundingClientRect();
  panel.style.left = Math.max(8, Math.min(from.right - box.width, innerWidth - box.width - 8)) + 'px';
  panel.style.top = from.bottom + 6 + 'px';
  easeIn(panel);
  textTool.setAttribute('aria-expanded', 'true');
  delete textTool.dataset.tip; // open, the panel says what the button is for
  hideTip();
  settle();
}

textTool.addEventListener('click', () => (panel ? closePanel() : openPanel()));
// A press anywhere else closes it, as does the window changing size or losing the keyboard.
document.addEventListener('mousedown', (e) => {
  if (panel && !panel.contains(e.target) && !textTool.contains(e.target) && !menu?.node.contains(e.target)) closePanel();
}, true);
window.addEventListener('blur', closePanel);
window.addEventListener('resize', closePanel);
setText();

// ---------- the settings page ----------

// Settings is a page of the library's, in three parts. First what is the app's own: whether
// it is light or dark, and where the library is kept. Then how what you read is set: the same
// choices as the text panel's, with a few lines of text over them to show what they do. Last,
// whether a book is read by scrolling or in pages, and whether an article is.
let about = null; // what the main process says of the app: its version, light or dark, and the library's folder
// ---------- the chat ----------
// Beside the page, while it is open: what has been asked about what is being read, and
// answered, and under that the place to ask. A chat is about the one item, and is kept in
// the library (chats.js), so it is there to go on with the next time. The model in use is
// told the item's title and who wrote it; a passage chosen on the page can go with a question.

const askTool = document.querySelector('[data-tool="ask"]');
/** The chat that is open, while the panel is: the item it is about, the chat's id (null until
    its first question is kept) and title, the question being answered (`asking`, its id) with
    the answer as it comes (`answer`), and the passage to go with the next question (`quote`). */
let talk = null;

/** The page has another width: everything that is laid out by it is told, as when the window changes size. */
const rewidth = () => window.dispatchEvent(new Event('resize'));
let slid = 0;
/** The same, once the chat has slid in or out (style.css: as long as the rail takes). */
function reslide() {
  clearTimeout(slid);
  slid = setTimeout(rewidth, 260);
}

// How wide the chat is: as wide as it was last dragged to be, by its left edge (kept between
// runs), or, never dragged, a width that goes by the window's. A double click puts that back.
const CHAT_WIDE = [280, 640];
function setChatWide(wide) {
  if (wide) document.body.style.setProperty('--chat-wide', wide + 'px');
  else document.body.style.removeProperty('--chat-wide');
}
setChatWide(Number(localStorage.getItem('chat')) || 0);
$('chat-edge').addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault(); // (nothing on the page is selected by the drag)
  const edge = e.currentTarget;
  let wide = 0;
  edge.setPointerCapture(e.pointerId);
  document.body.classList.add('chat-sizing'); // (the pointer is the edge's, wherever it goes: style.css)
  const move = (to) => setChatWide((wide = Math.round(Math.max(CHAT_WIDE[0], Math.min(CHAT_WIDE[1], innerWidth - to.clientX)))));
  const done = () => {
    edge.removeEventListener('pointermove', move);
    edge.removeEventListener('pointerup', done);
    edge.removeEventListener('pointercancel', done);
    document.body.classList.remove('chat-sizing');
    if (!wide) return; // (pressed, and not moved)
    localStorage.setItem('chat', String(wide));
    rewidth();
  };
  edge.addEventListener('pointermove', move);
  edge.addEventListener('pointerup', done);
  edge.addEventListener('pointercancel', done);
});
$('chat-edge').addEventListener('dblclick', () => {
  localStorage.removeItem('chat');
  setChatWide(0);
  rewidth();
});

// An answer is written in Markdown, which marked turns into the page's own elements and
// DOMPurify then cleans (only what an answer has use for is let through: no pictures, no
// styles, nothing that runs). Two things in it are the app's own:
// - a link to "#section-5" goes to that section of what is open (the model is asked to point
//   to places so: chats.js);
// - a block of code marked svg is a drawing, and is shown as one, cleaned the same way.
const WRITTEN = {
  ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'del', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'sup', 'sub'],
  ALLOWED_ATTR: ['href', 'lang', 'start', 'align'],
  ALLOW_DATA_ATTR: false,
  RETURN_DOM_FRAGMENT: true,
};
const DRAWN = {
  USE_PROFILES: { svg: true },
  FORBID_TAGS: ['style', 'image', 'foreignObject', 'a', 'use', 'animate', 'animateMotion', 'animateTransform', 'set'],
  FORBID_ATTR: ['style', 'class', 'id', 'href', 'xlink:href'],
  ALLOW_DATA_ATTR: false,
  RETURN_DOM_FRAGMENT: true,
};
const PLACE = /^#section-(\d+)$/;
// (A block of code keeps what it is marked as, so that a drawing can be told from the rest.)
const letters = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
marked.use({ gfm: true, renderer: { code: ({ text, lang }) => `<pre lang="${letters(String(lang ?? '').trim().split(/\s+/)[0].toLowerCase())}"><code>${letters(text)}</code></pre>\n` } });

/** A drawing, from the SVG it was written as: nothing, if there is no drawing in it. */
function drawing(svg) {
  const made = DOMPurify.sanitize(svg, DRAWN).querySelector('svg');
  if (!made) return null;
  // It is as wide as the column and as tall as its shape asks: its own width and height give that shape, if it names no other.
  const [wide, tall] = [parseFloat(made.getAttribute('width')), parseFloat(made.getAttribute('height'))];
  if (!made.hasAttribute('viewBox') && wide > 0 && tall > 0) made.setAttribute('viewBox', `0 0 ${wide} ${tall}`);
  if (!made.hasAttribute('viewBox')) return null;
  made.removeAttribute('width');
  made.removeAttribute('height');
  made.setAttribute('role', 'img');
  const figure = el('figure', 'chat-drawing');
  figure.append(made);
  return figure;
}

/** An answer's words, as they are shown. While it is `coming`, a drawing not yet whole is a
    place kept for it; in an answer that has ended, one that never came whole is left out. */
function written(text, coming) {
  const made = DOMPurify.sanitize(marked.parse(text), WRITTEN);
  for (const block of made.querySelectorAll('pre[lang="svg"]')) {
    const whole = /<\/svg\s*>/i.test(block.textContent);
    const shown = whole ? drawing(block.textContent) : null;
    if (shown) block.replaceWith(shown);
    else if (coming && !whole) {
      const kept = el('figure', 'chat-drawing coming');
      kept.append(tick(), el('span', '', 'Drawing'));
      block.replaceWith(kept);
    } else block.remove();
  }
  for (const link of made.querySelectorAll('a')) {
    const to = link.getAttribute('href') ?? '';
    if (PLACE.test(to)) link.className = 'chat-place';
    else if (!/^https?:\/\//i.test(to)) link.replaceWith(...link.childNodes); // (anything else is no link at all)
  }
  return made;
}

const said = new WeakMap(); // for each answer on the thread, its words as they were written (to copy)

/** What was looked at in the book for an answer, in a line: the first few things, and how many more. */
function lookedLine(looked) {
  const all = [...new Set(looked)];
  return all.length > 3 ? `${all.slice(0, 3).join(' · ')} · and ${all.length - 3} more` : all.join(' · ');
}

/** A small round button under an answer: to copy it, or to have it answered again. */
function act(name, label) {
  const made = el('button', 'chat-act');
  made.type = 'button';
  made.dataset.act = name;
  made.dataset.tip = label;
  made.setAttribute('aria-label', label);
  const icon = el('span', 'icon');
  icon.setAttribute('aria-hidden', 'true');
  made.append(icon);
  return made;
}

/** One thing said, for the thread: a question, with the passage it was asked of, or an
    answer: what was looked at for it, its words, and under them the ways to copy it or (the
    latest one) to ask for it again. */
function saying(message) {
  if (message.role === 'user') {
    const made = el('div', 'chat-asked');
    if (message.quote) made.append(el('blockquote', 'chat-passage', message.quote));
    made.append(el('p', '', message.text));
    return made;
  }
  const made = el('div', 'chat-answer');
  if (message.looked?.length) made.append(el('p', 'chat-looked', lookedLine(message.looked)));
  const words = el('div', 'chat-words');
  words.append(written(message.text, false));
  made.append(words);
  if (message.state === 'stopped') made.append(el('p', 'chat-state', 'Stopped'));
  const acts = el('div', 'chat-acts');
  acts.append(act('copy', 'Copy'), act('again', 'Answer again'));
  made.append(acts);
  said.set(made, message.text);
  return made;
}

/** An answer that is on its way: where what is being looked at shows, and then its words. */
function awaited() {
  const node = el('div', 'chat-answer');
  const looking = el('p', 'chat-looked');
  looking.hidden = true;
  const words = el('div', 'chat-words');
  words.append(tick());
  node.append(looking, words);
  return { node, looking, words, text: '', looked: [], drawn: 0 };
}

/** What of an answer's words shows, so far as they have come: all of them, but of a drawing
    still being written (a block marked svg that has not ended) nothing, only that it is one. */
function showing(text) {
  const at = text.search(/(^|\n)(```|~~~)svg[^\n]*\n(?![\s\S]*\n\2)/);
  return at < 0 ? text : text.slice(0, at) + '\n\0';
}

/** Shows an answer's words as far as they have come: once for each frame of the screen,
    however fast they come, and only when what shows of them has changed. While a drawing is
    being written nothing that shows changes with each piece of it; drawn again each time,
    the asterisk in its place would start its turn again each time, and never get round. */
function drawComing(answer) {
  if (answer.drawn) return;
  answer.drawn = requestAnimationFrame(() => {
    answer.drawn = 0;
    if (talk?.answer !== answer || !answer.text) return;
    const shows = showing(answer.text);
    if (shows === answer.shows) return;
    answer.shows = shows;
    answer.words.replaceChildren(written(answer.text, true));
    toEnd(true);
  });
}

// The prompts a new chat offers: the app's own, unless Settings has added to them or taken
// some away. They are kept in the window's own storage, as how the text is set is.
const OWN_PROMPTS = ['Explain this page', 'Summarise this chapter', 'Go over my highlights'];
const PROMPTS_SHOWN = 4; // a chat shows the first few of them
const PROMPT_LETTERS = 120; // the most a prompt runs to

/** The prompts as they now stand. */
function prompts() {
  try {
    const kept = JSON.parse(localStorage.getItem('prompts'));
    if (Array.isArray(kept)) return kept.filter((ask) => typeof ask === 'string' && ask.trim()).map((ask) => ask.trim().slice(0, PROMPT_LETTERS));
  } catch {
    // not a list: the app's own
  }
  return OWN_PROMPTS;
}

/** Whether a list of prompts is the app's own, as it came. */
const ownPrompts = (asks) => asks.length === OWN_PROMPTS.length && asks.every((ask, at) => ask === OWN_PROMPTS[at]);

function keepPrompts(asks) {
  if (ownPrompts(asks)) localStorage.removeItem('prompts');
  else localStorage.setItem('prompts', JSON.stringify(asks));
}

/** What can be asked with a click, in a chat with nothing in it yet (where the model in use
    can look at the book itself: otherwise it could answer none of them). Each is a prompt
    kept in Settings, behind the one icon they all carry. They stand in the middle of the
    chat, under the app's mark: the asterisk of its name. */
function starters() {
  const made = el('div', 'chat-starts');
  const logo = el('div', 'chat-logo');
  logo.setAttribute('aria-hidden', 'true');
  logo.append(el('span', '', '*'));
  made.append(logo);
  for (const ask of prompts().slice(0, PROMPTS_SHOWN)) {
    const one = el('button', 'chat-start');
    one.type = 'button';
    const icon = el('span', 'chat-start-icon');
    icon.setAttribute('aria-hidden', 'true');
    one.append(icon, ask);
    made.append(one);
  }
  return made;
}

/** The Prompts list in Settings: the prompts as they stand in a chat, each with a cross that
    takes it away. A last button adds one: it turns into a field, where Return keeps what is
    typed and leaves the field open for another. If the list is no longer as it came, a
    second button puts it back. */
function promptList() {
  const made = el('div', 'set-prompts');
  let adding = false;
  const draw = (focus) => {
    const asks = prompts();
    const parts = asks.map((ask, at) => {
      const chip = el('span', 'set-prompt');
      const remove = el('button', 'set-prompt-x');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove “${ask}”`);
      remove.addEventListener('click', () => {
        keepPrompts(asks.filter((_, other) => other !== at));
        draw();
      });
      chip.append(el('span', 'set-prompt-name', ask), remove);
      return chip;
    });
    if (adding) {
      const field = el('input', 'set-prompt-field');
      field.type = 'text';
      field.placeholder = 'Add a prompt';
      field.setAttribute('aria-label', 'Add a prompt');
      field.maxLength = PROMPT_LETTERS;
      field.spellcheck = false;
      const keep = () => {
        const typed = field.value.trim();
        if (typed && !asks.some((ask) => ask.toLowerCase() === typed.toLowerCase())) keepPrompts([...asks, typed]);
        return typed;
      };
      let kept = false; // (a redraw takes this field away: that is not a click elsewhere)
      field.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          if (!keep()) return;
          kept = true;
          draw(true); // ready for the next one
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          kept = true;
          adding = false;
          draw();
        }
      });
      // A click elsewhere keeps what was typed and closes the field.
      field.addEventListener('blur', () => {
        if (kept) return;
        adding = false;
        keep();
        draw();
      });
      parts.push(field);
    } else {
      const more = (name, kind, run) => {
        const one = el('button', 'set-prompt-more');
        one.type = 'button';
        one.dataset.more = kind;
        const icon = el('span', 'icon');
        icon.setAttribute('aria-hidden', 'true');
        one.append(icon, name);
        one.addEventListener('click', run);
        return one;
      };
      parts.push(more('Add a prompt', 'add', () => {
        adding = true;
        draw(true);
      }));
      if (!ownPrompts(asks)) parts.push(more('Restore', 'restore', () => {
        keepPrompts(OWN_PROMPTS);
        draw();
      }));
    }
    made.replaceChildren(...parts);
    if (focus) made.querySelector('.set-prompt-field')?.focus();
  };
  draw();
  return made;
}

/** The thread of a chat with nothing in it: empty, or with what can be asked with a click. */
function emptyThread() {
  $('chat-thread').replaceChildren(...(talk?.sees && book ? [starters()] : []));
}

/** Brings the thread to its end: always, or (with `following`) only if it was there already,
    so that an answer coming in does not pull the thread from under someone reading back.
    Whether it was there is kept as the thread is scrolled, not worked out when the answer
    grows: a drawing arriving whole, say, makes it a good deal longer at once. */
let atEnd = true;
$('chat-thread').addEventListener('scroll', (e) => (atEnd = e.currentTarget.scrollHeight - e.currentTarget.scrollTop - e.currentTarget.clientHeight < 80));
function toEnd(following) {
  const thread = $('chat-thread');
  if (following && !atEnd) return;
  thread.scrollTop = thread.scrollHeight;
  atEnd = true;
}

/** The field is as tall as what is written in it, up to a few lines. */
function fitField() {
  const field = $('chat-field');
  field.style.height = 'auto';
  field.style.height = Math.min(field.scrollHeight, 132) + 'px';
}

// The thread runs under the field to the foot of the chat (style.css), and ends clear of it:
// it is told how far the field's top is from the foot, whenever the field grows or shrinks
// or a passage is put over it or taken away. A thread that was at its end stays there.
new ResizeObserver(() => {
  $('chat-inner').style.setProperty('--chat-foot', $('chat-form').offsetHeight + 12 + 'px');
  fitQuote();
  toEnd(true);
}).observe($('chat-form'));

/** Sets the passage that goes with the next question; none takes it away. */
function setQuote(text) {
  if (!talk) return;
  talk.quote = text;
  $('chat-quote').hidden = !text;
  fitQuote();
}

/** The chip shows as much of the passage as it has room for on one line. A passage that is
    too long is cut here and not by the stylesheet, so that the closing mark stands right
    after the dots; the whole of it still goes with the question. */
function fitQuote() {
  const shown = $('chat-quoted');
  const whole = talk?.quote ?? '';
  const fits = (words) => ((shown.textContent = words), shown.scrollWidth <= shown.clientWidth);
  if (!whole || $('chat-quote').hidden) return void (shown.textContent = whole);
  if (fits(whole)) return;
  let most = 0;
  for (let over = whole.length; most < over; ) {
    const half = (most + over + 1) >> 1;
    if (fits(whole.slice(0, half).trimEnd() + '\u2026')) most = half;
    else over = half - 1;
  }
  fits(whole.slice(0, most).trimEnd() + '\u2026');
}

/** The panel's name for the chat, and whether an answer is on its way (the button that asks then stops it). */
function drawChat() {
  $('chat-title').textContent = talk.title || 'New chat';
  // The field says what can be asked about: the kind of thing the chat is about.
  const asks = 'Ask about this ' + (talk.item?.kind === 'pdf' ? 'PDF' : talk.item?.kind ?? 'book');
  $('chat-field').placeholder = asks;
  $('chat-field').setAttribute('aria-label', asks);
  const busy = Boolean(talk.asking);
  $('chat-form').toggleAttribute('data-busy', busy);
  $('chat-send').setAttribute('aria-label', busy ? 'Stop' : 'Ask');
}

// A chat that is kept is shown from its end. The last few things said are drawn at once, and
// what was said before them is added above, a few at a time, once the chat has slid in: a
// long chat drawn whole takes long enough to hold up its own opening, which then comes in
// starts.
const CHAT_TAIL = 8; // how many messages are drawn at once
const CHAT_MORE = 12; // and how many more at a time
const CHAT_SLID = 300; // by when the chat has slid in (style.css: --slide, and a little)

/** While the chat that was last added to is being fetched, the asterisk ticks in the middle of
    the panel (if fetching takes long enough to be noticed: style.css). */
function chatWaiting(on) {
  $('chat-thread').querySelector(':scope > .tick')?.remove();
  if (on) $('chat-thread').append(tick('wait'));
}

/** Shows a chat that is kept: everything said in it, at its end. */
async function showChat(id) {
  const mine = talk;
  const kept = await window.api.chats.read(id);
  if (talk === mine && !kept) chatWaiting(false);
  if (!kept || talk !== mine || mine.asking) return;
  mine.chat = kept.chat.id;
  mine.title = kept.chat.title;
  const thread = $('chat-thread');
  /** What is drawn for the messages from one place in the chat up to another. */
  const drawn = (from, to) => {
    const nodes = [];
    for (const message of kept.messages.slice(from, to)) {
      nodes.push(saying(message));
      // (Where the part of a long chat that the model has only in summary ends.)
      if (message.id === kept.chat.summed && message !== kept.messages.at(-1)) nodes.push(el('p', 'chat-divide', 'Earlier messages summarised'));
    }
    return nodes;
  };
  let from = Math.max(0, kept.messages.length - CHAT_TAIL);
  thread.replaceChildren(...drawn(from));
  drawChat();
  toEnd();
  // The rest goes in above, the thread staying where it is. It stops if the chat has been put
  // away, or the thread now shows something else (its first thing is no longer what was put there).
  let first = thread.firstElementChild;
  let waited = false;
  while (from > 0) {
    await new Promise((go) => (waited ? requestIdleCallback(go, { timeout: 200 }) : setTimeout(go, CHAT_SLID)));
    waited = true;
    if (talk !== mine || thread.firstElementChild !== first) return;
    const upTo = from;
    from = Math.max(0, from - CHAT_MORE);
    const fromEnd = thread.scrollHeight - thread.scrollTop;
    thread.prepend(...drawn(from, upTo));
    thread.scrollTop = thread.scrollHeight - fromEnd;
    first = thread.firstElementChild;
  }
}

/** Starts a chat afresh: nothing is kept of it until something is asked. */
function newChat() {
  if (!talk) return;
  if (talk.asking) window.api.chats.stop(talk.asking);
  Object.assign(talk, { chat: null, title: '', asking: null, answer: null });
  emptyThread();
  drawChat();
  $('chat-field').focus();
}

/** Opens the chat beside the page, on the chat about this item that was last added to (a
    new one, if there is none). */
async function openChat() {
  if (!open?.file) return;
  if (talk) return void $('chat-field').focus();
  closeMenu();
  closePanel();
  closeFind();
  closeLights();
  closePicker();
  // (What is known as the app starts leaves out ChatGPT's models, which have to be asked for: so
  // the first time the chat is opened they are, and the model named under the field is the one in use.)
  if (!linked || linked.quick) relink().catch(() => {});
  const mine = (talk = { item: open, chat: null, title: '', asking: null, answer: null, quote: '' });
  $('chat-thread').replaceChildren();
  chatWaiting(true);
  $('chat-field').value = '';
  setQuote('');
  drawChat();
  $('chat').inert = false;
  document.body.dataset.chat = '';
  askTool.classList.add('on');
  askTool.setAttribute('aria-expanded', 'true');
  reslide();
  fitField();
  $('chat-field').focus({ preventScroll: true });
  const [[last], sees] = await Promise.all([window.api.chats.list(mine.item.file), window.api.chats.sees().catch(() => false)]);
  if (talk !== mine) return;
  mine.sees = sees;
  if (mine.chat || mine.asking) return; // (something was asked meanwhile)
  if (last) showChat(last.id);
  else emptyThread();
}

/** Puts the chat away. An answer still on its way is stopped: what had come of it is kept. */
function closeChat() {
  if (!talk) return;
  if (talk.asking) window.api.chats.stop(talk.asking);
  talk = null;
  $('chat').inert = true; // (what it shows stays as it is while it slides away)
  delete document.body.dataset.chat;
  askTool.classList.remove('on');
  askTool.setAttribute('aria-expanded', 'false');
  reslide();
}

/** Asks about a passage of the page: the chat opens (if it is not) with the passage over the field. */
function askAbout(passage) {
  openChat();
  setQuote(String(passage ?? '').replace(/\s+/g, ' ').trim());
  $('chat-field').focus();
}

/** Asks what is written in the field (or, while an answer is coming, stops it). The question
    goes on the thread at once, and under it the answer as it comes. */
function askChat(asked) {
  if (!talk) return;
  const field = $('chat-field');
  if (talk.asking) return window.api.chats.stop(talk.asking), field.focus();
  const text = (asked ?? field.value).trim();
  if (!text) return field.focus();
  const id = 'chat' + Date.now();
  const quote = talk.quote;
  talk.asking = id;
  talk.answer = awaited();
  chatWaiting(false); // (asked before the chat last added to had come: it is not waited for)
  $('chat-thread').querySelector('.chat-starts')?.remove();
  $('chat-thread').append(saying({ role: 'user', text, quote }), talk.answer.node);
  if (asked === undefined) field.value = '';
  fitField();
  setQuote('');
  drawChat();
  toEnd();
  window.api.chats.ask(id, { chat: talk.chat ?? undefined, file: talk.item.file, text, quote, about: { title: talk.item.title, author: talk.item.author } });
}

/** Asks the chat's last question once more: its answer, and anything said of how that ended, give way to the new one. */
function askAgain() {
  if (!talk?.chat || talk.asking) return;
  const thread = $('chat-thread');
  while (thread.lastElementChild && !thread.lastElementChild.classList.contains('chat-asked')) thread.lastElementChild.remove();
  if (!thread.lastElementChild) return;
  const id = 'chat' + Date.now();
  talk.asking = id;
  talk.answer = awaited();
  thread.append(talk.answer.node);
  drawChat();
  toEnd();
  window.api.chats.ask(id, { chat: talk.chat, again: true, about: { title: talk.item.title, author: talk.item.author } });
}

/** A line for how an answer ended, when it did not end well; with it, the way to ask again. */
function ended(words, wrong) {
  const made = el('p', wrong ? 'chat-state wrong' : 'chat-state', words);
  if (!talk.chat) return [made];
  const acts = el('div', 'chat-acts shown');
  acts.append(act('again', 'Try again'));
  return [made, acts];
}

// What is pressed on the thread: a place in the book an answer points to, a link out, a way
// to copy an answer or ask for it again, or something to ask with a click.
$('chat-thread').addEventListener('click', (e) => {
  const link = e.target.closest('a');
  if (link) {
    e.preventDefault();
    const to = link.getAttribute('href') ?? '';
    const place = PLACE.exec(to);
    // (A place is gone to only in the item the chat is about, while it is the one open.)
    if (place && book && talk && book.item === talk.item) go(Math.max(0, Math.min(book.parts.length - 1, Number(place[1]) - 1)));
    else if (!place) window.api.library.out(to);
    return;
  }
  const start = e.target.closest('.chat-start');
  if (start) return askChat(start.textContent);
  const pressed = e.target.closest('.chat-act');
  if (!pressed) return;
  if (pressed.dataset.act === 'again') return askAgain();
  const words = said.get(pressed.closest('.chat-answer'));
  if (words === undefined) return;
  navigator.clipboard.writeText(words).then(() => {
    pressed.classList.add('done'); // (the mark of its having been copied shows for a moment: style.css)
    setTimeout(() => pressed.classList.remove('done'), 1400);
  });
});

// What the model may look at. It is told only what is being read; the rest it asks for
// itself when a question needs it (chats.js): the contents, the words of a section, a search
// through the whole, where you are, and what you have highlighted and noted. The page answers,
// since it has the book open. A section is counted from 1; in a PDF it is a page.
const READ_MOST = 24000; // as many letters of a section as are given at once
const FOUND_MOST = 20; // as many finds as are given
const LISTED_MOST = 400; // as many of the contents' entries as are given
const LIGHTS_MOST = 200; // as many highlights as are given
const LIGHT_MOST = 600; // as many letters of one highlight
const GONE = 'The book is no longer open.';
const unitOf = (mine) => (mine.pdf ? 'page' : 'section');

/** Which of a section's words are on the screen now: where they start and end in its words
    (as find reads them). Nothing, if that cannot be told from the page. The words come in
    order down the page (or, read in pages, from page to page), so the first that shows and
    the first past the end of what shows are each found by halving. */
function onScreen(section) {
  const root = book.fetched.has(section) && rootOf(section);
  if (!root) return null;
  const words = linesOf(root);
  const size = words.text.length;
  if (!words.nodes.length || !size) return null;
  const frame = $('reading').getBoundingClientRect();
  const part = book.parts[section];
  // Where a letter is drawn; or, if it is not drawn at all (a space between two paragraphs), the next that is.
  const boxAt = (at) => {
    for (let i = at; i < Math.min(size, at + 400); i++) {
      const [box] = rangeOf(words.nodes, i, i + 1).getClientRects();
      if (box && (box.width || box.height)) return box;
    }
    return null;
  };
  // Whether a letter comes before what shows (-1), is in it (0), or comes after (1).
  const side = (at) => {
    const box = boxAt(at);
    if (!box) return 1; // (nothing from here on is drawn)
    if (book.leaf) return Math.sign(Math.max(0, Math.floor((box.left - part.getBoundingClientRect().left + 1) / stride(part))) - book.leaf.page);
    return box.bottom <= frame.top ? -1 : box.top >= frame.bottom ? 1 : 0;
  };
  const first = (test) => {
    let low = 0;
    let high = size;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (test(mid)) high = mid;
      else low = mid + 1;
    }
    return low;
  };
  const start = first((at) => side(at) >= 0);
  const end = first((at) => side(at) > 0);
  return end > start ? [start, end] : null;
}

const lookers = {
  contents(mine) {
    const count = mine.parts.length;
    const unit = unitOf(mine);
    const head = `“${mine.item.title}” has ${count} ${unit}${count === 1 ? '' : 's'}.`;
    if (!mine.toc.length) return `${head} It has no table of contents: read its ${unit}s by their numbers.`;
    const lines = mine.toc.slice(0, LISTED_MOST).map((entry) => `${'  '.repeat(Math.max(0, entry.depth || 0))}- ${entry.title} (${unit} ${entry.section + 1})`);
    if (mine.toc.length > LISTED_MOST) lines.push(`(and ${mine.toc.length - LISTED_MOST} more)`);
    return `${head} Its contents, each with the ${unit} it begins in:\n${lines.join('\n')}`;
  },
  async read(mine, { section, from }) {
    const count = mine.parts.length;
    const unit = unitOf(mine);
    const index = Math.round(Number(section)) - 1;
    if (!(index >= 0 && index < count)) return `There is no ${unit} ${section}: it has ${count}, counted from 1.`;
    const { text } = await wordsOf(mine, index);
    if (!text.trim()) return `${unit[0].toUpperCase() + unit.slice(1)} ${index + 1} of ${count} has no words in it.`;
    const start = Math.max(0, Math.min(text.length - 1, Math.round(Number(from) || 0)));
    let end = Math.min(text.length, start + READ_MOST);
    // (A part ends between words.)
    if (end < text.length) end = Math.max(start + 1, text.lastIndexOf(' ', end));
    const part = start || end < text.length ? `, letters ${start} to ${end} of ${text.length}` : '';
    const more = end < text.length ? ` More follows: read it again with from ${end}.` : '';
    return `${unit[0].toUpperCase() + unit.slice(1)} ${index + 1} of ${count}${part}.${more}\n\n${text.slice(start, end).trim()}`;
  },
  async search(mine, { query }) {
    const asked = folded(String(query ?? '')).text.trim();
    if (!asked) return 'There is nothing to look for.';
    const unit = unitOf(mine);
    const squeezed = (words) => words.replace(/\s+/g, ' ');
    const found = [];
    let more = false;
    for (let section = 0; section < mine.parts.length && !more; section++) {
      const words = await wordsOf(mine, section).catch(() => null);
      if (book !== mine) return GONE;
      let shown = -1; // how far into this section the words already given reach
      for (const [start, end] of words ? hits(words.fold, asked) : []) {
        if (start < shown) continue; // (it is among the words given with the find before it)
        if (found.length === FOUND_MOST) {
          more = true;
          break;
        }
        const head = mine.pdf ? '' : headOf(mine, section, start, words.names);
        shown = end + 240;
        found.push(`- ${unit} ${section + 1}${head ? ` (${head})` : ''}: …${squeezed(words.text.slice(Math.max(0, start - 160), shown)).trim()}…`);
      }
    }
    if (!found.length) return `“${query}” is not found anywhere in it.`;
    return `“${query}” is found in ${more ? `more than ${FOUND_MOST} places. The first ${FOUND_MOST}` : found.length === 1 ? 'one place' : `${found.length} places`}:\n${found.join('\n')}`;
  },
  async place(mine) {
    const count = mine.parts.length;
    const unit = unitOf(mine);
    const { section, part } = placeNow();
    const { text, names } = await wordsOf(mine, section);
    if (book !== mine) return GONE;
    if (mine.pdf) return `The reader is on page ${section + 1} of ${count}.${text.trim() ? ` The words of that page:\n\n${text.slice(0, READ_MOST).trim()}` : ' It has no words in it.'}`;
    // The words on the screen, as the page has them; if it cannot say, about a screen of them from where the reading line is.
    const seen = onScreen(section) ?? [Math.floor(part * text.length), Math.min(text.length, Math.floor(part * text.length) + 3000)];
    const start = Math.max(0, Math.min(text.length, seen[0]));
    const end = Math.max(start, Math.min(text.length, seen[1], start + READ_MOST));
    const head = headOf(mine, section, start, names);
    const far = text.length ? Math.round((start / text.length) * 100) : 0;
    const where = `The reader is in ${unit} ${section + 1} of ${count}${head ? ` (${head})` : ''}, ${far}% of the way through it.`;
    return text.slice(start, end).trim() ? `${where} The words on their screen now, which are letters ${start} to ${end} of the ${unit}:\n\n${text.slice(start, end).trim()}` : `${where} There are no words on their screen.`;
  },
  async highlights(mine) {
    const unit = unitOf(mine);
    const all = [...mine.lights].sort((a, b) => a.section - b.section || a.start - b.start);
    if (!all.length) return 'The reader has highlighted nothing in it, and written no notes.';
    const lines = [];
    for (const light of all.slice(0, LIGHTS_MOST)) {
      const words = mine.pdf ? null : await wordsOf(mine, light.section).catch(() => null);
      if (book !== mine) return GONE;
      const head = words ? headOf(mine, light.section, light.start, words.names) : '';
      const said = light.text.length > LIGHT_MOST ? light.text.slice(0, LIGHT_MOST) + '…' : light.text;
      lines.push(`- ${unit} ${light.section + 1}${head ? ` (${head})` : ''}: “${said.replace(/\s+/g, ' ').trim()}”${light.note ? `\n  Their note beside it: ${light.note.replace(/\s+/g, ' ').trim()}` : ''}`);
    }
    if (all.length > LIGHTS_MOST) lines.push(`(and ${all.length - LIGHTS_MOST} more)`);
    const noted = all.filter((light) => light.note).length;
    return `The reader has highlighted ${all.length === 1 ? 'one passage' : `${all.length} passages`}${noted ? `, and written a note beside ${noted === 1 ? 'one' : noted} of them` : ''}. In the order they come:\n${lines.join('\n')}`;
  },
};

/** What a look is called, for the reader: as it is done, and once it is done. Nothing, if it looks at nothing that is there. */
async function lookName(mine, name, input) {
  if (name === 'contents') return ['Looking at the contents', 'Looked at the contents'];
  if (name === 'place') return ['Looking at your page', 'Looked at your page'];
  if (name === 'highlights') return ['Looking at your highlights', 'Looked at your highlights'];
  if (name === 'search') {
    const asked = String(input.query ?? '').replace(/\s+/g, ' ').trim();
    if (!asked) return null;
    const short = asked.length > 40 ? asked.slice(0, 39).trimEnd() + '…' : asked;
    return [`Searching for “${short}”`, `Searched for “${short}”`];
  }
  if (name !== 'read') return null;
  const index = Math.round(Number(input.section)) - 1;
  if (!(index >= 0 && index < mine.parts.length)) return null;
  if (mine.pdf) return [`Reading page ${index + 1}`, `Read page ${index + 1}`];
  const words = await wordsOf(mine, index).catch(() => null);
  const head = words ? headOf(mine, index, Math.max(0, Math.round(Number(input.from) || 0)), words.names) : '';
  const where = head || (mine.parts.length === 1 ? 'it' : `section ${index + 1}`);
  return [`Reading ${where}`, `Read ${where}`];
}

window.api.chats.onLook(async (key, id, name, input) => {
  const mine = book;
  let found = GONE;
  let label = '';
  try {
    // (Only the question now being answered may look, and only at what it was asked about.)
    if (talk && id === talk.asking && mine && mine.item === talk.item) {
      const answer = talk.answer;
      const called = lookers[name] ? await lookName(mine, name, input ?? {}) : null;
      if (called && talk?.answer === answer) {
        // What is being looked at shows while it is: under it, once the answer comes, what was.
        label = called[1];
        answer.looking.replaceChildren(tick(), el('span', '', called[0]));
        answer.looking.hidden = false;
        toEnd(true);
      }
      found = (await lookers[name]?.(mine, input ?? {})) ?? 'There is no such tool.';
      if (label && talk?.answer === answer && answer.looked.at(-1) !== label) answer.looked.push(label);
    }
  } catch (error) {
    found = `That could not be looked up (${error.message}).`;
  }
  window.api.chats.looked(key, found, label);
});

// What comes of a question: first that it is kept (and, of a new chat, what it is called),
// then the answer piece by piece, then how it ended.
window.api.chats.onPart((id, part) => {
  if (!talk || id !== talk.asking) return;
  const { answer } = talk;
  if (part.chat) {
    talk.chat = part.chat.id;
    talk.title = part.chat.title;
    return drawChat();
  }
  if (part.delta) {
    // Its words have begun: what was looked at for them is said plainly over them, and no longer as something going on.
    if (!answer.text && answer.looked.length) answer.looking.replaceChildren(lookedLine(answer.looked));
    else if (!answer.text) answer.looking.hidden = true;
    answer.text += part.delta;
    return drawComing(answer);
  }
  if (part.looking) {
    // The model has gone to look at the book: what it had begun to say gives way to what it is looking at.
    answer.text = '';
    answer.shows = null;
    answer.words.replaceChildren();
    if (answer.looking.hidden || !answer.looking.querySelector('.tick')) answer.looking.replaceChildren(tick(), el('span', '', 'Looking at the book'));
    answer.looking.hidden = false;
    return toEnd(true);
  }
  talk.asking = null;
  talk.answer = null;
  // The answer as it was kept takes the place of the one that was coming; if nothing came, it goes.
  const kept = part.answer ? saying(part.answer) : null;
  if (kept) answer.node.replaceWith(kept);
  else answer.node.remove();
  if (part.stopped && !kept) $('chat-thread').append(...ended('Stopped', false));
  if (part.error) $('chat-thread').append(...ended(part.error, true));
  drawChat();
  toEnd(true);
});

askTool.addEventListener('click', () => (talk ? closeChat() : openChat()));
$('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  askChat();
});
$('chat-field').addEventListener('input', fitField);
$('chat-field').addEventListener('keydown', (e) => {
  // Return asks; Shift-Return starts a new line.
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  if (!talk?.asking) askChat();
});
document.querySelector('[data-chat="close"]').addEventListener('click', closeChat);
document.querySelector('[data-chat="new"]').addEventListener('click', newChat);
document.querySelector('[data-chat="unquote"]').addEventListener('click', () => (setQuote(''), $('chat-field').focus()));
// The chats about this item, the one last added to first; choosing one shows it.
document.querySelector('[data-chat="list"]').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  const mine = talk;
  const kept = await window.api.chats.list(mine.item.file);
  if (talk !== mine) return;
  const chats = kept.length ? kept.map((chat) => ({ name: chat.title, on: chat.id === mine.chat, run: () => (mine.asking && window.api.chats.stop(mine.asking), (mine.asking = null), showChat(chat.id)) })) : ['No chats yet'];
  // Under them, what can be done with the chat that is shown: call it something else, or take it away (asked twice, since it cannot be put back).
  const shown = kept.find((chat) => chat.id === mine.chat);
  const sure = () => openMenu(['Delete this chat?', { name: 'Delete', icon: 'bin', danger: true, run: () => dropChat(shown.id) }, { name: 'Keep it', run: () => {} }], button, true);
  openMenu(shown ? [...chats, null, { name: 'Rename', icon: 'pen', run: renameChat }, { name: 'Delete', icon: 'bin', danger: true, run: () => setTimeout(sure) }] : chats, button, true);
});

/** The chat's name is written over, where it stands: Return (or leaving it) keeps the new name, Escape the old. */
function renameChat() {
  const mine = talk;
  const name = $('chat-title');
  if (!mine?.chat || name.isContentEditable) return;
  name.contentEditable = 'plaintext-only';
  name.focus();
  getSelection().selectAllChildren(name);
  const done = (keep) => {
    name.removeEventListener('keydown', key);
    name.removeEventListener('blur', left);
    name.contentEditable = 'false';
    getSelection().removeAllRanges();
    const called = name.textContent.replace(/\s+/g, ' ').trim();
    if (keep && called && called !== mine.title && talk === mine) {
      mine.title = called;
      window.api.chats.rename(mine.chat, called);
    }
    if (talk === mine) drawChat();
  };
  const key = (e) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation(); // (Escape here does not also put the chat away)
    done(e.key === 'Enter');
  };
  const left = () => done(true);
  name.addEventListener('keydown', key);
  name.addEventListener('blur', left);
}

/** Takes a chat away for good: the one about this item that was last added to takes its place, or a new one. */
async function dropChat(id) {
  const mine = talk;
  await window.api.chats.remove(id);
  if (talk !== mine || mine.chat !== id) return;
  if (mine.asking) window.api.chats.stop(mine.asking);
  Object.assign(mine, { chat: null, title: '', asking: null, answer: null });
  const [last] = await window.api.chats.list(mine.item.file);
  if (talk !== mine || mine.chat) return;
  if (last) return showChat(last.id);
  emptyThread();
  drawChat();
}

let helper = null; // how things stand with the intelligence: signed in with ChatGPT or not, which way, and as whom
let proven = false; // whether ChatGPT's sign-in has been tried since it was made, by asking for its models
window.api.assistant.status().then((now) => {
  helper = now;
  if (tab.settings && !open) settled?.();
});
let settled = null; // brings the page's controls into line with what is chosen, while it is the page shown

// ---------- the ways to a model ----------
// Beside ChatGPT there is Claude, through Claude Code on this Mac, and any model added by its
// address (connections.js). `linked` is what is connected and the model in use, as last told:
// { providers, presets, model }. What is already known is fetched as the app starts (nothing
// is run or asked for it), so Settings has its rows the moment it is opened.
let linked = null;
window.api.connections.view(true).then((now) => {
  linked ??= now;
  if (tab.settings && !open) settled?.();
  drawChatModel();
});

/** Takes what is now connected, and brings Settings and the chat into line with it. */
function relinked(now) {
  linked = now;
  mindsChanged();
  drawChatModel();
  return now;
}

/** The connections that are switched on and have models to offer. */
const offering = () => (linked?.providers ?? []).filter((p) => p.enabled && p.models.length);

/** The models to choose from, in a menu hung from a button: each connection's under its
    name and set in from it, the one in use marked. The one chosen is the model in use from then on, everywhere. */
function pickModel(at, frame) {
  if (menu?.owner === at) return closeMenu();
  const entries = [];
  let heading = null;
  for (const p of offering()) {
    if (p.name !== heading) entries.push((heading = p.name)); // (models added from the same place stand under one heading)
    for (const m of p.models) entries.push({ name: m.name, indent: 1, on: linked.model?.provider === p.id && linked.model.id === m.id, run: () => window.api.connections.model(p.id, m.id).then(relinked) });
  }
  openMenu(entries, at, true, frame);
}

/** In the chat's field, in a row of its own under what is typed: the model in use, which pressed lists
    the others. With one model, or none, there is nothing to say or choose, and it is not shown;
    nor is it before what is connected has been asked for in full (ChatGPT's models are not
    known until then, and the model named could be the wrong one). */
function drawChatModel() {
  const button = $('chat-model');
  button.hidden = !linked?.model || linked.quick || offering().reduce((sum, p) => sum + p.models.length, 0) < 2;
  button.firstElementChild.textContent = linked?.model?.name ?? '';
}
$('chat-model').addEventListener('click', () => pickModel($('chat-model'), $('chat-form')));
/** Asks again what is connected; with `look`, this Mac is looked over for Claude Code first. */
const relink = (look) => window.api.connections[look ? 'look' : 'view']().then(relinked);

let welcomeSync = null; // brings the welcome's connections into line with what is connected, while it shows them
/** What is connected has changed, or may have: Settings and the welcome are brought into line. */
function mindsChanged() {
  if (tab.settings && !open) settled?.();
  welcomeSync?.();
}
/** What a sign-in to ChatGPT came to. */
function mindHeard(now) {
  if (now.why) window.api.library.notify(now.why);
  helper = now.why || now.none ? { ...helper, waiting: false } : now;
  proven = false;
  mindsChanged();
  relink(); // (what is connected, and so the model in use, may have changed with it)
}
/** Begins a sign-in to ChatGPT, one way or the other. */
const mindSignIn = (way) => () => {
  helper = { ...helper, waiting: true };
  mindsChanged();
  window.api.assistant.signIn(way).then(mindHeard);
};
/** Gives a sign-in up: shown at once; the sign-in itself is told to stop behind it. */
function mindCancel() {
  helper = { ...helper, waiting: false };
  window.api.assistant.cancel();
  mindsChanged();
}
/** Where Claude Code stands, in a word or two; nothing when it is held and well. */
const mindState = (p) => (p.api || p.id === 'chatgpt' ? '' : p.installed === undefined ? (p.connected ? '' : 'Checking…') : !p.installed ? 'Not installed' : !p.signedIn ? 'Not signed in' : p.connected ? '' : 'Ready');
/** What a connection is, in a line. */
const mindLine = (p) =>
  p.id === 'chatgpt'
    ? helper?.waiting
      ? 'Finish signing in in your browser.'
      : helper?.signedIn
        ? helper.email
        : 'Sign in to ask about what you read.'
    : p.api
      ? `${p.models[0]?.name || p.model}, ${p.local ? 'on this Mac' : p.hasKey ? 'with your API key' : `at ${p.host}`}.`
      : `${p.name} subscription`;

/** A button as Settings has them: a pill (or, as `fill`, the one that goes ahead). */
function pill(name, run, className = 'set-button') {
  const made = el('button', className, name);
  made.type = 'button';
  made.addEventListener('click', run);
  return made;
}

/** A dialog that connects a model: its title, a line under it, a body to fill and a foot for
    its buttons. Closing it, however that is done, calls `shut`. */
function mindDialog(name, line, shut) {
  const form = el('form', 'modal mind');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'mind-title');
  const title = el('h2', 'modal-title', name);
  title.id = 'mind-title';
  const close = el('button', 'tool modal-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.append(el('span', 'icon'));
  close.addEventListener('click', closeDialog);
  const head = el('div', 'modal-head');
  head.append(title, close);
  const body = el('div', 'mind-body');
  const foot = el('div', 'mind-foot');
  form.append(head, el('p', 'modal-line', line), body, foot);
  form.addEventListener('submit', (e) => e.preventDefault());
  openDialog(form, true, shut);
  return { body, foot, mine: dialog };
}

/** One step of connecting: a mark (a ring; the asterisk, ticking, while it is under way; a
    tick once it is done), what it is, where it stands, and what can be done about it. */
function step(state, name, said, ...actions) {
  const made = el('div', 'mind-step ' + state);
  const words = el('div', 'step-words');
  words.append(el('div', 'step-name', name), el('div', 'step-said', said));
  made.append(state === 'busy' ? tick() : el('span', 'step-mark'), words, ...actions.filter(Boolean));
  return made;
}

/** Connects Claude, in a dialog: looks for Claude Code on this Mac, signs in if it is not
    signed in (or if `again` asks for it, after a sign-in that turned out to have run out),
    then sends one short message. A reply makes it a connection. Closing the dialog calls off
    whichever wait is under way. */
async function connectClaude(again = false) {
  const run = { key: `connect-${Date.now()}`, phase: 'looking' };
  const { body, foot, mine } = mindDialog('Connect Claude', 'Use your own Claude subscription, through Claude Code.', () => window.api.connections.cancel(run.key));
  const live = () => dialog === mine;
  const draw = (phase = run.phase, more) => {
    Object.assign(run, { phase }, more);
    const tool =
      phase === 'looking'
        ? step('busy', 'Claude Code', 'Looking for it on this Mac…')
        : run.installed
          ? step('done', 'Claude Code', run.version ? `Version ${run.version}` : 'Installed')
          : step('todo', 'Claude Code', 'Not found on this Mac.', pill('Get Claude Code', () => window.api.connections.page()));
    const account =
      phase === 'signin'
        ? step('busy', 'Account', 'Finish signing in on the page that opened in your browser.')
        : phase === 'failed-signin'
          ? step('failed', 'Account', run.error, pill('Try again', () => connectClaude(true)))
          : run.signedIn
            ? step('done', 'Account', 'Signed in.', phase === 'failed-check' && pill('Sign in again', () => connectClaude(true)))
            : step('todo', 'Account', 'Sign in with your Claude account.');
    const connection =
      phase === 'checking'
        ? step('busy', 'Connection', 'Waiting for a reply…')
        : phase === 'failed-check'
          ? step('failed', 'Connection', run.error, pill('Try again', () => connectClaude()))
          : phase === 'done'
            ? step('done', 'Connection', `Claude replied in ${(run.ms / 1000).toFixed(1)} s.`)
            : step('todo', 'Connection', 'One short message, to check it answers.');
    body.replaceChildren(tool, account, connection);
    foot.replaceChildren(phase === 'done' ? pill('Done', closeDialog, 'fill') : pill('Cancel', closeDialog));
  };
  draw();

  const found = (await relink(true)).providers.find((p) => p.id === 'claude');
  if (!live()) return;
  Object.assign(run, { installed: found.installed, version: found.version, signedIn: found.signedIn && !again });
  if (!found.installed) return draw('install');
  if (!run.signedIn) {
    draw('signin');
    const signed = await window.api.connections.signIn(run.key);
    if (!live()) return;
    if (!signed.ok) return draw('failed-signin', { error: signed.error });
    run.signedIn = true;
  }
  draw('checking');
  const reply = await window.api.connections.connect(run.key);
  if (!live()) return;
  draw(reply.ok ? 'done' : 'failed-check', { ms: reply.ms, error: reply.error });
  relink(true); // (looked over again: it may have been signed in to just now)
}

const ON_THIS_MAC = /^(https?:\/\/)?(localhost|127\.|0\.0\.0\.0|\[::1\])/i;

/** Adds a model by its address, in a dialog: an address (typed, or one of the ready-made
    ones), an API key if the address wants one, and the model's name, with the models the
    address lists offered under the field as it is typed. Connect sends one short message; a
    reply adds the model. With `held`, a model already added is changed instead: its key
    stays kept unless another is typed. */
function addModel(held = null) {
  const run = { key: `add-${Date.now()}`, id: held?.id, phase: 'form', models: [], listedFor: null, picked: -1 };
  const { body, foot, mine } = mindDialog(held ? `Edit ${held.name}` : 'Add a model', 'With an API key, or running on this Mac.', () => {
    window.api.connections.cancel(run.key);
    window.api.connections.cancel(run.key + '-list');
  });
  const live = () => dialog === mine;

  /** A field of the form: its name, then a box to type in. */
  const field = (name, placeholder, type = 'text') => {
    const made = el('label', 'field');
    const input = el('input', 'add-field');
    input.type = type;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.placeholder = placeholder;
    made.append(el('span', 'field-name', name), input);
    return { made, input };
  };
  const presets = el('div', 'chips');
  const address = field('Address', 'https://example.com/v1');
  const key = field('API key', '', 'password');
  const model = field('Model', 'Its name');
  const list = el('div', 'mind-list');
  const check = el('div', 'mind-check');
  address.input.value = held?.url || '';
  model.input.value = held?.model || '';
  body.append(presets, address.made, key.made, model.made, list, check);

  const go = pill('Connect', () => connect(), 'fill');
  const draft = () => ({ id: run.id, url: address.input.value.trim(), key: key.input.value.trim(), model: model.input.value.trim() });
  /** The key already kept counts for as long as the address is the one it was given for. */
  const keyKept = () => Boolean(held?.hasKey) && draft().url.replace(/\/+$/, '') === held.url;

  let shown = [];
  const draw = () => {
    const { url, model: typed } = draft();
    key.input.placeholder = keyKept() ? 'Kept in the Keychain' : ON_THIS_MAC.test(url) ? 'Not needed on this Mac' : '';
    const low = typed.toLowerCase();
    const exact = run.models.some((m) => m.id.toLowerCase() === low);
    shown = run.phase === 'done' || exact ? [] : run.models.filter((m) => !low || m.id.toLowerCase().includes(low) || m.name.toLowerCase().includes(low));
    run.picked = Math.max(-1, Math.min(run.picked, shown.length - 1));
    list.replaceChildren(
      ...shown.map((m, k) => {
        const item = el('button', 'menu-item' + (k === run.picked ? ' picked' : ''), m.id);
        item.type = 'button';
        item.tabIndex = -1;
        item.addEventListener('click', () => pick(m));
        return item;
      })
    );
    list.hidden = !shown.length;
    list.querySelector('.picked')?.scrollIntoView({ block: 'nearest' });

    const { phase } = run;
    check.replaceChildren(
      phase === 'checking'
        ? step('busy', 'Connection', 'Waiting for a reply…')
        : phase === 'failed'
          ? step('failed', 'Connection', run.error)
          : phase === 'done'
            ? step('done', 'Connection', `${run.asked} replied in ${(run.ms / 1000).toFixed(1)} s.`)
            : step('todo', 'Connection', 'One short message, to check it answers.')
    );
    go.disabled = phase === 'checking' || !url || !typed; // nothing to connect without an address and a model
    foot.replaceChildren(...(phase === 'done' ? [pill('Done', closeDialog, 'fill')] : [pill('Cancel', closeDialog), go]));
  };
  const pick = (m) => {
    model.input.value = m.id;
    run.picked = -1;
    edited();
    model.input.focus();
  };
  /** Anything typed after a check puts the check back to be done. */
  const edited = () => {
    if (run.phase !== 'checking') run.phase = 'form';
    draw();
  };

  /** Asks the address for its models, once for each address and key. Quietly: an address
      that will not say only leaves the model to be typed in full. */
  const listModels = async () => {
    const { url, key: typedKey } = draft();
    const asked = `${url}\n${typedKey}`;
    if (!url || run.listedFor === asked) return;
    run.listedFor = asked;
    window.api.connections.cancel(run.key + '-list');
    const reply = await window.api.connections.models(run.key + '-list', draft());
    if (!live() || run.listedFor !== asked || reply.cancelled) return;
    run.models = reply.ok ? reply.models : [];
    draw();
  };

  const connect = async () => {
    if (go.disabled || run.phase === 'done') return;
    const sent = draft();
    Object.assign(run, { phase: 'checking', asked: sent.model, picked: -1 });
    draw();
    const reply = await window.api.connections.save(run.key, sent);
    if (!live() || reply.cancelled) return;
    Object.assign(run, { phase: reply.ok ? 'done' : 'failed', ms: reply.ms, error: reply.error });
    draw();
    if (reply.ok) relink();
  };

  presets.append(
    ...(linked?.presets ?? []).map((preset) =>
      pill(preset.name, () => {
        if (address.input.value.trim() !== preset.url) model.input.value = ''; // another place, other models
        address.input.value = preset.url;
        run.models = [];
        run.listedFor = null;
        edited();
        (ON_THIS_MAC.test(preset.url) || keyKept() ? model : key).input.focus();
      }, 'chip')
    )
  );
  list.addEventListener('mousedown', (e) => e.preventDefault()); // a click on a model leaves the field its caret
  for (const { input } of [address, key, model]) {
    input.addEventListener('input', () => {
      if (input !== model.input) run.models = []; // they were another address's, or another key's
      run.picked = -1;
      edited();
    });
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (input === model.input && run.picked >= 0) pick(shown[run.picked]);
        else connect();
      } else if (input === model.input && shown.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        run.picked = Math.max(-1, Math.min(run.picked + (e.key === 'ArrowDown' ? 1 : -1), shown.length - 1));
        draw();
      }
    });
  }
  model.input.addEventListener('focus', listModels);
  draw();
  (held ? model : address).input.focus();
}
window.api.settings.load().then((told) => {
  about = told;
  if (tab.settings && !open) drawShelf();
});

const LOOKS = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];
// (A passage long enough to run past the window at both ends, at every size and width: the
// window opens part way down it.)
const SAMPLE_LINES = 'A book is not finished when its last page is turned. What it said goes on working, and the best of it comes back months later, in the middle of something else. Some books are read in an afternoon and gone by evening. Others stay on the desk for a month, opened a few pages at a time, and are still being argued with a year later. The second kind is why a library is worth keeping: a place where what you have read stays within reach, your own marks in its margins, ready to be opened again at the page where you left it. A line marked years ago can be the one you need today, and it is easier to find when you know which shelf it is on. So keep the slow books near, and the notes you made in them nearer. Reading is mostly returning: to a chapter that did not open the first time, to a sentence you half remember, to a question a book asked and you have only now begun to answer. A library kept this way is less a record of what you have read than a place to go on reading it. Some pages want an hour and a pencil; others only a glance, to be sure they are still there. Either way the book is open again, which is the point of having kept it. The marks you left are a second text, written slowly, in your own hand.';

function settings() {
  const syncs = []; // each brings one control into line with what is chosen
  const sync = () => syncs.forEach((run) => run());
  /** A row: its name (and, after it, what is chosen, where the control does not say), a line
      more about it, and its control. */
  const row = (name, control, { more, value, number } = {}) => {
    const made = el('div', 'set-row');
    const title = el('div', 'set-name', name);
    if (value) {
      const shown = el('span', number ? 'set-value set-number' : 'set-value');
      title.append(shown);
      syncs.push(() => (shown.textContent = value()));
    }
    made.append(title);
    if (more) {
      const said = el('div', 'set-more', typeof more === 'function' ? '' : more);
      if (typeof more === 'function') syncs.push(() => (said.textContent = more())); // (what it says can change)
      made.append(said);
    }
    made.append(control);
    return made;
  };
  /** A strip of choices, the one in force filled. */
  const strip = (choices, now, pick, dress) => {
    const made = el('div', 'seg');
    for (const choice of choices) {
      const button = el('button', '', choice[1]);
      button.type = 'button';
      dress?.(button, choice);
      button.addEventListener('click', () => {
        pick(choice[0]);
        sync();
      });
      syncs.push(() => button.setAttribute('aria-pressed', String(now() === choice[0])));
      made.append(button);
    }
    return made;
  };
  /** One of the text's settings, as a strip. */
  const text = (key, choices) => strip(choices, () => setting[key], (id) => ((setting[key] = id), setText()));
  /** A part of the page: its name, a line about it, something to show, and its rows, which
      stand side by side where the page is wide enough for two. */
  const part = (name, lead, shown, ...rows) => {
    const made = el('section', 'set');
    const grid = el('div', 'set-rows');
    grid.append(...rows);
    made.append(el('h2', 'set-head', name));
    if (lead) made.append(el('p', 'set-lead', lead));
    if (shown) made.append(shown);
    made.append(grid);
    return made;
  };

  const look = strip(
    LOOKS,
    () => about?.appearance ?? 'system',
    (id) => {
      if (about) about.appearance = id;
      window.api.settings.appearance(id);
    },
    // An icon each (the Mac's own, light, dark), with its name as its tip.
    (button, [id, name]) => {
      button.dataset.look = id;
      button.dataset.tip = name;
      button.setAttribute('aria-label', name);
      button.replaceChildren(el('span', 'icon'));
    },
  );
  const pane = el('button', 'switch');
  pane.id = 'glass-switch';
  pane.type = 'button';
  pane.setAttribute('role', 'switch');
  pane.setAttribute('aria-label', 'Transparent window');
  pane.addEventListener('click', () => {
    glaze(!glazed);
    sync();
  });
  syncs.push(() => pane.setAttribute('aria-checked', String(glazed)));
  const reveal = el('button', 'set-button', 'Show in Finder');
  reveal.type = 'button';
  reveal.addEventListener('click', () => window.api.settings.reveal());
  // Moving the library: you choose a folder, and the whole of it goes there.
  const mover = el('button', 'set-button', 'Move…');
  mover.type = 'button';
  mover.addEventListener('click', async () => {
    if (SAMPLING) return void window.api.library.notify('There is no library to move while the stand-ins are showing.');
    save(true); // what is not yet written goes with it
    mover.disabled = reveal.disabled = true;
    mover.textContent = 'Moving…';
    mover.prepend(tick());
    const moved = await window.api.settings.move();
    mover.disabled = reveal.disabled = false;
    mover.textContent = 'Move…';
    if (moved.folder && about) about.folder = moved.folder;
    sync();
    if (moved.why) window.api.library.notify(moved.why);
  });
  /** A round button that holds only a mark, with its name in a tip. */
  const markButton = (name, icon, run) => {
    const made = pill('', run, 'set-button round');
    made.dataset.tip = name;
    made.setAttribute('aria-label', name);
    const mark = el('span', 'menu-icon');
    mark.dataset.icon = icon;
    made.append(mark);
    return made;
  };
  // The day's goal: what it is, and beside that the button that opens its dialog.
  const aims = el('span', 'set-value');
  syncs.push(() => (aims.textContent = span(goal * 60)));
  const aim = el('div', 'set-buttons');
  aim.append(aims, markButton('Change goal', 'pen-line', openGoal));
  const places = el('div', 'set-buttons');
  places.append(reveal, mover);
  // The voice that reads aloud: which, from a menu, and a button to hear it. All of them come
  // in one download, which is asked for in the menu; how far it has got is said beside it.
  const voices = el('button', 'set-button select voice-pick');
  voices.type = 'button';
  const voiceName = el('span');
  const voiceArrow = el('span', 'menu-icon');
  voiceArrow.dataset.icon = 'down';
  voices.append(voiceName, voiceArrow);
  const hears = hearButton({ get text() { return `Hello, I’m ${voiceNow().name}. Shall we read something?`; } });
  hears.className = 'set-button round hear';
  hears.dataset.tip = 'Hear it';
  voices.addEventListener('click', () => {
    if (menu?.owner === voices) return closeMenu();
    const wanted = voiced.state === 'none' || voiced.state === 'failed';
    openMenu([
      ...(wanted ? [{ name: 'Download voices', icon: 'download', page: `${voiced.size} MB`, run: () => window.api.voice.get() }, null] : []),
      ...['American', 'British'].flatMap((from) => [from, ...VOICES.filter((one) => one.from === from).map((one) => ({
        name: one.name,
        on: one === voiceNow(),
        indent: 1,
        run: () => {
          localStorage.setItem('voice', one.id);
          sync();
          if (voiced.state === 'ready') stopUttering(), hears.click(); // (chosen by ear)
        },
      }))]),
    ], voices);
  });
  const voiceComing = el('span', 'set-value voice-coming');
  syncs.push(() => {
    voiceName.textContent = voiceNow().name;
    hears.hidden = voiced.state !== 'ready';
    voiceComing.textContent = voiced.state === 'fetching' ? `Downloading ${Math.floor((voiced.part ?? 0) * 100)}%` : voiced.state === 'failed' ? 'Couldn’t download' : '';
    voiceComing.hidden = !voiceComing.textContent;
  });
  const voicing = el('div', 'set-buttons');
  voicing.append(voiceComing, hears, voices);

  // Intelligence: the ways to a model, and the model that answers (assistant.js for ChatGPT,
  // connections.js for the rest and for the choice). As in Storm: a connection not yet held
  // has a Connect button; a held one a switch, to use it or rest it, and a menu to connect it
  // again or let it go. Under them the default model, and how much it thinks.
  const refresh = mindsChanged;
  const heard = mindHeard;
  const begin = mindSignIn;
  const leave = () => window.api.assistant.signOut().then((now) => {
    heard(now);
    if (now.confirmed === false) window.api.library.notify('You are signed out here. ChatGPT did not confirm it, so to be sure, disconnect Inquisitive in ChatGPT’s settings, under Security and login.');
  });
  const drop = (id) => () => window.api.connections.disconnect(id).then(relinked);

  const stateOf = mindState;
  const said = mindLine;
  /** What the menu of a held connection offers. */
  const more = (p) =>
    p.id === 'chatgpt'
      ? [...(helper?.way === 'codex' ? [] : [{ name: 'Manage usage', icon: 'usage', run: () => window.api.assistant.usage() }]), { name: 'Sign out', icon: 'leave', danger: true, run: leave }]
      : [p.api ? { name: 'Edit', icon: 'pen', run: () => addModel(p) } : { name: 'Reconnect', icon: 'restart', run: () => connectClaude() }, { name: 'Disconnect', icon: 'leave', danger: true, run: drop(p.id) }];

  const connections = el('div', 'set-rows');
  let shape = null; // what the rows were last made from
  let switches = []; // each brings one row's switch into line with whether its connection is on
  syncs.push(() => {
    if (!linked) return;
    // (ChatGPT is as the sign-in says, which is known the moment it changes.)
    const all = linked.providers.map((p) => (p.id === 'chatgpt' ? { ...p, connected: Boolean(helper?.signedIn) } : p));
    // The rows are made afresh only when what they say changes: a switch that is pressed stays
    // the same switch, and slides.
    const now = JSON.stringify([all.map((p) => [p.id, p.connected, p.name, stateOf(p), said(p)]), Boolean(helper?.waiting), helper?.way]);
    if (now !== shape) {
      shape = now;
      switches = [];
      const plain = (name, line, ...controls) => {
        const made = el('div', 'set-row');
        const control = el('div', 'set-buttons');
        control.append(...controls.filter(Boolean));
        made.append(el('div', 'set-name', name), ...(line ? [el('div', 'set-more', line)] : []), control);
        return made;
      };
      connections.replaceChildren(
        ...all.map((p) => {
          if (p.id === 'chatgpt' && helper?.waiting) {
            return plain(p.name, said(p), pill('Cancel', mindCancel));
          }
          const state = stateOf(p) && el('span', 'set-state', stateOf(p));
          if (!p.connected) {
            const connect = pill('Connect', () => (p.id === 'chatgpt' ? openMenu([{ name: 'Continue with ChatGPT', run: begin('plan') }, { name: 'Sign in with Codex', run: begin('codex') }], connect) : connectClaude()));
            return plain(p.name, said(p), state, connect);
          }
          // Held: a switch to use it or rest it, and a menu to connect again or let it go.
          const toggle = el('button', 'switch');
          toggle.type = 'button';
          toggle.setAttribute('role', 'switch');
          toggle.setAttribute('aria-label', `Use ${p.name}`);
          toggle.addEventListener('click', () => {
            const on = toggle.getAttribute('aria-checked') !== 'true';
            toggle.setAttribute('aria-checked', String(on)); // (at once; what follows from it comes with the answer)
            window.api.connections.enable(p.id, on).then(relinked);
          });
          switches.push(() => toggle.setAttribute('aria-checked', String(Boolean(linked.providers.find((other) => other.id === p.id)?.enabled))));
          const dots = el('button', 'set-button round');
          dots.type = 'button';
          dots.dataset.tip = 'More';
          dots.setAttribute('aria-label', `More for ${p.name}`);
          const mark = el('span', 'menu-icon');
          mark.dataset.icon = 'dots';
          dots.append(mark);
          dots.addEventListener('click', () => openMenu(more(p), dots));
          return plain(p.name, said(p), state, toggle, dots);
        }),
        plain('Another model', '', pill('Add', () => addModel())),
      );
    }
    switches.forEach((run) => run());
    // (Asking ChatGPT for its models is the proof that the sign-in still works: if it has
    // run out, the row goes back to Connect.)
    if (helper?.signedIn && !proven) {
      proven = true;
      window.api.assistant.models().then((had) => {
        if (!had.signedOut) return;
        helper = { ...helper, signedIn: false };
        refresh();
      });
    }
  });

  // The default model: one of those the switched-on connections offer, under each one's name.
  const choose = el('button', 'set-button select model-pick');
  choose.type = 'button';
  const chosen = el('span');
  const arrow = el('span', 'menu-icon');
  arrow.dataset.icon = 'down';
  choose.append(chosen, arrow);
  choose.addEventListener('click', () => pickModel(choose));
  syncs.push(() => {
    chosen.textContent = linked?.model?.name ?? 'No connection';
    choose.disabled = !offering().length; // nothing to choose from without a connection, or until its models are listed
  });
  // Reasoning: how hard the model in use thinks. A level it does not take cannot be chosen; a
  // model that takes none leaves the whole choice out of reach.
  const levels = () => linked?.levels ?? [];
  const reasoning = strip(
    [[null, 'Default'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']],
    () => (levels().length ? (levels().includes(linked.effort) ? linked.effort : null) : undefined),
    (level) => {
      linked = { ...linked, effort: level }; // (at once; kept behind it)
      window.api.connections.effort(level).then(relinked);
    },
    (button, [level]) => syncs.push(() => (button.disabled = !levels().length || (level !== null && !levels().includes(level)))),
  );
  reasoning.setAttribute('aria-label', 'Reasoning');

  const sub = (name) => el('h3', 'set-sub', name);
  const models = el('div', 'set-rows');
  models.append(
    row('Default model', choose),
    row('Reasoning', reasoning, { more: () => (levels().length || !linked?.model ? '' : 'Not available for this model.') }),
  );
  const minds = el('section', 'set');
  minds.append(el('h2', 'set-head', 'Intelligence'), sub('Connections'), connections, sub('Model'), models, sub('Prompts'), promptList());
  relink(true); // (this Mac is looked over for Claude Code each time the page is opened)

  // A few lines set as what you read is set, in the theme you read in.
  const sample = el('div', 'set-sample');
  sample.append(el('p', '', SAMPLE_LINES));
  syncs.push(() => {
    if (THEMES.some(([id]) => id === setting.theme)) sample.dataset.theme = setting.theme;
    else delete sample.dataset.theme; // none chosen: what the app is wearing
  });
  const worn = () => setting.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const dots = el('div', 'dots');
  for (const [id, name] of THEMES) {
    const dot = el('button', 'dot');
    dot.type = 'button';
    dot.dataset.theme = id;
    dot.dataset.tip = name;
    dot.setAttribute('aria-label', name);
    dot.addEventListener('click', () => {
      setting.theme = id;
      setText();
      sync();
    });
    syncs.push(() => dot.setAttribute('aria-pressed', String(worn() === id)));
    dots.append(dot);
  }
  const step = (by, label, className) => {
    const made = el('button', className, 'A');
    made.type = 'button';
    made.setAttribute('aria-label', label);
    made.addEventListener('click', () => {
      setting.size += by;
      setText();
      sync();
    });
    syncs.push(() => (made.disabled = setting.size + by < SIZE.least || setting.size + by > SIZE.most));
    return made;
  };
  const face = faceButton('set-button select', () => sync());
  syncs.push(face.show);
  const size = el('div', 'seg');
  size.append(step(-1, 'Smaller text', 'seg-small'), step(1, 'Larger text', 'seg-large'));

  // The page's foot: the app's name as its logo has it, asterisk and all, and the version
  // beside it.
  const foot = el('p', 'set-foot');
  const news = el('button', 'set-news', 'What\u2019s new');
  news.type = 'button';
  news.addEventListener('click', showNews);
  const tour = el('button', 'set-news', 'Welcome');
  tour.type = 'button';
  tour.addEventListener('click', () => showWelcome());
  foot.append('inquisitive', el('span', 'star', '*'), el('span', 'version', about?.version ?? ''), news, tour);

  const page = el('div', 'settings');
  page.append(
    part(
      'Library',
      '',
      null,
      row('Appearance', look),
      ...(GLASS ? [row('Transparent window', pane)] : []),
      row('Location', places, { more: () => about?.folder ?? '' }),
    ),
    part(
      'Text',
      '',
      sample,
      row('Theme', dots, { value: () => THEMES.find(([id]) => id === worn())[1] }),
      row('Typeface', face),
      row('Size', size, { value: () => String(setting.size), number: true }),
      row('Spacing', text('spacing', SPACINGS)),
      row('Width', text('width', WIDTHS)),
    ),
    part(
      'Reading',
      '',
      null,
      row('Books', text('reading', READINGS)),
      row('Articles', text('readingArticles', READINGS)),
      row('Daily goal', aim),
      row('Voice', voicing),
    ),
    minds,
    foot,
  );
  sync();
  settled = sync;
  return page;
}

// (How much of the voice has come is shown as it comes.)
voiceWaits.add(() => tab.settings && !open && settled?.());

// With no theme chosen for reading, the one ringed is the app's own, which can change.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => tab.settings && settled?.());

for (const button of document.querySelectorAll('#rail [data-tab]')) {
  button.addEventListener('click', () => choose(button.dataset.tab));
}

// A newer version: asked after when the window opens and a few times a day while it stays
// open (the main process asks GitHub once a day at most). When there is one, a row over
// Settings says so. Pressed, it gets the newer version here in the app, saying how much has
// come; once it is all here the row reads "Restart to update", and pressed again it does.
/** What changed in each version, in a dialog: the newest first, each under its number and
    its day, as the notes the app carries have them (a part begins "## 0.2.4 - 2026-12-07"). */
async function showNews() {
  const notes = await window.api.update.notes().catch(() => '');
  const parts = notes.split(/^## /m).slice(1);
  if (!parts.length) return;
  const form = el('form', 'modal news');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'news-title');
  const title = el('h2', 'modal-title', 'What\u2019s new');
  title.id = 'news-title';
  const close = el('button', 'tool modal-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.append(el('span', 'icon'));
  close.addEventListener('click', closeDialog);
  const head = el('div', 'modal-head');
  head.append(title, close);
  const list = el('div', 'news-list');
  list.tabIndex = 0; // (so that the keys scroll it)
  for (const part of parts) {
    const [, version, year, month, date] = part.match(/^(\S+)(?: - (\d{4})-(\d\d)-(\d\d))?/) ?? [];
    const name = el('h3', 'news-version', version);
    if (year) name.append(el('span', 'news-day', new Date(year, month - 1, date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })));
    const words = el('div', 'news-words');
    words.append(DOMPurify.sanitize(marked.parse(part.slice(part.indexOf('\n') + 1)), WRITTEN));
    for (const link of words.querySelectorAll('a')) link.replaceWith(...link.childNodes); // (the notes link nowhere)
    const release = el('section', 'news-release');
    release.append(name, words);
    list.append(release);
  }
  form.append(head, list);
  form.addEventListener('submit', (e) => e.preventDefault());
  openDialog(form);
  list.focus();
}

// ---------- the welcome ----------
// Shown once, the first time the app opens on a library with nothing in it, and again from
// the foot of Settings: a few steps, each a line or two beside a picture of the thing it
// tells of. One step has no picture: in its place are the ways to a model, as Settings has
// them, so that one can be connected there and then. A step whose picture plays shows the
// thing being done, as the app does it: it plays through once, and a small button in the
// corner plays it again.
const WELCOME = [
  { title: 'Welcome to Inquisitive', words: 'A quiet place for the books, PDFs and articles you read.', picture: 'home' },
  { title: 'Add what you read', words: 'Bring in an EPUB or a PDF, or save an article from its web address.', picture: 'add' },
  { title: 'Connect a model', words: 'Use the subscription you already have. You can also do this later, in Settings → Intelligence.' },
  { title: 'Look things up as you read', words: 'Select a word or a line to understand it in the context of the text around it. You can also highlight it or write a note beside it.', picture: 'look', plays: true },
  { title: 'Ask about what you read', words: 'Open the chat beside the page. It can read the book, search it and go through your highlights.', picture: 'chat', plays: true },
];

/** The picture of a step: the light one or the dark one, as the app is. */
function welcomePicture(name, kind = 'webp') {
  const made = el('picture', 'welcome-picture');
  const dark = el('source');
  dark.media = '(prefers-color-scheme: dark)';
  dark.srcset = `welcome/${name}-dark.${kind}`;
  const light = el('img');
  light.src = `welcome/${name}-light.${kind}`;
  light.alt = '';
  made.append(dark, light);
  return made;
}

/** A step's picture that plays. It is made of pictures of the app itself, each taken as the
    thing was done there, with where its pieces lie (welcome/films.js): the words are
    selected across, the row of tools comes up, and what the model says comes a word at a
    time behind the asterisk, as it does in the app. The pictures hold all the words; what
    has not yet come is covered, in the colour it stands on. It plays once; when it has
    ended, the button that plays it again comes up. (Where motion is to be spared, it
    stands as it ends.) */
function welcomeFilm(name) {
  const film = WELCOME_FILMS[name];
  const made = el('div', 'welcome-film');
  const stage = el('div', 'welcome-stage');
  const piece = (file, box) => {
    const part = welcomePicture(`${name}-${file}`, 'png');
    part.className = 'welcome-piece';
    if (box) Object.assign(part.lastChild.style, { left: box[0] + 'px', top: box[1] + 'px', width: box[2] + 'px', height: box[3] + 'px' });
    part.lastChild.decode?.().catch(() => {}); // (ready before it is shown, so that it does not come a frame late)
    return part;
  };
  // What covers the words still to come: the rest of the line being written, and the lines under it.
  const rest = el('div', 'welcome-cover');
  const under = el('div', 'welcome-cover');
  const mark = el('div', 'welcome-mark');
  mark.append(tick());
  Object.assign(mark.style, { left: film.tick[0] + 'px', top: film.tick[1] + 'px', scale: film.tick[2] });
  stage.style.setProperty('--film-light', film.paper[0]);
  stage.style.setProperty('--film-dark', film.paper[1]);
  stage.style.setProperty('--film-mark-light', film.mark[0]);
  stage.style.setProperty('--film-mark-dark', film.mark[1]);
  const again = el('button', 'welcome-again');
  again.type = 'button';
  again.setAttribute('aria-label', 'Play again');
  again.append(el('span', 'icon'));
  const show = (...parts) => parts.forEach((part) => part.classList.add('in'));
  const hide = (...parts) => parts.forEach((part) => part.classList.remove('in'));
  const lay = (cover, left, top, right, bottom) => {
    Object.assign(cover.style, { left: left + 'px', top: top + 'px', width: Math.max(0, right - left) + 'px', height: bottom - top + 'px' });
    show(cover);
  };
  const acts = []; // what happens, and when: [milliseconds from the start, what]
  const at = (when, what) => acts.push([when, what]);
  const WORD = 34; // from one word to the next
  /** The words come, one at a time, from `from` on: `begins` is told as each line begins. Gives when the last has come. */
  const say = (from, begins) => {
    let n = 0;
    film.lines.forEach(([top, bottom, ends], line) =>
      ends.forEach((end, i) =>
        at(from + n++ * WORD, () => {
          if (!i) begins(line, bottom);
          lay(rest, end + 1, top, film.right + 3, bottom);
        })
      )
    );
    return from + n * WORD;
  };
  const base = piece(name === 'look' ? 'a' : '1');
  const parts = [];
  let ended; // how it stands when it has played
  if (name === 'look') {
    const chosen = piece('b', film.sel);
    chosen.classList.add('sweeps');
    const tools = piece('c', film.pick);
    const cards = Array.from({ length: film.lines.length + 1 }, (_, i) => piece('d' + i, film.card));
    parts.push(chosen, tools, ...cards);
    at(900, () => show(chosen));
    at(1350, () => show(tools));
    at(2350, () => (hide(tools), show(cards[0], mark)));
    const done = say(3150, (line) => (hide(mark, cards[line]), show(cards[line + 1])));
    at(done, () => hide(rest));
    at(done + 1200, () => show(again));
    ended = [chosen, cards.at(-1)];
  } else {
    const asked = piece('2');
    const said = piece('3', film.said);
    const buttons = piece('4', film.acts);
    parts.push(asked, said, buttons);
    at(1100, () => show(asked, mark));
    const done = say(1900, (line, bottom) => (hide(mark), show(said), lay(under, film.left - 2, bottom, film.right + 3, film.lines.at(-1)[1])));
    at(done, () => (hide(rest, under), show(buttons)));
    at(done + 1200, () => show(again));
    ended = [asked, said, buttons];
  }
  stage.append(base, ...parts, rest, under, mark);
  made.append(stage, again);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show(...ended);
    again.hidden = true;
    return made;
  }
  let coming = [];
  const play = (over) => {
    coming.forEach(clearTimeout);
    hide(...parts, rest, under, mark, again);
    if (over) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease' });
    coming = acts.map(([when, what]) => setTimeout(what, when));
  };
  again.addEventListener('click', () => play(true));
  play();
  return made;
}

/** The ways to a model, each with what it is and a button to connect it; one that is held
    says so. (Settings has the rest: resting one, letting it go, the model in use.) */
function welcomeMinds() {
  const list = el('div', 'welcome-minds set-rows');
  // A dialog that connects takes this one's place; when it closes, the welcome is back at this step.
  const aside = (opens) => () => {
    opens();
    const mine = dialog;
    if (!mine) return;
    const { shut } = mine;
    mine.shut = () => {
      shut?.();
      setTimeout(() => dialog || showWelcome(WELCOME.findIndex((step) => !step.picture)));
    };
  };
  const row = (name, line, ...controls) => {
    const made = el('div', 'set-row');
    const control = el('div', 'set-buttons');
    control.append(...controls.filter(Boolean));
    made.append(el('div', 'set-name', name), el('div', 'set-more', line), control);
    return made;
  };
  welcomeSync = () => {
    // (ChatGPT is as the sign-in says, which is known the moment it changes.)
    const all = (linked?.providers ?? []).map((p) => (p.id === 'chatgpt' ? { ...p, connected: Boolean(helper?.signedIn) } : p));
    list.replaceChildren(
      ...all.map((p) => {
        if (p.id === 'chatgpt' && helper?.waiting) return row(p.name, mindLine(p), pill('Cancel', mindCancel));
        if (p.connected) return row(p.name, mindLine(p), el('span', 'welcome-held', 'Connected'));
        const state = mindState(p) && el('span', 'set-state', mindState(p));
        return row(p.name, mindLine(p), state, pill('Connect', p.id === 'chatgpt' ? mindSignIn('plan') : aside(() => connectClaude())));
      }),
      row('Another model', 'With an API key, or running on this Mac.', pill('Add', aside(() => addModel()))),
    );
  };
  welcomeSync();
  relink(true); // (this Mac is looked over for Claude Code, as when Settings is opened)
  return list;
}

/** Opens the welcome, at its first step unless told another. */
function showWelcome(at = 0) {
  localStorage.setItem('welcomed', '1');
  const form = el('form', 'modal welcome');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-labelledby', 'welcome-title');
  const dots = el('div', 'welcome-dots');
  dots.setAttribute('aria-hidden', 'true');
  dots.append(...WELCOME.map(() => el('span')));
  const title = el('h2', 'modal-title');
  title.id = 'welcome-title';
  const words = el('p', 'welcome-words');
  const next = pill('', () => go(at + 1), 'fill');
  const back = pill('Back', () => go(at - 1));
  const foot = el('div', 'welcome-foot');
  foot.append(next, back);
  // Over the words, across from the dots: the way out without going through the steps.
  const skip = el('button', 'welcome-skip', 'Skip');
  skip.type = 'button';
  skip.addEventListener('click', () => closeDialog());
  const top = el('div', 'welcome-top');
  top.append(dots, skip);
  const said = el('div', 'welcome-said');
  said.append(top, title, words, foot);
  const side = el('div', 'welcome-side');
  form.append(said, side);
  const go = (to, still) => {
    if (to >= WELCOME.length) return closeDialog();
    at = to;
    const step = WELCOME[at];
    [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === at));
    title.textContent = step.title;
    words.textContent = step.words;
    next.textContent = at === WELCOME.length - 1 ? 'Done' : 'Next';
    back.hidden = !at;
    skip.hidden = at === WELCOME.length - 1; // (the last step's button is the way out)
    welcomeSync = null;
    side.classList.toggle('minds', !step.picture);
    side.replaceChildren(step.picture ? (step.plays ? welcomeFilm(step.picture) : welcomePicture(step.picture)) : welcomeMinds());
    if (!still && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const part of [title, words, side.firstChild]) part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease' });
    }
    if (document.activeElement?.hidden) form.focus(); // (Back or Skip has gone from under the hand that pressed it)
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  // The dialog itself is in hand as it opens, so that Return goes on; no button is ringed until Tab reaches one.
  form.tabIndex = -1;
  form.addEventListener('keydown', (e) => e.target === form && e.key === 'Enter' && (e.preventDefault(), go(at + 1)));
  openDialog(form, false, () => (welcomeSync = null));
  go(at, true);
  form.focus();
}

let updateTo = ''; // the newer version there is, if there is one
let updateStage = { state: 'idle' }; // how far getting it has come (preload.js: update.stage)
function drawUpdate() {
  const row = $('rail-update');
  const { state, part = 0 } = updateStage;
  const words = state === 'fetching' ? `Downloading ${Math.floor(part * 100)}%` : state === 'preparing' ? 'Preparing update' : state === 'ready' ? 'Restart to update' : `Update to ${updateTo}`;
  row.hidden = !updateTo && state === 'idle';
  row.dataset.state = state;
  row.setAttribute('aria-label', words);
  row.querySelector('.tab-name').textContent = words;
  if (wide) delete row.dataset.tip; // (slim, its name is its tip, as a tab's is)
  else row.dataset.tip = words;
  // Slim, the tip is where how much has come is read: it is shown while the pointer stays on
  // the row that was pressed, and says each step as it comes.
  if (!wide && row.matches(':hover') && (state !== 'idle' || tipFor === row)) {
    clearTimeout(tipWait);
    tipFor = row;
    showTip(row);
  }
}
async function offerUpdate() {
  const version = await window.api.update.newer().catch(() => '');
  if (version === updateTo) return;
  updateTo = version;
  drawUpdate();
}
$('rail-update').addEventListener('click', () => {
  if (updateStage.state === 'ready') window.api.update.restart();
  else if (updateStage.state === 'idle') window.api.update.get();
});
window.api.update.onStage((stage) => {
  updateStage = stage;
  drawUpdate();
});
window.api.update.stage().then((stage) => {
  updateStage = stage;
  drawUpdate();
});
$('rail-feedback').addEventListener('click', () => window.api.feedback());
offerUpdate();
setInterval(offerUpdate, 6 * 60 * 60 * 1000);

$('rail-fold').addEventListener('click', () => {
  shelvesFolded = !shelvesFolded;
  localStorage.setItem('shelves', shelvesFolded ? 'folded' : 'open');
  slideShelves(drawRail); // (the list, and which of the tab and a name in it is marked)
});

$('rail-toggle').addEventListener('click', () => {
  wide = !wide;
  localStorage.setItem('rail', wide ? 'wide' : 'slim');
  drawRail();
});

window.addEventListener('keydown', (e) => {
  if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    // The arrow keys walk through an open menu.
    e.preventDefault();
    const choices = [...menu.node.querySelectorAll('.menu-item')];
    const at = choices.indexOf(document.activeElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    choices[at < 0 ? (step > 0 ? 0 : choices.length - 1) : (at + step + choices.length) % choices.length].focus();
    return;
  }
  // Command-F finds on the sheet of highlights,
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && tab.lights && !open && !dialog && seaFind) {
    e.preventDefault();
    return seaFind.open();
  }
  // or in what is being read.
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && book && !dialog) {
    e.preventDefault();
    return openFind();
  }
  // Read in pages, the arrows, the space bar and Page Up and Down turn the page.
  if (book?.leaf && !menu && !dialog && !panel && !finder && !lister && !picker && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.isContentEditable && !e.target.matches?.('input, textarea')) {
    const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (by && !(e.key === ' ' && e.target.closest?.('button'))) { // (the space bar on a button presses the button)
      e.preventDefault();
      return turnPage(by);
    }
  }
  if (e.key !== 'Escape') return;
  if (noter) closeNote(); // Escape puts a note of the book's away,
  else if (picker) closePicker(); // or the row of colours,
  else if (menu) closeMenu(); // or closes a menu,
  else if (dialog) closeDialog(); // or a dialog,
  else if (panel) closePanel(); // or the text panel,
  else if (finder || find) endFind(); // or find: its panel, and what it marked on the page,
  else if (lister) closeLights(); // or the list of highlights,
  else if (aloud) closeAloud(); // or the voice reading aloud,
  else if (talk) closeChat(); // or the chat,
  else if (wall) {
    e.preventDefault();
    if (wall.selected) wall.select(null);
    else closeWall();
  } else if (open) showLibrary(); // or what is being read,
  else if (tab.lights && seaFind?.on()) seaFind.close(); // or the sheet's find,
  else if (tab.lights) leaveLights(); // or the sheet of highlights,
  else if (palette) (palette = null), gliding(drawShelf); // or puts the colours away
});

// A click anywhere else puts the colours away too.
document.addEventListener('click', (e) => {
  if (palette && !e.target.closest('.palette, .band-dot')) (palette = null), gliding(drawShelf);
});

// The library arrives from the main process; then the first page can be drawn.
(SAMPLING ? Promise.resolve(null) : window.api.library.load()).then(async (library) => {
  if (library?.unreadable) {
    // It is there but could not be read: nothing is shown, and (with nothing held as kept)
    // nothing is written over it.
    window.api.library.notify('Your library could not be read. Nothing in it has been changed. Quit Inquisitive and open it again.');
  } else if (library) {
    items = library.items;
    collections.push(...library.collections);
    spent = library.read ?? {};
    kept = JSON.stringify({ items, collections, read: spent });
    await readMarked().catch(() => {}); // Home shows one of what is highlighted
  }
  drawRail();
  drawShelf();
  drawCrumbs();
  // The first time, on a library with nothing in it, the app says what it is for: once the
  // opening has uncovered the window. (A test run goes without, as it goes without the opening.)
  if (library && !library.unreadable && !items.length && !localStorage.getItem('welcomed') && !new URLSearchParams(location.search).has('quiet')) {
    // (The opening is watched for leaving, not listened to: it may be on its way out already,
    // or give up without a word in a window that draws no frames.)
    const opening = document.getElementById('opening');
    if (!opening) showWelcome();
    else new MutationObserver((changes, watch) => opening.isConnected || (watch.disconnect(), setTimeout(showWelcome, 200))).observe(opening.parentNode, { childList: true });
  }
});
