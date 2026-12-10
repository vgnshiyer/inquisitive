// The Library as a shelf, as a scene: each book a solid thing with boards, a back and a
// hinge, standing before a wall under one lamp, and looked at through a long lens. There is
// one scene and one lamp for the whole window: each row of the shelf is stood in it in turn
// and its picture kept on a sheet of the row's own, so the page scrolls as any page does
// and only a row in which something moves is drawn again.
import * as THREE from './vendor/three.module.js';

const TALL = 276; // a book's height, in points: a card's cover's, in a grid of cards
const DEEP = 194; // spine to fore-edge: so that its board is that cover's width, 184
const THIN_TALL = 250; // a sheet of paper's
const LENS = 4000; // how far off the eye is
const NEAR = 90; // how far a book comes when pointed at
const GAP = 14; // between one book and the next
const TURNED = 226; // how wide a place one turned to face you takes
const APART = 56; // from the foot of one row to the head of the next (.tomes3d, in style.css)
const FAINT = 0.32; // how much of a carried book shows in the room made for it (.held, in style.css)
const OUT = 220; // and when drawn out
const BOARD = 3; // how thick its case is: the two boards, and the back between them
const ROUND = 3; // how round the back's two shoulders are
const JOINT = 10; // from the back's face to where a board lies flat: the hinge is just before it
const GROOVE = 2.2; // half the width of the hinge's groove
const DIP = 1.1; // and how deep it is
// How many dots of a texture to a point: one to each dot of the screen, so type is as sharp
// as the page's own.
const INK = Math.max(2, Math.ceil(devicePixelRatio));
const AWAKE = '1200px 0px'; // how far past the window's edge a row is still kept drawn
// How far the picture reaches past the row: room for its shadow and for one drawn out.
const ROOM = { top: 40, side: 90, bottom: 104 };

let stage = null; // the one scene, lamp and eye, once they have been made
let zoom = 1; // how much smaller than life the shelves are shown: a wall of them is made to fit its window

/** The shelves are shown this much smaller than life (the page scales them): their
    pictures are made of that many fewer dots, one to each dot of the screen still. */
export function zoomTo(now) {
  zoom = now;
}

/** A book is as thick as it is long, within what a spine can be and still carry its name. */
const thickOf = (item) => (item.kind !== 'book' ? 5 : Math.round(Math.min(53, Math.max(32, 13 + 5.8 * Math.log2(item.sections || item.pages / 8 || 30)))));

/** How a wall of books fits a space so wide and so high, every one of them in sight at
    once: in as few rows as lets them be largest, never larger than life, and the rows as
    near one length as they can be. Gives how much smaller than life they are shown, and
    how wide the wall is in its own points. (`orders` are the orders the books may stand
    in, each a list of them: the wall is made to hold any of them, so that changing the
    order only moves the books.) */
export function walled(orders, across, down) {
  const runs = orders.map((books) => books.map((item) => thickOf(item) + GAP));
  // How many rows so long a run of books takes, laid as lay() lays them.
  const rowsOf = (run, room) => {
    let rows = 0;
    let used = Infinity;
    for (const takes of run) {
      if (used + takes > room) {
        rows++;
        used = 0;
      }
      used += takes;
    }
    return rows;
  };
  const whole = Math.max(...runs.map((run) => run.reduce((sum, takes) => sum + takes, 0)), 60);
  const most = Math.max(...runs.flat(), 60);
  let best = 0;
  let wide = 0;
  for (let rows = 1; rows <= Math.max(1, runs[0].length); rows++) {
    const high = down / (rows * TALL + (rows - 1) * APART);
    if (high <= best) break; // (more rows would only be smaller still)
    // The shortest a row can be for the books to go in so many rows, whichever order they are in.
    let short = most;
    let long = whole;
    while (short < long) {
      const room = Math.floor((short + long) / 2);
      if (runs.every((run) => rowsOf(run, room) <= rows)) long = room;
      else short = room + 1;
    }
    const zoom = Math.min(1, high, across / (long + TURNED)); // (with room in each row to turn one of them)
    if (zoom > best) [best, wide] = [zoom, long + TURNED];
  }
  return { zoom: best, wide };
}

const standing = new Set(); // the shelves now on the page (one, or one to each collection)

/** The scene every row is stood in: or nothing, where this window cannot draw one. */
function staged() {
  if (stage) return stage;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.domElement.addEventListener('webglcontextlost', () => (stage = null)); // (made afresh for the next shelf)
  const scene = new THREE.Scene();
  // One lamp, in front and a little above and to the left: so a book's back is in full
  // light, its cover's side in shade, and its shadow falls down and to the right.
  scene.add(new THREE.AmbientLight(0xffffff, 0.6 * Math.PI));
  const lamp = new THREE.DirectionalLight(0xffffff, 0.41 * Math.PI);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.radius = 12;
  lamp.shadow.blurSamples = 25;
  lamp.shadow.bias = -0.004;
  // The wall behind takes the shadows and shows nothing else.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial());
  wall.receiveShadow = true;
  scene.add(lamp, lamp.target, wall);
  const camera = new THREE.PerspectiveCamera();
  let wide = 0;
  let dots = 0;
  stage = {
    renderer,
    scene,
    camera,
    wall,
    /** Made to a row's width: the picture reaches past the row on every side. */
    use(width) {
      const across = width + ROOM.side * 2;
      const high = ROOM.top + TALL + ROOM.bottom;
      if (width === wide && dots === devicePixelRatio * zoom) return [across, high];
      wide = width;
      dots = devicePixelRatio * zoom;
      renderer.setPixelRatio(dots);
      renderer.setSize(across, high, false);
      wall.scale.set(across + 800, high + 800, 1);
      wall.position.set(wide / 2, TALL / 2, -DEEP - 1);
      lamp.target.position.set(wide / 2, TALL / 2, -DEEP / 2);
      lamp.position.set(wide / 2 - 0.136 * 1500, TALL / 2 + 0.148 * 1500, -DEEP / 2 + 1500);
      lamp.shadow.radius = (8.4 * 2048) / (across + 120); // (as soft at any width: about 12 dots of a row 1300 wide)
      const reach = lamp.shadow.camera;
      reach.left = -across / 2 - 60;
      reach.right = across / 2 + 60;
      reach.top = high / 2 + 60;
      reach.bottom = -high / 2 - 60;
      // (From the nearest a book comes to the lamp to the far corner of the wall, and no
      // more: the shadows are finer for it. The lamp is off to one side, so both grow with the row.)
      reach.near = 1100 - 0.07 * across;
      reach.far = 1700 + 0.14 * across;
      reach.updateProjectionMatrix();
      return [across, high];
    },
    /** Looks at a row from level with the middle of its books and so far along it: the
        picture is the part of what is seen that lies over the row and its margins. */
    aim(eye) {
      const at = 400;
      const scale = at / LENS;
      camera.position.set(eye, TALL / 2, LENS);
      camera.projectionMatrix.makePerspective((-ROOM.side - eye) * scale, (wide + ROOM.side - eye) * scale, (TALL / 2 + ROOM.top) * scale, (-TALL / 2 - ROOM.bottom) * scale, at, LENS + 2000);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();
    },
  };
  return stage;
}

