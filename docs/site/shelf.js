// Cloth, stamping ink and approximate page count for this little edition.
const editions = {
  'Treasure Island':           ['#244c4d', '#ffda89', 300],
  'Persuasion':                ['#d3a25a', '#352619', 245],
  'Jane Eyre':                 ['#803838', '#ffe2a2', 550],
  'The Time Machine':          ['#204966', '#f9e5b9', 180],
  'Meditations':               ['#e9d6af', '#803923', 230],
  'The Odyssey':               ['#c65b2c', '#fff0cd', 550],
  'Frankenstein':              ['#252329', '#edc18a', 280],
  'Walden':                    ['#286054', '#ffda91', 340],
  'Moby-Dick':                 ['#102d48', '#ffe5b6', 630],
  'Pride and Prejudice':       ['#8b3430', '#ffe1a2', 430],
  'The Great Gatsby':          ['#203f67', '#fcd78e', 214],
  'Middlemarch':               ['#c99943', '#2b201b', 870],
  'The Age of Innocence':      ['#305954', '#ffe5ac', 324],
  'The Picture of Dorian Gray':['#eee1c5', '#42271d', 250],
  'Dracula':                   ['#642b34', '#ffd398', 450],
  'Great Expectations':        ['#295772', '#ffe3b0', 560],
  'Wuthering Heights':         ['#af5132', '#ffde99', 417],
};
const serif = '"Fraunces Variable", Georgia, serif';

function printer(book, index, illustration) {
  const [cloth, ink] = editions[book.title];
  return function print(pen, { thick, width, height, stamp }) {
    const center = width / 2;
    const formal = index % 3 === 0;
    const text = (str, x, y, size, max, tracking = 0, weight = 450) => {
      pen.fillStyle = ink;
      pen.font = weight + ' ' + size + 'px ' + serif;
      pen.letterSpacing = tracking + 'px';
      pen.fillText(str, x, y, max);
    };
    pen.fillStyle = cloth;
    pen.fillRect(0, 0, width * 2 + thick, height);
    pen.strokeStyle = ink;
    pen.strokeRect(28, 25, width - 56, height - 50);
    stamp(pen, center, height / 2, ink);

    pen.save();
    pen.translate(width + thick / 2, 0);
    pen.fillStyle = ink;
    if (index % 3 !== 1) {
      for (const y of [19, height - 79]) {
        pen.fillRect(-thick * .32, y, thick * .64, 1.4);
        if (formal) pen.fillRect(-thick * .32, y + 5, thick * .64, 1);
      }
    }
    stamp(pen, 0, height - 42, ink);
    pen.rotate(Math.PI / 2);
    text(book.author, 103, 0, 17, 144, .4);
    text(formal ? book.title.toUpperCase() : book.title, 332, 0, formal ? 26 : 30, 279, formal ? 1.7 : 0);
    pen.restore();

    pen.translate(width + thick, 0);
    if (illustration) {
      pen.drawImage(illustration, 0, 0, width, height);
      stamp(pen, center, height - 45, '#ffedcc');
      return;
    }
    // Foil rules and a different engraved rosette on each front board.
    pen.strokeRect(30, 24, width - 60, height - 48);
    pen.strokeRect(35, 29, width - 70, height - 58);
    text(book.author.toUpperCase(), center, 84, 17, 260, 1.7);
    const lines = [''];
    for (const word of book.title.split(' ')) {
      const line = (lines.at(-1) + ' ' + word).trim();
      if (line.length > 12) lines.push(word);
      else lines[lines.length - 1] = line;
    }
    lines.forEach((line, i) => text(line, center, 195 + (i - (lines.length - 1) / 2) * 47, 43, 272));
    pen.save();
    pen.translate(center, 363);
    const petals = 9 + index;
    for (let i = 0; i < petals; i++) {
      pen.rotate(Math.PI * 2 / petals);
      pen.beginPath();
      pen.ellipse(0, -32, 12 + index % 4 * 3, 37, .35, 0, 2 * Math.PI);
      pen.stroke();
    }
    pen.restore();
    stamp(pen, center, height - 71, ink);
  };
}

// Use a smaller selection on narrow screens so a spine stays easy to pick.
function visibleBooks(books, width) {
  const count = width <= 540 ? 5 : width <= 760 ? 7 : width <= 1000 ? 9 : width <= 1200 ? 13 : 17;
  const start = (books.length - count) / 2;
  return books.slice(start, start + count);
}

export function flatShelf(stand, books, read) {
  stand.classList.add('flat');
  stand.removeAttribute('aria-describedby');
  function resize() {
    const row = visibleBooks(books, stand.clientWidth);
    if (stand.childElementCount === row.length) return;
    stand.replaceChildren(...row.map(book => {
      const spine = document.createElement('button');
      [spine.style.backgroundColor, spine.style.color] = editions[book.title];
      spine.textContent = book.title;
      spine.onclick = () => read(book);
      return spine;
    }));
  }
  resize();
  new ResizeObserver(resize).observe(stand);
}

export async function mount(stand, books, read) {
  const cover = document.querySelector('#jacket');
  const [{ shelf3d }] = await Promise.all([import('./renderer/shelf3d.js'), cover.decode()]);
  const illustrated = books.find(book => book.title === 'Moby-Dick');
  books.forEach((book, index) => {
    book.cover = 'none';
    book.pages = editions[book.title][2];
    book.printJacket = printer(book, index, book === illustrated ? cover : null);
  });
  let row;
  let current = null;
  function select(book) {
    current = book;
    scene.show(row, row.indexOf(book));
    document.querySelector('#selection').textContent = book ? book.title + ' by ' + book.author : '';
  }
  function resize() {
    const next = visibleBooks(books, stand.clientWidth);
    if (row?.length === next.length) return;
    row = next;
    select(row.includes(current) ? current : null);
  }
  // Escape can switch a mouse-focused canvas to :focus-visible, even when
  // the key was pressed in the reader and focus is just returning here.
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' || event.key === 'Escape') {
      stand.classList.toggle('tab-focus', event.key === 'Tab');
    }
  });
  stand.addEventListener('pointerdown', () => stand.classList.remove('tab-focus'));
  stand.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (current) read(current);
      else select(row[0]);
    }
    if (event.key === 'Escape' && current) select(null);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopImmediatePropagation();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      const from = current ? row.indexOf(current) : direction > 0 ? -1 : 0;
      select(row[(from + direction + row.length) % row.length]);
    }
  });
  // Featured mode keeps one transparent row. The first show uses index -1
  // so every spine is seated before the first frame is painted.
  const scene = shelf3d(stand, {
    featured: illustrated, select, openSelected: () => read(current),
    onReady() {
      stand.tabIndex = 0;
      stand.parentElement.classList.add('live');
    },
  });
  resize();
  new ResizeObserver(resize).observe(stand);
}
