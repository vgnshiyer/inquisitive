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
// Home's tile looks through a shorter lens, so a raised book is seen a little wider there.
const HOME_LENS = 2400;
const FRONT = DEEP * HOME_LENS / (HOME_LENS - OUT);
const { clamp, lerp, smoothstep } = THREE.MathUtils;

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

const SORT_MS = 960;
const CLEARANCE = DEEP + 64;
const sameOrder = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

// Books can travel together if they keep their left/right or top/bottom
// separation for the whole slide. With one common easing curve it's enough
// to check both endpoints. Give crossing paths a full book's depth apart.
function separate(volumes, focus) {
  const layers = [];
  for (const book of volumes.values()) {
    const { start, to } = book;
    const fits = (other) =>
      (start.right <= other.start.left && to.right <= other.to.left) ||
      (start.left >= other.start.right && to.left >= other.to.right) ||
      (start.y > other.start.y && to.y > other.to.y) ||
      (start.y < other.start.y && to.y < other.to.y);
    const layer = layers.find((group) => group.every(fits));
    if (layer) layer.push(book);
    else layers.push([book]);
  }
  // Keep the largest group on the shelf and the displayed cover in front.
  layers.sort((a, b) => Number(a.includes(focus)) - Number(b.includes(focus)) || b.length - a.length);
  for (const [i, layer] of layers.entries()) {
    for (const book of layer) book.depth = i * CLEARANCE;
  }
  return (layers.length - 1) * CLEARANCE;
}

// The silhouette of a box under parallel light has three pairs of edges.
// Project the binding's half-axes onto the wall, then soften the distance
// to those edges. This follows the actual boards even during a drag.
const shadowShader = `
  varying vec2 p, clip;
  uniform vec2 a, b, c;
  uniform float blur, strength;
  uniform vec3 panel;
  float edge(vec2 axis, vec2 u, vec2 v) {
    vec2 n = vec2(-axis.y, axis.x) / max(length(axis), .001);
    return abs(dot(p, n)) - abs(dot(u, n)) - abs(dot(v, n));
  }
  void main() {
    vec3 d = vec3(edge(a,b,c), edge(b,a,c), edge(c,a,b));
    vec3 umbra = 1. - smoothstep(vec3(-blur), vec3(blur), d);
    vec3 soft = 1. - smoothstep(vec3(-2.5 * blur), vec3(2.5 * blur), d);
    float shade = .8 * umbra.x * umbra.y * umbra.z + .2 * soft.x * soft.y * soft.z;
    shade *= 1. - smoothstep(.905, 1., max(abs(clip.x), abs(clip.y)));
    #ifdef FEATURED
      gl_FragColor = vec4(0., 0., 0., strength * shade);
    #else
      gl_FragColor = vec4(panel * (1. - strength * shade), 1.);
    #endif
  }`;

function shadow(plane, panel, featured) {
  const uniforms = {
    panel: { value: panel }, blur: { value: 0 }, strength: { value: 0 },
    a: { value: new THREE.Vector2() }, b: { value: new THREE.Vector2() }, c: { value: new THREE.Vector2() },
  };
  const material = new THREE.ShaderMaterial({
    // Home casts onto the blurred cover underneath the transparent canvas.
    // On the shelf, adjacent shadows merge against a solid backdrop.
    defines: featured ? { FEATURED: 1 } : {},
    uniforms, transparent: true, depthWrite: false,
    blending: featured ? THREE.NormalBlending : THREE.CustomBlending, blendEquation: THREE.MinEquation,
    vertexShader: `
      varying vec2 p, clip;
      void main() {
        p = position.xy * vec2(modelMatrix[0].x, modelMatrix[1].y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        clip = gl_Position.xy / gl_Position.w;
      }`,
    fragmentShader: shadowShader,
  });
  const mesh = new THREE.Mesh(plane, material);
  const axis = new THREE.Vector3();
  return {
    mesh,
    set(group, thick, lens, light, raised) {
      const { x, y, z } = group.position;
      const wall = DEEP + 100;
      const scale = (lens + wall) / lens;
      const distance = Math.min(wall + z, featured ? 250 : 485);
      const dx = light.x * scale, dy = light.y * scale;
      const project = (out, u, v, w) => {
        axis.set(u, v, w).multiply(group.scale).applyQuaternion(group.quaternion);
        return out.value.set(axis.x + axis.z * dx, axis.y + axis.z * dy);
      };
      const a = project(uniforms.a, thick / 2, 0, 0);
      const b = project(uniforms.b, 0, TALL / 2, 0);
      const c = project(uniforms.c, 0, 0, DEEP / 2);
      const blur = (15 + 11 * raised) * scale;
      uniforms.blur.value = blur;
      uniforms.strength.value = featured ? .34 : (panel.r < .4 ? .54 : .27) / (1 + .35 * raised);
      mesh.position.set(x + dx * distance, y + dy * distance, -wall);
      mesh.scale.set(2 * (Math.abs(a.x) + Math.abs(b.x) + Math.abs(c.x)) + 5 * blur,
                     2 * (Math.abs(a.y) + Math.abs(b.y) + Math.abs(c.y)) + 5 * blur, 1);
    },
  };
}

