// The wallpaper: a picture of your own behind the library's panels (Settings, Wallpaper). There
// is none until one is chosen, and it never lies behind what is being read.
//
// It is drawn once, when it is chosen and when the window changes size, and then lies still:
// nothing is worked out again as a page scrolls over it. Three canvases take it: the window's
// (#wallpaper); the strip under the top bar (in #mist), the same picture again, so that a
// page going up under the bar goes behind it; and the sidebar's glass (in #rail), the picture
// far out of focus. What washes over each, light or dark, is style.css's. Settings shows it
// small (`preview`), drawn the same way.

const wallpaper = (() => {
  // How the picture is drawn, and what each is called.
  const EFFECTS = [
    ['grain', 'Grain'],
    ['dither', 'Dither'],
    ['blur', 'Blur'],
  ];
  const MOST = 3200; // no more of a picture is kept than this many pixels across
  const CELL = 2; // a dither's dot, in points
  const STEPS = 7; // how many steps of lightness a dither has: the more, the fainter its dots
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const GRAIN = 0.3; // how strongly the grain lies on the picture
  const SOFT = 0.0055; // how far out of focus Blur is, as a part of the window's width
  const GLASS = 8; // the sidebar's picture is drawn this many times smaller,
  const FROST = 3.5; // and this far out of focus at that size

  const root = document.documentElement;
  const canvas = () => document.createElement('canvas');
  const place = (id) => {
    const made = canvas();
    document.getElementById(id).append(made);
    return made;
  };
  const back = place('wallpaper');
  const strip = place('mist');
  const glass = canvas();
  document.querySelector('#rail .rail-glass').append(glass);

  let picture = null; // the chosen one, ready to be drawn
  let name = ''; // what its file is called
  let why = ''; // why the last one chosen could not be used
  let effect = localStorage.getItem('wallpaper-effect');
  if (!EFFECTS.some(([id]) => id === effect)) effect = 'grain';

  /** Draws the picture over the whole of a canvas, its middle kept, with `spare` pixels past each edge. */
  const cover = (to, width, height, spare = 0) => {
    const scale = Math.max((width + 2 * spare) / picture.width, (height + 2 * spare) / picture.height);
    const w = picture.width * scale;
    const h = picture.height * scale;
    to.imageSmoothingQuality = 'high';
    to.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
  };

  // A square of film grain, made once: specks lighter and darker than a middle grey.
  let grained = null;
  const grain = () => {
    if (grained) return grained;
    grained = canvas();
    grained.width = grained.height = 256;
    const to = grained.getContext('2d');
    const dots = to.createImageData(256, 256);
    for (let i = 0; i < dots.data.length; i += 4) {
      dots.data.fill(128 + (Math.random() + Math.random() + Math.random() - 1.5) * 115, i, i + 3); // (three together: mostly near the middle)
      dots.data[i + 3] = 255;
    }
    to.putImageData(dots, 0, 0);
    return grained;
  };

  /** The picture in dots: its lightness cut into a few steps, the tones between carried by how many dots go up to the next. */
  const dither = (to, width, height, dot) => {
    const small = canvas();
    small.width = Math.ceil(width / dot);
    small.height = Math.ceil(height / dot);
    const on = small.getContext('2d', { willReadFrequently: true });
    cover(on, small.width, small.height);
    const dots = on.getImageData(0, 0, small.width, small.height);
    const { data } = dots;
    for (let y = 0, i = 0; y < small.height; y++) {
      for (let x = 0; x < small.width; x++, i += 4) {
        const light = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        const step = Math.min(1, Math.floor(light * STEPS + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / STEPS);
        const by = light > 0.004 ? step / light : 0;
        for (let c = 0; c < 3; c++) data[i + c] *= by;
      }
    }
    on.putImageData(dots, 0, 0);
    to.imageSmoothingEnabled = false;
    to.drawImage(small, 0, 0, small.width * dot, small.height * dot);
  };

  /** Draws the picture, with its effect, on a canvas that is `across` by `down` points. */
  const paint = (on, across, down) => {
    const width = (on.width = Math.round(across * devicePixelRatio));
    const height = (on.height = Math.round(down * devicePixelRatio));
    const to = on.getContext('2d');
    if (effect === 'dither') dither(to, width, height, Math.max(1, Math.round(CELL * devicePixelRatio)));
    else {
      const soft = effect === 'blur' ? width * SOFT : 0;
      if (soft) to.filter = `blur(${soft}px)`;
      cover(to, width, height, soft * 3);
      to.filter = 'none';
    }
    if (effect === 'grain') {
      const specks = to.createPattern(grain(), 'repeat');
      specks.setTransform(new DOMMatrix().scale(devicePixelRatio * 0.8));
      to.globalCompositeOperation = 'overlay';
      to.globalAlpha = GRAIN;
      to.fillStyle = specks;
      to.fillRect(0, 0, width, height);
    }
  };

  /** And as it shows through glass, for a window of that size: small, and far out of focus. */
  const frost = (on, across, down, smaller = GLASS) => {
    on.width = Math.round(across / smaller);
    on.height = Math.round(down / smaller);
    const to = on.getContext('2d');
    to.filter = `blur(${FROST}px) saturate(1.25)`;
    cover(to, on.width, on.height, FROST * 3);
  };

  let shown = null; // Settings' preview, while there is one: { node, picture, glass }
  const drawPreview = () => {
    if (!shown) return;
    const { clientWidth: across, clientHeight: down } = shown.node;
    if (!picture || !across) return;
    paint(shown.picture, across, down);
    frost(shown.glass, across, down, GLASS / 2);
  };
  const sized = new ResizeObserver(drawPreview);

  const draw = () => {
    root.toggleAttribute('data-wallpaper', Boolean(picture));
    drawPreview();
    if (!picture) return;
    paint(back, innerWidth, innerHeight);
    strip.width = back.width;
    strip.height = Math.round(44 * devicePixelRatio); // (as tall as the bar)
    strip.getContext('2d').drawImage(back, 0, 0);
    frost(glass, innerWidth, innerHeight);
    // A canvas is really drawn only when it is next shown. Looked at, it is drawn here and
    // now, so that what fades it in does not start and then wait for it.
    for (const drawn of [back, strip, glass]) {
      const spot = canvas();
      spot.width = spot.height = 1;
      const on = spot.getContext('2d', { willReadFrequently: true });
      on.drawImage(drawn, 0, 0, 1, 1, 0, 0, 1, 1);
      on.getImageData(0, 0, 1, 1);
    }
  };

  // (While the window is being resized the picture stretches with it; then it is drawn afresh.)
  let soon = 0;
  addEventListener('resize', () => {
    clearTimeout(soon);
    if (picture) soon = setTimeout(draw, 120);
  });

  /** Takes a picture, { name, bytes }, or null for none, and shows it, unless it cannot be read.
      `change` is given what draws it, to do when it is ready. */
  const take = async (given, change = (run) => run()) => {
    why = '';
    let next = null;
    if (given) {
      try {
        next = await createImageBitmap(new Blob([given.bytes]));
        if (next.width > MOST) next = await createImageBitmap(next, { resizeWidth: MOST, resizeQuality: 'high' });
      } catch {
        why = 'That picture could not be read. Try a JPEG or a PNG.';
        return false;
      }
    }
    change(() => {
      picture?.close();
      picture = next;
      name = given?.name ?? '';
      draw();
    });
    return true;
  };

  return {
    EFFECTS,
    /** Whether there is one. */
    on: () => Boolean(picture),
    /** What its file is called. */
    name: () => name,
    /** Why the last picture chosen could not be used, or ''. */
    why: () => why,
    effect: () => effect,
    setEffect(id) {
      effect = id;
      localStorage.setItem('wallpaper-effect', id);
      draw();
    },
    /** The library's window, small, on the wallpaper: its sidebar and its boxes, with shapes for what is in them. */
    preview() {
      const part = (className, ...inside) => {
        const made = document.createElement('div');
        made.className = className;
        made.append(...inside);
        return made;
      };
      const day = (tall) => {
        const made = part('mock-day');
        made.style.setProperty('--of', tall + '%');
        return made;
      };
      shown = { picture: canvas(), glass: canvas() };
      shown.node = part(
        'mock',
        part('mock-wall', shown.picture),
        part('mock-rail', part('rail-glass', shown.glass), ...[1, 2, 3, 4].map(() => part('mock-tab', part('mock-line')))),
        part('mock-box', part('mock-book'), part('mock-line'), part('mock-line')),
        part('mock-box mock-days', ...[62, 34, 22, 6, 6, 6, 6].map(day)),
        part('mock-box mock-list', ...[1, 2, 3].map(() => part('mock-row', part('mock-line'), part('mock-line'), part('mock-line')))),
      );
      shown.node.setAttribute('aria-hidden', 'true');
      shown.node.hidden = !picture;
      sized.disconnect();
      sized.observe(shown.node); // (which draws it, once it has a size)
      return shown.node;
    },
    /** Shows the one kept from before. */
    load: async () => take(await window.api.wallpaper.load()),
    /** Asks for a picture and shows it. (A test run off-screen gives the file.) */
    async choose(change, file) {
      const given = await window.api.wallpaper.choose(file);
      if (given?.why) why = given.why;
      else if (given && (await take(given, change))) window.api.wallpaper.keep();
    },
    async clear(change) {
      window.api.wallpaper.clear();
      await take(null, change);
    },
  };
})();
