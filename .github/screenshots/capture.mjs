// App Store screenshots (6.9-inch iPhone, 1320x2868) of Tomestead with a sample library.
// Runs in GitHub Actions (screenshots.yml): serves the repo, opens it in Chromium as an iPhone
// (440x956 points at 3x), seeds a library in the browser and photographs each screen.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:8080/';
const OUT = process.env.OUT || 'store/screenshots';
mkdirSync(OUT, { recursive: true });

// ---------- the sample library (public-domain classics, plain cloth covers) ----------
const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return iso(d); };
const Y = today.getFullYear(), Y1 = Y - 1;
const plain = { art: { status: 'plain', ids: [], i: 0, olKey: null }, lookedUp: Date.now() };
let n = 0;
const book = (o) => Object.assign({ id: 'smp' + (++n), addedAt: Date.now() - (200 - n) * 86400000, rating: 0, finished: '', pages: null, genre: 'Classics', review: '', color: null }, plain, o);
const read = (title, author, rating, finished, pages, genre, extra = {}) => book({ title, author, status: 'read', rating, finished, pages, genre, ...extra });

const BOOKS = [
  read('Pride and Prejudice', 'Jane Austen', 5, `${Y}-02-14`, 432, 'Romance', {
    review: 'Funnier every time I read it. Elizabeth and Darcy talking past each other for three hundred pages, and the letter at Rosings still lands.',
    tags: ['favourites', 'book club'], started: `${Y}-01-29`,
    quotes: [
      { text: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.', where: 'Chapter 1', at: `${Y}-01-29` },
      { text: 'I declare after all there is no enjoyment like reading!', where: 'Chapter 11', at: `${Y}-02-03` },
    ],
    about: { text: 'Elizabeth Bennet, the second of five daughters, meets the proud Mr Darcy, and first impressions on both sides turn out to be wrong.', source: 'Tomestead', url: '' },
  }),
  read('Frankenstein', 'Mary Shelley', 5, `${Y}-10-30`, 280, 'Gothic', {
    review: 'Read it by the fire in October. Much sadder than the films: the creature is the most eloquent person in the book.',
    tags: ['favourites', 'spooky season'],
    quotes: [{ text: 'Beware; for I am fearless, and therefore powerful.', where: 'Chapter 20', at: `${Y}-10-24` }],
  }),
  read('Jane Eyre', 'Charlotte Brontë', 4.5, `${Y}-03-22`, 532, 'Classics', {
    review: 'Jane is a force. The middle drags a little, but the ending made up for it.',
    quotes: [{ text: 'I am no bird; and no net ensnares me: I am a free human being with an independent will.', where: 'Chapter 23', at: `${Y}-03-18` }],
  }),
  read('The Great Gatsby', 'F. Scott Fitzgerald', 4.5, `${Y}-07-04`, 180, 'Classics', {
    review: 'A perfect little book. Every sentence is doing something.',
    quotes: [{ text: 'So we beat on, boats against the current, borne back ceaselessly into the past.', where: 'Chapter 9', at: `${Y}-07-04` }],
  }),
  read('Middlemarch', 'George Eliot', 4.5, `${Y}-05-18`, 880, 'Classics', {
    review: 'Took me two months and I would happily start it again tomorrow.',
    quotes: [{ text: 'What do we live for, if it is not to make life less difficult to each other?', where: 'Chapter 72', at: `${Y}-05-10` }],
  }),
  read('The Wind in the Willows', 'Kenneth Grahame', 4.5, `${Y}-06-08`, 208, 'Children’s', {
    quotes: [{ text: 'There is nothing—absolutely nothing—half so much worth doing as simply messing about in boats.', where: 'Chapter 1', at: `${Y}-06-02` }],
  }),
  read('Treasure Island', 'Robert Louis Stevenson', 5, `${Y}-01-12`, 311, 'Adventure', { review: 'Pure fun. Long John Silver is the best villain I’ve met in years.' }),
  read('The Count of Monte Cristo', 'Alexandre Dumas', 5, `${Y}-09-14`, 1276, 'Adventure', { review: 'Twelve hundred pages and I never once wanted it to end.', tags: ['favourites'] }),
  read('Dracula', 'Bram Stoker', 4, `${Y}-10-12`, 418, 'Gothic', { tags: ['spooky season'] }),
  read('Wuthering Heights', 'Emily Brontë', 4, `${Y}-04-06`, 416, 'Gothic'),
  read('Moby-Dick', 'Herman Melville', 3.5, `${Y}-08-21`, 635, 'Adventure', { review: 'The whale chapters are a lot. The rest is wonderful.' }),
  read('Little Women', 'Louisa May Alcott', 4, `${Y}-11-23`, 759, 'Classics', { tags: ['book club'] }),
  read('Anna Karenina', 'Leo Tolstoy', 4.5, `${Y}-06-30`, 864, 'Classics'),
  read('Crime and Punishment', 'Fyodor Dostoevsky', 4, `${Y}-02-28`, 671, 'Classics'),
  read('The Picture of Dorian Gray', 'Oscar Wilde', 4, `${Y}-04-19`, 254, 'Gothic'),
  read('Persuasion', 'Jane Austen', 5, `${Y}-08-02`, 249, 'Romance', { review: 'The letter. That’s the review.', tags: ['favourites'] }),
  read('The Age of Innocence', 'Edith Wharton', 4, `${Y}-07-19`, 365, 'Classics'),
  read('Mrs Dalloway', 'Virginia Woolf', 4, `${Y}-09-27`, 194, 'Classics'),
  read('Emma', 'Jane Austen', 3.5, `${Y}-11-09`, 474, 'Romance'),
  read('Walden', 'Henry David Thoreau', 3, `${Y1}-03-02`, 352, 'Nonfiction'),
  read('The Odyssey', 'Homer', 4, `${Y1}-01-20`, 541, 'Poetry'),
  read('Great Expectations', 'Charles Dickens', 4.5, `${Y1}-04-11`, 505, 'Classics'),
  read('A Tale of Two Cities', 'Charles Dickens', 4, `${Y1}-05-30`, 489, 'Historical'),
  read('Les Misérables', 'Victor Hugo', 5, `${Y1}-08-15`, 1463, 'Historical'),
  read('The Secret Garden', 'Frances Hodgson Burnett', 4.5, `${Y1}-06-21`, 331, 'Children’s'),
  read('Anne of Green Gables', 'L. M. Montgomery', 5, `${Y1}-07-08`, 320, 'Children’s', { series: 'Anne of Green Gables', seriesNo: 1 }),
  read('Sense and Sensibility', 'Jane Austen', 4, `${Y1}-09-12`, 409, 'Romance'),
  read('North and South', 'Elizabeth Gaskell', 4.5, `${Y1}-10-04`, 521, 'Classics'),
  read('The Hound of the Baskervilles', 'Arthur Conan Doyle', 4, `${Y1}-10-29`, 256, 'Mystery'),
  read('Heart of Darkness', 'Joseph Conrad', 3, `${Y1}-11-14`, 96, 'Classics'),
  read('The Time Machine', 'H. G. Wells', 3.5, `${Y1}-12-03`, 118, 'Science fiction'),
  read('Kidnapped', 'Robert Louis Stevenson', 4, `${Y1}-12-20`, 288, 'Adventure'),
  book({ title: 'War and Peace', author: 'Leo Tolstoy', status: 'reading', pages: 1225, progress: 412, started: daysAgo(18), progressAt: Date.now() - 3600000,
    log: Array.from({ length: 14 }, (_, i) => ({ d: daysAgo(13 - i), m: 25 + ((i * 17) % 30), p: 230 + i * 13 })),
    quotes: [{ text: 'If everyone fought for their own convictions there would be no war.', where: 'Book 3', at: daysAgo(4) }] }),
  book({ title: 'Anne of Avonlea', author: 'L. M. Montgomery', status: 'reading', pages: 276, progress: 88, started: daysAgo(6), series: 'Anne of Green Gables', seriesNo: 2,
    log: [{ d: daysAgo(5), m: 30, p: 40 }, { d: daysAgo(2), m: 20, p: 70 }, { d: daysAgo(1), m: 15, p: 88 }] }),
  book({ title: 'The Brothers Karamazov', author: 'Fyodor Dostoevsky', status: 'want', pages: 796, upNext: 1 }),
  book({ title: 'Don Quixote', author: 'Miguel de Cervantes', status: 'want', pages: 1023 }),
  book({ title: 'The Moonstone', author: 'Wilkie Collins', status: 'want', pages: 528, genre: 'Mystery' }),
  book({ title: 'Vanity Fair', author: 'William Makepeace Thackeray', status: 'want', pages: 912 }),
  book({ title: 'Mansfield Park', author: 'Jane Austen', status: 'want', pages: 507, genre: 'Romance' }),
  book({ title: 'The Woman in White', author: 'Wilkie Collins', status: 'want', pages: 672, genre: 'Mystery' }),
  book({ title: 'Ulysses', author: 'James Joyce', status: 'dnf', pages: 730, progress: 120, stopped: `${Y}-03-30`, stopWhy: 'Not the right year for it' }),
];

const theme = (light) => ({ v: 2, light, seasons: 'off', wall: 'room', wood: 'oak', vine: 'roses', bookend: 'brass', trinkets: ['pottedplant', 'bookstack', 'compass', 'bust', 'chinavase', 'stonecat'], table: 'walnut', tableItems: ['lamp', 'tea', 'glasses'] });
const prefs = (light) => ({ view: 'room', roomV1: true, sort: 'added', year: 'all', iosTipDismissed: true, theme: theme(light), goals: { [Y1]: 12, [Y]: 24 }, goalSince: { [Y1]: { since: `${Y1}-01-01`, skip: [] }, [Y]: { since: `${Y}-01-01`, skip: [] } } });

const SETTLED = {}, SETTLED_DEMO = {};

// ---------- the demo room: the app's poster child (fully grown, every keepsake, a full library) ----------
const hash = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const GENRES = [
  [/fantasy|fairy|myth|legend/i, 'Fantasy'], [/science fiction/i, 'Science fiction'], [/detective|mystery|crime|thriller/i, 'Mystery'],
  [/horror|ghost|gothic|vampire/i, 'Gothic'], [/love stories|romance/i, 'Romance'], [/juvenile|children/i, 'Children’s'],
  [/travel|voyages|adventure|sea stories/i, 'Adventure'], [/biography|history|memoir/i, 'History'], [/philosophy|psychology|ethics/i, 'Philosophy'],
  [/natural history|nature|science|botany|zoology/i, 'Nature'], [/poetry|poems/i, 'Poetry'], [/drama|plays/i, 'Drama'],
];
async function gutenberg(target) {
  const out = [];
  for (let page = 1; out.length < target && page <= 40; page++) {
    let j = null;
    for (let t = 0; t < 4 && !j; t++) {
      try { const r = await fetch(`https://gutendex.com/books/?languages=en&page=${page}`, { signal: AbortSignal.timeout(30000) }); if (r.ok) j = await r.json(); } catch {}
      if (!j) await new Promise((res) => setTimeout(res, 3000));
    }
    if (!j) break;
    for (const b of j.results || []) {
      const a = (b.authors || [])[0]; if (!a || !a.name) continue;
      const author = a.name.replace(/\s*\(.*?\)\s*/g, ' ').split(',').map((x) => x.trim()).filter(Boolean).reverse().join(' ').replace(/\s+/g, ' ').trim();
      const title = String(b.title || '').split(/[:;\r\n]| — | - /)[0].trim();
      if (!title || title.length > 48 || /vol\.|volume|complete works|index of|\bpart \d/i.test(title)) continue;
      const about = [...(b.subjects || []), ...(b.bookshelves || [])].join(' | ');
      const genre = (GENRES.find(([re]) => re.test(about)) || [0, 'Classics'])[1];
      out.push({ title, author, genre });
    }
  }
  log.push(`demo: ${out.length} books from Project Gutenberg's popular list`);
  return out;
}
// Project Gutenberg's own catalog: every work by well-known authors, a few each
const FAMOUS = ['Austen, Jane', 'Dickens, Charles', 'Brontë, Charlotte', 'Brontë, Emily', 'Brontë, Anne', 'Eliot, George', 'Hardy, Thomas', 'Trollope, Anthony', 'Gaskell, Elizabeth Cleghorn', 'Thackeray, William Makepeace',
  'Collins, Wilkie', 'Doyle, Arthur Conan', 'Stevenson, Robert Louis', 'Wilde, Oscar', 'Kipling, Rudyard', 'Wells, H. G. (Herbert George)', 'Verne, Jules', 'Dumas, Alexandre', 'Hugo, Victor', 'Tolstoy, Leo',
  'Dostoyevsky, Fyodor', 'Chekhov, Anton Pavlovich', 'Turgenev, Ivan Sergeevich', 'Twain, Mark', 'Melville, Herman', 'Hawthorne, Nathaniel', 'Poe, Edgar Allan', 'James, Henry', 'Wharton, Edith', 'Alcott, Louisa May',
  'Montgomery, L. M. (Lucy Maud)', 'Burnett, Frances Hodgson', 'Carroll, Lewis', 'Barrie, J. M. (James Matthew)', 'Grahame, Kenneth', 'Baum, L. Frank (Lyman Frank)', 'Nesbit, E. (Edith)', 'MacDonald, George', 'Kingsley, Charles', 'Andersen, H. C. (Hans Christian)',
  'Grimm, Jacob', 'Lang, Andrew', 'Scott, Walter', 'Cooper, James Fenimore', 'London, Jack', 'Conrad, Joseph', 'Forster, E. M. (Edward Morgan)', 'Woolf, Virginia', 'Joyce, James', 'Fitzgerald, F. Scott (Francis Scott)',
  'Cather, Willa', 'Chesterton, G. K. (Gilbert Keith)', 'Buchan, John', 'Haggard, H. Rider (Henry Rider)', 'Burroughs, Edgar Rice', 'Shelley, Mary Wollstonecraft', 'Stoker, Bram', 'Le Fanu, Joseph Sheridan', 'Machen, Arthur', 'Blackwood, Algernon',
  'Christie, Agatha', 'Sayers, Dorothy L. (Dorothy Leigh)', 'Orczy, Emmuska Orczy, Baroness', 'Sabatini, Rafael', 'Wodehouse, P. G. (Pelham Grenville)', 'Jerome, Jerome K. (Jerome Klapka)', 'Saki', 'Swift, Jonathan', 'Defoe, Daniel', 'Fielding, Henry',
  'Sterne, Laurence', 'Richardson, Samuel', 'Goldsmith, Oliver', 'Cervantes Saavedra, Miguel de', 'Flaubert, Gustave', 'Balzac, Honoré de', 'Zola, Émile', 'Maupassant, Guy de', 'Goethe, Johann Wolfgang von', 'Homer',
  'Plato', 'Aristotle', 'Marcus Aurelius, Emperor of Rome', 'Thoreau, Henry David', 'Emerson, Ralph Waldo', 'Darwin, Charles', 'Whitman, Walt', 'Dickinson, Emily', 'Keats, John', 'Shakespeare, William',
  'Milton, John', 'Dante Alighieri', 'Bunyan, John', 'Kafka, Franz', 'Gogol, Nikolai Vasilevich', 'Pushkin, Aleksandr Sergeevich', 'Burnett, Frances Hodgson', 'Potter, Beatrix', 'Sewell, Anna', 'Spyri, Johanna'];
function csvRows(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
  }
  return rows;
}
async function gutenbergCatalog(target) {
  let text = '';
  for (let t = 0; t < 3 && !text; t++) { try { const r = await fetch('https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv', { signal: AbortSignal.timeout(120000) }); if (r.ok) text = await r.text(); } catch (e) { log.push('catalog: ' + e.message); } }
  if (!text) return [];
  const rows = csvRows(text), head = rows.shift(), col = (n) => head.indexOf(n);
  const [cT, cTi, cL, cA, cS, cB] = ['Type', 'Title', 'Language', 'Authors', 'Subjects', 'Bookshelves'].map(col);
  const per = {}, out = [];
  for (const r of rows) {
    if (r[cT] !== 'Text' || r[cL] !== 'en') continue;
    const auth = String(r[cA] || '').split(';')[0].trim();
    const who = FAMOUS.find((f) => auth.startsWith(f)); if (!who) continue;
    if ((per[who] = (per[who] || 0) + 1) > 14) continue;
    const name = who.replace(/\s*\(.*?\)\s*/g, ' ').replace(/, Emperor of Rome|, Baroness$/, '').split(', ').reverse().join(' ').replace(/\s+/g, ' ').trim().replace('Orczy Emmuska Orczy', 'Baroness Orczy');
    const title = String(r[cTi] || '').split(/[:;\r\n]| — /)[0].replace(/\s+/g, ' ').trim();
    if (!title || title.length > 44 || /vol\.|volume|complete|works of|index|\bpart \d|\b(I|II|III|IV|V|VI)\.?$|letters|selections|collection|\bthe works\b/i.test(title)) continue;
    const about = (r[cS] || '') + ' | ' + (r[cB] || '');
    out.push({ title, author: name, genre: (GENRES.find(([re]) => re.test(about)) || [0, 'Classics'])[1] });
  }
  // mix the authors, so a bookcase isn't one author's shelf
  out.sort((a, b) => hash(a.title) - hash(b.title));
  log.push(`demo: ${out.length} books from Project Gutenberg's catalog`);
  return out.slice(0, target);
}
async function demoLibrary() {
  let extra = await gutenbergCatalog(900);
  if (extra.length < 300) extra = extra.concat(await gutenberg(700));
  const seen = new Set(BOOKS.map((b) => b.title.toLowerCase()));
  const books = BOOKS.map((b) => ({ ...b }));
  let i = 0;
  for (const e of extra) {
    const k = e.title.toLowerCase(); if (seen.has(k)) continue; seen.add(k);
    const h = hash(e.title + e.author), yr = Y - 1 - (h % 6), mo = 1 + ((h >>> 3) % 12), dy = 1 + ((h >>> 7) % 27);
    books.push(Object.assign({ id: 'dmo' + (++i), addedAt: Date.UTC(yr, mo - 1, dy), status: 'read', rating: [3, 3.5, 4, 4, 4.5, 5][(h >>> 11) % 6], finished: `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`, pages: 160 + ((h >>> 13) % 420), genre: e.genre, review: '', color: null }, plain, { title: e.title, author: e.author }));
    if (books.length >= 820) break;
  }
  // a long reading streak (the hourglass) and a reread (the well-loved copy)
  const wp = books.find((b) => b.title === 'War and Peace');
  wp.log = Array.from({ length: 45 }, (_, k) => ({ d: daysAgo(44 - k), m: 20 + ((k * 13) % 35), p: 40 + k * 8 }));
  books.find((b) => b.title === 'Pride and Prejudice').rereads = [`${Y1}-02-10`];
  books.find((b) => b.title === 'Little Women').finished = `${Y}-12-01`;
  log.push(`demo: ${books.length} books in all`);
  return books;
}
const ALL_EARNED = ['tome', 'vine', 'cat', 'rug', 'mantel', 'display', 'ottoman', 'authors', 'nook', 'damask', 'roomStudy', 'roomLibrary', 'roomHall'];
const KEEP_KEYS = ['dragonegg', 'goblets', 'rosecloche', 'key', 'orrery', 'moonrock', 'statue', 'quill', 'globe', 'suitcase', 'spinningwheel', 'chess', 'whale', 'clock', 'chest', 'hourglass', 'seal', 'tome', 'wellworn', `ornament-${Y}`, 'nook-alley', 'nook-shop', 'nook-oak', 'nook-village'];
const demoPrefs = (light, size) => {
  const p = prefs(light);
  p.theme = Object.assign(p.theme, {
    roomSize: size, trinkets: ['bust', 'chinavase', 'lion', 'compass', 'oillantern', 'pottedplant', 'brassvase', 'horse'],
    tableItems: ['lamp', 'tea', 'books', 'magnifier', 'watch'],
  });
  p.goals = { [Y - 2]: 100, [Y1]: 110, [Y]: 120 };
  p.goalSince = { [Y - 2]: { since: `${Y - 2}-01-01`, skip: [] }, [Y1]: { since: `${Y1}-01-01`, skip: [] }, [Y]: { since: `${Y}-01-01`, skip: [] } };
  p.earned = Object.fromEntries(ALL_EARNED.map((k) => [k, { at: `${Y1}-06-01` }]));
  p.keeps = Object.fromEntries(KEEP_KEYS.map((k) => [k, { at: `${Y1}-06-01`, line: '' }]));
  return p;
};
let DEMO = null;
const settledPrefs = (src, light, size) => { const p = JSON.parse(src); p.theme = Object.assign(p.theme || {}, { light }, size ? { roomSize: size } : {}); return JSON.stringify(p); };
const seed = (light, kind) => kind === 'demo' ? ({
  'tomestead.books.v1': SETTLED_DEMO.books || JSON.stringify(DEMO),
  'tomestead.prefs.v1': SETTLED_DEMO.prefs ? settledPrefs(SETTLED_DEMO.prefs, light, DEMO_SIZE) : JSON.stringify(demoPrefs(light, DEMO_SIZE)),
  ...common(),
}) : ({
  'tomestead.books.v1': SETTLED.books || JSON.stringify(BOOKS),
  'tomestead.prefs.v1': SETTLED.prefs ? settledPrefs(SETTLED.prefs, light) : JSON.stringify(prefs(light)),
  ...common(),
});
let DEMO_SIZE = 'library';
const common = () => ({
  'tomestead.otd': new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }),
  'tomestead.grow.v1': '1',
  'tomestead.intro.mode': 'never', 'tomestead.intro.v2': '1', 'tomestead.tour.v1': '1',
});