export function shelf3d(stand, { select, openSelected, wantCover, onReady, featured = null }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !!featured });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stand.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 100, LENS + 1000);
  const plane = new THREE.PlaneGeometry();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panel = new THREE.Color();
  const light = new THREE.Vector2(.18, -.225);
  const pointer = new THREE.Vector2();
  const volumes = new Map();
  let books = featured ? [featured] : [], index = featured ? 0 : -1;
  let frame = 0, then = 0, disposed = false;
  let width, height, unit, lens, layout;
  let sort = null;
  let focus, near = null, drag = null;
  let yaw = 0, pitch = 0;
  let keyboard = null;
  let mouseX = 0, mouseY = 0;
  let ready = false, painted = false;
  const draw = () => {
    if (!disposed && !frame) frame = requestAnimationFrame(paint);
  };

  // Use the same panel colour for the on-screen shelf and the saved picture.
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  function paper() {
    panel.setStyle(getComputedStyle(stand.parentElement).backgroundColor);
    renderer.setClearColor(panel);
    panel.convertLinearToSRGB();
    draw();
  }
  if (!featured) {
    scheme.addEventListener('change', paper);
    paper();
  }

  // Home's tile holds one book, or a short row of them with one raised. The row is
  // measured with its thinnest book raised, so it fits whichever one is.
  const alone = () => Boolean(featured) && books.length < 2;
  const featureScale = () => {
    if (alone()) return Math.min(height / 810, width / 580);
    const spans = books.map((item) => thickness(item) + GAP);
    const row = spans.reduce((sum, span) => sum + span, FRONT + GAP - Math.min(...spans));
    return Math.min(height / 810, width / (row + 96));
  };
  function size() {
    const w = stand.clientWidth, h = stand.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    if (!w || !h || (w === width && h === height && ratio === renderer.getPixelRatio())) return;
    width = w;
    height = h;
    renderer.setDrawingBufferSize(width, height, ratio);
    // Resizing a WebGL canvas clears it. While the sidebar slides, keep the
    // same book and paint the new camera view before the browser composites.
    if (featured && painted) {
      unit = featureScale();
      if (layout) layout.unit = unit;
      view(unit);
      renderer.render(scene, camera);
      return;
    }
    layout = sort = null;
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
    book.binding = bind(book.item, renderer, draw, scale, light);
    scene.add(book.binding.group);
  }

  // Extend the lens for wide shelves and deep groups of moving books.
  function view(scale, travel = 0) {
    lens = featured ? HOME_LENS : Math.max(LENS, width / scale * 2, travel * 8.5);
    camera.position.z = lens;
    camera.far = lens + 1000;
    camera.fov = 2 * Math.atan(height / scale / 2 / lens) * 180 / Math.PI;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function arrange(snap = false, previous = null) {
    if (!books.length || width <= 112 || height <= 112) return;
    // Home has one permanently selected book. Leave room for the corners
    // to turn and the shadow to fall below it, even in a short window.
    layout ??= featured
      ? { rows: [books], unit: featureScale() }
      : shelves(books, width, height);
    const { rows, high } = layout;
    const oldUnit = unit;
    unit = layout.unit;
    view(unit);

    const wanted = new Set(books);
    for (const item of volumes.keys()) if (!wanted.has(item)) remove(item);
    // Bound the total jacket texture area as the number of spines increases.
    const scale = featured ? 1.6 : Math.min(2, Math.sqrt(40 / books.length));
    const since = performance.now();
    const selected = books[index];
    focus = null;
    // Reserve the gap on the side of the spine where the jacket shows.
    const space = (item) => item === selected ? (featured ? FRONT : FACE) : thickness(item);
    for (const [r, row] of rows.entries()) {
      const y = featured ? -9 : ((rows.length - 1) / 2 - r) * (TALL + APART);
      const extent = row.reduce((sum, item) => sum + space(item) + GAP, 0);
      let left = -extent / 2;
      const picked = row.indexOf(selected);
      const middle = picked < 0 ? row.length / 2 : picked;
      for (const [i, item] of row.entries()) {
        let book = volumes.get(item);
        if (!book) {
          book = { item, shadow: shadow(plane, panel, !!featured), hover: 0 };
          scene.add(book.shadow.mesh);
          volumes.set(item, book);
          if (item.cover === undefined) wantCover(item);
        }
        if (book.scale !== scale) dress(book, scale);
        const span = space(item) + GAP;
        const side = item === selected ? 0 : i < middle ? -1 : 1;
        const x = left + (span + side * GAP) / 2;
        const target = { x, y, side, turn: item === selected ? 1 : 0, left, right: left + span };
        if (!book.at || snap || reduced.matches) book.at = { ...target };
        book.from = { ...book.at };
        book.start = previous ? book.to : book.from;
        book.to = target;
        book.since = since;
        if (item === selected) focus = book;
        if (item === selected && !featured) {
          book.binding.upgrade();
          // At very small sizes the label would cover the next row.
          const below = APART * unit >= 64 ? COVER / 2 - y : high / 2;
          stand.style.setProperty('--caption-left', width / 2 + x * unit + 'px');
          stand.style.setProperty('--caption-top', height / 2 + below * unit + Math.min(22, 36 * unit) + 'px');
        }
        left += span;
      }
    }
    if (previous) {
      sort = { previous, next: books, oldUnit, since, forward: true, depth: separate(volumes, focus) };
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
    light.x = damp(light.x, .18 - .08 * pointer.x, 96);
    light.y = damp(light.y, -.225 - .066 * pointer.y, 96);
    // Pull out, slide only once clear, then reseat. Extend the lens for
    // complicated permutations so even the front layer fits in the frame.
    let slide, raised = 0, slant = .08;
    if (sort) {
      const elapsed = reduced.matches ? 1 : clamp((now - sort.since) / SORT_MS, 0, 1);
      const t = sort.forward ? elapsed : 1 - elapsed;
      slide = smoothstep(t, .26, .74);
      raised = smoothstep(Math.min(t, 1 - t), 0, .26);
      const travel = sort.depth * raised;
      const scale = lerp(sort.oldUnit, unit, slide);
      view(scale * (1 - .07 * raised), travel);
      // Keep even the front layer's sideways travel within a third of a gap.
      if (travel) slant = Math.min(slant, GAP / (3 * travel));
      if (elapsed === 1) {
        // Start any selection made during the sort from the seated position.
        for (const book of volumes.values()) book.at = { ...(sort.forward ? book.to : book.start) };
        sort = null;
        arrange();
      } else moving = true;
    }
    const held = !sort && drag?.book && drag.book === focus && drag.moved;
    stand.classList.toggle('turning', Boolean(held || sort) || Math.abs(pitch) > .14);
    const over = !sort && focus && !reduced.matches && near === focus;
    const pose = held ? drag : keyboard;
    yaw = damp(yaw, pose?.yaw ?? (over ? mouseX * .16 : 0), held ? 28 : 100);
    pitch = damp(pitch, pose?.pitch ?? (over ? -mouseY * .11 : 0), held ? 28 : 100);
    for (const book of volumes.values()) {
      const { at, from, to, start, shadow } = book;
      const { group, thick, exposure } = book.binding;
      // Keep the original three-quarter view on Home as the resting pose.
      if (alone()) {
        group.position.y = at.y;
        group.rotation.set(.08 + pitch, -Math.PI / 2 + .44 + yaw, 0, 'XYZ');
        shadow.set(group, thick, lens, light, 1);
        continue;
      }
      // Finish any interrupted cover turn during the initial withdrawal.
      const t = reduced.matches ? 1 : clamp((now - book.since) / (sort ? 160 : 640), 0, 1);
      const ease = 1 - (1 - t) ** 3 * (1 + 3 * t);
      const target = sort && t < 1 ? start : to;
      const origin = sort && t === 1 ? start : from;
      const fraction = sort && t === 1 ? slide : ease;
      at.x = lerp(origin.x, target.x, fraction);
      at.y = lerp(origin.y, target.y, fraction);
      at.side = lerp(origin.side, target.side, fraction);
      at.turn = lerp(origin.turn, target.turn, fraction);
      if (t < 1 && (start.x !== to.x || start.y !== to.y || start.turn !== to.turn || start.side !== to.side)) moving = true;
      const { x, y, side, turn } = at;
      // Start the turn at the actual hover depth, without first sliding back in.
      if (focus !== book) {
        const hovering = !sort && near === book && !reduced.matches;
        book.hover = damp(book.hover, hovering ? 1 : 0, hovering ? 112 : 85);
      } else if (turn === 1) book.hover = 0;
      // Both sides recede towards the middle of the shelf. Each book slides
      // along its binding, so its spine and fore-edge travel at different speeds.
      const carry = sort ? raised * book.depth : 0;
      const rise = sort ? carry / Math.max(sort.depth, 1) : 0;
      const slot = x - side * GAP / 2 * raised;
      const offset = slant * side;
      const lean = -Math.atan2(x, lens) + offset;
      const lift = OUT * turn + 125 * Math.sin(turn * Math.PI);
      const shrink = 1 - (lift + carry) / lens;
      // Pivot about the middle of the part still between the neighbouring
      // books. As the spine comes free it can turn a little and tip forward.
      const h = smoothstep(book.hover, 0, 1) * (1 - turn) * (1 - raised);
      const pull = 146 * h;
      const tilt = (y > 0 ? -.023 : .023) * h;
      const swivel = lean + side * .066 * h * h;
      const pivot = (pull - DEEP * (1 - turn)) / 2;
      // Give the neighbouring spines time to clear the turning board.
      const angle = lerp(swivel, -Math.PI / 2, turn * turn);
      const inspect = focus === book ? smoothstep(turn, .45, .95) : 0;
      group.position.set(
        slot * shrink + offset * carry + Math.sin(lean) * pivot + Math.sin(swivel) * pull / 2,
        y * shrink + 42 * rise + 4 * h,
        lift + carry + Math.cos(lean) * pivot + Math.cos(swivel) * pull / 2 - turn * thick / 2,
      );
      group.scale.setScalar(1 - turn * carry / lens);
      // On Home the raised book rests in the same three-quarter view as a book alone there.
      const rest = featured ? inspect : 0;
      group.rotation.set(inspect * pitch + .08 * rest, angle + inspect * yaw + .44 * rest, 0, 'XYZ');
      if (tilt) group.rotateX(tilt);
      exposure.value = .62 + .38 * Math.max(turn + h, rise) - .25 * (raised - rise);
      book.binding.reveal.value = pull + DEEP * (turn + rise);
      shadow.set(group, thick, lens, light, turn + .55 * h + 2 * rise);
    }
    renderer.render(scene, camera);
    // A turn or sort can move a book under a stationary mouse.
    if (!moving && !drag && cursorAt) hand(under(cursorAt));
    if (!painted) {
      painted = true;
      onReady();
    }
    then = moving ? now : 0;
    if (moving) draw();
  }

  // Home can scroll or change width as the sidebar opens. Read the current
  // bounds for both the light (whole tile) and picking (canvas only).
  function relative(e, element) {
    const rect = element.getBoundingClientRect();
    return { x: 2 * (e.clientX - rect.left) / rect.width - 1, y: 1 - 2 * (e.clientY - rect.top) / rect.height };
  }
  function illuminate(e) {
    if (e.pointerType === 'touch' || reduced.matches) return;
    const { x, y } = relative(e, stand.parentElement);
    pointer.set(clamp(x, -1, 1), clamp(y, -1, 1));
    draw();
  }
  function resetLight() {
    pointer.set(0, 0);
    draw();
  }
  stand.parentElement.addEventListener('pointermove', illuminate);
  stand.parentElement.addEventListener('pointerleave', resetLight);

  const ray = new THREE.Raycaster();
  function under(e) {
    ray.setFromCamera(relative(e, canvas), camera);
    const hit = ray.intersectObjects([...volumes.values()].map((book) => book.binding.group), true)[0];
    return hit ? volumes.get(hit.object.parent.userData.item) : null;
  }
  let cursorAt = null;
  function hand(book) {
    canvas.style.cursor = !book ? '' : featured && book !== focus ? 'pointer' : 'grab';
  }
  function point(e, hover = true) {
    cursorAt = e && { clientX: e.clientX, clientY: e.clientY };
    const book = e && under(e);
    hand(book);
    near = hover && !sort ? book : null;
    draw();
  }
  if (featured) {
    const reset = () => {
      keyboard = near = null;
      draw();
    };
    stand.addEventListener('blur', reset);
    stand.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || drag) return;
      if (e.key === 'Escape') return reset();
      const turn = { ArrowLeft: [-.4, 0], ArrowRight: [.4, 0], ArrowUp: [0, -.2], ArrowDown: [0, .2] }[e.key];
      if (!turn) return;
      e.preventDefault();
      keyboard ??= { yaw, pitch };
      keyboard.yaw = clamp(keyboard.yaw + turn[0], -Math.PI, Math.PI);
      keyboard.pitch = clamp(keyboard.pitch + turn[1], -.84, .84);
      draw();
    });
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || drag || sort || !painted) return;
    const book = under(e);
    if (featured && !book) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, book, moved: false, startYaw: yaw, startPitch: pitch };
    canvas.setPointerCapture(e.pointerId);
    // Home gets native focus on mousedown, keeping the focus ring for keyboard input.
    if (!featured) stand.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!painted || !unit) return;
    if (drag) {
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      if (!drag.book) return;
      keyboard = null;
      if (drag.book.item !== books[index]) select?.(drag.book.item);
      drag.yaw = drag.startYaw + clamp(dx / unit / 126, -Math.PI, Math.PI);
      drag.pitch = clamp(drag.startPitch + dy / unit / 240, -.84, .84);
      canvas.style.cursor = 'grabbing';
      draw();
    } else {
      if (focus && !sort) {
        const { x, y } = relative(e, canvas);
        mouseX = clamp((x * width / 2 / unit - focus.at.x) / (DEEP / 2), -1, 1);
        mouseY = clamp((focus.at.y - y * height / 2 / unit) / (TALL / 2), -1, 1);
      }
      point(e);
    }
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) point(null); });
  canvas.addEventListener('lostpointercapture', () => {
    if (!drag) return;
    drag = null;
    point(null);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== drag?.id) return;
    const { book, moved, x, y } = drag;
    drag = null;
    point(e, false);
    if (moved || sort || Math.hypot(e.clientX - x, e.clientY - y) >= 5) return;
    // On Home a press on the raised book resumes it, and one on another brings that one up.
    if (featured) return book === focus ? openSelected?.() : select?.(book.item);
    if (book && book === focus) return openSelected();
    if (book || focus) select(book?.item ?? null);
  });

  typeReady.then(() => {
    if (disposed) return;
    ready = true;
    arrange(true);
  });
  canvas.addEventListener('webglcontextrestored', draw);
  return {
    show(list, at) {
      const previous = books;
      const reorder = ready && !reduced.matches && list.length === books.length
        && !sameOrder(list, books) && list.every((item) => volumes.has(item));
      if (list !== books) layout = null;
      books = list;
      index = at;
      if (reorder || drag?.book?.item !== books[at]) drag = null;
      near = null;
      draw();
      if (sort) {
        // A second press retraces the same paths from the current frame.
        const forward = sameOrder(books, sort.next);
        if (forward || sameOrder(books, sort.previous)) {
          if (forward !== sort.forward) {
            const now = performance.now();
            sort.since = now - Math.max(0, SORT_MS - (now - sort.since));
            sort.forward = forward;
          }
          return;
        }
        sort = null;
      }
      if (ready) arrange(false, reorder ? previous : null);
    },
    covered(item) {
      const book = volumes.get(item);
      if (!book) return;
      dress(book, book.scale);
      if (book === focus && !featured) book.binding.upgrade();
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
      stand.parentElement.removeEventListener('pointermove', illuminate);
      stand.parentElement.removeEventListener('pointerleave', resetLight);
      cancelAnimationFrame(frame);
      for (const item of volumes.keys()) remove(item);
      plane.dispose();
      scheme.removeEventListener('change', paper);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