const spineColours = new Map(); // a cover's file, and the colour of its bound edge: [red, green, blue]
/** The colour of a cover where it is bound, at its left edge. (The window cannot read a
    picture it shows from the library, so it is taken from the kept bytes.) */
async function spineColour(item) {
  if (!spineColours.has(item.file)) {
    try {
      const from = await createImageBitmap(new Blob([await window.api.library.cover(item.file)], { type: 'image/jpeg' }));
      const few = new OffscreenCanvas(48, 72);
      const pen = few.getContext('2d', { willReadFrequently: true });
      pen.drawImage(from, 0, 0, few.width, few.height);
      from.close?.();
      // The colour there is most of down that edge (a frame's, not a blend of it and what it frames).
      const { data } = pen.getImageData(0, 0, 2, few.height);
      const seen = new Map();
      for (let at = 0; at < data.length; at += 4) {
        const like = ((data[at] >> 5) << 6) | ((data[at + 1] >> 5) << 3) | (data[at + 2] >> 5);
        const sum = seen.get(like) ?? seen.set(like, [0, 0, 0, 0]).get(like);
        for (let part = 0; part < 3; part++) sum[part] += data[at + part];
        sum[3]++;
      }
      const most = [...seen.values()].reduce((a, b) => (b[3] > a[3] ? b : a));
      // (Cloth is never quite black or quite white: the colour is brought within what cloth is.)
      spineColours.set(item.file, most.slice(0, 3).map((sum) => Math.round(34 + (sum / most[3] / 255) * (232 - 34))));
    } catch {
      return null; // (it keeps the colour it has)
    }
  }
  return spineColours.get(item.file);
}

/** What of an item a shelf's picture shows: its book is kept while this is the same. */
const shelfMark = (item) => [item.id, item.kind, item.title, item.author, item.sections, item.pages].join('\u0001');

/** A book's cover has been made since it was stood on the shelf: it is given it. */
export function covered(item) {
  for (const shelf of standing) shelf.covered(item);
}

/** A shelf of these items, in rows: as many to a row as fit with room left to turn one of
    them. (Nothing, where this window cannot draw a scene.) It can be told how wide it is
    about to be (`wide`), and what a click on a book drawn out does with it (`pick`: it is
    opened, unless this is nothing, when it is put back). */
