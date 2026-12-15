// A case-bound book. The jacket is one continuous print, from the back fore-edge
// across the spine to the front fore-edge. Dimensions are in the shelf's scene units.
import * as THREE from '../node_modules/three/build/three.module.js';

export const TALL = 566;
export const DEEP = 380;
const BOARD = 5;
const ROUND = 5;
const JOINT = 20;
const GROOVE = 5;
const DIP = 1.8;
const SERIF = "'Fraunces Variable', Georgia, serif";
const SANS = "'Schibsted Grotesk Variable', sans-serif";

const thickness = (item) => Math.round(THREE.MathUtils.clamp(31 + 7 * Math.log2(item.pages / 8 || item.sections || 35), 52, 87));

// Most EPUBs have only a front cover. Choose bookcloth and a contrasting stamp from
// the cover's hue. Give numbered volumes distinct bindings even with identical covers.
const cloths = [
  ['#71302d', '#ffda94'], ['#284755', '#edcb8e'], ['#205448', '#f6d193'],
  ['#bc643c', '#ffebbb'], ['#393753', '#ffc8ad'], ['#c7a36e', '#282327'],
  ['#ede4cf', '#b94319'], ['#253756', '#f7d7a0'], ['#49342c', '#f4c680'],
];
function volumeNumber(value) {
  if (/^\d+$/.test(value)) return Number(value);
  const roman = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const digits = [...value.toUpperCase()].map((c) => roman[c]);
  return digits.reduce((sum, v, i) => sum + (v < digits[i + 1] ? -v : v), 0);
}

