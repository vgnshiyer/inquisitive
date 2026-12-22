// Each excerpt has one block of plain text. Keep the marked stretches as
// offsets in those words, even when a selection crosses existing marks.
export function setupAnnotations(reader, openSample) {
  const page = reader.querySelector('.reading-page');
  const passage = page.querySelector('.passage');
  const margin = page.querySelector('.margin');
  const picker = reader.querySelector('.picker');
  const tip = reader.querySelector('.tip');
  const byBook = new Map();
  let text, highlights, views, writing, pickerFor, lastColor = 'Yellow';

  function render() {
    passage.replaceChildren();
    margin.replaceChildren();
    let cursor = 0;
    views = highlights.map(item => {
      const mark = document.createElement('mark');
      mark.textContent = text.slice(item.start, item.end);
      mark.dataset.color = item.color;
      mark.tabIndex = 0;
      mark.setAttribute('role', 'button');
      mark.setAttribute('aria-expanded', 'false');
      mark.ariaLabel = 'Highlight options for “' + mark.textContent + '”';
      mark.onclick = () => {
        if (getSelection().isCollapsed) showPicker(mark, item);
      };
      mark.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showPicker(mark, item);
          picker.querySelector('[aria-pressed=true]').focus();
        }
      };
      passage.append(text.slice(cursor, item.start), mark);
      cursor = item.end;

      const note = document.createElement('div');
      note.className = 'margin-note';
      note.tabIndex = 0;
      note.setAttribute('role', 'button');
      note.textContent = item.note;
      note.onclick = () => edit(item);
      note.onkeydown = event => {
        if (event.isComposing) return;
        if (item === writing) {
          if (event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey)) {
            event.preventDefault();
            event.stopPropagation();
            note.blur();
          }
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          edit(item);
        }
      };
      note.onblur = () => {
        if (item !== writing) return;
        writing = null;
        item.note = note.textContent.trim();
        note.textContent = item.note;
        note.contentEditable = 'false';
        note.setAttribute('role', 'button');
        layout();
      };
      note.oninput = layout;
      margin.append(note);
      return { item, mark, note };
    });
    passage.append(text.slice(cursor));
    layout();
  }

  // Match the reader's margins. A note sits beside the first line on the
  // nearest free side. Without 120px of space it folds into a dot on the right.
  function layout() {
    if (!reader.open) return;
    const frame = page.getBoundingClientRect();
    const column = passage.getBoundingClientRect();
    const left = column.left - frame.left;
    const right = column.right - frame.left;
    const room = Math.min(200, Math.min(left, page.clientWidth - right) - 22 - 16);
    const slim = room < 120;
    const ends = { left: -8, right: -8 };
    for (const { item, mark, note } of views) {
      const active = item === writing;
      note.hidden = !active && !item.note;
      if (note.hidden) continue;
      const box = mark.getClientRects()[0];
      const y = box.top - frame.top + page.scrollTop + (box.height - 18) / 2;
      note.classList.toggle('slim', slim);
      note.classList.toggle('writing', active);
      note.ariaLabel = active ? 'Margin note' : 'Edit note: ' + item.note;
      if (slim) {
        note.classList.remove('left');
        note.style.width = '';
        const x = active ? Math.min(right + 12, page.clientWidth - 236) : Math.min(right + 12, page.clientWidth - 14);
        note.style.left = Math.max(8, x) + 'px';
        const top = Math.max(y + 5, ends.right + 4);
        note.style.top = (active ? top - 15 : top) + 'px';
        ends.right = top + 8;
        continue;
      }
      note.style.width = room + 'px';
      const near = box.left + box.width / 2 < column.left + column.width / 2 ? 'left' : 'right';
      const far = near === 'left' ? 'right' : 'left';
      const side = y >= ends[near] + 8 || ends[near] <= ends[far] ? near : far;
      const top = Math.max(y, ends[side] + 8);
      note.classList.toggle('left', side === 'left');
      note.style.left = (side === 'right' ? right + 22 : left - 22 - room) + 'px';
      note.style.top = top + 'px';
      ends[side] = top + note.offsetHeight;
    }
  }

  function edit(item) {
    if (item === writing) return;
    dismiss();
    const { note } = views.find(view => view.item === item);
    writing = item;
    layout();
    note.setAttribute('role', 'textbox');
    note.contentEditable = 'plaintext-only';
    note.focus();
    getSelection().selectAllChildren(note);
    getSelection().collapseToEnd();
  }

  // Keep the pill and hover labels inside the preview, even by a page edge.
  function place(node, x, box, below) {
    const frame = reader.getBoundingClientRect();
    const { width, height } = node.getBoundingClientRect();
    const above = box.top - height - 8;
    const under = box.bottom + 8;
    const y = below ? (under + height <= frame.bottom - 8 ? under : above)
                    : (above >= frame.top + 8 ? above : under);
    node.style.left = Math.max(8, Math.min(x - frame.left, frame.width - width - 8)) + 'px';
    node.style.top = Math.max(8, Math.min(y - frame.top, frame.height - height - 8)) + 'px';
  }

  let tipTimer;
  function hideTip() {
    clearTimeout(tipTimer);
    tip.hidden = true;
  }
  reader.addEventListener('mouseover', event => {
    const target = event.target.closest('.slim:not(.writing), .picker button');
    if (!target || target.contains(event.relatedTarget)) return;
    hideTip();
    tipTimer = setTimeout(() => {
      tip.textContent = target.classList.contains('slim') ? target.textContent : target.ariaLabel;
      tip.hidden = false;
      const box = target.getBoundingClientRect();
      place(tip, box.left + (box.width - tip.offsetWidth) / 2, box, true);
    }, 450);
  });
  reader.addEventListener('mouseout', hideTip);
  function dismiss() {
    pickerFor?.setAttribute('aria-expanded', 'false');
    pickerFor = null;
    picker.hidden = true;
    hideTip();
  }
  reader.addEventListener('pointerdown', event => {
    if (!picker.contains(event.target)) dismiss();
  });
  reader.addEventListener('close', dismiss);
  reader.addEventListener('cancel', event => {
    if (!picker.hidden) {
      event.preventDefault();
      if (picker.contains(document.activeElement)) pickerFor?.focus({ preventScroll: true });
      dismiss();
    }
  });
  window.addEventListener('blur', dismiss);
  page.addEventListener('scroll', dismiss);
  const observer = new ResizeObserver(() => {
    dismiss();
    layout();
  });
  observer.observe(passage);
  observer.observe(page);

  // When a selection spans highlights the app keeps all of their notes,
  // in reading order, and makes a single highlight in the chosen colour.
  function add({ start, end }) {
    const met = highlights.filter(item => item.start < end && item.end > start);
    const item = {
      start: Math.min(start, ...met.map(mark => mark.start)),
      end: Math.max(end, ...met.map(mark => mark.end)),
      note: met.map(mark => mark.note).filter(Boolean).join('\n\n'),
      color: lastColor,
    };
    highlights.splice(0, highlights.length, ...highlights.filter(mark => !met.includes(mark)), item);
    highlights.sort((a, b) => a.start - b.start);
    return item;
  }

  picker.onmousedown = event => event.preventDefault(); // Keep the selection until a tool is chosen.
  function showPicker(anchor, item, selection, forward) {
    dismiss();
    const pen = picker.querySelector('.pen');
    const remove = picker.querySelector('.remove');
    pen.ariaLabel = item?.note ? 'Edit note' : 'Add a note';
    remove.hidden = !item;
    for (const button of picker.querySelectorAll('.swatch')) {
      button.setAttribute('aria-pressed', button.ariaLabel === item?.color);
    }
    picker.hidden = false;
    pickerFor = views.find(view => view.item === item)?.mark;
    pickerFor?.setAttribute('aria-expanded', 'true');
    const boxes = anchor.getClientRects();
    const box = forward ? boxes[boxes.length - 1] : boxes[0];
    const x = (forward ? box.right : box.left) - (selection ? picker.offsetWidth / 2 : 0);
    place(picker, x, box, forward);

    picker.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      dismiss();
      getSelection().removeAllRanges();
      if (button.classList.contains('ask')) return openSample();
      if (button === remove) {
        highlights.splice(highlights.indexOf(item), 1);
        render();
        return;
      }
      if (button !== pen) lastColor = button.ariaLabel;
      if (!item) {
        item = add(selection);
        render();
      }
      if (button === pen) return edit(item);
      const { mark } = views.find(view => view.item === item);
      mark.dataset.color = item.color = lastColor;
      if (!event.detail) mark.focus({ preventScroll: true });
    };
  }

  function selected() {
    const choice = getSelection();
    if (!reader.open || page.inert || choice.isCollapsed || !choice.rangeCount) return;
    const range = choice.getRangeAt(0);
    if (!passage.contains(range.commonAncestorContainer)) return;
    const before = document.createRange();
    before.selectNodeContents(passage);
    before.setEnd(range.startContainer, range.startOffset);
    let start = before.toString().length;
    let end = start + range.toString().length;
    while (start < end && /\s/.test(text[start])) start++;
    while (start < end && /\s/.test(text[end - 1])) end--;
    if (start === end) return;
    const inside = highlights.find(item => item.start <= start && item.end >= end);
    const forward = choice.anchorNode === range.startContainer && choice.anchorOffset === range.startOffset;
    showPicker(range, inside, { start, end }, forward);
  }
  // A mouse selection finishes on release. A touch selection can be adjusted
  // with native handles, and a keyboard selection changes with Shift + arrows.
  passage.addEventListener('mouseup', () => setTimeout(selected));
  passage.addEventListener('keyup', selected);
  passage.addEventListener('touchend', () => setTimeout(selected, 80));

  return (book, sample) => {
    text = book.excerpt;
    if (!byBook.has(book.source)) {
      const start = text.indexOf(sample.quote);
      byBook.set(book.source, [{ start, end: start + sample.quote.length, note: sample.note, color: 'Blue' }]);
    }
    highlights = byBook.get(book.source);
    render();
  };
}