export function shelf3d(list, { wide: first = 0, pick = read } = {}) {
  const on = staged();
  if (!on) return null;
  // A shelf of these same books is on the page already (it is being drawn again where it
  // stands): it is kept as it is, books, pictures and all. In another order, its books go
  // over to their new places; and what is written under each is made afresh.
  for (const shelf of standing)
    if (list.length && shelf.holds(list)) {
      shelf.mend(); // (a book may have been carried off it and not set down)
      shelf.order(list);
      shelf.named();
      return shelf.made;
    }
  // (Shelves that have left the page since are done with, once this one has had time to arrive.)
  requestAnimationFrame(() => {
    for (const shelf of [...standing]) if (!shelf.made.isConnected) shelf.end();
  });
  const made = el('div', 'tomes3d');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let rows = [];
  let wide = 0;
  let out = null; // the one drawn out and turned
  let lean = -Math.PI / 2; // how far round it is turned
  let near = null; // the one pointed at
  let hole = null; // room made for a book being carried over this shelf
  let busy = 0;
  let then = 0;
  const stale = new Set(); // rows whose picture is out of date

  // Each item's place on the page: what the keys reach, what is read out, and where its
  // ring is. (The pointer goes by the picture, not by these.)
  const stand = (item) => {
    const paper = item.kind !== 'book'; // an article, a PDF: paper, not a bound book
    const key = el('div', 'tome3d-key');
    key.setAttribute('role', 'button');
    key.tabIndex = 0;
    const under = el('div', 'tome-under');
    key.append(under);
    const named = () => {
      key.setAttribute('aria-label', [item.title, item.author, KINDS[item.kind], placeOf(item)].filter(Boolean).join(', '));
      key.dataset.hue = hueOf(item); // (its ring is drawn in its collection's colour)
      // Under it, how far through you are: a ring, or for what is new or finished the word.
      const state = !item.progress ? 'New' : item.progress >= 1 ? 'Finished' : '';
      under.replaceChildren(el('span', 'tome3d-name', item.title), state ? el('span', 'card-state', state) : ring(item)); // (its name shows once it is drawn out)
    };
    named();
    const thick = thickOf(item);
    const one = { item, paper, thick, key, named, mark: shelfMark(item), row: null, body: null, at: { x: 0, z: 0, turn: 0 }, to: { x: 0, z: 0, turn: 0 } };
    key.addEventListener('focus', () => key.matches(':focus-visible') && point(one));
    key.addEventListener('blur', () => near === one && point(null));
    key.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        act(one);
      } else if (e.key === 'Escape') act(null);
    });
    return one;
  };
  const all = list.map(stand);

  const again = () => {
    if (!busy) busy = requestAnimationFrame(step);
  };

  /** Where each book stands, and where it is going: its place in its row, how far towards
      the eye, and how far turned. */
  const settle = () => {
    for (const row of rows) {
      let left = 0;
      for (const one of row.books) {
        const takes = one === out ? TURNED : one.thick;
        const come = one === out ? OUT : one === near ? NEAR : 0;
        // Pointed at, it comes straight out the way its spine faces: so it is seen to move
        // away from where the eye is level with, as well as to grow. Drawn out and turned,
        // it is put where it is seen in the middle of its place.
        const grows = LENS / (LENS - come - one.thick / 2);
        const middle = left + TURNED / 2 - (DEEP * grows) / 2;
        one.to = one === out ? { x: row.eyeTo + (middle - row.eyeTo) / grows, z: come, turn: lean } : { x: left + one.thick / 2, z: come, turn: 0 };
        one.key.style.left = left + 'px';
        one.key.style.width = takes + 'px';
        one.key.classList.toggle('on', one === out || one === near);
        one.key.classList.toggle('out', one === out);
        left += takes + GAP;
      }
    }
    again();
  };

  /** Stands a row in the scene and keeps the picture of it. */
  const paint = (row) => {
    for (const one of row.books) {
      if (!one.body) continue; // (room made for one, with nothing in it)
      one.body.position.set(one.at.x, 0, one.at.z);
      one.body.rotation.y = one.at.turn;
    }
    on.wall.material.opacity = dark.matches ? 0.5 : 0.2;
    on.use(wide);
    on.aim(row.eye);
    const draw = () => {
      on.scene.add(row.group);
      on.renderer.render(on.scene, on.camera);
      on.scene.remove(row.group);
      row.pen.drawImage(on.renderer.domElement, 0, 0);
    };
    row.pen.clearRect(0, 0, row.view.width, row.view.height);
    const faint = row.books.find((one) => one.gap && one.body);
    if (!faint) return draw();
    // Room made for a book being carried shows it standing there, faint: the row is drawn
    // without it and with it, and the two are mixed. So the books beside it hide of it what
    // they will once it is set down.
    row.pen.globalCompositeOperation = 'lighter';
    for (const [seen, share] of [[false, 1 - FAINT], [true, FAINT]]) {
      faint.body.visible = seen;
      row.pen.globalAlpha = share;
      draw();
    }
    faint.body.visible = true;
    row.pen.globalAlpha = 1;
    row.pen.globalCompositeOperation = 'source-over';
  };

  /** Moves what is on its way a little further, and draws again the rows that changed. */
  const step = (now) => {
    busy = 0;
    if (!made.isConnected) return;
    const gone = then ? Math.min(0.05, (now - then) / 1000) : 1 / 60;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const share = still ? 1 : 1 - Math.exp(-gone / 0.1);
    const slow = still ? 1 : 1 - Math.exp(-gone / 0.3); // (a book arriving takes its time)
    let left = 0;
    for (const row of rows) {
      const gap = row.eyeTo - row.eye;
      if (gap) {
        row.eye = !row.awake || Math.abs(gap) < 0.05 ? row.eyeTo : row.eye + gap * share;
        left += Math.abs(row.eyeTo - row.eye);
        stale.add(row);
      }
      for (const one of row.books) {
        // (One arriving waits its turn where it is.)
        if (one.hold) {
          if (now < one.hold) {
            if (one.hold !== Infinity) left += 1; // (until its row is in sight it has no turn yet: show() sets this going again)
            continue;
          }
          one.hold = 0;
        }
        for (const part of ['x', 'z', 'turn']) {
          const gap = one.to[part] - one.at[part];
          if (!gap) continue;
          // (What is not being drawn is simply where it is going.)
          one.at[part] = !row.awake || Math.abs(gap) < (one.glide ? 0.05 : 0.002) ? one.to[part] : one.at[part] + gap * (one.glide ? slow : share);
          left += Math.abs(one.to[part] - one.at[part]);
          stale.add(row);
        }
        if (one.glide && one.at.x === one.to.x) one.glide = false; // (it has arrived)
      }
    }
    for (const row of stale) if (row.awake) paint(row);
    stale.clear();
    then = left ? now : 0;
    if (left) again();
  };

  /** A row comes near the window: its books are made, and it is drawn. */
  const wake = (row) => {
    row.awake = true;
    row.view.width = on.renderer.domElement.width;
    row.view.height = on.renderer.domElement.height;
    let fresh = false;
    for (const one of row.books) {
      if (!one.body) {
        if (one.gap) continue; // (room made for a book, and nothing to show in it)
        build(one, on.renderer);
        fresh = true;
      }
      one.body.userData.changed = () => one.row?.awake && (stale.add(one.row), again()); // (its look has changed: its row is drawn again)
      row.group.add(one.body);
    }
    // A row with books only now made is kept out of sight until each has its name and its
    // cover (or a moment has gone by): then it comes into sight whole, not a piece at a time.
    if (!fresh) return void (row.wait || show(row));
    row.view.classList.remove('shown');
    const wait = (row.wait = {});
    Promise.race([Promise.all(row.books.map((one) => one.ready)), new Promise((done) => setTimeout(done, 700))]).then(() => {
      if (row.wait !== wait) return; // (it has been put away since, or made to wait again)
      row.wait = null;
      if (!row.awake) return;
      paint(row);
      show(row);
    });
  };
  /** A row comes into sight; and books of it that are arriving set off, the one on the
      left first and each a moment after the one before: a lower row a little after the
      row above. */
  const show = (row) => {
    row.view.classList.add('shown');
    const each = Math.min(26, 700 / Math.max(1, row.books.length));
    const from = performance.now() + rows.indexOf(row) * 110;
    row.books.forEach((one, at) => {
      if (one.hold === Infinity) one.hold = from + at * each;
    });
    again();
  };
  /** And goes far from it: what it took is given back. */
  const sleep = (row) => {
    row.awake = false;
    row.wait = null;
    row.view.classList.remove('shown');
    row.view.width = row.view.height = 0;
    for (const one of row.books) {
      if (one.gap) continue; // (what shows in it is the carried book's own)
      one.end?.();
      one.body = one.end = null;
    }
  };

  let watch = null; // which rows are near the window
  const rowOf = new Map();
  const row = () => {
    const made = { el: el('div', 'tomes3d-row'), view: el('canvas', 'tomes3d-view'), group: new THREE.Group(), books: [], eye: 0, eyeTo: 0, awake: false };
    made.pen = made.view.getContext('2d');
    made.el.append(made.view);
    made.el.addEventListener('pointermove', (e) => point(under(e, made)));
    made.el.addEventListener('pointerleave', () => point(null));
    rowOf.set(made.el, made);
    return made;
  };

  /** Lays the items out in rows of this width, and draws those near the window. */
  const size = (given) => {
    const now = typeof given === 'number' ? given : made.clientWidth;
    if (!now || now === wide) return;
    wide = now;
    lay();
  };
  /** How long a row of these books is, from the first one's edge to the last one's. */
  const long = (books) => books.reduce((sum, one) => sum + one.thick + GAP, -GAP);
  /** Puts the books in their rows afresh: at once, or (`slide`) each going over to its new place. */
  const lay = (slide) => {
    const [across, high] = on.use(wide);
    const room = Math.max(TURNED + 60, wide - TURNED);
    const lists = [];
    let used = Infinity;
    for (const one of all) {
      if (one.away) continue; // (being carried)
      const takes = one.thick + GAP;
      if (used + takes > room) {
        lists.push([]);
        used = 0;
      }
      used += takes;
      lists.at(-1).push(one);
    }
    if (!lists.length && rows.length) lists.push([]); // (its last book is being carried: its row stands empty meanwhile)
    for (const gone of rows.splice(lists.length)) {
      watch?.unobserve(gone.el);
      gone.el.remove();
    }
    lists.forEach((books, at) => {
      const here = rows[at] ?? (rows[at] = row());
      here.books = books;
      // It is looked at from off to its right, so that every book in it shows a little of its cover.
      here.eyeTo = Math.round((long(books) + GAP + TURNED) * 0.96);
      if (!slide || !here.eye) here.eye = here.eyeTo; // (as its books slide to new places, so does where it is looked at from)
      here.view.style.width = across + 'px';
      here.view.style.height = high + 'px';
      for (const one of books) one.row = here;
      here.el.append(...books.map((one) => one.key));
      if (!here.el.isConnected) made.append(here.el);
    });
    settle();
    if (!slide) for (const one of all) Object.assign(one.at, one.to); // (it does not slide into a new size)
    for (const here of rows)
      if (here.awake) {
        wake(here); // (it may have been given other books)
        paint(here);
      } else sleep(here);
    look();
  };

  /** Keeps watch on which rows are in the window or near it, within whatever scrolls them:
      those are kept drawn. (Once the shelf is on the page.) */
  const look = () => {
    if (!made.isConnected) return;
    if (!watch) {
      let root = made.parentElement;
      while (root && !/auto|scroll/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
      watch = new IntersectionObserver(
        (seen) => {
          for (const entry of seen) {
            const here = rowOf.get(entry.target);
            if (!rows.includes(here) || here.awake === entry.isIntersecting) continue;
            if (entry.isIntersecting) {
              wake(here);
              stale.add(here);
              again();
            } else sleep(here);
          }
        },
        { root, rootMargin: AWAKE },
      );
    }
    for (const here of rows) watch.observe(here.el);
  };

  // Which book the pointer is on: the one nearest the eye along the line from it.
  const ray = new THREE.Raycaster();
  const under = (e, row) => {
    if (!row?.awake) return null;
    const box = row.view.getBoundingClientRect();
    on.use(wide);
    on.aim(row.eye);
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), on.camera);
    const hit = ray.intersectObjects(row.group.children, true)[0];
    return hit ? row.books.find((one) => one.body === hit.object.parent) : null;
  };
  const point = (one) => {
    made.style.cursor = one ? 'grab' : ''; // (an open hand, as over a card)
    if (one === near) return;
    near = one;
    settle();
  };
  /** Draws one out and turns it to face you; or, if it is out already, opens it (or, where
      nothing does, puts it back); or (given none) puts back the one that is out. */
  const act = (one) => {
    if (one && one === out) {
      if (pick) return void pick(one.item);
      one = null; // (nothing opens it here: it goes back)
    }
    if (one === out) return;
    out = one;
    settle();
  };
  const press = (e) => {
    if (!made.isConnected) return mine.end();
    if (e.button || e.target.closest?.('.menu')) return;
    const one = under(e, rowOf.get(e.target.closest?.('.tomes3d-row')));
    act(one);
  };

  /** One book by itself as it stands at rest, as a picture: what goes with the pointer. */
  const alone = (one) => {
    const room = 24; // (about it: for the little of its cover that shows)
    const left = parseFloat(one.key.style.left);
    for (const other of one.row.books) if (other.body) other.body.visible = other === one;
    on.wall.visible = false;
    one.body.position.set(left + one.thick / 2, 0, 0);
    one.body.rotation.y = 0;
    on.use(wide);
    on.aim(one.row.eye);
    on.scene.add(one.row.group);
    on.renderer.render(on.scene, on.camera);
    on.scene.remove(one.row.group);
    for (const other of one.row.books) if (other.body) other.body.visible = true;
    on.wall.visible = true;
    const picture = el('canvas');
    picture.width = Math.round((one.thick + room * 2) * devicePixelRatio);
    picture.height = Math.round((TALL + room * 2) * devicePixelRatio);
    picture.getContext('2d').drawImage(on.renderer.domElement, Math.round((ROOM.side + left - room) * devicePixelRatio), Math.round((ROOM.top - room) * devicePixelRatio), picture.width, picture.height, 0, 0, picture.width, picture.height);
    picture.style.cssText = `left: ${-room}px; top: ${-room}px; width: ${one.thick + room * 2}px; height: ${TALL + room * 2}px`;
    const carried = el('div', 'tome3d-ghost');
    carried.append(picture);
    return carried;
  };
  /** Shows what a change to the books has left: the rows laid again, each book sliding over. */
  const moved = () => lay(true);
  // What carrying a book from one shelf to another asks of each (dragTome, in app.js).
  /** A book is taken up: it leaves its place, and its picture is handed over to go with
      the pointer, with how thick it is. */
  made.lift = (item) => {
    const one = all.find((one) => one.item === item);
    const carried = alone(one);
    if (out === one) out = null;
    if (near === one) near = null;
    one.away = true;
    one.body.removeFromParent();
    one.key.remove();
    moved();
    return { thick: one.thick, carried, body: one.body };
  };
  /** The room made for a carried book is closed: the book is no longer shown in it. */
  const shut = () => {
    if (!hole) return;
    if (hole.body && hole.body.parent === hole.row?.group) hole.body.removeFromParent(); // (unless another shelf has it by now)
    all.splice(all.indexOf(hole), 1);
    hole = null;
  };
  /** Room is made for a book carried over this shelf, where `before` puts it among the
      books here (`key` is the place itself, on the page, and `body` the book, shown there
      faint); or, given nothing, closed up. */
  made.room = (given) => {
    shut();
    hole = given ? { item: given.item, gap: true, thick: given.thick, key: given.key, row: null, body: given.body, at: { x: 0, z: 0, turn: 0 }, to: { x: 0, z: 0, turn: 0 } } : null;
    if (hole) {
      const next = all.findIndex((one) => !one.away && given.before(one.item));
      all.splice(next < 0 ? all.length : next, 0, hole);
    }
    moved();
  };
  /** A book carried off this shelf is set down on another: it goes for good, and what was
      made of it is handed over. */
  made.give = (item) => {
    const one = all.splice(all.findIndex((one) => one.item === item), 1)[0];
    moved();
    return { body: one.body, end: one.end, cover: one.cover, ready: one.ready };
  };
  /** The book carried is set down in the room made for it: the one taken up from here, or
      one handed over from the shelf it left. */
  made.land = (item, given) => {
    let one = all.find((one) => one.away && one.item === item);
    if (one) all.splice(all.indexOf(one), 1);
    else one = Object.assign(stand(item), given);
    one.away = false;
    one.at = { ...hole.to }; // (it is there at once, in the room made for it: it does not slide in from elsewhere)
    all.splice(all.indexOf(hole), 1, one);
    hole = null;
    moved();
  };
  made.books = () => all.filter((one) => !one.gap && !one.away).length;
  /** Whatever a carrying left undone is put right: the book taken up is back in its place,
      and room made for one is closed. */
  const mend = () => {
    made.querySelectorAll('.tome3d-hole').forEach((left) => left.remove());
    if (!hole && !all.some((one) => one.away)) return;
    shut();
    for (const one of all) one.away = false;
    moved();
  };
  const menu = (e) => {
    const one = under(e, rowOf.get(e.target.closest?.('.tomes3d-row')));
    if (!one) return;
    e.preventDefault();
    openMenu(cardMenu(one.item), { x: e.clientX, y: e.clientY });
  };
  const scheme = () => {
    for (const here of rows) stale.add(here);
    again();
  };
  document.addEventListener('pointerdown', press);
  made.addEventListener('contextmenu', menu);
  dark.addEventListener('change', scheme);
  const sized = new ResizeObserver(() => {
    size();
    look();
  });
  sized.observe(made);
  size(first || $('shelf-body').clientWidth); // (so its rows are there from the first, at the width it is about to have)

  const mine = {
    made,
    /** Whether it is a shelf of just these items, each as it is shown here, in whatever order. */
    holds(list) {
      const here = all.filter((one) => !one.gap);
      return list.length === here.length && list.every((item) => here.some((one) => one.item === item && one.mark === shelfMark(item)));
    },
    /** Its books are put in this order: each goes over to its new place. */
    order(list) {
      if (all.every((one, at) => one.item === list[at])) return;
      all.sort((a, b) => list.indexOf(a.item) - list.indexOf(b.item));
      moved();
    },
    named: () => all.forEach((one) => one.named()),
    mend,
    covered(item) {
      const one = all.find((one) => one.item === item);
      one?.cover?.();
    },
    end() {
      sized.disconnect();
      watch?.disconnect();
      document.removeEventListener('pointerdown', press);
      dark.removeEventListener('change', scheme);
      cancelAnimationFrame(busy);
      for (const one of all) one.end?.();
      standing.delete(mine);
    },
  };
  standing.add(mine);
  /** It is laid out afresh, for the width it now has and how much smaller than life it is shown. */
  made.relay = () => {
    wide = made.clientWidth || wide;
    lay();
  };
  /** How many rows it has, and how long the longest of them is. */
  made.extent = () => ({ rows: rows.length, across: Math.max(0, ...rows.map((row) => long(row.books))) });
  /** Its books arrive from the right: each row starts spread out that way, the further
      along it the further off, and once it is in sight its books draw up to their places
      one after another, slowly: the shelf putting itself in order. (The page brings each
      row's picture in from the right as well, as it comes into sight: style.css.) */
  made.arrive = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const row of rows)
      row.books.forEach((one, at) => {
        one.at = { ...one.to, x: one.to.x + Math.min(40 + at * 9, 260) }; // (no further than the picture reaches)
        one.hold = Infinity;
        one.glide = true;
      });
    for (const row of rows) if (row.view.classList.contains('shown')) show(row);
  };
  // (For looking at it from a test: to put one in a pose.)
  made.pose = (index, pose, turn = -Math.PI / 2) => {
    lean = turn;
    out = pose === 'out' ? all[index] : null;
    near = pose === 'near' ? all[index] : null;
    settle();
  };
  return made;
}

