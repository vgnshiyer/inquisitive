// How a piece of English is said: the sounds of its words, as the voice reads them (speak.js).
//
// A word is looked up in the two dictionaries of an accent (Misaki's: one checked by hand, one
// not), then by its stem; then, for names mostly, in Carnegie Mellon's; then as two words
// written as one ("Netherfield"); and at last it is read by its letters. Figures and
// abbreviations are said in words. Each sound is kept with where its word stands in the text,
// so the page can show which word is being said.
//
// The way the dictionaries are read (stems, stress, the weak forms) follows Misaki, which is
// Apache-2.0: https://github.com/hexgrad/misaki
const fs = require('fs');
const path = require('path');

const VOWELS = 'AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻɐ';
const FLAPS = 'AIOWYiuæɑəɛɪɹʊʌ'; // (what an American t is softened after)

// Each word is also known with a capital, or without its own.
function both(dictionary) {
  const all = Object.create(null);
  for (const [word, said] of Object.entries(dictionary)) {
    if (word.length < 2) continue;
    const small = word.toLowerCase();
    const named = word[0].toUpperCase() + small.slice(1);
    if (word === small && word !== named) all[named] = said;
    else if (word === named) all[small] = said;
  }
  return Object.assign(all, dictionary);
}

// Stress goes right before the first vowel.
function stress(sounds, mark) {
  const at = [...sounds].findIndex((one) => VOWELS.includes(one));
  return at < 0 ? sounds : [...sounds].slice(0, at).join('') + mark + [...sounds].slice(at).join('');
}
function stressed(sounds, much) {
  if (!much || !sounds) return sounds;
  if (!/[ˈˌ]/.test(sounds)) return stress(sounds, much > 1 ? 'ˈ' : 'ˌ');
  return much > 1 && !sounds.includes('ˈ') ? sounds.replace('ˌ', 'ˈ') : sounds;
}

// Figures, in words.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDER = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
function count(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + count(n % 100) : '');
  for (const [size, name] of [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) {
    if (n >= size) return count(Math.floor(n / size)) + ' ' + name + (n % size ? (n % size < 100 ? ' and ' : ' ') + count(n % size) : '');
  }
  return '';
}
const digits = (figures) => [...figures].map((one) => ONES[one]).join(' ');
function year(n) {
  const [first, last] = [Math.floor(n / 100), n % 100];
  if (n < 1100 || (n >= 2000 && n < 2010) || n > 2099) return count(n);
  return count(first) + ' ' + (last === 0 ? 'hundred' : last < 10 ? 'oh ' + ONES[last] : count(last));
}
function ordinal(n) {
  const words = count(n).split(' ');
  const last = words.pop();
  return [...words, ORDER[last] || last.replace(/y$/, 'ie') + 'th'].join(' ');
}
function figures(text) {
  const plain = text.replace(/,/g, '');
  const [whole, part] = plain.split('.');
  if (whole.length > 15) return digits(whole);
  if (part !== undefined) return `${count(Number(whole))} point ${digits(part)}`;
  if (/^0\d/.test(whole)) return digits(whole);
  return /^\d{4}$/.test(text) ? year(Number(whole)) : count(Number(whole));
}
const many = (words, one, more) => `${words} ${words === 'one' ? one : more}`;
const MONEY = { $: ['dollar', 'dollars', 'cent', 'cents'], '£': ['pound', 'pounds', 'penny', 'pence'], '€': ['euro', 'euros', 'cent', 'cents'] };
function money(sign, sum, size) {
  const [one, more, small, smalls] = MONEY[sign];
  const [whole, part] = sum.replace(/,/g, '').split('.');
  if (size) return `${figures(sum)} ${size} ${more}`;
  const said = many(count(Number(whole)), one, more);
  return part?.length === 2 && Number(part) ? `${said} and ${many(count(Number(part)), small, smalls)}` : said;
}

