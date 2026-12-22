const { app, autoUpdater, BrowserWindow, dialog, ipcMain, Menu, nativeImage, nativeTheme, net, screen, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const library = require('./library.js');
const assistant = require('./assistant.js');
const chats = require('./chats.js');
const connections = require('./connections.js');

// A test run can keep its window off the screen (INQUISITIVE_HEADLESS=1), so it does not get
// in the way of whoever is at the Mac.
const headless = Boolean(process.env.INQUISITIVE_HEADLESS);
// Such a run keeps its own data too, apart from the app's.
if (headless) app.setPath('userData', path.join(app.getPath('temp'), 'inquisitive-test'));

let win = null;

// What the app keeps for itself between runs, apart from the library: whether it is light or
// dark, or follows the Mac ('system'). It is read before the window opens, so that the
// window opens in the right one.
const KEPT = path.join(app.getPath('userData'), 'settings.json');
const LOOKS = ['system', 'light', 'dark'];
function kept() {
  try {
    return JSON.parse(fs.readFileSync(KEPT, 'utf8'));
  } catch {
    return {}; // nothing kept yet
  }
}

// Where the window buttons sit: in the top bar, as far from its top as from the window's left.
const LIGHTS = { x: 16, y: 15 };

function createWindow() {
  win = new BrowserWindow({
    show: !headless,
    width: 1180,
    height: 780,
    // No smaller than this: with the rail open, the longest heading and the tools beside it
    // just fit in one line at this width, and the rail's tabs with a few collections at this height.
    minWidth: 1000,
    minHeight: 600,
    // The window draws its own top bar, beside the window buttons.
    titleBarStyle: 'hidden',
    trafficLightPosition: LIGHTS,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#121212' : '#e6e6e4', // --ground in style.css
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: !headless,
    },
  });
  // With INQUISITIVE_SAMPLE set, the window shows stand-in items in place of the library and
  // keeps nothing: for working on how the app looks.
  const query = {};
  if (process.env.INQUISITIVE_SAMPLE) query.sample = '1';
  // A test run (off-screen, or with a library of its own) goes without the opening, so
  // nothing has to wait for it; INQUISITIVE_OPENING=1 keeps it, for testing the opening.
  if ((headless || process.env.INQUISITIVE_LIBRARY) && !process.env.INQUISITIVE_OPENING) query.quiet = '1';
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query });
  // The window never leaves its own page: a file dropped on it, for one, is not opened in it.
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault();
  });
  win.on('closed', () => {
    win = null;
  });
}

// While something is being read the top bar keeps out of sight, and the window buttons go
// with it; the window says when they should be there.
ipcMain.on('window-buttons', (event, show) => {
  const asked = BrowserWindow.fromWebContents(event.sender);
  if (process.platform !== 'darwin' || !asked) return;
  asked.setWindowButtonVisibility(Boolean(show));
  // Shown again, the buttons come back where macOS would put them, not where they were: put
  // them back.
  if (show) asked.setWindowButtonPosition(LIGHTS);
});

// The bar comes back when the pointer goes up to it, and how far you have read shows when the
// pointer goes down to the foot. The page cannot see the pointer over the part of a window
// you drag by, which is where the bar is, so the pointer is watched from here: while the
// window asks, it is told each time the pointer enters or leaves the top or the foot.
const BAND = 44; // how deep the top and the foot are: the top bar's height
let watching = null;

ipcMain.on('watch-pointer', (event, on) => {
  clearInterval(watching);
  watching = null;
  const asked = BrowserWindow.fromWebContents(event.sender);
  if (!on || !asked) return;
  let zone = 'none';
  watching = setInterval(() => {
    if (asked.isDestroyed()) return clearInterval(watching);
    const at = screen.getCursorScreenPoint();
    const bounds = asked.getContentBounds();
    const y = at.y - bounds.y;
    const inside = asked.isFocused() && at.x >= bounds.x && at.x < bounds.x + bounds.width && y >= 0 && y < bounds.height;
    // Once at the top the pointer has to come well clear of it to count as gone, so the bar
    // does not flicker at its lower edge.
    const now = !inside ? 'none' : y < (zone === 'top' ? BAND + 20 : BAND) ? 'top' : y >= bounds.height - BAND ? 'foot' : 'none';
    if (now === zone) return;
    zone = now;
    event.sender.send('pointer', zone);
  }, 60);
});