/** A book's case, seen from above: the line round it, as points with the way each faces.
    It is one length of board bent round the pages: from the back board's fore-edge up to
    the hinge, over the shoulder, across the back, and down the front board the same way,
    then home along the inside. Every edge is as round as the board is thick. (Each point:
    how far across, how far behind the back's face, and the way it faces in each.) */
function outline(thick) {
  const half = thick / 2;
  const edge = DEEP - BOARD / 2;
  const at = [];
  const marks = {};
  const arc = (x, far, reach, from, to) => {
    for (let part = 0; part <= 6; part++) {
      const turn = ((from + ((to - from) * part) / 6) * Math.PI) / 2;
      at.push([x + reach * Math.cos(turn), far + reach * Math.sin(turn), Math.cos(turn), Math.sin(turn)]);
    }
  };
  /** The hinge on one side: the cloth falls into its groove and comes up again. */
  const hinge = (side) => {
    for (let part = 0; part <= 10; part++) {
      const along = (side * (part - 5)) / 5; // (-1 at the back's side of it, 1 at the board's)
      const slope = ((-DIP / 2) * Math.PI * Math.sin(Math.PI * along)) / GROOVE;
      const long = Math.hypot(1, slope);
      at.push([side * (half - (DIP / 2) * (1 + Math.cos(Math.PI * along))), JOINT - GROOVE + GROOVE * along, side / long, slope / long]);
    }
  };
  arc(-half + BOARD / 2, edge, BOARD / 2, 0, 2); // the back board's fore-edge
  marks.last = 3;
  marks.behind = at.length + 5;
  hinge(-1);
  arc(-half + ROUND, ROUND, ROUND, 2, 3); // a shoulder
  arc(half - ROUND, ROUND, ROUND, 3, 4); // the back's face lies between the two
  marks.before = at.length + 5;
  hinge(1);
  marks.first = at.length + 3;
  arc(half - BOARD / 2, edge, BOARD / 2, 0, 2); // the front board's fore-edge
  arc(half - BOARD, BOARD, 0, 2, 1); // and so home, inside
  arc(-half + BOARD, BOARD, 0, 1, 0);
  return [at, marks];
}