// ---------- an iPhone status bar over the top safe area (the real app has one) ----------
const STATUS_BAR = (ink) => `
<div id="__sb" style="position:fixed;left:0;right:0;top:0;height:54px;z-index:2147483647;pointer-events:none;display:flex;align-items:center;justify-content:space-between;padding:0 34px 0 50px;box-sizing:border-box;font:600 17px/1 -apple-system,'SF Pro Text','Helvetica Neue',Arial,sans-serif;color:${ink};letter-spacing:-.2px">
  <span style="padding-top:6px">9:41</span>
  <span style="display:flex;gap:7px;align-items:center;padding-top:6px">
    <svg width="19" height="12" viewBox="0 0 19 12"><g fill="${ink}"><rect x="0" y="8" width="3.2" height="4" rx="1"/><rect x="5" y="5.5" width="3.2" height="6.5" rx="1"/><rect x="10" y="3" width="3.2" height="9" rx="1"/><rect x="15" y="0" width="3.2" height="12" rx="1"/></g></svg>
    <svg width="17" height="12" viewBox="0 0 17 12"><path fill="${ink}" d="M8.5 2.6c2.3 0 4.4.9 6 2.4l1.2-1.2C13.8 2 11.3.9 8.5.9S3.2 2 1.3 3.8L2.5 5c1.6-1.5 3.7-2.4 6-2.4zm0 3.4c1.4 0 2.6.5 3.6 1.4l1.2-1.2c-1.3-1.2-3-1.9-4.8-1.9s-3.5.7-4.8 1.9l1.2 1.2C5.9 6.5 7.1 6 8.5 6zm0 3.4c.5 0 1 .2 1.3.5L8.5 11.2 7.2 9.9c.3-.3.8-.5 1.3-.5z"/></svg>
    <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="${ink}" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.2" fill="${ink}"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="${ink}" fill-opacity=".45"/></svg>
  </span>
</div>
<div id="__hi" style="position:fixed;left:50%;bottom:8px;width:144px;height:5px;margin-left:-72px;border-radius:3px;background:${ink};opacity:.85;z-index:2147483647;pointer-events:none"></div>`;

