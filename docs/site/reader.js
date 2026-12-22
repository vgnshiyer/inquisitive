import { setupAnnotations } from './annotations.js';
import { discussions } from './discussions.js';

// This local demo has no text input for the model. Both turns are written
// for the excerpt, and only in-memory copies of annotations are editable.
export function setup(reader) {
  const toolbar = reader.querySelector('.toolbar');
  const back = toolbar.querySelector('.close');
  const article = reader.querySelector('article');
  reader.classList.add('demo');
  reader.append(document.querySelector('#reader-demo').content.cloneNode(true));
  const find = selector => reader.querySelector(selector);
  const page = find('.reading-page');
  const chat = find('#sample-chat');
  const toggle = find('.chat-toggle');
  const closeChat = chat.querySelector('.close');
  const thread = find('.conversation');
  const follow = find('.follow-up');
  const narrow = matchMedia('(max-width: 850px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let sample, started, pending, timer;

  back.innerHTML = '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="m12 4-6 6 6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>Bookshelf';
  back.setAttribute('aria-label', 'Return to bookshelf');
  toolbar.prepend(back);
  toolbar.append(toggle);
  page.prepend(article);

  function showChat(visible) {
    // Like the app, keep the conversation laid out while the column slides.
    // Remove it from keyboard navigation immediately on closing.
    chat.inert = !visible;
    reader.toggleAttribute('data-chat', visible);
    toggle.setAttribute('aria-expanded', String(visible));
    page.inert = narrow.matches && visible;
    if (visible && !started) {
      started = true;
      exchange(0);
    } else if (!visible) {
      clearTimeout(timer);
    } else if (pending) {
      schedule(230);
    }
    if (narrow.matches && visible) closeChat.focus({ preventScroll: true });
  }
  toggle.onclick = () => showChat(chat.inert);
  closeChat.onclick = () => {
    showChat(false);
    toggle.focus();
  };
  reader.addEventListener('cancel', event => {
    if (event.target === reader && !chat.inert && narrow.matches) {
      event.preventDefault();
      closeChat.click();
    }
  });
  narrow.addEventListener('change', () => {
    if (reader.open) showChat(!narrow.matches);
  });
  reader.addEventListener('close', () => {
    clearTimeout(timer);
    pending = null;
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches && pending) finish();
  });

  // Only follow new words when the reader hasn't scrolled back in the chat.
  function write(text) {
    const atEnd = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80;
    pending.reply.textContent = text;
    if (atEnd) thread.scrollTop = thread.scrollHeight;
  }
  function finish() {
    clearTimeout(timer);
    write(pending.answer);
    pending = null;
    thread.setAttribute('aria-busy', 'false');
  }
  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!reader.open || chat.inert || !pending) return;
      const { words } = pending;
      const word = words[pending.next++];
      if (pending.next === words.length) return finish();
      pending.text += word;
      write(pending.text);
      const pause = /[.!?][”’]?\s*$/.test(word) ? 145 : /[,—]\s*$/.test(word) ? 75 : 0;
      schedule(42 + Math.min(word.length, 10) * 4 + pause);
    }, delay);
  }

  function exchange(index) {
    // A reader may ask the follow-up before the previous answer is finished.
    if (pending) finish();
    const [question, answer] = sample.questions[index];
    const bubble = document.createElement('div');
    bubble.className = 'question';
    if (index === 0) {
      thread.replaceChildren();
      const quote = document.createElement('blockquote');
      quote.textContent = sample.quote;
      bubble.append(quote);
    }
    bubble.append(question);
    const reply = document.createElement('p');
    pending = { reply, answer, words: answer.match(/\S+\s*/g), next: 0, text: '' };
    thread.setAttribute('aria-busy', 'true');
    if (!reduced.matches) {
      const tick = document.createElement('span');
      tick.className = 'asterisk';
      tick.setAttribute('aria-hidden', 'true');
      tick.textContent = '*';
      reply.append(tick);
    }
    thread.append(bubble, reply);
    follow.querySelector('span').textContent = index === 0 ? sample.questions[1][0] : 'Replay sample chat';
    follow.onclick = () => exchange(1 - index);
    thread.scrollTop = index === 0 ? 0 : thread.scrollHeight;
    if (reduced.matches) finish();
    else schedule(520);
  }

  const prepareNotes = setupAnnotations(reader, () => {
    showChat(true);
    thread.scrollTop = 0;
    if (!narrow.matches) follow.focus({ preventScroll: true });
  });
  return book => {
    clearTimeout(timer);
    pending = null;
    sample = discussions[book.source];
    started = false;
    prepareNotes(book, sample);
    showChat(!narrow.matches);
    page.scrollTop = 0;
  };
}