// The Settings page: what it shows of the app (its version, whether it is light or dark, and
// where the library is, with the home folder written ~), and what it changes.
/** A folder as it is shown: the home folder written ~. */
const shown = (folder) => (folder.startsWith(os.homedir() + path.sep) ? '~' + folder.slice(os.homedir().length) : folder);
ipcMain.handle('settings:load', () => ({ version: app.getVersion(), appearance: nativeTheme.themeSource, folder: shown(library.folder()) }));
ipcMain.on('settings:appearance', (event, look) => {
  if (!LOOKS.includes(look)) return;
  nativeTheme.themeSource = look;
  try {
    fs.writeFileSync(KEPT, JSON.stringify({ ...kept(), appearance: look }, null, 2));
  } catch {
    // not kept: it holds for this run
  }
});
// Whether a newer version is out. GitHub is asked which release is the latest, once a day at
// most, and what it said is kept; the question carries nothing of you or of your library. A
// test run asks nobody: it is told the answer (INQUISITIVE_LATEST), or there is none.
// (It is the releases page that is asked, which sends whoever asks for the latest on to the
// page of its tag; GitHub's API answers an address only sixty times an hour, and an office
// shares one.)
const RELEASES = 'https://github.com/vgnshiyer/inquisitive/releases';
const DAY = 24 * 60 * 60 * 1000;
/** Whether one version comes before another: '0.2.3' before '0.2.10'. */
function older(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map((n) => parseInt(n, 10) || 0));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
}
/** Where GitHub sends whoever asks for the latest release: the page of its tag. */
const tagged = () => new Promise((done, failed) => {
  const request = net.request({ url: RELEASES + '/latest', method: 'HEAD', redirect: 'manual' });
  const late = setTimeout(() => (failed(new Error('no answer')), request.abort()), 20000);
  request.on('redirect', (status, method, url) => (clearTimeout(late), done(url), request.abort()));
  request.on('response', () => (clearTimeout(late), failed(new Error('no release'))));
  request.on('error', (error) => (clearTimeout(late), failed(error)));
  request.end();
});
/** The latest release's version ('0.2.4'), or '' where nobody has said. */
async function latest() {
  if (headless || process.env.INQUISITIVE_LIBRARY) return process.env.INQUISITIVE_LATEST || '';
  const { release } = kept();
  if (release && Math.abs(Date.now() - release.asked) < DAY) return release.version;
  try {
    const version = ((await tagged()).match(/\/releases\/tag\/v?(\d+(?:\.\d+){1,3})$/) ?? [])[1];
    if (!version) throw new Error('not a version');
    fs.writeFileSync(KEPT, JSON.stringify({ ...kept(), release: { version, asked: Date.now() } }, null, 2));
    return version;
  } catch {
    return release?.version ?? ''; // not reached, or not kept: what was last heard holds, and it is asked again next time
  }
}
ipcMain.handle('update:newer', async () => {
  const version = await latest();
  return version && older(app.getVersion(), version) ? version : '';
});
// Getting the newer version, here in the app. A release carries the app zipped beside its disk
// image; the zip is fetched (how much of it has come is told to the window as it comes), then
// handed to the updater macOS apps of this kind have (Squirrel, through Electron), which
// checks that it is signed as this app is, and puts it in this one's place when the app next
// quits. "Restart to update" quits and opens the new one. Where any of it cannot be done (no
// zip on the release, the connection lost, the app run from where it cannot be replaced), the
// page the release is downloaded from is opened in the browser, as it always was.
// (The updater fetches only from an address, so the fetched zip is given to it from this Mac
// itself, at an address made for the one occasion. A test run fetches from nowhere unless
// INQUISITIVE_RELEASES says where its stand-in for the releases is.)
const testing = headless || Boolean(process.env.INQUISITIVE_LIBRARY);
const FROM = testing ? process.env.INQUISITIVE_RELEASES || '' : RELEASES;
let stage = { state: 'idle' }; // 'idle', 'fetching' (with part, 0 to 1), 'preparing' or 'ready'; with the version from 'fetching' on
function tell(now) {
  stage = now;
  if (win) win.webContents.send('update:stage', stage);
}
/** Fetch what is at an address into a file, saying how much of it has come (0 to 1) as it comes. */
const fetched = (url, into, heard) => new Promise((done, failed) => {
  const request = net.request({ url });
  let quiet = null; // (a connection that says nothing for a minute is given up)
  const wait = () => (clearTimeout(quiet), (quiet = setTimeout(() => (request.abort(), failed(new Error('no answer'))), 60000)));
  const stop = (error) => (clearTimeout(quiet), failed(error));
  request.on('response', (response) => {
    if (response.statusCode !== 200) return request.abort(), stop(new Error(`answered ${response.statusCode}`));
    const whole = Number([response.headers['content-length']].flat()[0]) || 0;
    const file = fs.createWriteStream(into);
    let got = 0;
    file.on('error', (error) => (request.abort(), stop(error)));
    response.on('data', (chunk) => {
      wait();
      got += chunk.length;
      file.write(chunk);
      if (whole) heard(Math.min(1, got / whole));
    });
    response.on('end', () => (clearTimeout(quiet), file.end(() => (whole && got !== whole ? failed(new Error('cut short')) : done()))));
    response.on('error', stop);
    response.on('aborted', () => stop(new Error('cut short')));
  });
  request.on('error', stop);
  wait();
  request.end();
});
/** Hand a fetched zip of the app to the updater; done once it is ready to take this one's place. */
const handed = (zip) => new Promise((done, failed) => {
  const way = '/' + crypto.randomBytes(16).toString('hex');
  const server = http.createServer((request, response) => {
    if (request.url === way + '/latest') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ url: `http://127.0.0.1:${server.address().port}${way}/Inquisitive.zip` }));
    } else if (request.url === way + '/Inquisitive.zip') {
      response.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': fs.statSync(zip).size });
      fs.createReadStream(zip).pipe(response);
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  const heard = { 'update-downloaded': () => over(done), 'update-not-available': () => over(failed, new Error('nothing taken')), error: (error) => over(failed, error) };
  const over = (then, value) => {
    for (const [name, hear] of Object.entries(heard)) autoUpdater.removeListener(name, hear);
    server.close();
    then(value);
  };
  for (const [name, hear] of Object.entries(heard)) autoUpdater.on(name, hear);
  server.on('error', (error) => over(failed, error));
  server.listen(0, '127.0.0.1', () => {
    try {
      autoUpdater.setFeedURL({ url: `http://127.0.0.1:${server.address().port}${way}/latest` });
      autoUpdater.checkForUpdates();
    } catch (error) {
      over(failed, error); // (an app that is not signed has no updater)
    }
  });
});
ipcMain.handle('update:stage', () => stage);
ipcMain.on('update:get', async () => {
  if (stage.state !== 'idle') return;
  const version = await latest();
  if (!version || !older(app.getVersion(), version) || !FROM) return;
  const page = () => !headless && shell.openExternal(RELEASES + '/latest');
  if (!app.isPackaged) return page(); // (run from source, there is no app to put it in the place of)
  const folder = path.join(app.getPath('temp'), 'inquisitive-update');
  const zip = path.join(folder, `Inquisitive-${version}.zip`);
  try {
    fs.rmSync(folder, { recursive: true, force: true });
    fs.mkdirSync(folder, { recursive: true });
    tell({ state: 'fetching', version, part: 0 });
    let said = 0;
    await fetched(`${FROM}/download/v${version}/Inquisitive-${version}-arm64.zip`, zip, (part) => {
      if (Math.floor(part * 100) === said) return; // (told once for each hundredth)
      said = Math.floor(part * 100);
      tell({ state: 'fetching', version, part });
    });
    tell({ state: 'preparing', version });
    await handed(zip);
    tell({ state: 'ready', version });
  } catch {
    tell({ state: 'idle' });
    page();
  } finally {
    fs.rm(folder, { recursive: true, force: true }, () => {});
  }
});
ipcMain.on('update:restart', () => stage.state === 'ready' && autoUpdater.quitAndInstall());
// What changed in each version, as the app itself carries it (CHANGELOG.md): no one is asked.
// (Were it ever not to be read, the page of releases is opened in its place.)
ipcMain.handle('update:notes', () => {
  try {
    return fs.readFileSync(path.join(__dirname, 'CHANGELOG.md'), 'utf8');
  } catch {
    if (!headless) shell.openExternal(RELEASES);
    return '';
  }
});
// Feedback: a new issue on the app's page at GitHub, with the app's version written in it.
ipcMain.on('feedback', () => !headless && shell.openExternal(`https://github.com/vgnshiyer/inquisitive/issues/new?body=${encodeURIComponent(`\n\nInquisitive ${app.getVersion()}`)}`));