function clothFor(cover, fallback) {
  if (!/^#[0-9a-f]{6}$/i.test(cover)) return fallback;
  const { h, s, l } = new THREE.Color(cover).getHSL({}, THREE.SRGBColorSpace);
  if (s < 0.14) return fallback;
  if (h < 0.04) return 0;
  if (h < 0.10) return l > 0.55 ? 6 : 3;
  if (h < 0.19) return l < 0.6 ? 8 : 7;
  if (h < 0.47) return 2;
  if (h < 0.61) return 1;
  if (h < 0.73) return 7;
  return 4;
}

function design(item) {
  const [name, ...rest] = item.title.split(/:\s+|\s+[—–]\s+/);
  const volume = name.match(/[,\s]+vol(?:ume)?\.?\s+([ivxlcdm]+|\d+)$/i);
  const seed = Array.from(item.title).reduce((n, letter) => (Math.imul(n, 31) + letter.codePointAt(0)) >>> 0, 0);
  const cloth = volume ? Math.max(0, volumeNumber(volume[1]) - 1) % cloths.length : clothFor(item.cover, seed % cloths.length);
  const [base, ink] = cloths[cloth];
  const tint = new THREE.Color(base);
  const ground = tint.multiplyScalar(0.41).lerp(new THREE.Color('#30292a'), 0.60);
  const foil = new THREE.Color(ink).lerp(new THREE.Color('#ffdfae'), 0.68);
  return { base, ink, foil: '#' + foil.getHexString(), ground: ground.convertLinearToSRGB(), name: volume ? name.slice(0, volume.index) : name, volume: volume?.[1], subtitle: rest.join(': '), style: seed % 3 };
}

export const typeReady = Promise.all([SERIF, SANS].map((font) => document.fonts.load('500 18px ' + font))).catch(() => {});

function print(pen, text, x, y, width, font, ink, tracking = 0) {
  if (!text) return;
  pen.fillStyle = ink;
  pen.font = font;
  pen.letterSpacing = tracking + 'px';
  pen.fillText(text, x, y, width);
}

function stamp(pen, x, y, ink) {
  pen.save();
  pen.translate(x, y);
  pen.fillStyle = ink;
  for (let n = 0; n < 5; n++) {
    pen.rotate(2 * Math.PI / 5);
    pen.fillRect(-2.25, -14, 4.5, 15);
  }
  pen.restore();
}

function spine(pen, item, style, thick) {
  const { ink, name, subtitle, volume } = style;
  pen.save();
  pen.translate(DEEP + thick / 2, 0);
  stamp(pen, 0, TALL - 40, ink);
  const line = (y, width = thick * 0.66) => {
    pen.fillStyle = ink;
    pen.fillRect(-width / 2, y, width, 1.1);
  };
  if (volume) {
    line(22);
    line(68);
    print(pen, volume, 0, 45, thick - 16, '480 25px ' + SERIF, ink);
    line(TALL - 75);
    line(TALL - 71);
    pen.rotate(Math.PI / 2);
    print(pen, name.toUpperCase(), 257, subtitle ? -13 : 0, 298, '460 13px ' + SERIF, ink, 1.8);
    print(pen, subtitle, 257, 10, 298, '390 23px ' + SERIF, ink);
    print(pen, item.author, 449, 0, 73, '450 13px ' + SERIF, ink);
  } else {
    const modern = style.style === 1;
    const face = modern ? SANS : SERIF;
    const accent = style.base === '#ede4cf' ? '#292626' : ink;
    if (style.style === 2) {
      line(16);
      line(TALL - 74);
    }
    pen.rotate(Math.PI / 2);
    print(pen, item.author, 83, 0, 112, '430 15px ' + face, accent, 0.25);
    const split = name.length > 31 && name.includes(' ');
    const middle = split ? name.lastIndexOf(' ', name.length * 0.58) : -1;
    const top = middle > 0 ? name.slice(0, middle) : name;
    const bottom = middle > 0 ? name.slice(middle + 1) : subtitle;
    print(pen, top, 317, bottom ? -11 : 0, 322, (modern ? '580 22px ' : '420 24px ') + face, ink);
    print(pen, bottom, 317, 13, 320, (split ? '440 21px ' : '430 16px ') + face, accent);
  }
  pen.restore();
}

// A blind-stamped back board, and a letterpress front when the file has no artwork.
function board(pen, item, style, front) {
  const { ink, name, subtitle } = style;
  pen.save();
  pen.strokeStyle = ink;
  pen.lineWidth = 1;
  pen.globalAlpha = front ? 0.78 : 0.4;
  pen.strokeRect(33, 26, DEEP - 66, TALL - 52);
  pen.strokeRect(37, 30, DEEP - 74, TALL - 60);
  pen.globalAlpha = 1;
  stamp(pen, DEEP / 2, front ? TALL - 74 : TALL / 2, ink);
  if (front) {
    if (style.volume) print(pen, 'VOL. ' + style.volume, DEEP / 2, 130, 260, '450 17px ' + SERIF, ink, 2);
    print(pen, item.author?.toUpperCase(), DEEP / 2, 88, 264, '520 16px ' + SANS, ink, 2);
    pen.font = '420 43px ' + SERIF;
    pen.letterSpacing = '0px';
    const lines = [''];
    for (const word of name.split(/\s+/)) {
      const next = (lines.at(-1) + ' ' + word).trim();
      if (lines.at(-1) && pen.measureText(next).width > 282) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    const step = Math.min(49, 260 / lines.length);
    lines.forEach((text, i) => print(pen, text, DEEP / 2, 254 + (i - (lines.length - 1) / 2) * step, 278, '420 ' + Math.min(43, step * 0.91) + 'px ' + SERIF, ink));
    print(pen, subtitle, DEEP / 2, 411, 276, '420 20px ' + SERIF, ink);
  }
  pen.restore();
}

function jacket(item, style, thick, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = (2 * DEEP + thick) * scale;
  canvas.height = TALL * scale;
  const pen = canvas.getContext('2d', { alpha: false });
  pen.scale(scale, scale);
  pen.imageSmoothingQuality = 'high';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = style.base;
  pen.fillRect(0, 0, canvas.width, TALL);
  board(pen, item, style, false);
  spine(pen, item, style, thick);
  pen.translate(DEEP + thick, 0);
  board(pen, item, style, true);
  return canvas;
}

// Read the original artwork for the featured book, whose board can be much larger
// than the library's 640px thumbnails on a Retina display.
async function artwork(item, original) {
  if (original) {
    const cover = await Book.cover(item);
    if (!cover) return;
    return createImageBitmap(new Blob([await window.api.library.picture(item.file, cover.path)], { type: cover.kind }));
  }
  return createImageBitmap(new Blob([await window.api.library.cover(item.file)], { type: 'image/jpeg' }));
}

// Trace the case in cross-section. A shallow arc across the spine catches a long
// highlight. Both boards dip into a hinge and curl around at the fore-edge.
function binding(thick) {
  const half = thick / 2;
  const ring = [];
  const arc = (x, z, r, from, to) => {
    for (let i = 0; i <= 6; i++) {
      const a = THREE.MathUtils.lerp(from, to, i / 6) * Math.PI / 2;
      ring.push([x + r * Math.cos(a), z + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
  };
  const hinge = (side) => {
    for (let i = -6; i <= 6; i++) {
      const t = side * i / 6;
      const slope = -DIP / 2 * Math.PI * Math.sin(Math.PI * t) / GROOVE;
      const d = Math.hypot(1, slope);
      ring.push([side * (half - DIP / 2 * (1 + Math.cos(Math.PI * t))), JOINT + GROOVE * t, side / d, slope / d]);
    }
  };
  arc(-half + BOARD / 2, DEEP - BOARD / 2, BOARD / 2, 0, 2);
  hinge(-1);
  arc(-half + ROUND, ROUND, ROUND, 2, 3);
  for (let i = -10; i <= 10; i++) {
    const t = i / 10;
    ring.push([t * (half - ROUND), 2.6 * (t * t - 1), t * 5.2 / (half - ROUND), -1]);
  }
  arc(half - ROUND, ROUND, ROUND, 3, 4);
  hinge(1);
  arc(half - BOARD / 2, DEEP - BOARD / 2, BOARD / 2, 0, 2);
  const inside = ring.length;
  arc(half - BOARD, BOARD, 0, 2, 1);
  arc(-half + BOARD, BOARD, 0, 1, 0);
  ring.push(ring[0]);

  // Sweep that profile vertically, rounding the head and tail of the case.
  const positions = [], normals = [], uv = [], indices = [];
  const rows = 12;
  for (const [index, [x, depth, nx, nz]] of ring.entries()) {
    const u = depth >= ROUND ? (x < 0 ? DEEP - depth : DEEP + thick + depth) : DEEP + half + x + Math.sign(x) * Math.max(0, depth);
    for (let i = 0; i < rows; i++) {
      const top = i >= rows / 2;
      const a = (top ? rows - 1 - i : i) * Math.PI / (rows - 2);
      const inset = BOARD / 2 * (1 - Math.sin(a));
      const y = BOARD / 2 * (1 - Math.cos(a));
      const n = positions.length / 3;
      positions.push(x - nx * inset, (top ? 1 : -1) * (TALL / 2 - y), DEEP / 2 - depth + nz * inset);
      normals.push(nx * Math.sin(a), (top ? 1 : -1) * Math.cos(a), -nz * Math.sin(a));
      uv.push(index >= inside ? 0 : u / (DEEP * 2 + thick), top ? 1 - y / TALL : y / TALL);
      if (index && i) indices.push(n - rows - 1, n - 1, n - rows, n - 1, n, n - rows);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

const vertexShader = `
  varying vec3 N, eye, local;
  varying vec2 st;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    eye = -p.xyz;
    N = normalMatrix * normal;
    local = position;
    st = uv;
    gl_Position = projectionMatrix * p;
  }`;

// Work in the print's display colours. A broad light across the shoulders, a narrower
// glint on the stamping, and a fine warp and weft fixed to the cloth as it turns.
const fragmentShader = `
  uniform sampler2D jacket;
  uniform float width, exposure, foil;
  varying vec3 N, eye, local;
  varying vec2 st;
  float grain(vec2 p) {
    vec3 v = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    v += dot(v, v.yzx + 33.33);
    return fract((v.x + v.y) * v.z) - .5;
  }
  void main() {
    vec3 n = normalize(N);
    vec3 V = normalize(eye);
    vec3 light = normalize(vec3(-.38, .53, 1.));
    vec3 h = normalize(light + V);
    float lit = max(dot(n, light), 0.);
    float facing = max(0., dot(n, V));
    float diff = .39 + .33 * lit + .33 * facing;
    float spec = pow(max(0., dot(n,h)), 24.);
    vec2 mm = st * vec2(width, ${TALL}.);
    float noise = grain(floor(mm * 1.9));
    float twill = cos(2.6 * mm.x + noise) * sin(2.8 * mm.y + noise);
    float textureAmount = 1. - smoothstep(1., 2.1, max(fwidth(mm.x), fwidth(mm.y)));
    vec3 c = texture2D(jacket, st).rgb;
    float spine = step(${DEEP}., mm.x) * step(mm.x, width - ${DEEP}.);
    float gold = smoothstep(.47, .8, c.r) * spine * foil;
    float gleam = pow(max(0., dot(n, normalize(V + vec3(-.28, .17, 1.)))), 34.);
    float joint = abs(local.z - ${DEEP / 2 - JOINT}.);
    diff -= .13 * exp(-joint * joint * .05);
    diff *= .82 + .18 * exposure;
    c = c * diff + .05 * spec + .032 * gleam;
    c += vec3(1., .9, .68) * gold * (.117 * gleam + .043 * sin(mm.y * .046 + V.x * 7.));
    c += (.036 * twill + .051 * noise) * textureAmount * (.45 + .55 * diff);
    c += .021 * grain(gl_FragCoord.xy);
    gl_FragColor = vec4(c, 1.);
  }`;

const pagesShader = `
  uniform float halfWidth;
  varying vec3 N, eye, local;
  void main() {
    // The leaves are slightly darker where they meet the boards.
    float contact = 1. - .26 * exp(-.55 * max(0., halfWidth - abs(local.x)));
    float fine = 1. - smoothstep(.4, 1.4, fwidth(local.x));
    float line = .024 * sin(local.x * 1.7) + .04 * fine * sin(local.x * 5.8 + local.y * .007);
    float diff = .43 + .52 * max(0., dot(normalize(N), normalize(eye)));
    vec3 paper = vec3(1., .955, .84) * (diff + line) * contact;
    gl_FragColor = vec4(paper, 1.);
  }`;

export function bind(item, renderer, changed, scale) {
  const thick = thickness(item);
  const style = design(item);
  const group = new THREE.Group();
  const map = new THREE.CanvasTexture(jacket(item, style, thick, scale));
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const uniforms = {
    jacket: { value: map },
    width: { value: DEEP * 2 + thick },
    exposure: { value: 1 },
    foil: { value: Number(style.ink.startsWith('#f')) },
  };
  const cover = new THREE.Mesh(binding(thick), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }));
  const pages = new THREE.Mesh(new THREE.BoxGeometry(thick - BOARD * 2, TALL - 12, DEEP - 14), new THREE.ShaderMaterial({ uniforms: { halfWidth: { value: thick / 2 - BOARD } }, vertexShader, fragmentShader: pagesShader }));
  group.add(cover, pages);
  group.userData.item = item;

  let live = true;
  let quality = 0;
  let upgraded = false;
  async function paint(original) {
    if (!item.file || item.cover === 'none') return;
    let image;
    try {
      image = await artwork(item, original);
      if (!live || !image || image.height <= quality) return;
      // Preserve the image proportions. Use the border colour for margins on
      // unusually shaped covers, sampled just inside any scanner's hairline.
      const pen = map.image.getContext('2d');
      const fit = Math.min(DEEP / image.width, TALL / image.height);
      const fill = Math.max(DEEP / image.width, TALL / image.height);
      const factor = fill < fit * 1.04 ? fill : fit;
      const w = image.width * factor, h = image.height * factor;
      const x = (DEEP - w) / 2, y = (TALL - h) / 2;
      pen.save();
      pen.beginPath();
      pen.rect(0, 0, DEEP, TALL);
      pen.clip();
      pen.fillStyle = style.base;
      pen.fillRect(0, 0, DEEP, TALL);
      if (factor === fit) {
        const edge = new OffscreenCanvas(1, 1);
        const sample = edge.getContext('2d');
        sample.imageSmoothingQuality = 'high';
        if (y > 0) sample.drawImage(image, 0, image.height * .009, image.width, 1, 0, 0, 1, 1);
        else sample.drawImage(image, image.width * .009, 0, 1, image.height, 0, 0, 1, 1);
        pen.drawImage(edge, 0, 0, DEEP, TALL);
      }
      pen.drawImage(image, x, y, w, h);
      pen.restore();
      quality = image.height;
      map.needsUpdate = true;
      changed();
    } catch {
      // Missing cache, unavailable file or undecodable picture: keep the printed cover.
    } finally {
      image?.close();
    }
  }
  if (item.cover) paint(false);
  return {
    group, thick, style, exposure: uniforms.exposure,
    upgrade() {
      if (!upgraded) paint(true);
      upgraded = true;
    },
    dispose() {
      live = false;
      map.dispose();
      for (const part of group.children) {
        part.geometry.dispose();
        part.material.dispose();
      }
      group.removeFromParent();
    },
  };
}
