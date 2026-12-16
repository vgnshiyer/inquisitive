// Fit the whole library into the window. Each row has room for one book to
// turn without pushing a neighbour onto another shelf.
import * as THREE from '../node_modules/three/build/three.module.js';
import { bind, thickness, typeReady, DEEP, TALL } from './binding.js';

const LENS = 3700;
const OUT = 166;
const GAP = 28;
const APART = 136;
const FACE = DEEP * LENS / (LENS - OUT);
const COVER = TALL * LENS / (LENS - OUT);
const { clamp, lerp } = THREE.MathUtils;

// Break rows near equal shares of the total spine width. Try another row
// only while the available height could still give us larger books.
function shelves(books, width, height) {
  const spans = books.map((item) => thickness(item) + GAP);
  const total = spans.reduce((sum, span) => sum + span, 0);
  const extra = FACE + GAP - spans.reduce((least, span) => Math.min(least, span));
  let best;
  for (let count = 1; count <= books.length; count++) {
    const high = COVER + (count - 1) * (TALL + APART);
    const scale = Math.min(height / 800, (height - 112) / high);
    if (best && scale <= best.unit) break;
    const rows = [];
    let used = 0, start = 0, left = 0, widest = 0;
    for (let i = 0; i < books.length; i++) {
      const goal = total * (rows.length + 1) / count;
      if (i > start && used + spans[i] / 2 > goal) {
        rows.push(books.slice(start, i));
        widest = Math.max(widest, used - left);
        left = used;
        start = i;
      }
      used += spans[i];
    }
    rows.push(books.slice(start));
    widest = Math.max(widest, used - left);
    const unit = Math.min(scale, (width - 112) / (widest + extra));
    if (!best || unit > best.unit) best = { unit, rows, high };
  }
  return best;
}

// The soft shadow of each book on the wall. The projected width follows the
// turning boards. Two penumbras keep the spines distinct on a continuous shelf.
const shadowShader = `
  varying vec2 st;
  uniform vec2 size;
  uniform float blur;
  void main() {
    vec2 d = (abs(st - .5) * (size + 104.) - size * .5);
    vec2 close = 1. - smoothstep(vec2(-blur), vec2(blur), d);
    vec2 soft = 1. - smoothstep(vec2(-38.), vec2(43.), d);
    float shade = .17 * close.x * close.y + .095 * soft.x * soft.y;
    gl_FragColor = vec4(.026, .017, .012, shade);
  }`;

function shadow(plane) {
  const uniforms = { size: { value: new THREE.Vector2() }, blur: { value: 16 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 st; void main(){st = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);}',
    fragmentShader: shadowShader,
  });
  const mesh = new THREE.Mesh(plane, material);
  return {
    mesh,
    set(x, y, width, lift, lens) {
      const scale = (lens + DEEP + 100) / lens;
      const h = lerp(TALL, COVER, lift);
      uniforms.size.value.set(width, h);
      uniforms.blur.value = 14 + 12 * lift;
      mesh.position.set((x + 7 + 4 * lift) * scale, (y - 9 - 5 * lift) * scale, -DEEP - 100);
      mesh.scale.set((width + 104) * scale, (h + 104) * scale, 1);
    },
  };
}