// The wallpaper: a picture of your own, or none. A copy of it is kept in the app's own folder,
// so that the one you chose can move or go, and settings.json has the copy's name and the
// picture's own. What the window cannot draw itself (HEIC, as iPhones and the Mac's own
// wallpapers have it) is copied as a JPEG.
const DRAWN = ['.jpg', '.jpeg', '.png', '.webp'];
const TURNED = ['.heic', '.heif', '.tif', '.tiff'];
const inApp = (file) => path.join(app.getPath('userData'), path.basename(file));
let offered = null; // the picture last chosen, not yet kept: { name, bytes, ext }
const paperKept = () => {
  const { wallpaper, picture } = kept();
  const it = wallpaper === 'own' ? picture : wallpaper;
  return typeof it?.file === 'string' ? it : null;
};
const keepPaper = (paper) => {
  const was = paperKept()?.file;
  fs.writeFileSync(KEPT, JSON.stringify({ ...kept(), wallpaper: paper ?? undefined, picture: undefined }, null, 2));
  if (was && was !== paper?.file) fs.rmSync(inApp(was), { force: true });
};
ipcMain.handle('wallpaper:load', () => {
  try {
    const { file, name } = paperKept();
    return { name: String(name), bytes: fs.readFileSync(inApp(file)) };
  } catch {
    return null; // there is none, or its copy is gone
  }
});
ipcMain.handle('wallpaper:choose', async (event, file) => {
  const picked = headless ? file : (await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    title: 'Choose a wallpaper',
    properties: ['openFile'],
    filters: [{ name: 'Pictures', extensions: [...DRAWN, ...TURNED].map((ext) => ext.slice(1)) }],
  })).filePaths[0];
  if (!picked) return null;
  const ext = path.extname(picked).toLowerCase();
  try {
    const bytes = TURNED.includes(ext) ? (await nativeImage.createThumbnailFromPath(picked, { width: 3200, height: 3200 })).toJPEG(92) : fs.readFileSync(picked);
    if (!bytes.length) throw new Error('empty');
    offered = { name: path.basename(picked), bytes, ext: TURNED.includes(ext) ? '.jpg' : ext };
    return { name: offered.name, bytes };
  } catch {
    return { why: 'That picture could not be read. Try a JPEG or a PNG.' };
  }
});
ipcMain.on('wallpaper:keep', () => {
  if (!offered) return;
  const file = 'wallpaper' + offered.ext;
  try {
    fs.writeFileSync(inApp(file), offered.bytes);
    keepPaper({ file, name: offered.name });
  } catch {
    // not kept: it holds for this run
  }
  offered = null;
});
ipcMain.on('wallpaper:clear', () => {
  try {
    keepPaper(null);
  } catch {
    // still kept: it comes back next time
  }
});

