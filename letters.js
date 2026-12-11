/* Tomestead letters: when your reading reaches a milestone, a letter sealed with wax comes to the
   mailbox by the path (its flag goes up and Paper gets a red dot; tap the mailbox and its door drops open). Tap it and the seal breaks and the letter unfolds. Milestones: books finished (1, 5, 10, 25,
   50, 100, 250, 500), a year's goal met, streaks (7, 30, 100, 365 days) and a year since your first
   book. The first time this runs, milestones already reached are noted quietly (no pile of old
   mail); only new ones arrive. Kept in settings (prefs.letters = { sent: {key: time}, read: {key: 1},
   posts: {key: {title, body[], sign, kind}} }). Other parts of the app can post a letter of their own
   (Patron letters: a new book from an author you love, the monthly Almanac, the month's keepsake):
   post({ key, title, body, sign, kind }); each key arrives once. */
window.TomesteadLetters = function (api) {
  'use strict';
  const esc = api.esc;
  const COUNTS = [1, 5, 10, 25, 50, 100, 250, 500];
  const STREAKS = [7, 30, 100, 365];

  const WORDS = {
    n1: (n) => ({ title: 'Your first book on the shelf', body: ['The first spine is in place. Every library that ever mattered to anyone began exactly like this: one book, set down with a little ceremony.', 'There is room here for all the rest. Take your time filling it.'] }),
    n5: () => ({ title: 'Five books', body: ['Five books make a shelf look lived on. You can already see something of yourself in them: what you reach for, what you finish, what stays with you.', 'Keep going. The room is paying attention.'] }),
    n10: () => ({ title: 'Ten books read', body: ['Ten books. That is a stack you could hold in your arms, and every one of them is yours now in the way only a read book can be.', 'The shelves are starting to feel like home.'] }),
    n25: () => ({ title: 'Twenty-five books', body: ['Twenty-five books is a real library. Somewhere in there is a line you still think about, a character you would recognise in a crowd, an ending you did not see coming.', 'Here is to the next twenty-five.'] }),
    n50: () => ({ title: 'Fifty books', body: ['Fifty. Half a hundred worlds stepped into and out of again. Most people never keep count, and you have kept every one.', 'The room is proud of you, in its quiet way.'] }),
    n100: () => ({ title: 'One hundred books', body: ['One hundred books. Stand back and look at the shelves for a moment: that is a hundred evenings, mornings, train rides and stolen half-hours, all added up.', 'Very few readers ever see their reading laid out like this. Well done.'] }),
    n250: () => ({ title: 'Two hundred and fifty books', body: ['Two hundred and fifty books. The shelves have become a record of a life spent reading, and the life is still going.', 'Thank you for letting this room keep it.'] }),
    n500: () => ({ title: 'Five hundred books', body: ['Five hundred. There is nothing left to say but that this is a grand library, and you built it one page at a time.'] }),
    goal: (y, n) => ({ title: `Your ${y} goal, met`, body: [`You set out to read ${n} ${n === 1 ? 'book' : 'books'} in ${y}, and you did it. A promise kept to yourself is the best kind.`, 'Your trophy is on the mantel. Anything from here is a bonus.'] }),
    s7: () => ({ title: 'A week of reading', body: ['Seven days in a row. A week of small, steady sittings is how habits begin, long before they feel like habits.', 'Tomorrow makes eight.'] }),
    s30: () => ({ title: 'Thirty days in a row', body: ['A month without missing a day. Reading has found its place in your life, and it seems to like it there.', 'The fire is lit whenever you want it.'] }),
    s100: () => ({ title: 'One hundred days', body: ['One hundred days of reading in a row. That is no longer a streak; it is simply who you are now.', 'The room is glad of the company.'] }),
    s365: () => ({ title: 'A whole year, every day', body: ['Three hundred and sixty-five days. You have read every single day for a year.', 'There is no trophy big enough, so this letter will have to do. Thank you for spending your days here.'] }),
    anniv: (yrs) => ({ title: yrs === 1 ? 'A year at Tomestead' : `${yrs} years at Tomestead`, body: [`It has been ${yrs === 1 ? 'a year' : `${yrs} years`} since you put your first book on these shelves.`, 'Look how far the room has come. Here is to another year of good books.'] }),
  };

  function reached() {
    const out = [];
    const n = api.finishedCount();
    for (const c of COUNTS) if (n >= c) out.push({ key: 'n' + c, make: () => WORDS['n' + c](c) });
    for (const g of api.goalsMet()) out.push({ key: 'goal' + g.year, make: () => WORDS.goal(g.year, g.target) });
    const best = api.bestStreak();
    for (const s of STREAKS) if (best >= s) out.push({ key: 's' + s, make: () => WORDS['s' + s]() });
    const first = api.firstAdded();
    if (first) {
      const yrs = Math.floor((Date.now() - first) / (365.25 * 86400000));
      for (let y = 1; y <= yrs; y++) out.push({ key: 'anniv' + y, make: () => WORDS.anniv(y) });
    }
    for (const [k, p] of Object.entries(state().posts)) out.push({ key: k, make: () => p });
    return out;
  }
  function state() {
    const s = api.get() || {};
    return { sent: s.sent || {}, read: s.read || {}, started: !!s.started, posts: s.posts || {} };
  }
  // a letter from elsewhere in the app; true if it's new (each key is only ever posted once)
  function post(L) {
    const st = state();
    if (!L || !L.key || st.posts[L.key] || st.sent[L.key]) return false;
    st.posts[L.key] = { title: String(L.title || ''), body: (L.body || []).map(String), sign: L.sign || '', kind: L.kind || '', action: L.action || null };
    st.sent[L.key] = Date.now(); st.started = true;
    // keep the post box from growing forever: the newest 60 stay
    const keys = Object.keys(st.posts).sort((a, b) => (st.sent[b] || 0) - (st.sent[a] || 0));
    for (const k of keys.slice(60)) { delete st.posts[k]; }
    api.set(st); api.changed();
    return true;
  }
  // every posted letter of one kind, newest first (the Almanac's back issues)
  const archive = (kind) => { const st = state(); return Object.entries(st.posts).filter(([, p]) => !kind || p.kind === kind).map(([key, p]) => ({ key, ...p, at: st.sent[key] || 0 })).sort((a, b) => b.at - a.at); };
  function reopen(key) {
    const st = state(); if (!st.posts[key]) return false;
    delete st.read[key]; api.set(st); return open(key);
  }
  // note anything newly reached; returns true if something new arrived
  function check() {
    const st = state(), now = Date.now();
    let fresh = false;
    for (const r of reached()) {
      if (st.sent[r.key]) continue;
      st.sent[r.key] = now;
      if (!st.started) st.read[r.key] = 1;   // first run: already-reached milestones arrive opened
      else fresh = true;
    }
    if (!st.started || fresh) { st.started = true; api.set(st); }
    return fresh;
  }
  function pending(only) {
    const st = state();
    const keys = only ? [only] : Object.keys(st.sent).filter(k => !st.read[k]).sort((a, b) => st.sent[a] - st.sent[b]);
    const all = Object.fromEntries(reached().map(r => [r.key, r]));
    const k = keys.find(x => all[x]);
    return k ? { key: k, ...all[k].make(), at: st.sent[k] } : null;
  }

  // ---------- the letter itself ----------
  let el = null;
  function open(only) {
    const L = pending(only);
    if (!L) return false;
    if (!el) {
      el = document.createElement('div');
      el.className = 'letter'; el.hidden = true;
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ltTitle');
      document.body.appendChild(el);
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-lt="seal"]') && !el.classList.contains('opened')) {
          el.classList.add('opened'); api.haptic('medium'); api.page();
          setTimeout(() => { const b = el.querySelector('[data-lt="close"]'); if (b) b.focus({ preventScroll: true }); }, 900);
          return;
        }
        const act = e.target.closest('[data-lt="act"]');
        if (act) { const P = state().posts[el.dataset.key]; if (P && P.action && api.action) { api.action(P.action); act.disabled = true; act.textContent = P.action.done || 'Done'; } return; }
        if (e.target.closest('[data-lt="close"]') || e.target === el) close();
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el && !el.hidden) close(); });
    }
    const date = new Date(L.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    el.dataset.key = L.key;
    el.innerHTML = `<div class="lt-env">
        <div class="lt-paper">
          <p class="lt-date">${esc(date)}</p>
          <h2 id="ltTitle">${esc(L.title)}</h2>
          ${L.body.map(p => `<p>${esc(p)}</p>`).join('')}
          <p class="lt-sign">${L.sign ? esc(L.sign) : 'With warm regards,'}<br><span>the Reading Room</span></p>
          ${L.action ? `<button type="button" class="btn btn-gold lt-act" data-lt="act">${esc(L.action.label)}</button>` : ''}
          <button type="button" class="btn btn-ink lt-close" data-lt="close">Put it away</button>
        </div>
        <div class="lt-flap" aria-hidden="true"></div>
        <button type="button" class="lt-seal" data-lt="seal" aria-label="Break the seal and read the letter"><span>T</span></button>
        <p class="lt-hint" aria-hidden="true">Tap the seal</p>
      </div>`;
    el.classList.remove('opened');
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { const s = el.querySelector('.lt-seal'); if (s) s.focus({ preventScroll: true }); }, 60);
    return true;
  }
  function close() {
    if (!el || el.hidden) return;
    const st = state(); st.read[el.dataset.key] = 1; api.set(st);
    el.classList.remove('show');
    setTimeout(() => { el.hidden = true; el.classList.remove('opened'); }, 400);
    api.changed();
  }

  return { check, pending, open, post, archive, reopen };
};