// for the site's artwork: only the room itself, no buttons, labels or cards
const ART_CSS = `<style>*{visibility:hidden!important}#rm-scene{visibility:visible!important}</style>`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const log = [];

async function newPage(light = 'day', kind = 'sample', vp = null) {
  const ctx = await browser.newContext({
    ...(vp ? { viewport: vp, deviceScaleFactor: 2, isMobile: false, hasTouch: false } : { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' }),
    locale: 'en-US', timezoneId: 'America/Chicago', colorScheme: light === 'night' ? 'dark' : 'light',
  });
  // accounts off for the shots (the library lives in the browser), no outside lookups
  await ctx.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: "window.TOMESTEAD_FIREBASE = null; window.TOMESTEAD_BOOKS = { googleKey: '', hardcover: false }; window.TOMESTEAD_IOS = { googleClientId: '', googleWebClientId: '' };" }));
  // the iPhone's safe areas (status bar on top, home indicator below)
  await ctx.route(/\.css(\?.*)?$/, async (r) => {
    const res = await r.fetch(); let css = await res.text();
    css = css.replace(/env\(\s*safe-area-inset-(top|bottom|left|right)\s*(,[^()]*(\([^()]*\))?[^()]*)?\)/g, (_, side) => ({ top: '59px', bottom: '34px', left: '0px', right: '0px' })[side]);
    r.fulfill({ response: res, body: css, headers: { ...res.headers(), 'content-type': 'text/css' } });
  });
  // a real phone keeps the room at full sharpness; the cloud's software renderer is slow, so don't let it step the resolution down
  await ctx.route(/room\/room\.js/, async (r) => {
    const res = await r.fetch(); let js = await res.text();
    js = js.replace(/\)<40&&(\w+)>1\?/, ')<0&&$1>1?');
    // and lets each slow frame move time on fully, so a glide between places ends in a few frames
    js = js.replace(/Math\.min\((\w+)\?1\/30:\.1,/, 'Math.min($1?.5:.5,');
    r.fulfill({ response: res, body: js, headers: { ...res.headers(), 'content-type': 'application/javascript' } });
  });
  await ctx.addInitScript(({ seed, sb }) => {
    if (!sessionStorage.getItem('__seeded')) { localStorage.clear(); for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); }
    sessionStorage.setItem('tomestead.intro', '1');
    window.TomesteadNative = { on: true, googleReady: () => false, saveFile: async () => true };
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.classList.add('native-app');
      document.body.insertAdjacentHTML('beforeend', sb);
    });
  }, { seed: seed(light, kind), sb: vp ? ART_CSS : STATUS_BAR(light === 'night' ? '#fff' : '#fff') });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => log.push(`[pageerror] ${e.message}`));
  return { ctx, page };
}