export function shelf3d(stand, { select, wantCover, onReady }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stand.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 100, LENS + 1000);
  const plane = new THREE.PlaneGeometry();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const volumes = new Map();
  let books = [], index = -1;
  let frame = 0, then = 0, disposed = false;
  let width, height, unit, lens, layout;
  let focus, near = null, drag = null;
  let yaw = 0, pitch = 0;
  let mouseX = 0, mouseY = 0;
  let ready = false, painted = false;
  const draw = () => {
    if (!disposed && !frame) frame = requestAnimationFrame(paint);
  };

  // Use the same panel colour for the on-screen shelf and the saved picture.
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  function paper() {
    renderer.setClearColor(getComputedStyle(stand.parentElement).backgroundColor);
    draw();
  }
  scheme.addEventListener('change', paper);
  paper();

  function size() {
    width = stand.clientWidth;
    height = stand.clientHeight;
    layout = null;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    if (ready) arrange(true);
  }
  const observer = new ResizeObserver(size);
  observer.observe(stand);
  size();

  function remove(item) {
    const book = volumes.get(item);
    book.binding.dispose();
    book.shadow.mesh.removeFromParent();
    book.shadow.mesh.material.dispose();
    volumes.delete(item);
  }

  // A newly cached cover changes just the jacket. Keep the motion, the shadow
  // and the pointer target intact even when several covers arrive in sequence.
  function dress(book, scale) {
    book.binding?.dispose();
    book.scale = scale;
    book.binding = bind(book.item, renderer, draw, scale);
    scene.add(book.binding.group);
  }

  function arrange(snap = false) {
    if (!books.length || width <= 112 || height <= 112) return;
    layout ??= shelves(books, width, height);
    const { rows, high } = layout;
    unit = layout.unit;
    // A longer lens for a larger library keeps the outer spines legible.
    lens = Math.max(LENS, width / unit * 2);
    camera.position.z = lens;
    camera.far = lens + 1000;
    camera.fov = 2 * Math.atan(height / unit / 2 / lens) * 180 / Math.PI;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const wanted = new Set(books);
    for (const item of volumes.keys()) if (!wanted.has(item)) remove(item);
    // Bound the total jacket texture area as the number of spines increases.
    const scale = Math.min(2, Math.sqrt(40 / books.length));
    const since = performance.now();
    const selected = books[index];
    focus = null;
    // The cover showing beside each spine takes the gap on its right.
    // A face-out book has half of that space on either side instead.
    const space = (item) => item === selected ? FACE : thickness(item);
    for (const [r, row] of rows.entries()) {
      const y = ((rows.length - 1) / 2 - r) * (TALL + APART);
      const extent = row.reduce((sum, item) => sum + space(item) + GAP, 0);
      let left = -extent / 2;
      for (const item of row) {
        let book = volumes.get(item);
        if (!book) {
          book = { item, shadow: shadow(plane), hover: 0 };
          scene.add(book.shadow.mesh);
          volumes.set(item, book);
          if (item.cover === undefined) wantCover(item);
        }
        if (book.scale !== scale) dress(book, scale);
        const x = left + (item === selected ? FACE + GAP : thickness(item)) / 2;
        const target = { x, y, turn: item === selected ? 1 : 0 };
        if (!book.at || snap || reduced.matches) book.at = { ...target };
        book.start = { ...book.at };
        book.to = target;
        book.since = since;
        if (item === selected) {
          focus = book;
          book.binding.upgrade();
          // At very small sizes the label would cover the next row.
          const below = APART * unit >= 64 ? COVER / 2 - y : high / 2;
          stand.style.setProperty('--caption-left', width / 2 + x * unit + 'px');
          stand.style.setProperty('--caption-top', height / 2 + below * unit + Math.min(22, 36 * unit) + 'px');
        }
        left += space(item) + GAP;
      }
    }
    draw();
  }

  function paint(now) {
    frame = 0;
    if (!volumes.size || !unit) return;
    const dt = then ? Math.min(70, now - then) : 16;
    let moving = false;
    const damp = (a, b, time, eps = .0005) => {
      if (reduced.matches || Math.abs(a - b) < eps) return b;
      moving = true;
      return lerp(a, b, 1 - Math.exp(-dt / time));
    };
    const held = drag?.book && drag.book === focus && drag.moved;
    stand.classList.toggle('turning', Boolean(held) || Math.abs(pitch) > .14);
    const over = focus && !reduced.matches && near === focus;
    yaw = damp(yaw, held ? drag.yaw : over ? mouseX * .16 : 0, held ? 28 : 100);
    pitch = damp(pitch, held ? drag.pitch : over ? -mouseY * .11 : 0, held ? 28 : 100);
    for (const book of volumes.values()) {
      const { at, to, start, shadow } = book;
      const { group, thick, exposure } = book.binding;
      const t = reduced.matches ? 1 : clamp((now - book.since) / 640, 0, 1);
      const ease = 1 - (1 - t) ** 3 * (1 + 3 * t);
      at.x = lerp(start.x, to.x, ease);
      at.y = lerp(start.y, to.y, ease);
      at.turn = lerp(start.turn, to.turn, ease);
      if (t < 1 && (start.x !== to.x || start.y !== to.y || start.turn !== to.turn)) moving = true;
      book.hover = damp(book.hover, near === book && focus !== book && !reduced.matches ? 1 : 0, 95);
      const { x, y, turn } = at;
      // Give every spine a sliver of its own front cover. Anchor the spine
      // to its slot, including when it is well off the camera's axis.
      const lean = -Math.atan2(x, lens) - .09;
      const angle = lerp(lean, -Math.PI / 2, turn) + (focus === book ? yaw : 0);
      const lift = OUT * turn + 125 * Math.sin(turn * Math.PI) + 123 * book.hover;
      const z = lift - lerp(DEEP / 2 * Math.cos(lean), thick / 2, turn);
      const shrink = 1 - lift / lens;
      group.position.set(x * shrink - Math.sin(lean) * DEEP / 2 * (1 - turn), y * shrink, z);
      group.rotation.set(focus === book ? pitch : 0, angle, 0, 'XYZ');
      exposure.value = .62 + .38 * Math.max(turn, book.hover);
      const projected = Math.abs(Math.cos(angle)) * thick + Math.abs(Math.sin(angle)) * DEEP;
      shadow.set(x, y, lerp(thick + 14, projected / shrink, turn), turn + .4 * book.hover, lens);
    }
    renderer.render(scene, camera);
    if (!painted) {
      painted = true;
      onReady();
    }
    then = moving ? now : 0;
    if (moving) draw();
  }

  const ray = new THREE.Raycaster();
  function under(e) {
    const x = 2 * e.clientX / width - 1;
    const y = 1 - 2 * e.clientY / height;
    ray.setFromCamera({ x, y }, camera);
    const hit = ray.intersectObjects([...volumes.values()].map((book) => book.binding.group), true)[0];
    return hit ? volumes.get(hit.object.parent.userData.item) : null;
  }
  function point(book) {
    near = book;
    stand.style.cursor = !book ? '' : book === focus ? 'grab' : 'pointer';
    draw();
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || drag || !painted) return;
    const book = under(e);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, book, moved: false };
    canvas.setPointerCapture(e.pointerId);
    stand.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!painted || !unit) return;
    if (drag) {
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      if (!drag.book) return;
      if (drag.book !== focus) select(drag.book.item);
      drag.yaw = clamp(dx / unit / 126, -Math.PI, Math.PI);
      drag.pitch = clamp(dy / unit / 240, -.84, .84);
      stand.style.cursor = 'grabbing';
      draw();
    } else {
      if (focus) {
        mouseX = clamp(((e.clientX - width / 2) / unit - focus.at.x) / (DEEP / 2), -1, 1);
        mouseY = clamp(((e.clientY - height / 2) / unit + focus.at.y) / (TALL / 2), -1, 1);
      }
      point(under(e));
    }
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) point(null); });
  canvas.addEventListener('lostpointercapture', () => { drag = null; draw(); });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== drag?.id) return;
    const { book, moved } = drag;
    drag = null;
    point(null);
    if (moved) return;
    if (book || focus) select(book && book !== focus ? book.item : null);
  });

  typeReady.then(() => {
    if (disposed) return;
    ready = true;
    arrange(true);
  });
  canvas.addEventListener('webglcontextrestored', draw);
  return {
    show(list, at) {
      if (list !== books) layout = null;
      books = list;
      index = at;
      if (drag?.book?.item !== books[at]) drag = null;
      point(null);
      if (ready) arrange();
    },
    covered(item) {
      const book = volumes.get(item);
      if (!book) return;
      dress(book, book.scale);
      if (book === focus) book.binding.upgrade();
      draw();
    },
    save() {
      renderer.render(scene, camera);
      canvas.toBlob((png) => {
        if (!png) return;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(png);
        link.download = 'My library.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      });
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const item of volumes.keys()) remove(item);
      plane.dispose();
      scheme.removeEventListener('change', paper);
      renderer.dispose();
    },
  };
}