// What is written short, and what is said for it. (Whether a full stop after one ends the
// sentence is up to whoever cuts the text: renderer/aloud.js has the same words.)
const SHORT = {
  'mr.': 'mister', 'mrs.': 'missis', 'ms.': 'miz', 'dr.': 'doctor', 'prof.': 'professor', 'st.': 'saint', 'mt.': 'mount', 'capt.': 'captain', 'col.': 'colonel', 'gen.': 'general', 'lt.': 'lieutenant', 'sgt.': 'sergeant', 'rev.': 'reverend', 'hon.': 'honourable', 'jr.': 'junior', 'sr.': 'senior', 'messrs.': 'messers',
  'etc.': 'et cetera', 'vs.': 'versus', 'e.g.': 'for example', 'i.e.': 'that is', 'viz.': 'namely', 'cf.': 'compare', 'fig.': 'figure', 'vol.': 'volume', 'vols.': 'volumes', 'ch.': 'chapter', 'pp.': 'pages', 'p.': 'page', 'no.': 'number', 'nos.': 'numbers', 'ed.': 'edition', 'eds.': 'editors', 'a.m.': 'A M', 'p.m.': 'P M',
  '&': 'and', '%': 'percent', '+': 'plus', '=': 'equals', '°': 'degrees', '§': 'section', '@': 'at', '½': 'one half', '¼': 'one quarter', '¾': 'three quarters', '×': 'times',
};
// (Those said so only before a figure or a name: "no." is also the end of a sentence.)
const NEEDS = { 'no.': /^\s*\d/, 'nos.': /^\s*\d/, 'p.': /^\s*\d/, 'pp.': /^\s*\d/, 'ch.': /^\s*\d/, 'fig.': /^\s*\d/, 'vol.': /^\s*(\d|[IVX]+\b)/, 'st.': /^\s*\p{Lu}/u, 'mt.': /^\s*\p{Lu}/u, 'gen.': /^\s*\p{Lu}/u, 'col.': /^\s*\p{Lu}/u, 'hon.': /^\s*\p{Lu}/u, 'ed.': /^\s*[\p{Lu},)]/u };
const PARTS = /^(chapter|book|part|volume|vol\.|act|scene|canto|section|appendix|plate|lecture|letter|stave|king|pope|henry|edward|george|richard|louis|charles|james|william|philip|war)$/i;
const KINGS = /^(king|pope|henry|edward|george|richard|louis|charles|james|william|philip)$/i;
function roman(text) {
  const worth = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  if (!/^(?=.)C{0,3}(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(text)) return 0;
  return [...text].reduce((sum, one, i) => sum + (worth[one] < (worth[text[i + 1]] || 0) ? -worth[one] : worth[one]), 0);
}

// What stands for one thing to be said: a figure, something written short, a word, a mark, a space.
const TOKEN = /[$£€]\d[\d,]*(?:\.\d+)?(?:\s(?:hundred|thousand|million|billion|trillion)\b)?|\d{1,2}:\d{2}\b|\d[\d,]*(?:st|nd|rd|th|s)\b|\d+(?:,\d{3})*(?:\.\d+)?|(?:e\.g|i\.e|a\.m|p\.m)\.|(?:messrs|mrs|mr|ms|dr|prof|st|mt|capt|col|gen|lt|sgt|rev|hon|jr|sr|etc|vs|viz|cf|fig|vols|vol|ch|pp|p|nos|no|eds|ed)\.(?!\p{L})|(?:\p{Lu}\.){2,}|[\p{L}\p{M}\u00AD\u200B-\u200D\u2060]+(?:'[\p{L}\p{M}\u00AD]+)*'?|[&%+=°§@½¼¾×]|\.{2,}|[;:,.!?—–…"“”()[\]]|--+|-|\s+/giu;

// Carnegie Mellon's sounds, in the voice's letters.
const CMU = { AA: 'ɑ', AE: 'æ', AH: 'ʌ', AO: 'ɔ', AW: 'W', AY: 'I', B: 'b', CH: 'ʧ', D: 'd', DH: 'ð', EH: 'ɛ', ER: 'ɜɹ', EY: 'A', F: 'f', G: 'ɡ', HH: 'h', IH: 'ɪ', IY: 'i', JH: 'ʤ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', OW: 'O', OY: 'Y', P: 'p', R: 'ɹ', S: 's', SH: 'ʃ', T: 't', TH: 'θ', UH: 'ʊ', UW: 'u', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ' };
const fromCmu = (line) => line.split(' ').map((one) => {
  const [, name, mark] = /^([A-Z]+)(\d?)$/.exec(one) || [];
  if (!name) return '';
  return { 1: 'ˈ', 2: 'ˌ' }[mark] ? { 1: 'ˈ', 2: 'ˌ' }[mark] + CMU[name] : mark === '0' && name === 'AH' ? 'ə' : mark === '0' && name === 'ER' ? 'əɹ' : CMU[name];
}).join('');

// A name no dictionary has, by its letters: the first of these that fits, from the left.
// (What is before a word's end is written with a $, and what is at its start with a ^.)
const LETTERS = [
  [/^[kg]n/, 'n'], [/^wr/, 'ɹ'], [/^ps/, 's'], [/^pn/, 'n'], [/^x/, 'z'], [/^mc/, 'mək'], [/^sch(?!o)/, 'ʃ'],
  [/burgh$/, 'bɜɹɡ'], [/bury$/, 'bɛɹi'], [/ford$/, 'fəɹd'], [/shire$/, 'ʃəɹ'], [/worth$/, 'wəɹθ'], [/mouth$/, 'məθ'], [/(?<=.)ham$/, 'əm'], [/(?<=.)ton$/, 'tən'], [/(?<=.)son$/, 'sən'], [/(?<=.)man$/, 'mən'], [/(?<=.)land$/, 'lənd'], [/leigh$/, 'li'], [/ington$/, 'ɪŋtən'],
  [/tion/, 'ʃən'], [/sion/, 'ʒən'], [/cian/, 'ʃən'], [/[ct]ious/, 'ʃəs'], [/ous$/, 'əs'], [/ture$/, 'ʧəɹ'], [/tch/, 'ʧ'], [/sch/, 'sk'], [/ch(?=[rl])/, 'k'], [/ch/, 'ʧ'], [/ck/, 'k'], [/kh/, 'k'], [/ph/, 'f'], [/sh/, 'ʃ'], [/th/, 'θ'], [/wh/, 'w'], [/que$/, 'k'], [/qu/, 'kw'], [/q/, 'k'],
  [/augh/, 'ɔ'], [/ough/, 'ɔ'], [/igh/, 'I'], [/eigh/, 'A'], [/gh(?=[aeiou])/, 'ɡ'], [/gh/, ''], [/ng$/, 'ŋ'], [/ng(?=[^aeiouy])/, 'ŋ'], [/n(?=[kx])/, 'ŋ'], [/dg(?=e)/, 'ʤ'], [/zz/, 'ts'], [/([bdfklmnprstvz])\1/, (one) => (one === 'r' ? 'ɹ' : one)], [/cc(?=[ei])/, 'ks'], [/cc/, 'k'], [/gg/, 'ɡ'],
  [/eau/, 'O'], [/air/, 'ɛɹ'], [/are$/, 'ɛɹ'], [/a[iy]/, 'A'], [/a[uw]/, 'ɔ'], [/aa/, 'ɑ'], [/ae/, 'i'], [/al(?=k)/, 'ɔ'], [/ar(?![aeiou])/, 'ɑɹ'],
  [/e[ae]r/, 'ɪɹ'], [/e[ae]/, 'i'], [/ey$/, 'i'], [/ei/, 'I'], [/ey/, 'A'], [/e[uw]/, 'u'], [/er(?![aeiou])/, 'əɹ'], [/ier/, 'ɪɹ'], [/ie/, 'i'], [/ir(?![aeiou])/, 'ɜɹ'],
  [/oa/, 'O'], [/oo(?=k)/, 'ʊ'], [/oor/, 'ɔɹ'], [/oo/, 'u'], [/our/, 'ɔɹ'], [/ou/, 'W'], [/o[iy]/, 'Y'], [/ow$/, 'O'], [/ow/, 'W'], [/ore?(?![aeiou])/, 'ɔɹ'], [/ur(?![aeiou])/, 'ɜɹ'], [/ue$/, 'u'], [/ui/, 'u'],
  [/a(?=[^aeiouwxy]e(s|d)?$)/, 'A'], [/i(?=[^aeiouwxy]e(s|d)?$)/, 'I'], [/o(?=[^aeiouwxy]e(s|d)?$)/, 'O'], [/u(?=[^aeiouwxy]e(s|d)?$)/, 'u'],
  [/(?<=[^aeiou].*)a$/, 'ə'], [/o$/, 'O'], [/i$/, 'i'], [/(?<=[aeiouy].*)e$/, ''], [/(?<=[aeiouy].*)e(?=s$)/, ''], [/e$/, 'i'], [/(?<=.)y$/, 'i'], [/^y(?=[aeiou])/, 'j'], [/y(?=[aeiou])/, 'j'], [/y/, 'ɪ'],
  [/a/, 'æ'], [/e/, 'ɛ'], [/i/, 'ɪ'], [/o/, 'ɑ'], [/u/, 'ʌ'],
  [/c(?=[eiy])/, 's'], [/c/, 'k'], [/g(?=[ey])/, 'ʤ'], [/g/, 'ɡ'], [/j/, 'ʤ'], [/x/, 'ks'], [/(?<=[aeiou])s(?=[aeiou])/, 'z'], [/(?<=[bdglmnrvw])s$/, 'z'], [/h(?![aeiouy])/, ''], [/r/, 'ɹ'], [/([bdfhklmnpstvwz])/, (one) => one],
].map(([fits, said]) => [new RegExp(fits.source, 'y'), said]);
function byLetters(word) {
  const plain = word.normalize('NFD').toLowerCase().replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/[^a-z]/g, '');
  const sounds = [];
  for (let at = 0; at < plain.length;) {
    const fit = LETTERS.find(([fits]) => { fits.lastIndex = at; return fits.test(plain); });
    if (!fit) { at += 1; continue; }
    const taken = fit[0].lastIndex - at;
    sounds.push(typeof fit[1] === 'function' ? fit[1](plain[at]) : fit[1]);
    at += taken;
  }
  const all = [...sounds.join('')];
  const vowels = all.map((one, i) => (VOWELS.includes(one) ? i : -1)).filter((i) => i >= 0);
  if (!vowels.length) return all.join('');
  // The first syllable carries it, or in a long name the third from the end; the short vowels
  // around it weaken.
  const main = vowels[vowels.length > 3 ? vowels.length - 3 : 0];
  return all.map((one, i) => (i === main ? 'ˈ' + one : 'æɑʌ'.includes(one) && vowels.includes(i) && all[i + 1] !== 'ɹ' && i > main ? 'ə' : one)).join('');
}

// American sounds, said the British way.
const british = (sounds) => sounds
  .replace(/əɹ(?![ˈˌ]?[AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻ])/g, 'ə').replace(/([ɑɔɜ])ɹ(?![ˈˌ]?[AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻ])/g, '$1ː').replace(/ɪɹ(?![ˈˌ]?[AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻ])/g, 'ɪə').replace(/ɛɹ(?![ˈˌ]?[AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻ])/g, 'ɛː').replace(/ʊɹ(?![ˈˌ]?[AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻ])/g, 'ʊə')
  .replace(/ɑ(?!ː)/g, 'ɒ').replace(/ɔ(?!ː)/g, 'ɔː').replace(/O/g, 'Q').replace(/æ/g, 'a').replace(/ᵻ/g, 'ɪ').replace(/([ˈˌ])i/g, '$1iː').replace(/u(?!ː)/g, 'uː').replace(/ɾ/g, 't');

// What came before tells a word that is said two ways apart ("to use" and "the use").
const DOING = /^(to|will|would|can|could|shall|should|may|might|must|cannot|not|i|you|we|they|who|let|\w+n't|\w+'ll|\w+'d)$/;
const NAMING = /^(a|an|the|my|your|his|her|its|our|their|this|that|these|those|no|some|any|every|each|such|of|in|with|by|for|from|on|at|great|little|good)$/;
const DONE = /^(have|has|had|having|was|were|been|be|is|are|being|he|she|\w+'ve)$/;
function which(said, before, after, next) {
  if (typeof said !== 'object' || !said) return said ?? null;
  if (next === null && said.None) return said.None;
  if (said.VBD && !said.VBN) return after === 'to' ? said.VBD : said.DEFAULT; // ("used to")
  if (said.VBN && DONE.test(before)) return said.VBN;
  if (said.VERB && (DOING.test(before) || /^(he|she|it)$/.test(before))) return said.VERB;
  if (said.NOUN && NAMING.test(before)) return said.NOUN;
  return said.DEFAULT;
}

/** What says text in one accent ('us' or 'gb'), from the dictionaries in a folder. */
function sounds(folder, accent) {
  const uk = accent === 'gb';
  const read = (name) => fs.readFileSync(path.join(folder, name), 'utf8');
  const sure = both(JSON.parse(read(`${accent}_gold.json`)));
  const rest = both(JSON.parse(read(`${accent}_silver.json`)));
  let names = null; // (Carnegie Mellon's, opened when a word is first missing)
  const named = (word) => {
    names ??= '\n' + read('cmudict.dict');
    const at = names.indexOf(`\n${word} `);
    if (at < 0) return null;
    const said = fromCmu(names.slice(at + word.length + 2, names.indexOf('\n', at + 1)).split(' #')[0]);
    return uk ? british(said) : said;
  };
  const get = (word, how) => { const said = sure[word] ?? rest[word]; return how ? how(said) : typeof said === 'object' && said ? said.DEFAULT : said ?? null; };

  const weak = uk ? 'ɪ' : 'ᵻ';
  const plural = (said) => said + ('ptkfθ'.includes(said.at(-1)) ? 's' : 'szʃʒʧʤ'.includes(said.at(-1)) ? weak + 'z' : 'z');
  const past = (said) => {
    const last = said.at(-1);
    if ('pkfθʃsʧ'.includes(last)) return said + 't';
    if (last === 'd') return said + weak + 'd';
    if (last !== 't') return said + 'd';
    return !uk && FLAPS.includes(said.at(-2)) ? said.slice(0, -1) + 'ɾᵻd' : said + weak + 'd';
  };
  const going = (said) => (!uk && said.at(-1) === 't' && FLAPS.includes(said.at(-2)) ? said.slice(0, -1) + 'ɾɪŋ' : said + 'ɪŋ');
  function stem(word, find) {
    let said;
    if (/s$/.test(word) && word.length > 2) {
      said = (!/ss$/.test(word) && find(word.slice(0, -1))) || (/('s|[^i]es)$/.test(word) && find(word.slice(0, -2))) || (/ies$/.test(word) && find(word.slice(0, -3) + 'y'));
      if (said) return plural(said);
    }
    if (/s'$/.test(word)) return find(word.slice(0, -1)) || stem(word.slice(0, -1), find);
    if (/d$/.test(word) && word.length > 3) {
      said = (/ed$/.test(word) && find(word.slice(0, -1))) || (/[^e]ed$/.test(word) && find(word.slice(0, -2))) || (/([bcdgklmnprstvxz])\1ed$/.test(word) && find(word.slice(0, -3)));
      if (said) return past(said);
    }
    if (/ing$/.test(word) && word.length > 4) {
      said = find(word.slice(0, -3)) || find(word.slice(0, -3) + 'e') || (/([bcdgklmnprstvxz])\1ing$/.test(word) && find(word.slice(0, -4)));
      if (said) return going(said);
    }
    return null;
  }
  // Two words written as one, the more even the better.
  function joined(word) {
    let best = null;
    for (let at = 3; at <= word.length - 4; at += 1) {
      const [one, other] = [sure[word.slice(0, at)], sure[word.slice(at)]];
      if (one && other && (!best || Math.abs(word.length - 2 * at) < Math.abs(word.length - 2 * best))) best = at;
    }
    return best && get(word.slice(0, best)).replace(/ɾ$/, 't') + get(word.slice(best)).replace(/ˈ/g, 'ˌ');
  }
  const spell = (word) => [...word].map((one) => get(one.toUpperCase())).filter(Boolean).join(' ');

  // One word: `next` is true when a vowel follows, false when a consonant does, null when nothing does.
  function word(text, before, after, next) {
    const small = text.toLowerCase();
    if (small === 'a') return 'ɐ';
    if (small === 'an') return 'ɐn';
    if (small === 'the') return next ? 'ði' : 'ðə';
    if (small === 'to') return next === null ? get('to') : next ? 'tʊ' : 'tə';
    if (small === 'in') return (next === null ? 'ˈ' : '') + 'ɪn';
    if (text === 'I') return 'ˌI';
    if (small === 'ii' || small === 'iii') return get(small === 'ii' ? 'two' : 'three');
    const loud = text === small ? 0 : text === text.toUpperCase() && text.length > 1 ? 2 : 0.5;
    const how = (said) => which(said, before, after, next);
    const said = get(text, how) ?? get(small, how) ?? stem(text, get) ?? stem(small, get);
    if (said) return stressed(said, loud);
    if (loud === 2 && (text.length < 4 || !/[AEIOUY]/.test(text))) return spell(text);
    const plain = small.normalize('NFD').replace(/\p{M}/gu, '');
    if (/'s$/.test(plain)) return plural(word(text.slice(0, -2), before, after, false));
    const found = (plain !== small && (get(plain) ?? stem(plain, get))) || named(plain) || stem(plain, named) || joined(plain) || stem(plain, joined);
    if (found) return found;
    return uk ? british(byLetters(plain)) : byLetters(plain);
  }

  // What is said for a token that is not a plain word, in words; or nothing, when it is one.
  function spoken(token, text, before) {
    const small = token.toLowerCase();
    let fit;
    if ((fit = /^([$£€])([\d,.]+)(?:\s(\w+))?$/.exec(token))) return money(fit[1], fit[2].replace(/[.,]$/, ''), fit[3]);
    if ((fit = /^(\d{1,2}):(\d{2})$/.exec(token))) return `${count(Number(fit[1]))} ${fit[2] === '00' ? "o'clock" : fit[2][0] === '0' ? 'oh ' + ONES[fit[2][1]] : count(Number(fit[2]))}`;
    if ((fit = /^([\d,]+)(st|nd|rd|th)$/i.exec(token))) return ordinal(Number(fit[1].replace(/,/g, '')));
    if ((fit = /^(\d+)s$/i.exec(token))) return figures(fit[1]).replace(/y$/, 'ie') + 's';
    if (/^\d/.test(token)) return figures(token);
    if (/^(\p{Lu}\.){2,}$/u.test(token)) return token.replace(/\./g, ' ').trim();
    if (Object.hasOwn(SHORT, small) && (!NEEDS[small] || NEEDS[small].test(text))) return SHORT[small];
    if (PARTS.test(before) && roman(token)) return KINGS.test(before) ? 'the ' + ordinal(roman(token)) : count(roman(token));
    return null;
  }

  /** The sounds of a text: [{ at, to, said, word }], where `at` and `to` are its place in the
      text and `word` says whether it is one (and not a mark or a space). `ahead` and `behind`
      are the words on either side of the text, if it is a piece of one. */
  return function say(text, ahead = '', behind = '') {
    const plain = text.replace(/[‘’ʼ]/g, "'");
    const tokens = [];
    let before = ahead.toLowerCase();
    for (const found of plain.matchAll(TOKEN)) {
      const [token] = found;
      const at = found.index;
      const short = spoken(token, plain.slice(at + token.length), before);
      const one = { at, to: at + token.length };
      if (short !== null) Object.assign(one, { word: true, words: short.split(' ') });
      else if (/^[\p{L}]/u.test(token)) {
        // (A full stop taken as part of something short, where it was not: "I said no.")
        const full = token.endsWith('.');
        if (full) one.to -= 1;
        Object.assign(one, { word: true, words: [token.replace(/[\u00AD\u200B-\u200D\u2060]/g, '').normalize('NFKC').replace(/[.']$/, (end) => (end === "'" && /s'$/i.test(token) ? end : ''))] });
        if (full) { tokens.push(one, { at: one.to, to: one.to + 1, mark: '.' }); before = one.words[0].toLowerCase(); continue; }
      } else one.mark = /^\s/.test(token) || token === '-' ? ' ' : /^(--+|–)$/.test(token) ? '—' : /^\.{2,}$/.test(token) ? '…' : token === '[' ? '(' : token === ']' ? ')' : token === '"' ? '' : token;
      if (one.word) before = one.words.at(-1).toLowerCase();
      tokens.push(one);
    }
    // From the end, since how a word is said can hang on the sound that follows it.
    let next = null;
    let after = behind.toLowerCase();
    for (let i = tokens.length - 1; i >= 0; i -= 1) {
      const one = tokens[i];
      if (!one.word) {
        one.said = one.mark;
        if (one.mark && one.mark !== ' ') { next = null; after = ''; }
        continue;
      }
      const all = [];
      for (let w = one.words.length - 1; w >= 0; w -= 1) {
        let last = i - 1;
        while (w === 0 && last >= 0 && !tokens[last].word && tokens[last].mark === ' ') last -= 1;
        const prior = w > 0 ? one.words[w - 1] : tokens[last]?.word ? tokens[last].words.at(-1) : last < 0 ? ahead : '';
        const said = (word(one.words[w], prior.toLowerCase(), after, next) || '').replaceAll('ɾ', 'T').replaceAll('ʔ', 't');
        const first = [...said].find((sound) => !'ˈˌ '.includes(sound));
        if (first) next = VOWELS.includes(first);
        after = one.words[w].toLowerCase();
        all.unshift(said);
      }
      one.said = all.join(' ') + (tokens[i + 1]?.word ? ' ' : ''); // ("90%" is two words)
    }
    return tokens.map(({ at, to, said, word: is }) => ({ at, to, said, word: Boolean(is && said) }));
  };
}

module.exports = { sounds };
