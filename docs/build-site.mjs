// Build a self-contained GitHub Pages artifact. Keep the relative imports in
// the app's two renderer modules intact and copy only the assets they need.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const out = 'dist/site/';
rmSync(out, { recursive: true, force: true });
function copy(source, path = source) {
  mkdirSync(dirname(out + path), { recursive: true });
  copyFileSync(source, out + path);
}
for (const file of ['site.css', 'site.js', 'books.js', 'shelf.js', 'moby-dick.webp', 'share.jpg',
  'reader.css', 'reader.js', 'annotations.js', 'discussions.js']) {
  copy('docs/site/' + file, file);
}
for (const shot of ['home', 'library']) {
  for (const mode of ['light', 'dark']) {
    const file = shot + '-' + mode + '.webp';
    copy('docs/' + file, file);
  }
}
for (const file of ['reader-light', 'reader-dark', 'chat-light', 'chat-dark']) {
  copy('docs/site/' + file + '.webp', file + '.webp');
}
copy('assets/icon.png', 'icon.png');
copy('renderer/shelf3d.js');
copy('renderer/binding.js');
for (const icon of ['text-underline-bold.svg', 'pen-bold.svg', 'trash-bin-minimalistic-bold.svg', 'CREDITS.md']) {
  copy('renderer/icons/' + icon);
}
for (const file of ['three.module.js', 'three.core.js']) copy('node_modules/three/build/' + file);
copy('node_modules/three/LICENSE', 'licenses/three.txt');
for (const font of ['fraunces', 'schibsted-grotesk', 'literata']) {
  const dir = 'node_modules/@fontsource-variable/' + font + '/';
  const styles = font === 'fraunces' ? ['full-normal', 'full-italic'] : ['wght-normal'];
  for (const style of styles) {
    const file = font + '-latin-' + style + '.woff2';
    copy(dir + 'files/' + file, 'fonts/' + file);
  }
  copy(dir + 'LICENSE', 'licenses/' + font + '.txt');
}
const html = readFileSync('docs/site/index.html', 'utf8').replaceAll('{{version}}', version);
writeFileSync(out + 'index.html', html);
console.log('Built Inquisitive ' + version + ' in ' + out);
