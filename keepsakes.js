/* Tomestead · keepsakes
   Little things your reading earns for the room: a dragon egg after three fantasy books, a rose under
   glass for romance, a skeleton key for mysteries, a clock at 25 books, a glass ornament for a book
   finished in December… and book nooks, the small lit scenes that stand among your books.
   Pure functions, like growth.js: the app keeps what's earned in its synced settings (prefs.keeps,
   key → the day it was earned; never taken away) and the room shows them. Books you'd already
   finished count. Shared by the app and the reading room (window.TomesteadKeepsakes). */
(function () {
  'use strict';

  // what a book is about, for matching: its genre, its tags and the section it's shelved under
  const GENRES = {
    fantasy: /fantas|romantasy|\bfae\b|faerie|dragon|sword and sorcery|epic|myth/,
    legend: /fantas|knight|arthur|camelot|legend|medieval|chivalr|sword and sorcery|saga|myth/,
    romance: /romanc|romantasy|love stor|rom-?com/,
    mystery: /myster|thriller|crime|detective|suspense|whodunit|noir|cozy myst/,
    scifi: /science fiction|sci-?fi|space|dystop|cyberpunk|time travel|alien/,
    gothic: /horror|gothic|ghost|haunt|vampire|spooky|dark academia/,
    classics: /classic|literary|literature/,
    history: /histor|biograph|memoir|autobiograph|\bwar\b/,
    travel: /travel|adventure|journey|explor|expedition/,
    young: /children|young adult|\bya\b|middle grade|fairy ?tale|picture book|juvenile/,
    mind: /philosoph|psycholog|self-help|self help|business|leadership|productiv|economics|stoic/,
    nature: /\bscience\b(?!\s*fiction)|nature|biolog|ocean|animal|astronom|physics|environment/,
  };
  const SECTION_GENRE = { '900': 'history', '100': 'mind', '500': 'nature', '300': 'mind' };

  // each keepsake: what earns it (rule), the line on its little brass plaque, and the hint shown
  // in the catalog until it's earned. kind 'nook' are the book nooks that stand among the books.
  const LIST = [
    { key: 'dragonegg', name: 'Dragon egg', genre: 'fantasy', need: 3, hint: 'Finish 3 fantasy books', plaque: 'for your third fantasy book' },
    { key: 'goblets', name: 'Brass goblets', genre: 'fantasy', need: 10, hint: 'Finish 10 fantasy books', plaque: 'for ten fantasy books, a feast in the great hall' },
    { key: 'rosecloche', name: 'Rose under glass', genre: 'romance', need: 3, hint: 'Finish 3 romance books', plaque: 'for your third love story' },
    { key: 'key', name: 'Skeleton key', genre: 'mystery', need: 3, hint: 'Finish 3 mysteries or thrillers', plaque: 'for your third mystery solved' },
    { key: 'orrery', name: 'Brass orrery', genre: 'scifi', need: 3, hint: 'Finish 3 science fiction books', plaque: 'for your third trip to the stars' },
    { key: 'moonrock', name: 'A piece of the moon', genre: 'scifi', need: 10, hint: 'Finish 10 science fiction books', plaque: 'for ten science fiction books' },
    { key: 'statue', name: 'Weeping statue', genre: 'gothic', need: 3, hint: 'Finish 3 horror or gothic books', plaque: 'for your third dark and stormy night' },
    { key: 'quill', name: 'Quill and inkwell', genre: 'classics', need: 3, hint: 'Finish 3 classics or literary novels', plaque: 'for your third classic' },
    { key: 'globe', name: 'Antique globe', genre: 'history', need: 3, hint: 'Finish 3 history books, biographies or memoirs', plaque: 'for your third journey into the past' },
    { key: 'suitcase', name: 'Well-travelled suitcase', genre: 'travel', need: 3, hint: 'Finish 3 travel or adventure books', plaque: 'for your third adventure' },
    { key: 'spinningwheel', name: 'Spinning wheel', genre: 'young', need: 3, hint: 'Finish 3 children’s, YA or fairy-tale books', plaque: 'for your third fairy tale' },
    { key: 'chess', name: 'Chess set, mid-game', genre: 'mind', need: 3, hint: 'Finish 3 books on philosophy, psychology or business', plaque: 'for your third book of big ideas' },
    { key: 'whale', name: 'Bronze whale', genre: 'nature', need: 3, hint: 'Finish 3 books on science or nature', plaque: 'for your third book about the natural world' },
    // floor pieces: life-size, standing in the Study and the bigger rooms
    { key: 'armour', kind: 'floor', name: 'Suit of armour', genre: 'legend', need: 5, hint: 'Finish 5 fantasy books or tales of knights and legends', plaque: 'for five tales of knights and legends' },
    { key: 'armour-black', kind: 'floor', patron: true, name: 'Black knight’s armour', hint: 'Patron decor', plaque: 'Patron decor: a black knight’s suit of plate' },
    { key: 'clock', name: 'Mantel clock', milestone: 25, hint: 'Finish 25 books', plaque: 'for your 25th book' },
    { key: 'chest', name: 'Treasure chest', milestone: 50, hint: 'Finish 50 books', plaque: 'for your 50th book' },
    { key: 'hourglass', name: 'Hourglass', streak: 30, hint: 'Read 30 days in a row', plaque: 'for thirty days of reading in a row' },
    { key: 'seal', name: 'Wax seal', author: 5, hint: 'Finish 5 books by one author', plaque: (s) => `for five books by ${s.authorName || 'one author'}` },
    { key: 'tome', name: 'Doorstop tome', pages: 800, hint: 'Finish a book of 800 pages or more', plaque: (s) => `for finishing ${s.bigTitle ? s.bigTitle : 'a book of 800 pages'}` },
    { key: 'wellworn', name: 'Well-loved copy', reread: 1, hint: 'Read a book a second time', plaque: (s) => `for reading ${s.rereadTitle || 'a favourite'} again` },
    { key: 'ornament', name: 'Glass ornament', december: true, hint: 'Finish a book in December', plaque: (s, y) => `for a book finished in December ${y}`, yearly: true },
    // book nooks: small lit scenes, book-sized, that stand among the books on the shelf
    { key: 'nook-alley', kind: 'nook', name: 'Book nook: Lamplit alley', milestone: 20, hint: 'Finish 20 books', plaque: 'for your 20th book' },
    { key: 'nook-shop', kind: 'nook', name: 'Book nook: The tiny bookshop', room: 'den', hint: 'Fill your first bookcase', plaque: 'for filling your first bookcase' },
    { key: 'nook-oak', kind: 'nook', name: 'Book nook: A door in the oak', room: 'library', hint: 'Fill the Study’s shelves', plaque: 'for filling the Study' },
    { key: 'nook-village', kind: 'nook', name: 'Book nook: Snowy village', milestone: 100, hint: 'Finish 100 books', plaque: 'for your 100th book' },
  ];
  const BY = Object.fromEntries(LIST.map((k) => [k.key, k]));

  // the Patron's keepsake of the month (key 'month-YYYY-MM'): one piece, picked for that month's big
  // book, arriving on the 1st. The list ships with the app (monthly.json) and is refreshed from the
  // website, so a new month's piece can arrive without an app update (its model can live on the web).
  // model: a file in room/models/ (without .glb), or url: a .glb on the web; h: its height in metres.
  const MONTHLY = {};
  function addMonthly(list) {
    for (const m of Array.isArray(list) ? list : []) {
      if (!m || !/^\d{4}-\d\d$/.test(m.month) || !(m.model || m.url) || !m.name) continue;
      const [y, mo] = m.month.split('-').map(Number);
      const monthName = new Date(y, mo - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      MONTHLY['month-' + m.month] = { key: 'month-' + m.month, kind: 'keep', monthly: true, month: m.month, name: m.name, book: m.book || '',
        model: m.model || ('web-' + m.month), url: m.url || null, h: Number(m.h) || 0.16, turn: m.turn || 0.25, centre: !!m.centre,
        thumb: m.thumb || null, hint: 'A Patron’s keepsake for ' + monthName,
        plaque: m.plaque || ('the Patron’s keepsake for ' + monthName + (m.book ? ', for “' + m.book + '”' : '')) };
    }
  }
  const monthlyFor = (ym) => MONTHLY['month-' + ym] || null;

  const idOf = (b) => String(b.olKey || b.isbn || (String(b.title || '').trim().toLowerCase() + '|' + String(b.author || '').trim().toLowerCase()));
  const finishes = (b) => [b.finished, ...(Array.isArray(b.rereads) ? b.rereads : [])].filter(Boolean).map(String);
  const done = (b) => { const st = b.status || 'read'; return st === 'read' || (Array.isArray(b.rereads) && b.rereads.length) || (st === 'reading' && !!b.finished); };
  function genresOf(b) {
    const txt = [b.genre, ...(Array.isArray(b.tags) ? b.tags : [])].filter(Boolean).join(' ').toLowerCase();
    const out = new Set();
    for (const [g, re] of Object.entries(GENRES)) if (re.test(txt)) out.add(g);
    const S = window.TomesteadShelving;
    if (S && !out.size) { const sec = S.section(b); if (SECTION_GENRE[sec]) out.add(SECTION_GENRE[sec]); }
    return out;
  }

  // everything about a library that keepsakes care about
  // ctx: { longestStreak, room } (from the calendar and growth.js)
  function stats(books, ctx = {}) {
    const seen = new Map();
    for (const b of books || []) if (b && done(b)) { const k = idOf(b); if (!seen.has(k)) seen.set(k, b); }
    const list = [...seen.values()];
    const genre = {}, author = {};
    let big = null, reread = null;
    const decYears = new Set();
    for (const b of list) {
      for (const g of genresOf(b)) genre[g] = (genre[g] || 0) + 1;
      const a = String(b.author || '').trim();
      if (a) author[a] = (author[a] || 0) + 1;
      const pg = Number(b.pages) || (b.format === 'audio' && b.hours ? Number(b.hours) * 30 : 0);
      if (pg >= 800 && (!big || pg > big.pg)) big = { b, pg };
      if (Array.isArray(b.rereads) && b.rereads.length && !reread) reread = b;
      for (const d of finishes(b)) if (/^\d{4}-12-/.test(d)) decYears.add(d.slice(0, 4));
    }
    const top = Object.entries(author).sort((x, y) => y[1] - x[1])[0];
    return {
      n: list.length, genre, decYears: [...decYears].sort(),
      authorMax: top ? top[1] : 0, authorName: top ? top[0] : '',
      big: big ? big.pg : 0, bigTitle: big ? big.b.title : '', reread: !!reread, rereadTitle: reread ? reread.title : '',
      streak: Number(ctx.longestStreak) || 0, room: ctx.room || 'study',
    };
  }
  const ROOMS = ['study', 'den', 'library', 'hall'];
  // how far along a keepsake is: { have, need }
  function progressOf(k, s) {
    if (k.genre) return { have: s.genre[k.genre] || 0, need: k.need };
    if (k.milestone) return { have: s.n, need: k.milestone };
    if (k.streak) return { have: s.streak, need: k.streak };
    if (k.author) return { have: s.authorMax, need: k.author };
    if (k.pages) return { have: s.big >= k.pages ? 1 : 0, need: 1 };
    if (k.reread) return { have: s.reread ? 1 : 0, need: 1 };
    if (k.december) return { have: s.decYears.length ? 1 : 0, need: 1 };
    if (k.room) return { have: Math.max(0, ROOMS.indexOf(s.room)), need: ROOMS.indexOf(k.room) };
    return { have: 0, need: 1 };
  }
  // every keepsake earned right now: key → the plaque's words. (The ornament comes once a year:
  // 'ornament-2026'.)
  function earnedBy(books, ctx) {
    const s = stats(books, ctx), out = {};
    for (const k of LIST) {
      if (k.december) { for (const y of s.decYears) out[`ornament-${y}`] = plaqueFor(k, s, y); continue; }
      const p = progressOf(k, s);
      if (p.have >= p.need) out[k.key] = plaqueFor(k, s);
    }
    return out;
  }
  const plaqueFor = (k, s, y) => (typeof k.plaque === 'function' ? k.plaque(s, y) : k.plaque);

  // join what's earned now with what was earned before (kept forever): { keeps: key → { at, line },
  // fresh: [new keys], adopted: true the first time (a reader's history is taken in all at once) }
  function update(books, before, day, ctx) {
    const had = before && typeof before === 'object' ? before : null;
    const out = Object.assign({}, had || {});
    const fresh = [];
    for (const [k, line] of Object.entries(earnedBy(books, ctx))) {
      if (out[k]) continue;
      out[k] = { at: day, line };
      if (had) fresh.push(k);
    }
    return { keeps: out, fresh, adopted: !had };
  }
  // the catalog entry for a saved key ('ornament-2026' → the ornament)
  function item(key) {
    if (BY[key]) return BY[key];
    if (MONTHLY[key]) return MONTHLY[key];
    const m = /^ornament-(\d{4})$/.exec(key);
    if (m) return Object.assign({}, BY.ornament, { key, year: m[1], name: `Glass ornament, ${m[1]}` });
    return null;
  }
  const kindOf = (key) => { const k = item(key); return k ? k.kind || 'keep' : null; };
  // the model a key uses (the ornaments share one, coloured by year)
  const modelOf = (key) => (/^ornament-/.test(key) ? 'ornament' : key);

  window.TomesteadKeepsakes = { LIST, item, kindOf, modelOf, stats, progressOf, earnedBy, update, genresOf, addMonthly, monthlyFor, MONTHLY };
})();