/** A book's case, stood up: its back (which carries the book's name, and a little of each
    side with it), its front board (which carries the cover), and the rest, in plain cloth.
    The three meet in the grooves of the hinges and at the front board's fore-edge, and are
    lit as one: nothing shows where. */
function cased(thick, tall) {
  const [ring, marks] = outline(thick);
  const half = BOARD / 2;
  // From foot to head: how far in a point is brought, how high it is, and how far it
  // faces outwards and upwards. (A quarter round at each end.)
  const rows = [];
  for (const head of [0, 1])
    for (let part = 0; part <= 5; part++) {
      const turn = ((head ? 5 - part : part) / 5) * (Math.PI / 2);
      const up = half * (1 - Math.cos(turn));
      rows.push([half * (1 - Math.sin(turn)), head ? tall - up : up, Math.sin(turn), head ? Math.cos(turn) : -Math.cos(turn)]);
    }
  const part = (from, to, placed) => {
    const places = [];
    const faces = [];
    const pictures = [];
    const corners = [];
    let columns = 0;
    for (let at = from; ; at = (at + 1) % ring.length) {
      const [x, far, facesX, facesFar] = ring[at];
      for (const [inset, y, outwards, upwards] of rows) {
        places.push(x - facesX * inset, y, -(far - facesFar * inset));
        faces.push(facesX * outwards, upwards, -facesFar * outwards);
        pictures.push(placed(x, far), y / tall);
      }
      columns++;
      if (at === to) break;
    }
    for (let column = 0; column < columns - 1; column++)
      for (let row = 0; row < rows.length - 1; row++) {
        const here = column * rows.length + row;
        const next = here + rows.length;
        corners.push(here, next, here + 1, next, next + 1, here + 1);
      }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(faces, 3));
    made.setAttribute('uv', new THREE.Float32BufferAttribute(pictures, 2));
    made.setIndex(corners);
    return made;
  };
  const lap = JOINT - GROOVE; // how far round each side the back's picture runs
  return {
    back: part(marks.behind, marks.before, (x, far) => (x + thick / 2 + lap + Math.sign(x) * far) / (thick + lap * 2)),
    front: part(marks.before, marks.first, (x, far) => (far - JOINT) / (DEEP - JOINT)),
    rest: part(marks.first, marks.behind, () => 0),
  };
}

