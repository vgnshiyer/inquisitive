import { books } from './books.js';
import { mount, flatShelf } from './shelf.js';
import { setup as setupReader } from './reader.js';

const root = document.documentElement;
const theme = document.querySelector('#theme');
const previews = [...document.querySelectorAll('.chapters details')];
const screenshot = document.querySelector('.preview img');
const zoom = document.querySelector('#zoom');
const instructions = document.querySelector('#instructions');
const reader = document.querySelector('#reader');
const shelf = document.querySelector('.shelf');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const params = new URLSearchParams(location.search);

if (motion.matches && 'IntersectionObserver' in window) {
  const arriving = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      arriving.unobserve(entry.target);
      entry.target.classList.add('arriving');
    }
  }, { rootMargin: '0px 0px -24px' });
  document.querySelectorAll('.section').forEach(section => arriving.observe(section));
}

function showPreview(panel) {
  const shot = panel.dataset.shot;
  const mode = root.classList.contains('dark') ? 'dark' : 'light';
  const src = shot + '-' + mode + '.webp' + new URL(import.meta.url).search; // (this version's own: see build-site.mjs)
  if (screenshot.getAttribute('src') === src) return;
  // Hold the old screen until the next one has decoded, even on a slow connection.
  const preview = screenshot.parentElement;
  preview.querySelector('.previous')?.remove();
  if (motion.matches && screenshot.naturalWidth) {
    const old = screenshot.cloneNode();
    old.className = 'previous';
    old.alt = '';
    preview.append(old);
    screenshot.onload = () => {
      if (!motion.matches) return old.remove();
      const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease' });
      fade.onfinish = () => old.remove();
    };
  }
  screenshot.src = src;
  screenshot.alt = {
    home: 'Home in Inquisitive with a reading goal, recent books and a highlight',
    library: 'The list of books, PDFs and articles with progress and collections',
    reader: 'The opening page of Moby-Dick with highlights and a note in the margin',
    chat: 'An example conversation about Ishmael beside the text of Moby-Dick',
  }[shot];
}
for (const panel of previews) {
  panel.querySelector('summary').addEventListener('click', event => {
    if (panel.open) event.preventDefault();
  });
  panel.addEventListener('toggle', () => {
    if (!panel.open) return;
    for (const other of previews) if (other !== panel) other.open = false;
    showPreview(panel);
  });
}
document.querySelector('.preview').addEventListener('click', () => {
  const img = zoom.querySelector('img');
  img.src = screenshot.src;
  img.alt = screenshot.alt;
  zoom.showModal();
  zoom.querySelector('.zoom-scroll').scrollTo(0, 0);
});

// Leave the browser in charge of the download, including opening in a new tab.
for (const step of document.querySelectorAll('#install p')) {
  instructions.append(step.cloneNode(true));
}
for (const link of document.querySelectorAll('.download')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    instructions.showModal();
    instructions.scrollTop = 0;
  });
}

theme.hidden = false;
theme.addEventListener('click', () => {
  const dark = root.classList.toggle('dark');
  theme.ariaLabel = theme.title = dark ? 'Use light mode' : 'Use dark mode';
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
  showPreview(previews.find(panel => panel.open));
  setPaper(dark ? 'Dark' : 'Light');
});

// Use the same six paper and ink pairs as the Mac reader.
const papers = [
  ['White', '#ffffff', '#1c1b1a'], ['Light', '#efede8', '#40332a'],
  ['Sepia', '#eadfc8', '#3a2f22'], ['Dusk', '#3b3936', '#cfc9bd'],
  ['Dark', '#1a1a1a', '#ebebeb'], ['Black', '#000000', '#cfc9bd'],
];
const choices = document.querySelector('.papers');
function setPaper(name) {
  const [, paper, ink] = papers.find(([key]) => name === key);
  reader.dataset.tone = name;
  reader.style.backgroundColor = paper;
  reader.style.color = ink;
  reader.classList.toggle('night', ['Dusk', 'Dark', 'Black'].includes(name));
  for (const choice of choices.children) choice.setAttribute('aria-pressed', choice.title === name);
}
for (const [name, paper] of papers) {
  const choice = document.createElement('button');
  choice.title = choice.ariaLabel = name;
  choice.style.backgroundColor = paper;
  choice.onclick = () => setPaper(name);
  choices.append(choice);
}
setPaper('Light');
for (const dialog of [reader, zoom, instructions]) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });
}
const prepareReader = setupReader(reader);
function read(current) {
  document.querySelector('#book').textContent = current.title;
  reader.querySelector('.author').textContent = current.author;
  reader.querySelector('a').href = 'https://www.gutenberg.org/ebooks/' + current.source;
  prepareReader(current);
  reader.showModal();
  reader.scrollTop = 0;
}
const linkedBook = books.find(book => String(book.source) === params.get('book'));
if (linkedBook) {
  read(linkedBook);
  document.querySelector('#book').focus({ preventScroll: true });
}
if (window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')) {
  mount(shelf, books, read).catch(() => flatShelf(shelf, books, read));
} else {
  flatShelf(shelf, books, read);
}