async function openRoom(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.TomesteadRoom && window.TomesteadRoom.state, null, { timeout: 180000 });
  // step past the title card
  for (let i = 0; i < 40; i++) {
    if (!(await page.$('#veil'))) break;
    await page.mouse.click(220, 600).catch(() => {});
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(8000);
}

const closeCards = (page) => page.evaluate(() => {
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  for (const b of document.querySelectorAll('.rm-card .close, [data-act="close"]')) b.click();
});

async function shot(page, name, ink) {
  await page.evaluate((ink) => {
    const sb = document.getElementById('__sb'), hi = document.getElementById('__hi');
    if (sb && ink) { sb.style.color = ink; sb.querySelectorAll('[fill]:not([fill="none"])').forEach((e) => e.setAttribute('fill', ink)); sb.querySelectorAll('[stroke]').forEach((e) => e.setAttribute('stroke', ink)); }
    if (hi && ink) hi.style.background = ink;
  }, ink || null);
  await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 240000 });
  log.push(`shot ${name}`);
}

// a fresh phone for each screen, so one slow screen can't hold up the rest
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
async function scene(name, light, fn, kind, vp) {
  if (ONLY.length && name !== 'settle' && !ONLY.some((o) => name === o || name.startsWith(o + '-'))) return;
  const t0 = Date.now();
  let ctx;
  try {
    const p = await newPage(light, kind, vp); ctx = p.ctx;
    await fn(p.page);
  } catch (e) { log.push(`[failed] ${name}: ${e.message.split('\n')[0]}`); }
  if (ctx) await ctx.close().catch(() => {});
  log.push(`${name}: ${Math.round((Date.now() - t0) / 1000)} s`);
}

