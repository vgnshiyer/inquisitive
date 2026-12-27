const { contextBridge, ipcRenderer, webUtils } = require('electron');

// What the window may ask of the main process.
contextBridge.exposeInMainWorld('api', {
  /** Show or hide the window buttons (close, minimise, zoom). */
  windowButtons: (show) => ipcRenderer.send('window-buttons', Boolean(show)),
  /** Start or stop being told where the pointer is: 'top', 'foot' or 'none'. */
  watchPointer: (on) => ipcRenderer.send('watch-pointer', Boolean(on)),
  onPointer: (told) => ipcRenderer.on('pointer', (event, zone) => told(zone)),

  // The Settings page: what it shows of the app, and what it changes.
  settings: {
    /** The app's version, whether it is light or dark ('system', 'light' or 'dark'), and where the library is. */
    load: () => ipcRenderer.invoke('settings:load'),
    /** Make the app light or dark, or have it follow the Mac. */
    appearance: (look) => ipcRenderer.send('settings:appearance', String(look)),
    /** Show the library's folder in the Finder. */
    reveal: () => ipcRenderer.send('settings:reveal'),
    /** Move the library into a folder you are asked to choose: gives { folder } (where it now is), { why } (why it did not move) or { none } (nothing chosen). */
    move: (into) => ipcRenderer.invoke('settings:move', into),
  },

  // A newer version of the app: whether there is one, getting it, and its notes.
  update: {
    /** The newer version's number ('0.2.4'), or '' when this is the latest (or nobody could be asked). */
    newer: () => ipcRenderer.invoke('update:newer'),
    /** Get the newer version, here in the app; where that cannot be done, the page it is downloaded from opens in the browser. */
    get: () => ipcRenderer.send('update:get'),
    /** How far getting it has come: { state: 'idle' }, { state: 'fetching', version, part } (part from 0 to 1), { state: 'preparing', version } or { state: 'ready', version }. */
    stage: () => ipcRenderer.invoke('update:stage'),
    /** Hear of it as it comes along: (stage). */
    onStage: (hear) => ipcRenderer.on('update:stage', (event, stage) => hear(stage)),
    /** Quit, and open the newer version in this one's place (once it is 'ready'). */
    restart: () => ipcRenderer.send('update:restart'),
    /** What changed in each version up to this one, the newest first, as the app carries it (Markdown). */
    notes: () => ipcRenderer.invoke('update:notes'),
  },

  /** Open the page feedback is written on, in the browser. */
  feedback: () => ipcRenderer.send('feedback'),

  // The assistant (assistant.js): signing in with ChatGPT, and asking it things.
  assistant: {
    /** How things stand: { signedIn, way ('plan' or 'codex'), email, name, waiting }. */
    status: () => ipcRenderer.invoke('assistant:status'),
    /** Sign in, in the browser: with your ChatGPT plan ('plan'), or as Codex does ('codex'). Gives how things stand after, { why } if it did not happen, or { none } if it was given up. */
    signIn: (way) => ipcRenderer.invoke('assistant:sign-in', way),
    /** Give up a sign-in that is waiting on the browser. */
    cancel: () => ipcRenderer.send('assistant:cancel'),
    /** Sign out: gives how things stand after, with whether OpenAI confirmed it. */
    signOut: () => ipcRenderer.invoke('assistant:sign-out'),
    /** The models that can be asked: { models: [{ id, name }] }, or { why }. */
    models: () => ipcRenderer.invoke('assistant:models'),
    /** Ask: `request` is { model, instructions, messages: [{ role, text }], thread }. The answer comes to `onPart` under this id. */
    ask: (id, request) => ipcRenderer.send('assistant:ask', String(id), request),
    /** Stop an ask that is under way. */
    stop: (id) => ipcRenderer.send('assistant:stop', String(id)),
    /** Hear of answers as they come: (id, part), where part is { delta }, { done, text }, { error, code } or { stopped }. */
    onPart: (hear) => ipcRenderer.on('assistant:part', (event, id, part) => hear(id, part)),
    /** Open ChatGPT's own page for how much of your plan apps may use. */
    usage: () => ipcRenderer.send('assistant:usage'),
    /** (A test run only: where the browser would have been sent.) */
    pending: () => ipcRenderer.invoke('assistant:pending'),
  },

  // The connections (connections.js): the other ways to a model (Claude through Claude Code,
  // a model added by its address) and which model answers. Each gives back what Settings draws:
  // { providers: [{ id, name, connected, enabled, models, … }], presets, model: { provider, id, name }, effort, levels }.
  connections: {
    /** What is connected; with `quick`, from what is already known, at once. */
    view: (quick) => ipcRenderer.invoke('connections:view', quick),
    /** Look over this Mac for Claude Code (installed, version, signedIn), then what is connected. */
    look: () => ipcRenderer.invoke('connections:look'),
    /** Sign in to Claude with Claude Code's own sign-in, in the browser: { ok }, { ok: false, error } or { cancelled }. */
    signIn: (key) => ipcRenderer.invoke('connections:sign-in', key),
    /** Send Claude one short message; a reply makes it a connection: { ok, ms } or { ok: false, error }. */
    connect: (key) => ipcRenderer.invoke('connections:connect', key),
    /** The models an address lists: `draft` is { id, url, key, model }. Gives { ok, models } or { ok: false, error }. */
    models: (key, draft) => ipcRenderer.invoke('connections:models', key, draft),
    /** Add a model by its address, or change one, once it has answered: { ok, ms } or { ok: false, error }. */
    save: (key, draft) => ipcRenderer.invoke('connections:save', key, draft),
    /** Let a connection go. */
    disconnect: (id) => ipcRenderer.invoke('connections:disconnect', id),
    /** Use a held connection, or rest it. */
    enable: (id, on) => ipcRenderer.invoke('connections:enable', id, Boolean(on)),
    /** Choose the model questions go to. */
    model: (provider, id) => ipcRenderer.invoke('connections:model', provider, id),
    /** Choose how much the model thinks before it answers: 'low', 'medium', 'high', or null for as much as it does by itself. */
    effort: (level) => ipcRenderer.invoke('connections:effort', level),
    /** Ask the model in use one thing, apart from any chat (nothing of it is kept): `request` is { system, text }. Gives { ok: true, text, model }, { ok: false, error }, or { ok: false, cancelled: true } after `cancel(key)`. With `live: true` in the request, `onSaid` hears the answer as it comes. */
    once: (key, request) => ipcRenderer.invoke('connections:once', String(key), request),
    /** Hear the answer to a one-off question asked with `live`, as it comes: (key, text), its words whole so far. */
    onSaid: (hear) => ipcRenderer.on('connections:said', (event, key, text) => hear(key, text)),
    /** Call off a sign-in, a check, a listing or a one-off question that is under way, by its key. */
    cancel: (key) => ipcRenderer.send('connections:cancel', String(key)),
    /** Open the page Claude Code is to be had from. */
    page: () => ipcRenderer.send('connections:page'),
  },

  // The voice that reads aloud (voice.js), which speaks on this Mac.
  voice: {
    /** Whether it is here: { state: 'none' | 'fetching' | 'ready' | 'failed', part, size } (part from 0 to 1 while it is fetched; size in MB). */
    state: () => ipcRenderer.invoke('voice:state'),
    /** Fetch it. */
    get: () => ipcRenderer.send('voice:get'),
    /** Hear how fetching it is going: the same as `state` gives. */
    onState: (hear) => ipcRenderer.on('voice:state', (event, state) => hear(state)),
    /** Have it say something: `what` is { text, voice, speed }, and for a word by itself the words on either side of it ({ before, after }). Gives { sound, rate, words: [{ at, to, from, until }] } (the sound as 16-bit samples; each word's place in the text, and when it is said in seconds), { why }, or { hushed } if it was called off. */
    say: (what) => ipcRenderer.invoke('voice:say', what),
    /** Have it ready to answer at once, in a voice. */
    wake: (voice) => ipcRenderer.send('voice:wake', voice),
    /** Call off whatever is still to be said. */
    hush: () => ipcRenderer.send('voice:hush'),
  },

  // The chats (chats.js): what was asked about what you read, and answered, kept in the library.
  chats: {
    /** The chats about an item (its file), the one last added to first; all of them if none is named. */
    list: (file) => ipcRenderer.invoke('chats:list', file),
    /** A chat and everything said in it: { chat, messages }, or null. */
    read: (id) => ipcRenderer.invoke('chats:read', id),
    /** Ask in a chat, and keep the question and the answer: `request` is { chat, text, quote, about }, or { file, text, quote, about } to begin a new chat about an item; `about` is { title, author }, which the model is told. With { chat, again: true, about }, the chat's last question is asked once more, and its answer gives way to the new one. The model in use answers (connections). What happens comes to `onPart` under this id. */
    ask: (id, request) => ipcRenderer.send('chats:ask', String(id), request),
    /** Stop an answer that is coming: what had come of it is kept. */
    stop: (id) => ipcRenderer.send('chats:stop', String(id)),
    /** Hear of what happens: (id, part), where part is { chat, question }, { delta }, { looking } (the model has gone to look at the book: the answer's words begin again), { done, answer }, { stopped, answer } or { error, code, answer }. */
    onPart: (hear) => ipcRenderer.on('chats:part', (event, id, part) => hear(id, part)),
    /** Hear the model ask to look at the book that is open: (key, id, name, input), where `id` is the ask it is answering and `name` one of 'contents', 'read' ({ section, from }), 'search' ({ query }), 'place' and 'highlights'. Answer with `looked`. */
    onLook: (hear) => ipcRenderer.on('chats:look', (event, key, id, name, input) => hear(key, id, name, input)),
    /** What a look found, in words; and what was looked at, in a few words for the reader. */
    looked: (key, text, label) => ipcRenderer.send('chats:looked', String(key), String(text), String(label ?? '')),
    /** Whether the model in use can look at the book itself. */
    sees: () => ipcRenderer.invoke('chats:sees'),
    /** Call a chat something else. */
    rename: (id, title) => ipcRenderer.invoke('chats:rename', id, title),
    /** Take a chat away. */
    remove: (id) => ipcRenderer.invoke('chats:remove', id),
  },

  // The library (library.js): what is kept, and the books themselves.
  library: {
    /** The items and collections kept. */
    load: () => ipcRenderer.invoke('library:load'),
    /** Keep these items and collections. */
    save: (state) => ipcRenderer.send('library:save', state),
    /** Choose books to add; they are copied into the library. Gives { added: [{ file, name, kind }], failed: [names] }. */
    add: (paths) => ipcRenderer.invoke('library:add', paths),
    /** The page at a web address: { html, address }, or { error }. */
    page: (address) => ipcRenderer.invoke('library:page', address),
    /** Save an article ({ title, html, pictures }) into the library: { file }, or { error }. */
    keep: (article) => ipcRenderer.invoke('library:keep', article),
    /** Add the files dropped on the window (File objects); they are copied in as chosen ones are. */
    drop: (files) => ipcRenderer.invoke('library:drop', [...files].map((file) => webUtils.getPathForFile(file)).filter(Boolean)),
    /** The text of a file inside a book. */
    text: (file, name) => ipcRenderer.invoke('library:text', file, name),
    /** A whole file of the library's, as bytes. */
    bytes: (file) => ipcRenderer.invoke('library:bytes', file),
    /** One file inside a book, as bytes. */
    picture: (file, name) => ipcRenderer.invoke('library:picture', file, name),
    /** Keep an item's cover: a small JPEG, as bytes. */
    keepCover: (file, bytes) => ipcRenderer.invoke('library:keep-cover', file, bytes),
    /** An item's kept cover, as bytes. */
    cover: (file) => ipcRenderer.invoke('library:cover', file),
    /** The size of every file inside a book. */
    sizes: (file) => ipcRenderer.invoke('library:sizes', file),
    /** What is highlighted in an item, and the notes on it. */
    highlights: (file) => ipcRenderer.invoke('library:highlights', file),
    /** Keep an item's highlights. */
    keepHighlights: (file, title, list) => ipcRenderer.invoke('library:keep-highlights', file, title, list),
    /** Put a book's file in the Trash. */
    discard: (file) => ipcRenderer.invoke('library:discard', file),
    /** Tell the reader something, in a dialog. */
    notify: (message) => ipcRenderer.invoke('library:notify', message),
    /** Open a web address in the browser. */
    out: (address) => ipcRenderer.send('library:out', address),
  },
});
