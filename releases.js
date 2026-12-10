/* Tomestead · new-release letters (a Patron letter)
   Once a week, for the authors you love most (the ones whose books you rate highly), Tomestead asks
   Open Library what they have published lately or have coming. A book you haven't logged, out this
   year or later, arrives as a letter on your desk, with a button to put it on your to-read pile.
   window.TomesteadReleases(api) → { check }
   api: { books(), post(letter), patron(), online() } */
window.TomesteadReleases = function (api) {
  'use strict';
  const KEY = 'tomestead.releases.at', WEEK = 7 * 86400000;
  const norm = (s) => String(s || '').toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

  // the authors you love: rated four stars or more, most loved first (up to 12)
  function loved() {
    const by = new Map();
    for (const b of api.books()) {
      const a = String(b && b.author || '').split(/\s*(?:&|,| and )\s*/)[0].trim();
      if (!a || !(Number(b.rating) > 0)) continue;
      const e = by.get(a) || { name: a, n: 0, sum: 0, best: null };
      e.n++; e.sum += Number(b.rating);
      if (!e.best || Number(b.rating) > Number(e.best.rating)) e.best = b;
      by.set(a, e);
    }
    return [...by.values()].filter((e) => e.sum / e.n >= 4).sort((x, y) => y.n * (y.sum / y.n) - x.n * (x.sum / x.n)).slice(0, 12);
  }
  // a date Open Library gives ("Mar 03, 2027", "2027", "March 2027") as a time, or null
  function when(s) {
    const t = String(s || '').trim(); let m;
    if ((m = t.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/))) return new Date(+m[3], MONTHS[m[1].toLowerCase()] ?? 0, +m[2]).getTime();
    if ((m = t.match(/^(\d{4})-(\d\d)-(\d\d)/))) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    if ((m = t.match(/^([A-Za-z]{3})[a-z]*\s+(\d{4})$/))) return new Date(+m[2], MONTHS[m[1].toLowerCase()] ?? 0, 1).getTime();
    if ((m = t.match(/^(\d{4})$/))) return new Date(+m[1], 0, 1).getTime();
    return null;
  }

  async function lookFor(au, have, year) {
    const u = `https://openlibrary.org/search.json?author=${encodeURIComponent(au.name)}&sort=new&limit=8&fields=key,title,first_publish_year,publish_date,cover_i,author_name,number_of_pages_median,language`;
    const r = await fetch(u); if (!r.ok) return null;
    const j = await r.json();
    for (const d of j.docs || []) {
      if (!d.title || !(d.first_publish_year >= year)) continue;
      if (d.language && !d.language.includes('eng')) continue;
      if (!(d.author_name || []).some((n) => norm(n) === norm(au.name))) continue;
      if (have.has(norm(d.title))) continue;
      // the latest date it's listed under: in the future, it's "coming"
      const dates = (d.publish_date || []).map(when).filter(Boolean);
      const latest = dates.length ? Math.max(...dates) : null;
      return { title: d.title, olKey: d.key || null, cover: d.cover_i || null, pages: d.number_of_pages_median || null, year: d.first_publish_year, due: latest && latest > Date.now() ? latest : null };
    }
    return null;
  }

  let running = false;
  async function check(force) {
    if (!api.patron() || running || (!force && !api.online())) return 0;
    let last = 0; try { last = Number(localStorage.getItem(KEY)) || 0; } catch {}
    if (!force && Date.now() - last < WEEK) return 0;
    running = true;
    try { localStorage.setItem(KEY, String(Date.now())); } catch {}
    const have = new Set(api.books().map((b) => norm(b.title)));
    const year = new Date().getFullYear();
    let sent = 0;
    for (const au of loved()) {
      let f = null;
      try { f = await lookFor(au, have, year); } catch { f = null; }
      if (!f) continue;
      const dueTxt = f.due ? `It is due out on ${new Date(f.due).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.` : `It came out ${f.year === year ? 'this year' : 'in ' + f.year}.`;
      const ok = api.post({
        key: 'rel-' + (f.olKey || norm(au.name + ' ' + f.title)).replace(/[^a-z0-9]+/gi, '-'), kind: 'release',
        title: `A new book from ${au.name}`,
        body: [`${au.name} has a new book: “${f.title}”. ${dueTxt}`,
          au.best ? `You gave “${au.best.title}” ${Number(au.best.rating) >= 5 ? 'five stars' : 'four stars'}, so this one seemed worth a letter.` : ''].filter(Boolean),
        sign: 'Thought you would want to know,',
        action: { label: 'Add it to my to-read pile', done: 'On your to-read pile', kind: 'want', book: { title: f.title, author: au.name, olKey: f.olKey, cover: f.cover, pages: f.pages } },
      });
      if (ok) sent++;
      if (sent >= 3) break;                 // a few letters a week at most
      await new Promise((r) => setTimeout(r, 400));
    }
    running = false;
    return sent;
  }
  return { check, loved };
};
