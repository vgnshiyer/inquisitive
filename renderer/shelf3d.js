// A single, continuous shelf. Only the books in and just beyond the window need a
// binding. The canvas is idle once the last book and the lighting come to rest.
import * as THREE from '../node_modules/three/build/three.module.js';
import { bind, typeReady, DEEP, TALL } from './binding.js';

const LENS = 3700;
const OUT = 166;
const GAP = 32;
const SCREEN = 900;
const { clamp, lerp } = THREE.MathUtils;

const groundShader = `
  varying vec2 st;
  uniform vec3 tint;
  void main() {
    vec3 v = fract(gl_FragCoord.xyx * vec3(.1031, .103, .0973));
    v += dot(v, v.yzx + 33.33);
    float noise = fract((v.x + v.y) * v.z) - .5;
    float falloff = 1.13 - .48 * distance(st, vec2(.39, .72));
    gl_FragColor = vec4(tint * falloff + .041 * noise, 1.);
  }`;

// The soft shadow of each book on the wall. The projected width follows the
// turning boards. Two penumbras keep the spines distinct on a continuous shelf.
const shadowShader = `
  varying vec2 st;
  uniform vec2 size;
  uniform float blur;
  void main() {
    vec2 d = (abs(st - .5) * (size + 104.) - size * .5);
    float fine = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
    float shade = .29 * (1. - smoothstep(-blur, blur, fine))
                + .14 * (1. - smoothstep(-38., 48., fine));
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
    set(x, width, lift) {
      const scale = (LENS + DEEP + 100) / LENS;
      const h = TALL + 18 * lift;
      uniforms.size.value.set(width, h);
      uniforms.blur.value = 15 + 9 * lift;
      mesh.position.set((x + 12 + 26 * lift) * scale, (-76 - 28 * lift) * scale, -DEEP - 100);
      mesh.scale.set((width + 104) * scale, (h + 104) * scale, 1);
    },
  };
}

export function shelf3d(stand, { select, step, take, wantCover, onReady }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stand.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(SCREEN / 2 / LENS) * 180 / Math.PI, 1, 100, LENS + 1000);
  camera.position.z = LENS;
  const plane = new THREE.PlaneGeometry();
  const tint = new THREE.Color();
  const backdrop = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    uniforms: { tint: { value: tint } },
    depthWrite: false,
    vertexShader: 'varying vec2 st; void main(){st = uv; gl_Position = vec4(position.xy * 2., .9999, 1.);}',
    fragmentShader: groundShader,
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  scene.add(backdrop);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const volumes = new Map();
  let books = [], index = 0;
  let frame = 0, then = 0, disposed = false;
  let width, height, unit;
  let focus, near = null, drag = null;
  let yaw = 0, pitch = 0;
  let mouseX = 0, mouseY = 0;
  let ready = false, painted = false;
  const draw = () => {
    if (!disposed && !frame) frame = requestAnimationFrame(paint);
  };

  function size() {
    width = stand.clientWidth;
    height = stand.clientHeight;
    unit = Math.min(height / SCREEN, width / 950);
    if (!unit) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.fov = 2 * Math.atan(height / unit / 2 / LENS) * 180 / Math.PI;
    camera.setViewOffset(width, height, 0, -height * .014, width, height);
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
  function feature(book) {
    book.binding.upgrade();
    stand.parentElement.style.setProperty('--foil', book.binding.style.foil);
  }

  function arrange(snap = false) {
    if (!unit || !books.length) return;
    const count = books.length;
    const wanted = new Set();
    const middle = DEEP / 2 * LENS / (LENS - OUT);
    const since = performance.now();
    function put(offset, edge) {
      const side = Math.sign(offset);
      const item = books[(index + count + offset) % count];
      wanted.add(item);
      let book = volumes.get(item);
      if (!book) {
        book = { item, shadow: shadow(plane), hover: 0 };
        // Lower resolution for the outer, nearly edge-on boards of a long row.
        dress(book, count > 9 && Math.abs(offset) > 2 ? 1 : 2);
        scene.add(book.shadow.mesh);
        volumes.set(item, book);
        if (item.cover === undefined) wantCover(item);
      }
      if (!side && book.scale === 1) dress(book, 2);
      const { thick } = book.binding;
      const x = side * (edge + GAP + thick / 2);
      const target = { x, turn: side ? 0 : 1 };
      if (!book.at || (side && book.offset * side < 0 && Math.abs(book.offset - offset) > count / 2)) {
        // The book passing round the end enters from the outside, never through the center.
        book.at = { x: x + side * 112, turn: target.turn };
        book.hover = 0;
      }
      if (snap || reduced.matches) book.at = { ...target };
      book.offset = offset;
      book.start = { ...book.at };
      book.to = target;
      book.since = since;
      if (!side) {
        focus = book;
        feature(book);
      }
      return edge + GAP + thick;
    }
    put(0, 0);
    for (const side of [-1, 1]) {
      const limit = side < 0 ? Math.floor((count - 1) / 2) : Math.floor(count / 2);
      let edge = middle;
      for (let n = 1; n <= limit && edge < width / (2 * unit) + 112; n++) edge = put(n * side, edge);
    }
    for (const item of volumes.keys()) if (!wanted.has(item)) remove(item);
    if (snap) tint.copy(focus.binding.style.ground);
    draw();
  }

  function paint(now) {
    frame = 0;
    if (!focus || !unit) return;
    const dt = then ? Math.min(70, now - then) : 16;
    let moving = false;
    const damp = (a, b, time, eps = .0005) => {
      if (reduced.matches || Math.abs(a - b) < eps) return b;
      moving = true;
      return lerp(a, b, 1 - Math.exp(-dt / time));
    };
    for (const c of ['r', 'g', 'b']) tint[c] = damp(tint[c], focus.binding.style.ground[c], 175);
    const held = drag?.turning && drag.moved;
    const over = !reduced.matches && near === focus;
    yaw = damp(yaw, held ? drag.yaw : over ? mouseX * .16 : 0, held ? 28 : 100);
    pitch = damp(pitch, held ? drag.pitch : over ? -mouseY * .11 : 0, held ? 28 : 100);
    for (const book of volumes.values()) {
      const { at, to, start, shadow } = book;
      const { group, thick, exposure } = book.binding;
      const t = reduced.matches ? 1 : clamp((now - book.since) / 640, 0, 1);
      const ease = 1 - (1 - t) ** 3 * (1 + 3 * t);
      at.x = lerp(start.x, to.x, ease);
      at.turn = lerp(start.turn, to.turn, ease);
      if (t < 1 && (start.x !== to.x || start.turn !== to.turn)) moving = true;
      book.hover = damp(book.hover, near === book && focus !== book && !reduced.matches ? 1 : 0, 95);
      // Pull clear of the surrounding spines as the book turns. Its pivot is
      // the center of the page block. Both faces return to the same plane.
      const { x, turn } = at;
      const swivel = focus === book ? yaw : 0;
      const angle = -turn * Math.PI / 2 + swivel;
      const z = lerp(-DEEP / 2, OUT - thick / 2, turn) + 125 * Math.sin(turn * Math.PI) + 123 * book.hover;
      group.position.set(x, 0, z);
      group.rotation.set(focus === book ? pitch : 0, angle, 0, 'XYZ');
      exposure.value = .62 + .38 * Math.max(turn, book.hover);
      const projected = Math.abs(Math.cos(angle)) * thick + Math.abs(Math.sin(angle)) * DEEP;
      shadow.set(x, projected + 22 * (1 - turn), turn + .4 * book.hover);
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
    if (e.button || drag || !focus) return;
    const book = under(e);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, book, turning: book === focus, moved: false };
    canvas.setPointerCapture(e.pointerId);
    stand.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!focus || !unit) return;
    if (drag) {
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      drag.yaw = clamp(dx / unit / 126, -Math.PI, Math.PI);
      drag.pitch = clamp(dy / unit / 240, -.84, .84);
      stand.style.cursor = 'grabbing';
      draw();
    } else {
      mouseX = clamp((e.clientX - width / 2) / unit / (DEEP / 2), -1, 1);
      mouseY = clamp((e.clientY - height * .514) / unit / (TALL / 2), -1, 1);
      point(under(e));
    }
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) point(null); });
  canvas.addEventListener('lostpointercapture', () => { drag = null; draw(); });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== drag?.id) return;
    const { x, book, turning, moved } = drag;
    drag = null;
    point(null);
    if (moved) {
      if (!turning && Math.abs(e.clientX - x) > 36) step(Math.sign(x - e.clientX));
    } else if (book === focus) take();
    else if (book && books.includes(book.item)) select(book.item);
  });

  let wheel = 0, last = 0, stepped = 0;
  stand.addEventListener('wheel', (e) => {
    if (drag || !focus || e.ctrlKey || books.length === 1) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.timeStamp - last > 135 || Math.sign(delta) !== Math.sign(wheel)) wheel = 0;
    last = e.timeStamp;
    if (Math.abs(wheel) >= 44 && Math.abs(delta) < 48) return;
    if (Math.abs(wheel) >= 44 && e.timeStamp - stepped < 370) return;
    if (Math.abs(wheel) >= 44) wheel = 0;
    wheel += delta * (e.deltaMode ? 18 : 1);
    if (Math.abs(wheel) >= 44) {
      stepped = last;
      step(Math.sign(wheel));
    }
  });

  typeReady.then(() => {
    if (disposed) return;
    ready = true;
    arrange(true);
  });
  canvas.addEventListener('webglcontextrestored', draw);
  return {
    show(list, at) {
      books = list;
      index = at;
      drag = null;
      point(null);
      if (ready) arrange();
    },
    covered(item) {
      const book = volumes.get(item);
      if (!book) return;
      dress(book, book.scale);
      if (book === focus) feature(book);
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
      backdrop.material.dispose();
      renderer.dispose();
    },
  };
}