// first visit: the app takes in what the library has earned (keepsakes, the vine, the cat); clear the
// welcome-back cards that come with it so the shots show the room as a reader sees it every day after
await scene('settle', 'day', async (page) => {
  await openRoom(page);
  const settled = await page.evaluate(() => ({ prefs: localStorage.getItem('tomestead.prefs.v1'), books: localStorage.getItem('tomestead.books.v1') }));
  SETTLED.prefs = settled.prefs; SETTLED.books = settled.books;
  log.push('state ' + await page.evaluate(() => JSON.stringify(window.TomesteadRoom.state())));
});

const station = (st, wait = 10000) => async (page) => {
  await openRoom(page); await closeCards(page);
  if (st) {
    for (let t = 0; t < 3; t++) {
      await page.evaluate((st) => window.TomesteadRoom.go(st), st); await page.waitForTimeout(wait);
      if (await page.evaluate((st) => window.TomesteadRoom.state().station === st, st)) break;
      log.push(`retrying ${st}`);
    }
  }
};
const WHITE = '#fff', INK = '#2a1d12';

await scene('room', 'day', async (page) => { await station(null)(page); await closeCards(page); await page.waitForTimeout(1500); await shot(page, '01-room', WHITE); });
await scene('shelf', 'day', async (page) => { await station('shelf')(page); await shot(page, '02-shelf', WHITE); });
await scene('book', 'day', async (page) => {
  await openRoom(page); await closeCards(page);
  await page.evaluate(() => window.TomesteadRoom.openBook('smp1'));
  await page.waitForTimeout(12000);
  // it comes off the shelf into your hands: open it on the desk
  await page.getByRole('button', { name: 'Open it' }).click({ timeout: 60000 });
  await page.waitForTimeout(20000);
  await shot(page, '03-open-book', WHITE);
});
await scene('desk', 'day', async (page) => { await station('desk')(page); await shot(page, '04-desk', WHITE); });
await scene('hearth', 'day', async (page) => { await station('hearth')(page); await shot(page, '05-fireside', WHITE); });
await scene('tome', 'day', async (page) => { await station('tome', 16000)(page); await shot(page, '06-tome', WHITE); });
await scene('house', 'day', async (page) => {
  await station('house', 16000)(page);
  await shot(page, '07-dollhouse', WHITE);
});
await scene('year', 'day', async (page) => {
  await openRoom(page); await closeCards(page);
  await page.evaluate(() => document.getElementById('yearBtn').click()); await page.waitForTimeout(6000);
  await shot(page, '08-year-in-review', INK);
  await page.mouse.move(220, 600); await page.mouse.wheel(0, 1000);
  await page.waitForTimeout(2000); await shot(page, '09-year-in-review-2', INK);
});
await scene('classic', 'day', async (page) => {
  await openRoom(page); await closeCards(page);
  await page.evaluate(() => document.getElementById('viewClassicBtn').click()); await page.waitForTimeout(6000); await shot(page, '10-classic-shelf', INK);
  await page.evaluate(() => document.getElementById('viewListBtn').click()); await page.waitForTimeout(3000); await shot(page, '11-list', INK);
});
await scene('customize', 'day', async (page) => {
  await openRoom(page); await closeCards(page);
  await page.evaluate(() => document.getElementById('customizeBtn').click()); await page.waitForTimeout(12000); await shot(page, '12-customize', WHITE);
});
await scene('night', 'night', async (page) => { await station(null)(page); await closeCards(page); await shot(page, '14-room-night', WHITE); });
await scene('house-night', 'night', async (page) => { await station('house', 16000)(page); await shot(page, '16-dollhouse-night', WHITE); });
await scene('desk-night', 'night', async (page) => { await station('desk')(page); await shot(page, '17-desk-night', WHITE); });
await scene('nook-night', 'night', async (page) => { await station('nook')(page); await shot(page, '18-reading-corner-night', WHITE); });
// ---------- the demo room ----------
const wantDemo = !ONLY.length || ONLY.some((n) => n.startsWith('demo') || n.startsWith('art'));
if (wantDemo) {
  DEMO = await demoLibrary();
  await scene('settle', 'day', async (page) => {
    await openRoom(page); await page.waitForTimeout(6000);
    const st = await page.evaluate(() => ({ prefs: localStorage.getItem('tomestead.prefs.v1'), books: localStorage.getItem('tomestead.books.v1') }));
    SETTLED_DEMO.prefs = st.prefs; SETTLED_DEMO.books = st.books;
    log.push('demo state ' + await page.evaluate(() => JSON.stringify(window.TomesteadRoom.state())));
  }, 'demo');
  for (const size of ['library']) {
    DEMO_SIZE = size;
    await scene(`demo-${size}-house`, 'day', async (page) => { await station('house', 16000)(page); log.push(`${size} ` + await page.evaluate(() => JSON.stringify(window.TomesteadRoom.state()))); await shot(page, `20-demo-${size}-whole-room`, WHITE); }, 'demo');
    await scene(`demo-${size}-house-night`, 'night', async (page) => { await station('house', 16000)(page); await shot(page, `21-demo-${size}-whole-room-night`, WHITE); }, 'demo');
    await scene(`demo-${size}-inside`, 'day', async (page) => { await station(null)(page); await closeCards(page); await shot(page, `22-demo-${size}-inside`, WHITE); }, 'demo');
    await scene(`demo-${size}-inside-night`, 'night', async (page) => { await station(null)(page); await closeCards(page); await shot(page, `23-demo-${size}-inside-night`, WHITE); }, 'demo');
  }
  DEMO_SIZE = 'library';
  await scene('demo-shelf', 'day', async (page) => { await station('shelf')(page); await shot(page, '24-demo-shelf', WHITE); }, 'demo');
  await scene('demo-display', 'night', async (page) => { await station('display')(page); await shot(page, '25-demo-display-night', WHITE); }, 'demo');
  await scene('demo-desk-night', 'night', async (page) => { await station('desk')(page); await shot(page, '26-demo-desk-night', WHITE); }, 'demo');
  // the site's header and share pictures: the demo Library, wide, with nothing drawn over it
  for (const [tag, vp] of [['wide', { width: 1200, height: 630 }], ['banner', { width: 1500, height: 500 }]]) {
    for (const light of ['day', 'night']) {
      await scene(`art-${tag}-house-${light}`, light, async (page) => { await station('house', 16000)(page); await shot(page, `art-${tag}-house-${light}`); }, 'demo', vp);
      await scene(`art-${tag}-inside-${light}`, light, async (page) => { await station(null)(page); await closeCards(page); await page.waitForTimeout(4000); await shot(page, `art-${tag}-inside-${light}`); }, 'demo', vp);
    }
  }
}

await scene('night-hearth', 'night', async (page) => { await station('hearth')(page); await shot(page, '15-fireside-night', WHITE); });

writeFileSync(`${OUT}/log.txt`, log.join('\n') + '\n');
console.log(log.join('\n'));
await browser.close();
