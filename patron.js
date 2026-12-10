/* Tomestead · Patron
   The Patron page (••• → Become a Patron), buying it through Apple (StoreKit 2, in native.js and
   TomesteadKit.swift) and knowing who is one. Tomestead is an app only, so the iPhone is the judge:
   StoreKit checks Apple's signature on every purchase, and this keeps a copy of the answer on the device
   (tomestead.patron.v1) so the room knows at once on the next opening, even offline.
   Plans: yearly (shared with Family Sharing), monthly, and a lifetime purchase. One-off pieces for the
   room are their own products (com.tomestead.piece.<key>), owned forever.
   window.TomesteadPatron = { is, plan, owns, open, close, onChange, buyPiece, PRODUCTS, ready } */
(function () {
  'use strict';
  const N = window.TomesteadNative || { on: false };
  const APP = !!(N.on && N.store);
  const P = {
    yearly: 'com.tomestead.patron.yearly',
    monthly: 'com.tomestead.patron.monthly',
    lifetime: 'com.tomestead.patron.lifetime',
  };
  const PATRON_IDS = Object.values(P);
  const PIECE = (key) => 'com.tomestead.piece.' + key;
  const CACHE = 'tomestead.patron.v1';
  const TERMS = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
  const PRIVACY = 'https://tgoff3492.github.io/Tomestead/privacy.html';
  // what the page shows before the App Store answers (and on the web)
  const FALLBACK = { [P.yearly]: '$24.99', [P.monthly]: '$2.99', [P.lifetime]: '$59.99' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- who is a Patron ----------
  let owned = [];
  try { owned = JSON.parse(localStorage.getItem(CACHE) || '[]') || []; } catch { owned = []; }
  // (a subscription that has lapsed since it was saved doesn't count, even before the App Store answers)
  const live = (o) => !o.until || o.until > Date.now();
  const listeners = new Set();
  function setOwned(list) {
    const before = JSON.stringify(state());
    owned = Array.isArray(list) ? list.filter((o) => o && o.id) : [];
    try { localStorage.setItem(CACHE, JSON.stringify(owned)); } catch {}
    const now = state();
    if (JSON.stringify(now) !== before) {
      document.documentElement.classList.toggle('is-patron', now.patron);
      for (const fn of listeners) { try { fn(now); } catch (e) { console.error(e); } }
      window.dispatchEvent(new CustomEvent('tomestead:patron', { detail: now }));
    }
    if (pageEl && !pageEl.hidden) paint();
  }
  function state() {
    const mine = owned.filter(live);
    const p = mine.find((o) => o.id === P.lifetime) || mine.find((o) => o.id === P.yearly) || mine.find((o) => o.id === P.monthly);
    return {
      patron: !!p,
      plan: p ? (p.id === P.lifetime ? 'lifetime' : p.id === P.yearly ? 'yearly' : 'monthly') : null,
      until: p && p.until || null, since: p && p.since || null, family: !!(p && p.family),
      pieces: mine.filter((o) => o.id.startsWith('com.tomestead.piece.')).map((o) => o.id.slice(20)),
    };
  }
  const is = () => state().patron;
  const owns = (key) => is() || state().pieces.includes(key);
  document.documentElement.classList.toggle('is-patron', is());

  // the App Store's word, at start and whenever something changes (a renewal, a refund, Family Sharing)
  let ready = Promise.resolve();
  if (APP) {
    ready = N.store.owned().then(setOwned).catch(() => {});
    N.store.onOwned(setOwned);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) N.store.owned().then(setOwned).catch(() => {}); });
  }

  // an App Store account token for each reader (a UUID made from their account id), so a purchase
  // can always be tied back to the account that made it
  async function accountToken() {
    const uid = (window.TomesteadSync && window.TomesteadSync.uid) || '';
    if (!uid || !crypto.subtle) return undefined;
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tomestead:' + uid))).slice(0, 16);
    h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80;
    const x = [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
  }

  // ---------- prices from the App Store ----------
  let prices = {}, products = {}, priceTry = null;
  function loadPrices() {
    if (!APP) return Promise.resolve();
    return (priceTry ||= N.store.products(PATRON_IDS).then((list) => {
      for (const p of list) { products[p.id] = p; prices[p.id] = p.price; }
      if (pageEl && !pageEl.hidden) paint();
    }).catch(() => { priceTry = null; }));
  }
  const price = (id) => prices[id] || FALLBACK[id];
  const perMonth = () => {
    const y = products[P.yearly];
    if (!y || !y.value) return 'About $2.08 a month';
    try { return 'About ' + new Intl.NumberFormat(undefined, { style: 'currency', currency: y.currency || 'USD' }).format(Math.floor((y.value / 12) * 100) / 100) + ' a month'; } catch { return ''; }
  };

  // ---------- buying ----------
  let busy = false, note = '';
  async function buy(id) {
    if (busy) return;
    if (!APP) { note = 'Patron is bought in the Tomestead app on iPhone or iPad.'; return paint(); }
    busy = true; note = ''; paint();
    try {
      const r = await N.store.buy(id, await accountToken());
      if (r && r.owned) setOwned(r.owned);
      if (r && r.status === 'bought') { N.haptic && N.haptic('success'); note = ''; thanks = true; }
      else if (r && r.status === 'pending') note = 'Waiting for approval. It will arrive by itself once it’s approved.';
      else if (r && r.status === 'unverified') note = 'Apple couldn’t confirm that purchase. Try Restore purchases in a moment.';
    } catch (e) { note = (e && e.message) || 'The App Store didn’t answer. Try again in a moment.'; }
    busy = false; paint();
  }
  async function restore() {
    if (!APP || busy) return;
    busy = true; note = 'Asking the App Store…'; paint();
    try { setOwned(await N.store.restore()); note = is() ? '' : 'No Patron purchase was found for this Apple ID.'; }
    catch { note = 'The App Store didn’t answer. Try again in a moment.'; }
    busy = false; paint();
  }
  // a single piece for the room, owned forever (Patrons already have them all)
  async function buyPiece(key) {
    if (owns(key)) return true;
    if (!APP) return false;
    try { const r = await N.store.buy(PIECE(key), await accountToken()); if (r && r.owned) setOwned(r.owned); return owns(key); }
    catch { return false; }
  }
  async function piecePrice(key) {
    if (!APP) return null;
    try { const [p] = await N.store.products([PIECE(key)]); return p ? p.price : null; } catch { return null; }
  }

  // ---------- the page ----------
  let pageEl = null, pick = P.yearly, thanks = false;
  const PERKS = [
    ['home', 'All decor, plus a new piece monthly', 'Every premium piece for the room, now and to come. On the 1st of each month a new keepsake arrives on your desk, chosen for that month’s big book.'],
    ['mail', 'New-release letters', 'When an author you love has a new book coming, a letter on your desk tells you first.'],
    ['chart', 'The Almanac', 'A letter on the 1st of each month about your pace, your shifting taste and your goal, with a short story each season.'],
    ['star', 'Ask the tome', '“Something like Piranesi, but shorter.” Ask in your own words, and keep track of every series you’re reading.'],
    ['seal', 'Early access and your own seal', 'The seasons arrive in your room a week before anyone else’s, and a Patron’s wax seal marks everything you share.'],
  ];
  const ICON = {
    home: '<path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    mail: '<rect x="3" y="6" width="18" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m3.5 7 8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    chart: '<path d="M5 4h11l3 3v13H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 15l2.5-3 2 2 3.5-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    star: '<path d="M12 3l1.8 4.6 4.7.3-3.6 3 1.2 4.6L12 13l-4.1 2.5 1.2-4.6-3.6-3 4.7-.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 20h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    seal: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  };
  const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  function paint() {
    if (!pageEl) return;
    const st = state();
    const perks = PERKS.map(([ic, h, p]) => `<li class="pt-perk"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[ic]}</svg><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div></li>`).join('');
    const head = `<div class="pt-top"><button type="button" class="pt-back" data-pt="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${APP && !st.patron ? `<button type="button" class="pt-link" data-pt="restore"${busy ? ' disabled' : ''}>Restore purchases</button>` : ''}</div>
      <div class="pt-hero"><img class="pt-seal" src="tex/seal.svg" alt="" width="110" height="110">
      <p class="pt-eyebrow">Tomestead Patron</p>`;
    let body;
    if (st.patron) {
      const what = st.plan === 'lifetime' ? 'Patron for life' : st.plan === 'yearly' ? 'Yearly Patron' : 'Monthly Patron';
      const when = st.plan === 'lifetime' ? 'Yours for good.' : st.until ? `Renews or ends on ${fmtDate(st.until)}.` : '';
      body = `<h1 id="ptTitle">${thanks ? 'Thank you' : 'The full house'}</h1>
        <p class="pt-lede">${thanks ? 'The lamps are lit. Everything below is yours now.' : esc(what + (st.family ? ', shared with you through Family Sharing.' : '.')) + ' ' + esc(when)}</p></div>
        <ul class="pt-perks">${perks}</ul>
        <div class="pt-go pt-mine">
          <button type="button" class="pt-tile" data-pt="ask">Ask the tome</button>
          <button type="button" class="pt-tile" data-pt="almanac">The Almanac</button>
          <button type="button" class="pt-tile" data-pt="series">Your series</button>
          <button type="button" class="pt-tile" data-pt="decor">Patron decor</button>
        </div>
        <div class="pt-foot">
          ${APP && st.plan !== 'lifetime' && !st.family ? '<button type="button" class="pt-link" data-pt="manage">Manage your subscription</button>' : ''}
          <p class="pt-legal"><a href="${TERMS}" target="_blank" rel="noopener">Terms of Use</a> · <a href="${PRIVACY}" target="_blank" rel="noopener">Privacy</a></p>
          <p class="pt-thanks">Tomestead is made by one person. Thank you for keeping the lamps lit.</p>
        </div>`;
    } else {
      const plan = (id, name, sub, badge) => `<label class="pt-plan${pick === id ? ' on' : ''}">
          <input type="radio" name="ptPlan" value="${id}"${pick === id ? ' checked' : ''}>
          <span class="pt-plan-name"><b>${name}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
          <span class="pt-price">${esc(price(id))}</span>${badge ? `<span class="pt-badge">${badge}</span>` : ''}</label>`;
      const renew = pick === P.lifetime ? 'A single purchase. Nothing renews.'
        : `${pick === P.yearly ? 'Yearly' : 'Monthly'} Patron: ${price(pick)} a ${pick === P.yearly ? 'year' : 'month'}. Payment is charged to your Apple ID when you confirm. It renews automatically unless you turn it off at least 24 hours before the end of the period, in Settings › your name › Subscriptions.`;
      body = `<h1 id="ptTitle">The full house</h1>
        <p class="pt-lede">Every premium piece of decor, a new keepsake each month, and letters about the books you’ll love next.</p></div>
        <ul class="pt-perks">${perks}</ul>
        <div class="pt-plans" role="radiogroup" aria-label="Choose a plan">
          ${plan(P.yearly, 'Yearly', perMonth() + ' · shared with family', 'Best value')}
          ${plan(P.monthly, 'Monthly', '', '')}
          ${plan(P.lifetime, 'Lifetime', 'Pay once, keep it forever', '')}
        </div>
        <div class="pt-foot">
          <button type="button" class="pt-buy" data-pt="buy"${busy ? ' disabled' : ''}>${busy ? 'One moment…' : APP ? 'Become a Patron' : 'Available in the iPhone and iPad app'}</button>
          ${note ? `<p class="pt-note" role="status">${esc(note)}</p>` : ''}
          <p class="pt-fine">${esc(renew)} Everything you log stays free, always.</p>
          <p class="pt-legal"><a href="${TERMS}" target="_blank" rel="noopener">Terms of Use</a> · <a href="${PRIVACY}" target="_blank" rel="noopener">Privacy</a></p>
          <p class="pt-thanks">Tomestead is made by one person. Thank you for keeping the lamps lit.</p>
        </div>`;
    }
    pageEl.querySelector('.pt-in').innerHTML = head + body;
  }
  function open() {
    if (!pageEl) {
      pageEl = document.createElement('div');
      pageEl.className = 'patron'; pageEl.hidden = true;
      pageEl.setAttribute('role', 'dialog'); pageEl.setAttribute('aria-modal', 'true'); pageEl.setAttribute('aria-labelledby', 'ptTitle');
      pageEl.innerHTML = '<div class="pt-in"></div>';
      document.body.appendChild(pageEl);
      pageEl.addEventListener('change', (e) => { if (e.target.name === 'ptPlan') { pick = e.target.value; note = ''; paint(); N.haptic && N.haptic('select'); } });
      pageEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pt]'); if (!b) return;
        const a = b.dataset.pt;
        if (a === 'close') close();
        else if (a === 'buy') buy(pick);
        else if (a === 'restore') restore();
        else if (a === 'manage') N.store && N.store.manage();
        else { close(); window.dispatchEvent(new CustomEvent('tomestead:patron-go', { detail: a })); }
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pageEl && !pageEl.hidden) close(); });
    }
    thanks = false; note = '';
    paint(); loadPrices();
    pageEl.hidden = false; document.documentElement.classList.add('patron-open');
    requestAnimationFrame(() => pageEl.classList.add('show'));
    setTimeout(() => { const f = pageEl.querySelector('.pt-back'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function close() {
    if (!pageEl || pageEl.hidden) return;
    pageEl.classList.remove('show'); document.documentElement.classList.remove('patron-open');
    setTimeout(() => { pageEl.hidden = true; }, 300);
  }

  window.TomesteadPatron = {
    PRODUCTS: P, is, plan: () => state().plan, state, owns, open, close, buyPiece, piecePrice, ready: () => ready,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    // for the test page: pretend (never in the app)
    _set: !APP && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? (list) => setOwned(list) : undefined,
  };
})();