// The library, moved into a folder you choose (a test run off-screen is told which). Where it
// went is kept, to be found there next time. Gives where it now is, or why it did not move.
ipcMain.handle('settings:move', async (event, into) => {
  const picked = headless ? into : (await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    title: 'Move the library',
    message: `Choose a folder to keep your library in. It moves there whole, as a folder called “${path.basename(library.folder())}”.`,
    buttonLabel: 'Move Here',
    properties: ['openDirectory', 'createDirectory'],
  })).filePaths[0];
  if (!picked) return { none: true };
  chats.close(); // (the chats are a file in it, let go of while it moves)
  const moved = library.move(picked);
  if (!moved.folder) return moved;
  // (Where a run was told where its library is, that holds for the next run too.)
  if (!process.env.INQUISITIVE_LIBRARY) {
    try {
      fs.writeFileSync(KEPT, JSON.stringify({ ...kept(), library: moved.folder }, null, 2));
    } catch {
      return { folder: shown(moved.folder), why: 'The library was moved, but where to could not be kept. It will be looked for in Documents next time.' };
    }
  }
  return { folder: shown(moved.folder) };
});
// The library's folder, shown in the Finder. (A test run off-screen opens nothing.)
ipcMain.on('settings:reveal', () => {
  if (!headless) shell.openPath(library.folder());
});

app.whenReady().then(() => {
  const look = kept().appearance;
  if (LOOKS.includes(look)) nativeTheme.themeSource = look;
  // The library is where it was moved to, if it was. If that folder cannot be found (a disk
  // not plugged in, say), this run uses the usual one, and where it was moved to is kept.
  const moved = !process.env.INQUISITIVE_LIBRARY && !headless && kept().library;
  if (typeof moved === 'string' && moved) {
    if (fs.existsSync(moved)) library.place(moved);
    else dialog.showMessageBoxSync({ type: 'warning', message: 'Your library cannot be found.', detail: `It was last kept at ${shown(moved)}. Until that folder is back, Inquisitive uses ${shown(library.usual())}.` });
  }
  // Run from source, the Dock would show Electron's own icon; this gives it the app's.
  if (process.platform === 'darwin' && !app.isPackaged) app.dock.setIcon(path.join(__dirname, 'assets', 'icon.png'));
  library.listen();
  assistant.listen();
  connections.listen();
  chats.listen();
  // The menu bar is the usual one, but for View: the window is not a page to load again, so
  // it has no Reload and no Force Reload, and Command-R does nothing.
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      { role: 'windowMenu' },
    ]),
  );
  createWindow();
  app.on('activate', () => {
    if (!win) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