/** A sheet for drawing on: so many points wide and tall. */
function sheet(wide, tall) {
  const made = document.createElement('canvas');
  made.width = Math.round(wide * INK);
  made.height = Math.round(tall * INK);
  const pen = made.getContext('2d');
  pen.scale(INK, INK);
  return [made, pen];
}

let weave = null;
/** Cloth's grain, laid over a sheet's colour: fine specks of light and dark about a middle
    grey, the same on every book. */
function grain(sheet, pen) {
  if (!weave) {
    const size = 256;
    weave = document.createElement('canvas');
    weave.width = weave.height = size;
    const dots = new ImageData(size, size);
    let seed = 7;
    const chance = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let at = 0; at < size * size; at++) {
      const grey = Math.round(255 * (0.5 + (chance() + chance() + chance() - 1.5) * 0.15));
      dots.data.set([grey, grey, grey, 255], at * 4);
    }
    weave.getContext('2d').putImageData(dots, 0, 0);
  }
  pen.save();
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalCompositeOperation = 'soft-light';
  pen.fillStyle = pen.createPattern(weave, 'repeat');
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.restore();
}

/** Words cut to a length, with dots where they are cut. */
function fitted(pen, words, room) {
  if (pen.measureText(words).width <= room) return words;
  let cut = words;
  while (cut.length > 1 && pen.measureText(cut + '…').width > room) cut = cut.slice(0, -1);
  return cut.trimEnd() + '…';
}

