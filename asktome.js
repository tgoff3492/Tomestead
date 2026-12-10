/* Tomestead · Ask the tome, and your series (Patron)
   Ask the tome in your own words: "something like Piranesi, but shorter", "a cozy mystery",
   "an older fantasy, long", "more by Shirley Jackson". It reads the request for a book to start from,
   a kind of book, and how it should differ (shorter, longer, newer, older, lighter, darker), then asks
   Open Library for books that share the starting book's subjects and fit, leaving out what you've
   already logged. Each answer can go straight onto your to-read pile.
   Your series: every series on your shelves, how far along you are, what's missing, and the next one.
   window.TomesteadAsk(api) → { open, openSeries, parse, series }
   api: { books(), esc, want(book), find(book), haptic(kind) } */
window.TomesteadAsk = function (api) {
  'use strict';
  const OL = 'https://openlibrary.org';
  const esc = api.esc;
  const FIELDS = 'key,title,author_name,cover_i,first_publish_year,subject,ratings_average,ratings_count,number_of_pages_median,language';
  const norm = (s) => String(s || '').toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const JUNK = /^(fiction|nonfiction|accessible book|protected daisy|in library|lending library|large type books|open library staff picks|internet archive wishlist|overdrive|english language|literature|general|novel|novels|fiction, general|reading level|translations|award|bestseller|new york times|nyt|.*\b(19|20)\d\d\b.*)/;
  const cleanSubj = (s) => { const t = String(s).toLowerCase().trim(); return t.length < 3 || t.length > 34 || JUNK.test(t) || /^[a-z]+:/.test(t) ? null : t.replace(/, fiction$/, '').replace(/^fiction, /, ''); };

  // ---------- reading the request ----------
  const KINDS = [
    [/\b(fantasy|fantastical|magic(al)?)\b/, 'fantasy'], [/\b(sci[- ]?fi|science fiction|space)\b/, 'science fiction'], [/\b(myster(y|ies)|whodunit|detective)\b/, 'mystery'],
    [/\b(thriller|suspense)\b/, 'thriller'], [/\b(romance|love story|romantic)\b/, 'romance'], [/\b(horror|scary|creepy|ghost)\b/, 'horror'],
    [/\b(historical)\b/, 'historical fiction'], [/\b(memoir)\b/, 'autobiography'], [/\b(biograph(y|ies))\b/, 'biography'], [/\b(history)\b/, 'history'],
    [/\b(poetry|poems)\b/, 'poetry'], [/\b(classic|classics)\b/, 'classic literature'], [/\b(young adult|ya)\b/, 'young adult fiction'],
    [/\b(gothic)\b/, 'gothic fiction'], [/\b(dystopi(a|an))\b/, 'dystopias'], [/\b(cozy|cosy)\b/, 'cozy mystery'], [/\b(funny|humou?r|comic|comedy)\b/, 'humor'],
    [/\b(literary)\b/, 'literary fiction'], [/\b(philosophy)\b/, 'philosophy'], [/\b(science)\b(?! fiction)/, 'science'], [/\b(essays?)\b/, 'essays'],
  ];
  function parse(q) {
    const t = ' ' + String(q || '').trim() + ' ', lo = t.toLowerCase();
    const out = { like: null, by: null, kinds: [], shorter: false, longer: false, newer: false, older: false, lighter: false, darker: false };
    let m;
    if ((m = t.match(/\b(?:like|similar to|in the vein of|reminds? me of|as good as)\s+["“']?(.+?)["”']?\s*(?:,|\.|;|\bbut\b|\bonly\b|\band\b|\bthat\b|\bwith\b|\bfrom\b|$)/i))) out.like = m[1].trim();
    if ((m = t.match(/\b(?:more|another|books?|something|anything)\s+by\s+(.+?)\s*(?:,|;|\bbut\b|\bthat\b|\.\s*$|$)/i))) out.by = m[1].trim().replace(/[.?!]+$/, '');
    // (the words of a title or a name don't count as wishes: "The Secret History" isn't a request for history)
    let rest = lo; for (const x of [out.like, out.by]) if (x) rest = rest.replace(x.toLowerCase(), ' ');
    const lo2 = rest;
    out.shorter = /\b(shorter|short|quick|slim|novella|brief)\b/.test(lo2);
    out.longer = /\b(longer|long|epic|doorstop|big|chunky)\b/.test(lo2);
    out.newer = /\b(newer|new|recent|modern|contemporary)\b/.test(lo2) && !/\bnew to me\b/.test(lo2);
    out.older = /\b(older|old|classic|vintage)\b/.test(lo2);
    out.lighter = /\b(lighter|light|cozy|cosy|gentle|uplifting|happy|funnier|funny|warm)\b/.test(lo2);
    out.darker = /\b(darker|dark|bleak|sad|scarier|creepier)\b/.test(lo2);
    for (const [re, s] of KINDS) if (re.test(lo2) && !out.kinds.includes(s)) out.kinds.push(s);
    // a bare title ("Piranesi") counts as "like Piranesi"
    if (!out.like && !out.by && !out.kinds.length && t.trim().split(/\s+/).length <= 6) out.like = t.trim().replace(/[?.!]+$/, '');
    return out;
  }

  // ---------- asking Open Library ----------
  async function search(params) {
    const u = `${OL}/search.json?${params}&fields=${FIELDS}&limit=40`;
    const r = await fetch(u); if (!r.ok) throw new Error('Open Library ' + r.status);
    return (await r.json()).docs || [];
  }
  async function findRef(title) {
    // your own copy first (it may know its Open Library key), then Open Library's best match
    const mine = api.books().find((b) => norm(b.title) === norm(title)) || api.books().find((b) => norm(b.title).startsWith(norm(title)));
    const docs = await search(`title=${encodeURIComponent(mine ? mine.title : title)}${mine && mine.author ? '&author=' + encodeURIComponent(mine.author) : ''}`);
    const d = docs.sort((a, b) => (b.ratings_count || 0) - (a.ratings_count || 0))[0];
    return d || null;
  }
  async function ask(q) {
    const P = parse(q);
    const have = new Set(api.books().map((b) => norm(b.title)));
    let ref = null, subjects = [], why = [];
    if (P.like) { ref = await findRef(P.like); if (ref) { subjects = (ref.subject || []).map(cleanSubj).filter(Boolean).slice(0, 5); why.push(`like “${ref.title}”`); } }
    const pool = new Map();
    const take = (docs, w) => { for (const d of docs) { if (!d.title || !d.key) continue; const e = pool.get(d.key) || { d, s: 0 }; e.s += w; pool.set(d.key, e); } };
    if (P.by) { take(await search(`author=${encodeURIComponent(P.by)}&sort=rating`), 3); why.push(`by ${P.by}`); }
    const kinds = P.kinds.slice(0, 2);
    if (subjects.length) {
      // books sharing two of its subjects count most; one subject, less
      const pairs = [[0, 1], [0, 2], [1, 2], [0, 3]].filter(([a, b]) => subjects[a] && subjects[b]);
      for (const [a, b] of pairs.slice(0, 3)) take(await search(`q=${encodeURIComponent(`subject:"${subjects[a]}" AND subject:"${subjects[b]}"`)}&sort=rating`), 3);
      for (const s of subjects.slice(0, 2)) take(await search(`subject=${encodeURIComponent(s)}&sort=rating`), 1);
    }
    for (const k of kinds) { take(await search(`subject=${encodeURIComponent(k)}&sort=rating`), subjects.length ? 2 : 3); why.push(k); }
    if (!pool.size && !P.by && !kinds.length && !ref) return { why: [], picks: [], P, none: 'the tome couldn’t find that book. Try its full title, or ask for a kind of book.' };
    const refPages = (ref && ref.number_of_pages_median) || 350, refYear = (ref && ref.first_publish_year) || 2000;
    if (P.shorter) why.push('shorter'); if (P.longer) why.push('longer'); if (P.newer) why.push('newer'); if (P.older) why.push('older'); if (P.lighter) why.push('lighter'); if (P.darker) why.push('darker');
    const LIGHT = /humou?r|cozy|cosy|comic|friendship|feel[- ]good|whimsical|funny/, DARK = /horror|dark|grief|murder|war|dystopi|tragedy|gothic/;
    const picks = [];
    for (const { d, s } of [...pool.values()].sort((a, b) => b.s - a.s || (b.d.ratings_count || 0) - (a.d.ratings_count || 0))) {
      if (ref && d.key === ref.key) continue;
      if (have.has(norm(d.title))) continue;
      if (d.language && !d.language.includes('eng')) continue;
      const pg = d.number_of_pages_median || 0, yr = d.first_publish_year || 0, subj = (d.subject || []).join(' ').toLowerCase();
      if (P.shorter && !(pg && pg <= Math.min(refPages * 0.8, 320))) continue;
      if (P.longer && !(pg && pg >= Math.max(refPages * 1.2, 420))) continue;
      if (P.newer && !(yr >= Math.max(refYear + 5, 2005))) continue;
      if (P.older && !(yr && yr <= Math.min(refYear - 10, 1975))) continue;
      if (P.lighter && DARK.test(subj) && !LIGHT.test(subj)) continue;
      if (P.darker && !DARK.test(subj)) continue;
      if (picks.some((p) => norm(p.title) === norm(d.title))) continue;
      // one book per author, so the answers aren't five from the same shelf (unless you asked for an author)
      if (!P.by && picks.some((p) => p.author && p.author === (d.author_name || [])[0])) continue;
      const shared = subjects.filter((x) => subj.includes(x)).slice(0, 2);
      picks.push({ title: d.title, author: (d.author_name || [])[0] || '', olKey: d.key, cover: d.cover_i || null, pages: pg || null, year: yr || null, shared });
      if (picks.length >= 5) break;
    }
    return { why, picks, P, ref };
  }

  // ---------- the dialog ----------
  let el = null, mode = 'ask', last = null, busy = false;
  const EXAMPLES = ['Something like Piranesi, but shorter', 'A cozy mystery', 'An older fantasy, long', 'More by Ursula K. Le Guin', 'Like The Secret History, but lighter'];
  function shell() {
    if (el) return;
    el = document.createElement('dialog'); el.className = 'paper asktome'; el.setAttribute('aria-labelledby', 'akH');
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-ak="close"]')) return el.close();
      const ex = e.target.closest('[data-ak-ex]'); if (ex) { const i = el.querySelector('#akQ'); i.value = ex.dataset.akEx; go(i.value); return; }
      const w = e.target.closest('[data-ak-want]'); if (w && last) { const p = last.picks[Number(w.dataset.akWant)]; if (p) { api.want(p); w.disabled = true; w.textContent = 'On your pile'; api.haptic('success'); } return; }
      const tab = e.target.closest('[data-ak-tab]'); if (tab) { mode = tab.dataset.akTab; paint(); return; }
      const f = e.target.closest('[data-ak-find]'); if (f) { el.close(); api.find({ title: f.dataset.akFind, author: f.dataset.akAuthor || '' }); }
    });
    el.addEventListener('submit', (e) => { e.preventDefault(); const i = el.querySelector('#akQ'); if (i && i.value.trim()) go(i.value.trim()); });
  }
  async function go(q) {
    if (busy) return;
    busy = true; last = { loading: true, q }; paint();
    try { last = { q, ...(await ask(q)) }; }
    catch { last = { q, picks: [], why: [], none: 'the tome can’t reach the library just now. Check your connection and ask again.' }; }
    busy = false; paint(); api.haptic('light');
  }
  const cover = (p) => p.cover ? `<img alt="" loading="lazy" src="https://covers.openlibrary.org/b/id/${p.cover}-M.jpg?default=false">` : `<span class="ak-blank">${esc((p.title || '?')[0])}</span>`;
  function paint() {
    const tabs = `<div class="ak-tabs" role="tablist"><button type="button" role="tab" aria-selected="${mode === 'ask'}" data-ak-tab="ask">Ask the tome</button><button type="button" role="tab" aria-selected="${mode === 'series'}" data-ak-tab="series">Your series</button></div>`;
    let body = '';
    if (mode === 'ask') {
      let res = '';
      if (last && last.loading) res = '<p class="ak-msg">The tome is turning its pages…</p>';
      else if (last && last.none) res = `<p class="ak-msg">Hmm. ${esc(last.none)}</p>`;
      else if (last && !last.picks.length) res = '<p class="ak-msg">Nothing fit all of that. Try asking with one thing fewer.</p>';
      else if (last) res = `<p class="ak-why">${esc(last.why.length ? 'Books ' + last.why.join(', ') : 'Books for you')}</p><ul class="ak-picks">${last.picks.map((p, i) => `<li>${cover(p)}<div><b>${esc(p.title)}</b><span>${esc(p.author)}${p.year ? ' · ' + p.year : ''}${p.pages ? ' · ' + p.pages + ' pages' : ''}</span>${p.shared && p.shared.length ? `<small>Shares: ${esc(p.shared.join(', '))}</small>` : ''}<button type="button" class="ak-want" data-ak-want="${i}">Add to my to-read pile</button></div></li>`).join('')}</ul>`;
      body = `<form class="ak-form"><input id="akQ" type="text" enterkeyhint="search" autocomplete="off" placeholder="Something like Piranesi, but shorter" value="${esc(last && last.q || '')}" aria-label="Ask the tome"><button type="submit" class="btn btn-ink">Ask</button></form>
        ${last ? '' : `<div class="ak-ex">${EXAMPLES.map((x) => `<button type="button" data-ak-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}${res}`;
    } else body = seriesHtml();
    el.innerHTML = `<h2 id="akH">The tome</h2>${tabs}${body}<button type="button" class="btn btn-ink ak-close" data-ak="close">Close</button>`;
  }

  // ---------- your series ----------
  function series() {
    const by = new Map();
    for (const b of api.books()) {
      const name = String(b && b.series || '').trim(); if (!name) continue;
      const e = by.get(name) || { name, author: b.author || '', books: [] };
      e.books.push({ no: Number(b.seriesNo) || null, title: b.title, status: b.status || 'read' });
      by.set(name, e);
    }
    return [...by.values()].map((s) => {
      const nums = s.books.map((x) => x.no).filter((n) => n && n === Math.floor(n));
      const read = new Set(s.books.filter((x) => x.status === 'read').map((x) => x.no).filter(Boolean));
      const max = nums.length ? Math.max(...nums) : 0;
      const missing = []; for (let i = 1; i < max; i++) if (!nums.includes(i)) missing.push(i);
      const reading = s.books.find((x) => x.status === 'reading');
      let next = null; for (let i = 1; i <= max + 1; i++) if (!read.has(i)) { next = i; break; }
      const nextHave = s.books.find((x) => x.no === next);
      return { ...s, read: read.size, max, missing, reading, next, nextHave };
    }).sort((a, b) => (b.reading ? 1 : 0) - (a.reading ? 1 : 0) || b.read - a.read);
  }
  function seriesHtml() {
    const S = series();
    if (!S.length) return '<p class="ak-msg">No series on your shelves yet. When you add a book, open More details and fill in its series and number, and they will gather here.</p>';
    return `<ul class="ak-series">${S.map((s) => {
      const status = s.reading ? `Reading “${s.reading.title}” now.` : s.nextHave ? `Next: book ${s.next}, “${s.nextHave.title}”, ${s.nextHave.status === 'want' ? 'already on your pile' : 'on your shelf'}.` : s.next ? `Next: book ${s.next}.` : '';
      const find = s.next && !s.nextHave && !s.reading ? `<button type="button" class="ak-want" data-ak-find="${esc(s.name + ' ' + s.next)}" data-ak-author="${esc(s.author)}">Find book ${s.next}</button>` : '';
      return `<li><b>${esc(s.name)}</b><span>${esc(s.author)}</span><div class="ak-dots" aria-label="${s.read} read">${Array.from({ length: Math.max(s.max, s.read) || 1 }, (_, i) => `<i class="${s.books.some((x) => x.no === i + 1 && x.status === 'read') ? 'on' : s.books.some((x) => x.no === i + 1) ? 'half' : ''}"></i>`).join('')}</div>
        <small>${s.read} read${s.missing.length ? ` · missing ${s.missing.slice(0, 5).join(', ')}` : ''}. ${esc(status)}</small>${find}</li>`;
    }).join('')}</ul>`;
  }

  function open(q) { shell(); mode = 'ask'; if (q) go(q); else paint(); if (!el.open) el.showModal(); setTimeout(() => { const i = el.querySelector('#akQ'); if (i && !q) i.focus(); }, 80); }
  function openSeries() { shell(); mode = 'series'; paint(); if (!el.open) el.showModal(); }
  return { open, openSeries, parse, series, ask };
};