// The sign of each kind of sheet, as the cards show it: read from the same files.
const SIGNS = new Map();
const signed = Promise.all(
  Object.entries({ article: 'document-text-bold', pdf: 'file-text-bold' }).map(async ([kind, file]) => {
    try {
      const drawn = /<path[^>]*\sd="([^"]+)"/.exec(await (await fetch(`icons/${file}.svg`)).text());
      if (drawn) SIGNS.set(kind, new Path2D(drawn[1]));
    } catch {} // (a sheet goes without)
  }),
);

const TITLE = "'Fraunces Variable', 'New York', ui-serif, Georgia, serif";
const PLAIN = "'Schibsted Grotesk Variable', -apple-system, BlinkMacSystemFont, sans-serif";

/** Makes one item to stand in the scene: a book, or a few sheets of paper on edge. (When its
    look changes, as when its cover has been read, it calls what the shelf it stands on has
    left on it: so a book handed from one shelf to another tells the one it is now on.) */
function build(one, renderer) {
  const { item, paper, thick } = one;
  const tall = paper ? THIN_TALL : TALL;
  const body = new THREE.Group();
  const kept = []; // what is to be let go of with it
  const cloth = new THREE.MeshStandardMaterial({ color: paper ? '#fbfaf6' : '#8d8a84', roughness: 0.92, metalness: 0 });
    const look = { colour: paper ? [251, 250, 246] : [141, 138, 132], ink: 'rgb(28 27 26 / 0.8)', accent: null };
  const picture = (canvas) => {
    const made = new THREE.CanvasTexture(canvas);
    made.colorSpace = THREE.SRGBColorSpace;
    made.anisotropy = renderer.capabilities.getMaxAnisotropy();
    kept.push(made);
    return made;
  };
  const add = (shape, material, x = 0, y = 0, z = 0) => {
    const made = new THREE.Mesh(shape, material);
    made.position.set(x, y, z);
    made.castShadow = made.receiveShadow = true;
    kept.push(shape);
    body.add(made);
    return made;
  };

  // Its front cover: the one its file has, or its name in type.
  const face = paper ? DEEP : DEEP - JOINT;
  const [coverSheet, coverPen] = sheet(face, tall);
  const coverPicture = picture(coverSheet);
  const cover = new THREE.MeshStandardMaterial({ map: coverPicture, roughness: 0.9, metalness: 0 });
  const typed = () => {
    coverPen.setTransform(INK, 0, 0, INK, 0, 0);
    coverPen.globalAlpha = 1;
    coverPen.fillStyle = `rgb(${look.colour.join(' ')})`;
    coverPen.fillRect(0, 0, face, tall);
    if (!paper) grain(coverSheet, coverPen);
    coverPen.fillStyle = look.ink;
    coverPen.textBaseline = 'top';
    let down = 22;
    if (paper) {
      // A sheet is headed as a card of it is: its kind's sign, and across from it how long it is.
      const sign = SIGNS.get(item.kind);
      if (sign) {
        coverPen.save();
        coverPen.translate(16, 16);
        coverPen.scale(20 / 24, 20 / 24);
        coverPen.globalAlpha = 0.72;
        coverPen.fill(sign, 'evenodd');
        coverPen.restore();
      }
      coverPen.font = `400 12px ${PLAIN}`;
      coverPen.textAlign = 'right';
      coverPen.globalAlpha = 0.72;
      coverPen.fillText(lengthOf(item), face - 16, 20);
      coverPen.textAlign = 'left';
      coverPen.globalAlpha = 1;
      down = 50;
    }
    const [size, lead] = paper ? [19, 23] : [16, 20];
    coverPen.font = `400 ${size}px ${TITLE}`;
    const lines = [''];
    for (const word of item.title.split(/\s+/)) {
      if (lines.at(-1) && coverPen.measureText(lines.at(-1) + ' ' + word).width > face - 32) lines.push(word);
      else lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + word;
    }
    for (const [at, line] of lines.slice(0, 6).entries()) coverPen.fillText(at === 5 && lines.length > 6 ? fitted(coverPen, line + '…', face - 32) : line, 16, down + at * lead);
    down += Math.min(6, lines.length) * lead;
    coverPen.globalAlpha = 0.8;
    coverPen.font = `400 ${paper ? 12 : 11}px ${PLAIN}`;
    coverPen.fillText(fitted(coverPen, [item.author, paper && item.site !== item.author ? item.site : ''].filter(Boolean).join(' · '), face - 32), 16, down + 8);
    coverPen.globalAlpha = 1;
    coverPicture.needsUpdate = true;
  };

  // Its spine: who wrote it at its head, and its name down the rest.
  let lettered = null;
  if (paper) {
    add(new THREE.BoxGeometry(thick, tall, DEEP), [cover, cloth, cloth, cloth, cloth, cloth], 0, tall / 2, -DEEP / 2);
  } else {
    const lap = JOINT - GROOVE; // (its picture runs round each side as far as the hinge)
    const [spineSheet, pen] = sheet(thick + lap * 2, tall);
    const spinePicture = picture(spineSheet);
    lettered = () => {
      pen.setTransform(INK, 0, 0, INK, 0, 0);
      pen.fillStyle = `rgb(${look.colour.join(' ')})`;
      pen.fillRect(0, 0, thick + lap * 2, tall);
      grain(spineSheet, pen);
      // (Letters run down the spine, their heads to the right.)
      pen.translate(thick / 2 + lap, 0);
      pen.rotate(Math.PI / 2);
      pen.textBaseline = 'middle';
      const [name, ...rest] = item.title.split(/:\s+|\s+[—–]\s+/);
      let from = 16;
      if (item.author && name.length <= 26) {
        pen.font = `400 11px ${PLAIN}`;
        pen.textAlign = 'left';
        pen.fillStyle = look.ink;
        pen.globalAlpha = 0.72;
        const by = fitted(pen, item.author, tall * 0.38);
        pen.fillText(by, from, 0);
        from += pen.measureText(by).width + 12;
      }
      const room = tall - 16 - from;
      const under = rest.length && thick >= 40 ? rest.join(': ') : '';
      pen.textAlign = 'center';
      pen.globalAlpha = 1;
      pen.font = `380 12.5px ${TITLE}`;
      pen.fillStyle = look.accent ?? look.ink;
      pen.fillText(fitted(pen, name, room), from + room / 2, under ? -8 : 0);
      if (under) {
        pen.font = `400 11px ${PLAIN}`;
        pen.fillStyle = look.ink;
        pen.globalAlpha = 0.72;
        pen.fillText(fitted(pen, under, room), from + room / 2, 8.75);
        pen.globalAlpha = 1;
      }
      spinePicture.needsUpdate = true;
    };
    const spine = new THREE.MeshStandardMaterial({ map: spinePicture, roughness: 0.92, metalness: 0 });
    const pages = new THREE.MeshStandardMaterial({ color: '#ebe6da', roughness: 1, metalness: 0 });
    // Its case is one piece of cloth over board, bent round the pages; they stop a little
    // short of it at the head, the foot and the fore-edge.
    const { back, front, rest } = cased(thick, tall);
    add(back, spine);
    add(front, cover);
    add(rest, cloth);
    add(new THREE.BoxGeometry(thick - BOARD * 2, tall - 6, DEEP - 7), pages, 0, tall / 2, -DEEP / 2);
    kept.push(spine, pages);
  }
  kept.push(cloth, cover);

  const again = () => {
    if (!live) return; // (it has been let go of since)
    cloth.color.set(`rgb(${look.colour.join(', ')})`);
    lettered?.();
    if (!look.covered) typed();
    body.userData.changed?.();
  };
  // Its type is drawn once the app's faces are in, and its cover once that has been read.
  const lettering = Promise.all([document.fonts.load(`380 12.5px ${TITLE}`), document.fonts.load(`400 11px ${PLAIN}`), signed]).then(again, again);
  let live = true;
  one.cover = async () => {
    if (item.cover === undefined) return void wantCover(item); // (asked for: it comes by covered())
    if (item.cover === 'none' || !item.file) return;
    try {
      const from = await createImageBitmap(new Blob([await window.api.library.cover(item.file)], { type: 'image/jpeg' }));
      if (!live) return void from.close?.();
      const [across, down] = [coverSheet.width, coverSheet.height];
      coverPen.setTransform(1, 0, 0, 1, 0, 0);
      if (from.width / from.height > 0.8) {
        // One much wider than its board is shown whole, in the middle, on the colour of its
        // own top and bottom edges.
        const few = new OffscreenCanvas(16, 16);
        const pen = few.getContext('2d', { willReadFrequently: true });
        pen.drawImage(from, 0, 0, 16, 16);
        const { data } = pen.getImageData(0, 0, 16, 16);
        const sum = [0, 0, 0];
        for (const line of [0, 15]) for (let x = 0; x < 16; x++) for (let part = 0; part < 3; part++) sum[part] += data[(line * 16 + x) * 4 + part];
        coverPen.fillStyle = `rgb(${sum.map((part) => Math.round(part / 32)).join(' ')})`;
        coverPen.fillRect(0, 0, across, down);
        const fit = Math.min(across / from.width, down / from.height);
        coverPen.drawImage(from, (across - from.width * fit) / 2, (down - from.height * fit) / 2, from.width * fit, from.height * fit);
      } else {
        // (as much of it as fills the board, from its head down and about its middle)
        const fill = Math.max(across / from.width, down / from.height);
        coverPen.drawImage(from, (across - from.width * fill) / 2, 0, from.width * fill, from.height * fill);
      }
      from.close?.();
      look.covered = true;
      coverPicture.needsUpdate = true;
      if (!paper) {
        const colour = await spineColour(item);
        if (colour) {
          look.colour = colour;
          const light = (0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2]) / 255 > 0.55;
          look.ink = light ? 'rgb(28 27 26 / 0.8)' : 'rgb(255 255 255 / 0.84)';
          look.accent = accent(item.cover, colour, light);
        }
      }
    } catch {} // (it keeps its name in type)
    if (live) again();
  };
  one.ready = Promise.all([lettering, one.cover()]); // (once it looks as it is going to)

  one.body = body;
  one.end = () => {
    live = false;
    body.removeFromParent();
    kept.forEach((part) => part.dispose());
  };
}

/** A cover's own colour for the letters on its spine, brought towards light or dark until
    it can be read on the cloth. */
function accent(cover, cloth, light) {
  if (!/^#[0-9a-f]{6}$/.test(cover)) return null;
  const shade = (one) => {
    const part = one.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * part[0] + 0.7152 * part[1] + 0.0722 * part[2];
  };
  let letters = [1, 3, 5].map((at) => parseInt(cover.slice(at, at + 2), 16));
  for (let step = 0; step < 14; step++) {
    const lit = shade(letters);
    const on = shade(cloth);
    if ((Math.max(lit, on) + 0.05) / (Math.min(lit, on) + 0.05) >= 4.5) break;
    letters = letters.map((v) => Math.round(v + ((light ? 0 : 255) - v) * 0.16));
  }
  return `rgb(${letters.join(' ')})`;
}
