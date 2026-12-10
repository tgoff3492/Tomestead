/* Tomestead "Your year, bound": the year in books as a tap-through story (like a year-end Wrapped),
   with the covers of the books you read behind the numbers, and original music written in code
   (nothing licensed, safe to share). Every card is drawn on one canvas, so the story in the app and
   the saved video are the same picture. Ready from December 1 for the current year; any earlier
   year can be replayed from the menu.

   window.TomesteadWrapped(api) → { open(year), years(), ready(year) }
   api: esc, books(), datesOf(b), statusOf(b), formatOf(b), pagesOf(b), tagsOf(b), thisYear(),
        coverSrc(b), haptic(kind), saveFile(blob, name) → Promise, toast(msg), readMarks() */
window.TomesteadWrapped = function (api) {
  'use strict';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const dayNum = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const fmt = (n) => Math.round(n).toLocaleString();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const easeIO = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const back = (t) => { t = clamp(t); const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const SERIF = '"IM Fell English", "Iowan Old Style", Georgia, serif';
  const SANS = '"Alegreya Sans", "Gill Sans", "Trebuchet MS", sans-serif';
  const CREAM = '#f6ead0', BRASS = '#e6c27a', SOFT = 'rgba(246,234,208,.78)';

  // ================================================================ the year, in numbers
  function gather(year) {
    const books = api.books();
    const finishes = [];
    for (const b of books) for (const d of api.datesOf(b)) if (String(d).slice(0, 4) === year) finishes.push({ b, date: d });
    finishes.sort((p, q) => p.date.localeCompare(q.date));
    const uniq = [...new Set(finishes.map(f => f.b))];
    if (!uniq.length) return null;
    const audio = (b) => api.formatOf(b) === 'audio';
    const pages = finishes.reduce((t, f) => t + (audio(f.b) ? 0 : (Number(f.b.pages) || 0)), 0);
    const audioHours = finishes.reduce((t, f) => t + (audio(f.b) ? (Number(f.b.hours) || 0) : 0), 0);
    let minutes = 0;
    const days = new Set();
    for (const b of books) for (const e of (Array.isArray(b.log) ? b.log : [])) {
      if (!e || !ISO.test(e.d) || e.d.slice(0, 4) !== year) continue;
      minutes += Number(e.m) || 0; days.add(e.d);
    }
    finishes.forEach(f => { if (ISO.test(f.date)) days.add(f.date); });
    (api.readMarks() || []).forEach(d => { if (ISO.test(d) && d.slice(0, 4) === year) days.add(d); });
    const sorted = [...days].map(dayNum).sort((a, b) => a - b);
    let best = 0, run = 0, prev = null;
    for (const d of sorted) { run = prev !== null && d === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
    const months = Array(12).fill(0);
    finishes.forEach(f => { const m = parseInt(f.date.slice(5, 7), 10); if (m >= 1 && m <= 12) months[m - 1]++; });
    const count = (arr) => { const m = new Map(); arr.forEach(k => { if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
    const genres = count(uniq.map(b => b.genre && b.genre.trim()));
    const authors = count(uniq.map(b => b.author && b.author.trim()));
    const lastFinish = (b) => finishes.filter(f => f.b === b).map(f => f.date).sort().pop() || '';
    const byLove = [...uniq].sort((a, b) => (b.rating || 0) - (a.rating || 0) || lastFinish(b).localeCompare(lastFinish(a)));
    const withLen = uniq.filter(b => api.pagesOf(b) > 0).sort((a, b) => api.pagesOf(b) - api.pagesOf(a));
    let quickest = null;
    for (const f of finishes) {
      const st = f.b.started;
      if (!st || !ISO.test(st) || !ISO.test(f.date) || st > f.date || st.slice(0, 4) < String(Number(year) - 1)) continue;
      const n = dayNum(f.date) - dayNum(st) + 1;
      if ((api.pagesOf(f.b) || 0) >= 120 && (!quickest || n < quickest.days)) quickest = { b: f.b, days: n };
    }
    const quotes = [];
    for (const b of books) for (const q of (Array.isArray(b.quotes) ? b.quotes : [])) {
      const t = String(q.text || '').trim();
      if (t && t.length <= 220 && String(q.at || '').slice(0, 4) === year) quotes.push({ text: t, b });
    }
    if (!quotes.length) for (const b of uniq) for (const q of (Array.isArray(b.quotes) ? b.quotes : [])) {
      const t = String(q.text || '').trim(); if (t && t.length <= 220) quotes.push({ text: t, b });
    }
    const topGenre = genres[0] ? { name: genres[0][0], n: genres[0][1], books: uniq.filter(b => (b.genre || '').trim() === genres[0][0]) } : null;
    const topAuthor = authors[0] && authors[0][1] > 1 ? { name: authors[0][0], n: authors[0][1], books: uniq.filter(b => (b.author || '').trim() === authors[0][0]) } : null;
    const busiest = months.indexOf(Math.max(...months));
    return {
      year, finishes, uniq, pages, audioHours, minutes, daysRead: days.size, bestStreak: best, months, busiest,
      topGenre, topAuthor, genres, favorite: byLove[0] && byLove[0].rating ? byLove[0] : null, top: byLove.slice(0, 5),
      longest: withLen[0] || null, quickest, quote: quotes.length ? quotes.sort((a, b) => (b.b.rating || 0) - (a.b.rating || 0))[0] : null,
      persona: persona(topGenre && topGenre.name, finishes.length, minutes),
    };
  }

  // what kind of reader the year made you (from your most-read genre)
  function persona(genre, n, minutes) {
    const g = String(genre || '').toLowerCase();
    const P = [
      [/fantasy|myth|fairy/, 'The Wanderer of Other Worlds', 'Maps in the endpapers, dragons in the margins. You spent the year somewhere else, and came back with stories.'],
      [/gothic|horror|ghost/, 'The Candlelit Gothic', 'Creaking stairs, long shadows, a letter that should never have been opened. You read with one eye on the door.'],
      [/myster|crime|thrill|detect|suspense/, 'The Night Detective', 'You never met a locked room you didn’t want to open, or a clue you didn’t chase to the last page.'],
      [/romance|love/, 'The Hopeless Romantic', 'Glances across ballrooms, letters never sent, happy endings earned. Your heart did a lot of reading this year.'],
      [/science fiction|sci-fi|scifi|space|dystop/, 'The Star Chart Reader', 'Other planets, other futures, other ways to be human. You read with your eyes on the horizon.'],
      [/classic/, 'The Keeper of Classics', 'You sat with the old masters and found they still had plenty to say. The great books feel at home on your shelves.'],
      [/histor|biograph|memoir|nonfic|science|philosoph|essay|politic|business/, 'The Lamplit Scholar', 'You read to understand: people, ideas, the long story of how we got here. The lamp stayed on late.'],
      [/poet/, 'The Quiet Lyricist', 'A line at a time, read twice. You know that the shortest books can take the longest to finish.'],
      [/literary|fiction|novel/, 'The Quiet Observer', 'Ordinary lives, rendered extraordinary. You read for the people, and noticed everything.'],
      [/young adult|ya|children|middle grade/, 'The Forever Young Reader', 'First loves, first quests, first heartbreaks. You know the best stories never stop being yours.'],
    ];
    const hit = P.find(([re]) => re.test(g));
    const [, name, text] = hit || [null, 'The Devoted Reader', 'Whatever the shelf, whatever the hour, you reached for a book. That is the whole of it, and it is plenty.'];
    const pace = n >= 52 ? 'Voracious' : n >= 24 ? 'Steady' : minutes >= 3000 ? 'Unhurried' : '';
    return { name, text, pace };
  }

  // ================================================================ covers
  const coverCache = new Map();
  function coverFor(b) {
    if (coverCache.has(b.id)) return coverCache.get(b.id);
    const p = (async () => {
      let src = null; try { src = await api.coverSrc(b); } catch {}
      if (!src) return null;
      return new Promise((res) => {
        const im = new Image();
        if (!/^(data|blob):/.test(src)) im.crossOrigin = 'anonymous';
        const t = setTimeout(() => res(null), 7000);
        im.onload = () => { clearTimeout(t); res(im.naturalWidth > 2 ? im : null); };
        im.onerror = () => { clearTimeout(t); res(null); };
        im.src = src;
      });
    })();
    coverCache.set(b.id, p);
    return p;
  }
  const CLOTHS = ['#7d1d22', '#2d5a3c', '#1f3358', '#5a2a4a', '#8a5a1e', '#3d3a36', '#6b2e1a', '#244a4a'];
  const hashStr = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  // ================================================================ drawing
  let imgs = new Map();   // book id → Image (once loaded)
  function roundRect(x, X, y, w, h, r) { x.beginPath(); x.moveTo(X + r, y); x.arcTo(X + w, y, X + w, y + h, r); x.arcTo(X + w, y + h, X, y + h, r); x.arcTo(X, y + h, X, y, r); x.arcTo(X, y, X + w, y, r); x.closePath(); }
  function wrap(x, text, maxW) {
    const words = String(text).split(/\s+/), lines = [];
    let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    return lines;
  }
  // a book's cover (or, with no picture, cloth with its title in gold)
  function cover(x, b, cx, cy, w, { rot = 0, alpha = 1, glow = 0 } = {}) {
    const h = w * 1.5, im = imgs.get(b.id);
    x.save(); x.globalAlpha *= alpha; x.translate(cx, cy); x.rotate(rot);
    x.shadowColor = glow ? `rgba(255,214,140,${0.55 * glow})` : 'rgba(0,0,0,.55)'; x.shadowBlur = glow ? 60 * glow : w * 0.18; x.shadowOffsetY = glow ? 0 : w * 0.06;
    roundRect(x, -w / 2, -h / 2, w, h, w * 0.03); x.fillStyle = CLOTHS[hashStr(b.id) % CLOTHS.length]; x.fill();
    x.shadowColor = 'transparent';
    if (im) {
      x.save(); roundRect(x, -w / 2, -h / 2, w, h, w * 0.03); x.clip();
      const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      x.drawImage(im, -im.naturalWidth * s / 2, -im.naturalHeight * s / 2, im.naturalWidth * s, im.naturalHeight * s);
      x.restore();
    } else {
      x.strokeStyle = 'rgba(230,194,122,.75)'; x.lineWidth = Math.max(1, w * 0.012);
      roundRect(x, -w / 2 + w * 0.08, -h / 2 + w * 0.08, w - w * 0.16, h - w * 0.16, w * 0.02); x.stroke();
      x.fillStyle = BRASS; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `${Math.round(w * 0.13)}px ${SERIF}`;
      const lines = wrap(x, b.title, w * 0.72).slice(0, 4);
      lines.forEach((l, i) => x.fillText(l, 0, -h * 0.12 + (i - (lines.length - 1) / 2) * w * 0.16));
      if (b.author) { x.font = `italic ${Math.round(w * 0.085)}px ${SERIF}`; x.fillStyle = 'rgba(230,194,122,.8)'; x.fillText(String(b.author).slice(0, 28), 0, h * 0.3); }
    }
    // a little light across the cover, like the room's lamp
    const g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, 'rgba(255,240,210,.14)'); g.addColorStop(0.5, 'rgba(255,240,210,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
    x.fillStyle = g; roundRect(x, -w / 2, -h / 2, w, h, w * 0.03); x.fill();
    x.restore();
  }
  const PALETTES = {
    claret: ['#2a0a0e', '#6e1a20', '#b3452f'], forest: ['#0b1a12', '#24503a', '#6f8f4a'], navy: ['#0a1222', '#1f3358', '#4d6fa3'],
    gold: ['#1e1208', '#6b4316', '#d29a3c'], plum: ['#170a1b', '#4a2148', '#9a4f7c'], walnut: ['#120b06', '#3b2614', '#8a5a2e'], night: ['#060a14', '#121d36', '#3b4f7e'],
  };
  function background(x, W, H, pal, t) {
    const [a, b, c] = PALETTES[pal] || PALETTES.walnut;
    x.fillStyle = a; x.fillRect(0, 0, W, H);
    const gx = W * (0.5 + 0.35 * Math.sin(t * 0.25)), gy = H * (0.28 + 0.08 * Math.cos(t * 0.21));
    let g = x.createRadialGradient(gx, gy, 0, gx, gy, H * 0.75);
    g.addColorStop(0, b); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const hx = W * (0.85 - 0.2 * Math.sin(t * 0.17)), hy = H * 0.05;
    g = x.createRadialGradient(hx, hy, 0, hx, hy, W * 0.9);
    g.addColorStop(0, c + '66'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // dust in the lamplight
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) {
      const s = hashStr('m' + i), px = ((s % 1000) / 1000 * W + Math.sin(t * 0.3 + i) * 30) % W, py = (((s >> 10) % 1000) / 1000 * H - t * (12 + (s % 17))) % H;
      const r = 1.5 + (s % 5) * 0.6, a2 = 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.3 + i));
      x.fillStyle = `rgba(255,226,170,${a2})`; x.beginPath(); x.arc(px, py < 0 ? py + H : py, r * W / 1080, 0, 7); x.fill();
    }
    x.restore();
    g = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  function text(x, s, X, Y, { size = 60, font = SERIF, color = CREAM, align = 'center', alpha = 1, italic = false, weight = 400, maxW = 0, lh = 1.15, shadow = true } = {}) {
    x.save(); x.globalAlpha *= alpha; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'alphabetic';
    x.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${font}`;
    if (shadow) { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = size * 0.25; x.shadowOffsetY = size * 0.04; }
    const lines = maxW ? wrap(x, s, maxW) : [String(s)];
    lines.forEach((l, i) => x.fillText(l, X, Y + i * size * lh));
    x.restore();
    return lines.length * size * lh;
  }
  const fadeIn = (t, at, dur = 0.6) => ease((t - at) / dur);
  const rise = (t, at, dist = 40, dur = 0.7) => (1 - ease((t - at) / dur)) * dist;
  // a fan of covers, spread from the middle
  function fan(x, list, cx, cy, w, t, at, spread = 0.18) {
    const n = list.length;
    list.forEach((b, i) => {
      const k = n > 1 ? i / (n - 1) - 0.5 : 0, p = back((t - at - i * 0.08) / 0.8);
      cover(x, b, cx + k * w * n * 0.42 * p, cy + Math.abs(k) * w * 0.25 + (1 - p) * 120, w, { rot: k * spread * n * p, alpha: clamp(p * 1.5) });
    });
  }

  // ================================================================ the cards
  // each: { pal, dur, draw(x, W, H, t, S) }   (S = the year's numbers; W×H is 9:16, sizes scale with W)
  function cards(S) {
    const out = [];
    const u = (W) => W / 1080;
    // 1. the opening: your covers drifting down, then the title
    out.push({ pal: 'walnut', dur: 5.5, draw(x, W, H, t) {
      const k = u(W), list = S.uniq.slice(0, 24);
      list.forEach((b, i) => {
        const s = hashStr(b.id + i), col = i % 4, lane = (col + 0.5) / 4 * W + ((s % 60) - 30) * k;
        const speed = 90 + (s % 70), y = -300 * k + ((t * speed * k + (s % 1400) * k) % (H + 600 * k));
        cover(x, b, lane, y, 210 * k, { rot: ((s % 40) - 20) / 100, alpha: 0.55 });
      });
      const g = x.createLinearGradient(0, H * 0.3, 0, H * 0.7); g.addColorStop(0, 'rgba(18,11,6,0)'); g.addColorStop(0.5, 'rgba(18,11,6,.75)'); g.addColorStop(1, 'rgba(18,11,6,0)');
      x.fillStyle = g; x.fillRect(0, H * 0.3, W, H * 0.4);
      text(x, 'Your', W / 2, H * 0.44 - rise(t, 0.5) * k, { size: 70 * k, italic: true, alpha: fadeIn(t, 0.5), color: SOFT });
      text(x, String(S.year), W / 2, H * 0.53 - rise(t, 0.9) * k, { size: 210 * k, alpha: fadeIn(t, 0.9), color: BRASS });
      text(x, 'bound', W / 2, H * 0.6 - rise(t, 1.4) * k, { size: 82 * k, italic: true, alpha: fadeIn(t, 1.4) });
    } });
    // 2. how many books, with every cover behind it
    out.push({ pal: 'claret', dur: 6, draw(x, W, H, t) {
      const k = u(W), list = S.uniq, cols = list.length > 30 ? 6 : list.length > 12 ? 5 : 4, cw = W / cols, ch = cw * 1.5;
      const drift = (t * 18 * k) % ch;
      x.save(); x.globalAlpha = 0.32;
      for (let i = 0; i < Math.max(list.length, cols * 8); i++) {
        const b = list[i % list.length], c = i % cols, r = Math.floor(i / cols);
        cover(x, b, c * cw + cw / 2, r * ch + ch / 2 - drift - ch, cw * 0.86, { alpha: fadeIn(t, 0.05 * (i % 12), 0.8) });
      }
      x.restore();
      const g = x.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, W * 0.75); g.addColorStop(0, 'rgba(42,10,14,.85)'); g.addColorStop(1, 'rgba(42,10,14,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const n = S.finishes.length, shown = Math.round(n * ease((t - 0.6) / 1.6));
      text(x, 'This year you finished', W / 2, H * 0.34, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.2), color: SOFT });
      text(x, fmt(shown), W / 2, H * 0.5, { size: 300 * k, color: BRASS, alpha: fadeIn(t, 0.5) });
      text(x, n === 1 ? 'book' : 'books', W / 2, H * 0.57, { size: 76 * k, alpha: fadeIn(t, 1.2) });
      if (S.uniq.length < n) text(x, `(${n - S.uniq.length} of them for the second time)`, W / 2, H * 0.62, { size: 40 * k, italic: true, alpha: fadeIn(t, 2.2), color: SOFT });
    } });
    // 3. pages (and the time the timer kept)
    if (S.pages > 0 || S.minutes > 0) out.push({ pal: 'forest', dur: 6, draw(x, W, H, t) {
      const k = u(W);
      // a stack of paper rising: a block of page edges, lit from above
      const stackH = H * 0.3 * ease((t - 0.3) / 2), sx = W / 2, sy = H * 0.88, bw = 470 * k;
      if (stackH > 2) {
        x.save();
        x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 40 * k; x.shadowOffsetY = 14 * k;
        const g = x.createLinearGradient(sx - bw / 2, 0, sx + bw / 2, 0);
        g.addColorStop(0, '#cdb78c'); g.addColorStop(0.15, '#efe2c2'); g.addColorStop(0.8, '#e9d9b4'); g.addColorStop(1, '#bfa77a');
        x.fillStyle = g; x.fillRect(sx - bw / 2, sy - stackH, bw, stackH);
        x.shadowColor = 'transparent';
        x.strokeStyle = 'rgba(120,90,50,.16)'; x.lineWidth = 1;
        for (let y = sy - 3 * k; y > sy - stackH; y -= 3.2 * k) { x.beginPath(); x.moveTo(sx - bw / 2, y); x.lineTo(sx + bw / 2, y + Math.sin(y * 0.05) * 1.5 * k); x.stroke(); }
        // a ribbon bookmark hanging out of the middle
        x.fillStyle = '#8e1820'; x.fillRect(sx + bw * 0.22, sy - stackH * 0.55, 16 * k, stackH * 0.55 + 60 * k);
        const top = x.createLinearGradient(0, sy - stackH, 0, sy - stackH + 30 * k); top.addColorStop(0, 'rgba(255,248,230,.9)'); top.addColorStop(1, 'rgba(255,248,230,0)');
        x.fillStyle = top; x.fillRect(sx - bw / 2, sy - stackH, bw, 30 * k);
        x.restore();
      }
      if (S.pages > 0) {
        text(x, 'You turned', W / 2, H * 0.2, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
        text(x, fmt(S.pages * ease((t - 0.4) / 1.8)), W / 2, H * 0.32, { size: 190 * k, color: BRASS, alpha: fadeIn(t, 0.3) });
        text(x, 'pages', W / 2, H * 0.385, { size: 70 * k, alpha: fadeIn(t, 0.9) });
        const hob = Math.round(S.pages / 310);
        if (hob >= 2) text(x, `That’s The Hobbit ${hob} times over.`, W / 2, H * 0.45, { size: 44 * k, italic: true, alpha: fadeIn(t, 2.2), color: SOFT, maxW: W * 0.8 });
      }
      if (S.minutes >= 60) text(x, `and ${fmt(S.minutes / 60)} hours with the reading timer running`, W / 2, S.pages > 0 ? H * 0.5 : H * 0.35, { size: 44 * k, italic: true, alpha: fadeIn(t, 2.8), color: SOFT, maxW: W * 0.8 });
    } });
    // 4. the months
    if (S.finishes.length >= 3) out.push({ pal: 'navy', dur: 6, draw(x, W, H, t) {
      const k = u(W), max = Math.max(1, ...S.months), bw = W * 0.8 / 12, base = H * 0.78, top = H * 0.36;
      text(x, `${MONTHS[S.busiest]} was your`, W / 2, H * 0.18, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      text(x, 'biggest month', W / 2, H * 0.25, { size: 96 * k, color: BRASS, alpha: fadeIn(t, 0.4) });
      S.months.forEach((c, i) => {
        const h = (base - top) * (c / max) * back((t - 0.8 - i * 0.07) / 0.7), X = W * 0.1 + i * bw;
        const g = x.createLinearGradient(0, base - h, 0, base);
        const hot = i === S.busiest;
        g.addColorStop(0, hot ? '#f3d58e' : 'rgba(239,227,200,.75)'); g.addColorStop(1, hot ? '#b8862e' : 'rgba(239,227,200,.25)');
        x.fillStyle = g; roundRect(x, X + bw * 0.14, base - Math.max(h, 2 * k), bw * 0.72, Math.max(h, 2 * k), 8 * k); x.fill();
        text(x, MONTHS[i][0], X + bw / 2, base + 50 * k, { size: 34 * k, font: SANS, color: hot ? BRASS : SOFT, shadow: false });
        if (c && t > 1.4 + i * 0.07) text(x, String(c), X + bw / 2, base - h - 16 * k, { size: 34 * k, font: SANS, color: CREAM, shadow: false, alpha: fadeIn(t, 1.4 + i * 0.07, 0.3) });
      });
      text(x, `${S.months[S.busiest]} ${S.months[S.busiest] === 1 ? 'book' : 'books'} finished`, W / 2, H * 0.88, { size: 46 * k, italic: true, color: SOFT, alpha: fadeIn(t, 2.2) });
    } });
    // 5. the genre you lived in
    if (S.topGenre) out.push({ pal: 'plum', dur: 6, draw(x, W, H, t) {
      const k = u(W), G = S.topGenre;
      text(x, 'You spent the year in', W / 2, H * 0.17, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      text(x, G.name, W / 2, H * 0.26, { size: 120 * k, color: BRASS, alpha: fadeIn(t, 0.4), maxW: W * 0.86, lh: 1 });
      fan(x, G.books.slice(0, 5), W / 2, H * 0.56, 250 * k, t, 0.9, 0.09);
      text(x, `${G.n} of your ${S.uniq.length} books`, W / 2, H * 0.84, { size: 52 * k, alpha: fadeIn(t, 2) });
      if (S.genres[1]) text(x, `with ${S.genres[1][0]} close behind`, W / 2, H * 0.89, { size: 42 * k, italic: true, color: SOFT, alpha: fadeIn(t, 2.6) });
    } });
    // 6. the author of the year
    if (S.topAuthor) out.push({ pal: 'gold', dur: 5.5, draw(x, W, H, t) {
      const k = u(W), A = S.topAuthor;
      text(x, 'Your author of the year', W / 2, H * 0.17, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      text(x, A.name, W / 2, H * 0.27, { size: 118 * k, color: BRASS, alpha: fadeIn(t, 0.4), maxW: W * 0.88, lh: 1 });
      fan(x, A.books.slice(0, 4), W / 2, H * 0.57, 270 * k, t, 0.9, 0.1);
      text(x, `${A.n} books, and you kept coming back`, W / 2, H * 0.86, { size: 48 * k, italic: true, alpha: fadeIn(t, 2) });
    } });
    // 7. the one you loved most
    if (S.favorite) out.push({ pal: 'claret', dur: 6, draw(x, W, H, t) {
      const k = u(W), b = S.favorite, p = back((t - 0.5) / 1.1);
      text(x, 'The one you loved most', W / 2, H * 0.15, { size: 60 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      cover(x, b, W / 2, H * 0.43 + (1 - p) * 200 * k, 440 * k * (0.85 + 0.15 * p), { rot: (1 - p) * 0.2, alpha: clamp(p * 1.4), glow: 0.6 + 0.4 * Math.sin(t * 2) });
      const stars = Math.round(b.rating || 0);
      for (let i = 0; i < 5; i++) {
        const sp = back((t - 1.6 - i * 0.12) / 0.5);
        x.save(); x.translate(W / 2 + (i - 2) * 86 * k, H * 0.74); x.scale(sp, sp);
        x.fillStyle = i < stars ? BRASS : 'rgba(239,227,200,.25)'; x.beginPath();
        for (let j = 0; j < 10; j++) { const r = (j % 2 ? 15 : 36) * k, a = -Math.PI / 2 + j * Math.PI / 5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        x.closePath(); x.fill(); x.restore();
      }
      text(x, b.title, W / 2, H * 0.83, { size: 70 * k, alpha: fadeIn(t, 1.2), maxW: W * 0.86, lh: 1.05 });
      if (b.author) text(x, b.author, W / 2, H * 0.91, { size: 46 * k, italic: true, color: SOFT, alpha: fadeIn(t, 1.5) });
    } });
    // 8. the longest climb (and the quickest read)
    if (S.longest && api.pagesOf(S.longest) >= 150) out.push({ pal: 'forest', dur: 6, draw(x, W, H, t) {
      const k = u(W), L = S.longest, Q = S.quickest && S.quickest.b !== L ? S.quickest : null;
      text(x, 'Your longest climb', W / 2, H * 0.13, { size: 60 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      cover(x, L, W * (Q ? 0.32 : 0.5), H * 0.36, 320 * k, { rot: -0.05, alpha: fadeIn(t, 0.4) });
      text(x, `${fmt(api.pagesOf(L))} pages`, W * (Q ? 0.32 : 0.5), H * 0.56, { size: 64 * k, color: BRASS, alpha: fadeIn(t, 0.9) });
      text(x, L.title, W * (Q ? 0.32 : 0.5), H * 0.61, { size: 40 * k, italic: true, alpha: fadeIn(t, 1.1), maxW: W * (Q ? 0.4 : 0.8) });
      if (Q) {
        cover(x, Q.b, W * 0.72, H * 0.4, 250 * k, { rot: 0.06, alpha: fadeIn(t, 2) });
        text(x, 'and the quickest', W * 0.72, H * 0.24, { size: 44 * k, italic: true, color: SOFT, alpha: fadeIn(t, 1.8) });
        text(x, `${Q.days} ${Q.days === 1 ? 'day' : 'days'}`, W * 0.72, H * 0.56, { size: 64 * k, color: BRASS, alpha: fadeIn(t, 2.3) });
        text(x, Q.b.title, W * 0.72, H * 0.61, { size: 40 * k, italic: true, alpha: fadeIn(t, 2.5), maxW: W * 0.4 });
      }
    } });
    // 9. days with a book
    if (S.daysRead >= 3) out.push({ pal: 'night', dur: 6, draw(x, W, H, t) {
      const k = u(W);
      text(x, 'You read on', W / 2, H * 0.15, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      text(x, fmt(S.daysRead * ease((t - 0.3) / 1.4)), W / 2, H * 0.27, { size: 170 * k, color: BRASS, alpha: fadeIn(t, 0.3) });
      text(x, 'days', W / 2, H * 0.33, { size: 66 * k, alpha: fadeIn(t, 0.8) });
      // the year as 52 weeks of little lamps
      const days = new Set();
      for (const b of api.books()) for (const e of (Array.isArray(b.log) ? b.log : [])) if (e && String(e.d).slice(0, 4) === S.year) days.add(e.d);
      S.finishes.forEach(f => days.add(f.date)); (api.readMarks() || []).forEach(d => { if (String(d).slice(0, 4) === S.year) days.add(d); });
      const start = Date.UTC(Number(S.year), 0, 1), cell = W * 0.84 / 26, gx = W * 0.08, gy = H * 0.42;
      for (let i = 0; i < 364; i++) {
        const iso = new Date(start + i * 86400000).toISOString().slice(0, 10), on = days.has(iso);
        const col = Math.floor(i / 14), row = i % 14, show = fadeIn(t, 1 + i * 0.006, 0.3);
        x.fillStyle = on ? `rgba(243,213,142,${show})` : `rgba(239,227,200,${0.1 * show})`;
        if (on) { x.save(); x.shadowColor = 'rgba(243,200,110,.8)'; x.shadowBlur = 10 * k; }
        x.beginPath(); x.arc(gx + col * cell + cell / 2, gy + row * cell + cell / 2, cell * 0.32, 0, 7); x.fill();
        if (on) x.restore();
      }
      if (S.bestStreak >= 2) text(x, `Longest run: ${S.bestStreak} days in a row`, W / 2, H * 0.86, { size: 50 * k, italic: true, alpha: fadeIn(t, 3) });
    } });
    // 10. a line you kept
    if (S.quote) out.push({ pal: 'walnut', dur: 7, draw(x, W, H, t) {
      const k = u(W), q = S.quote, shown = Math.floor(q.text.length * clamp((t - 0.8) / Math.min(4, 0.035 * q.text.length + 0.5)));
      text(x, 'A line you kept', W / 2, H * 0.2, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      text(x, '“', W * 0.14, H * 0.36, { size: 260 * k, color: 'rgba(230,194,122,.35)', alpha: fadeIn(t, 0.4), shadow: false });
      text(x, q.text.slice(0, shown) + (shown < q.text.length ? '▍' : ''), W * 0.12, H * 0.38, { size: (q.text.length > 140 ? 54 : 66) * k, align: 'left', maxW: W * 0.76, lh: 1.3, italic: true });
      text(x, `${q.b.title}${q.b.author ? ', ' + q.b.author : ''}`, W * 0.88, H * 0.8, { size: 42 * k, align: 'right', color: BRASS, alpha: fadeIn(t, 0.8 + Math.min(4, 0.035 * q.text.length + 0.5)), maxW: W * 0.76 });
    } });
    // 11. what kind of reader you were
    out.push({ pal: 'gold', dur: 7, draw(x, W, H, t) {
      const k = u(W), P = S.persona;
      text(x, 'This year, you were', W / 2, H * 0.2, { size: 58 * k, italic: true, alpha: fadeIn(t, 0.1), color: SOFT });
      // a seal that stamps in
      const sp = back((t - 0.5) / 0.6);
      x.save(); x.translate(W / 2, H * 0.36); x.scale(sp, sp); x.rotate((1 - sp) * 0.6);
      const g = x.createRadialGradient(-30 * k, -30 * k, 10, 0, 0, 120 * k); g.addColorStop(0, '#d0474f'); g.addColorStop(0.7, '#8e1820'); g.addColorStop(1, '#5c0c12');
      x.fillStyle = g; x.beginPath(); for (let i = 0; i < 24; i++) { const r = (i % 2 ? 112 : 120) * k, a = i * Math.PI / 12; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,200,190,.35)'; x.lineWidth = 4 * k; x.beginPath(); x.arc(0, 0, 82 * k, 0, 7); x.stroke();
      x.fillStyle = 'rgba(255,214,205,.6)'; x.font = `600 ${Math.round(96 * k)}px ${SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(S.year).slice(2), 0, 6 * k);
      x.restore();
      if (P.pace) text(x, P.pace, W / 2, H * 0.52, { size: 48 * k, italic: true, color: SOFT, alpha: fadeIn(t, 1.1) });
      text(x, P.name, W / 2, H * 0.59, { size: 100 * k, color: BRASS, alpha: fadeIn(t, 1.2), maxW: W * 0.86, lh: 1.02 });
      text(x, P.text, W / 2, H * 0.75, { size: 46 * k, alpha: fadeIn(t, 2), maxW: W * 0.78, lh: 1.3 });
    } });
    // 12. the summary: one picture of the whole year, to keep or share
    out.push({ pal: 'walnut', dur: 9, summary: true, draw(x, W, H, t) {
      const k = u(W);
      text(x, `My ${S.year} in books`, W / 2, H * 0.1, { size: 92 * k, color: BRASS, alpha: fadeIn(t, 0.1) });
      const top = S.top.slice(0, 5), cw = 176 * k;
      top.forEach((b, i) => cover(x, b, W / 2 + (i - (top.length - 1) / 2) * (cw + 20 * k), H * 0.27 + rise(t, 0.3 + i * 0.1, 60) * k, cw, { alpha: fadeIn(t, 0.3 + i * 0.1), rot: (i - 2) * 0.015 }));
      const rows = [
        ['Books finished', fmt(S.finishes.length)],
        S.pages ? ['Pages turned', fmt(S.pages)] : S.minutes >= 60 ? ['Hours reading', fmt(S.minutes / 60)] : null,
        S.topGenre ? ['Top genre', S.topGenre.name] : null,
        S.topAuthor ? ['Author of the year', S.topAuthor.name] : null,
        S.favorite ? ['Most loved', S.favorite.title] : null,
        S.daysRead >= 3 ? ['Days with a book', fmt(S.daysRead)] : null,
        ['Reader', S.persona.name.replace(/^The /, '')],
      ].filter(Boolean).slice(0, 6);
      const y0 = H * 0.42, rh = H * 0.062;
      x.save(); x.globalAlpha = fadeIn(t, 0.9); x.strokeStyle = 'rgba(230,194,122,.35)'; x.lineWidth = 2 * k;
      roundRect(x, W * 0.08, y0 - rh * 0.55, W * 0.84, rh * rows.length + rh * 0.35, 28 * k); x.stroke(); x.restore();
      rows.forEach(([label, val], i) => {
        const y = y0 + i * rh + rh * 0.25, a = fadeIn(t, 1 + i * 0.15);
        text(x, label, W * 0.13, y, { size: 36 * k, font: SANS, align: 'left', color: SOFT, alpha: a, shadow: false });
        x.save(); x.font = `400 ${Math.round(46 * k)}px ${SERIF}`; let v = String(val);
        while (x.measureText(v).width > W * 0.44 && v.length > 4) v = v.slice(0, -2).trimEnd() + '…';
        x.restore();
        text(x, v, W * 0.87, y, { size: 46 * k, align: 'right', color: CREAM, alpha: a, shadow: false });
      });
    } });
    return out;
  }

  // ================================================================ the music
  // An original, warm, gently upbeat piece in D major at 100 bpm: soft keys, a plucked bass, brushed
  // drums and a little celesta tune, written here so it's free to use anywhere. Rendered the same way
  // for the story and the video.
  const BPM = 100, BEAT = 60 / BPM;
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // eight bars: D, A/C#, Bm, G, D, G, A, A (the bass under each, then the chord)
  const PROG = [[50, [62, 66, 69, 74]], [49, [61, 64, 69, 73]], [47, [62, 66, 71, 74]], [43, [62, 67, 71, 74]],
    [50, [62, 66, 69, 74]], [43, [62, 67, 71, 74]], [45, [61, 64, 69, 73]], [45, [61, 64, 67, 73]]];
  const TUNE = [[0, 78, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 76, 1.5], [4, 73, 1], [5, 74, 0.5], [5.5, 76, 0.5], [6, 69, 2],
    [8, 74, 1], [9, 76, 0.5], [9.5, 78, 0.5], [10, 81, 1.5], [12, 79, 1], [13, 78, 1], [14, 76, 2],
    [16, 78, 1], [17, 76, 0.5], [17.5, 74, 0.5], [18, 76, 1], [19, 78, 1], [20, 79, 1.5], [21.5, 78, 0.5], [22, 74, 2],
    [24, 76, 1], [25, 74, 0.5], [25.5, 73, 0.5], [26, 74, 1], [27, 76, 1], [28, 73, 2], [30, 69, 2]];
  function seeded(seed) { let s = seed >>> 0; return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; }; }
  function compose(ac, dest, t0, length) {
    const rnd = seeded(1987);
    const out = ac.createGain(); out.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
    out.connect(lp); lp.connect(comp); comp.connect(dest);
    // a small warm room
    const verb = ac.createConvolver(), len = Math.floor(ac.sampleRate * 1.8), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.28; verb.connect(wet); wet.connect(out);
    const send = (node, amt) => { const g = ac.createGain(); g.gain.value = amt; node.connect(g); g.connect(verb); };
    const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
    // fade in, and out at the end
    out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(0.85, t0 + 1.5);
    out.gain.setValueAtTime(0.85, t0 + length - 3.2); out.gain.linearRampToValueAtTime(0, t0 + length);
    const keys = (t, m, dur, vel) => {
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.012); g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0005, t + dur + 0.6);
      g.connect(out); send(g, 0.6);
      for (const [mul, a, type] of [[1, 1, 'sine'], [2, 0.22, 'sine'], [3, 0.06, 'triangle']]) {
        const o = ac.createOscillator(); o.type = type; o.frequency.value = N(m) * mul; o.detune.value = (rnd() - 0.5) * 6;
        const og = ac.createGain(); og.gain.value = a * 0.11; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.7);
      }
    };
    const bass = (t, m, dur) => {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = N(m);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.25);
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.34, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
    };
    const bell = (t, m, dur) => {
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + dur * BEAT + 1.2);
      g.connect(out); send(g, 0.9);
      for (const [mul, a] of [[1, 1], [4.01, 0.25], [2, 0.18]]) { const o = ac.createOscillator(); o.frequency.value = N(m) * mul; const og = ac.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur * BEAT + 1.3); }
    };
    const kick = (t) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); const g = ac.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32); };
    const hit = (t, f, q, gain, dur, rev = 0.2) => { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b); b.connect(g); g.connect(out); if (rev) send(g, rev); s.start(t, rnd() * 0.5, dur + 0.05); };
    const bars = Math.ceil(length / (BEAT * 4));
    for (let bar = 0; bar < bars; bar++) {
      const [root, chord] = PROG[bar % 8], tb = t0 + bar * 4 * BEAT, last = bar >= bars - 1;
      // keys: on 1 and the "and" of 2, softer on 3 and 4
      [[0, 1.4, 1], [1.5, 0.9, 0.8], [3, 0.9, 0.7]].forEach(([at, d, v]) => chord.forEach((m, i) => keys(tb + at * BEAT + i * 0.012, m, d * BEAT, (0.5 + 0.12 * i) * v)));
      if (bar >= 2) [0, 1.5, 2, 3, 3.5].forEach((at, i) => bass(tb + at * BEAT, i === 3 ? root + 7 : root, (i === 1 ? 0.4 : 0.8) * BEAT));
      if (bar >= 4 && !last) {
        kick(tb); kick(tb + 2 * BEAT); if (bar % 2) kick(tb + 2.5 * BEAT);
        hit(tb + BEAT, 1800, 0.7, 0.16, 0.18); hit(tb + 3 * BEAT, 1800, 0.7, 0.16, 0.18);
        for (let e = 0; e < 8; e++) hit(tb + e * BEAT / 2, 8000, 1.2, e % 2 ? 0.035 : 0.055, 0.05, 0.05);
      }
      if (bar >= 6) {   // the tune: 8 bars, played through with small changes
        const phrase = (bar - 6) % 8;
        for (const [at, m, d] of TUNE) if (Math.floor(at / 4) === phrase) {
          const shift = bar >= 14 && rnd() < 0.2 ? (rnd() < 0.5 ? 12 : 0) : 0;
          bell(tb + (at % 4) * BEAT, m + shift, d);
        }
      }
    }
    // a soft chime to close
    bell(t0 + length - 2.6, 74, 2); bell(t0 + length - 2.6, 81, 2);
    return out;
  }

  // ================================================================ the player
  let el = null, canvas = null, ctx2d = null, S = null, list = [], idx = 0, t0 = 0, pausedAt = 0, raf = 0, audio = null, muted = false, holding = null;
  const MUTE_KEY = 'tomestead.wrapped.muted';
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch {}
  function build() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'wrapped'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Your year in books');
    el.innerHTML = `<div class="wr-stage"><canvas class="wr-canvas" aria-hidden="true"></canvas>
        <div class="wr-bars" aria-hidden="true"></div>
        <div class="wr-top"><button type="button" class="wr-btn" data-wr="mute" aria-label="Music"></button><button type="button" class="wr-btn" data-wr="close" aria-label="Close">×</button></div>
        <p class="sr-only" aria-live="polite" id="wrSay"></p>
        <div class="wr-end" hidden>
          <button type="button" class="btn btn-brass" data-wr="video">Save the video</button>
          <button type="button" class="btn wr-ghost" data-wr="picture">Save this picture</button>
          <button type="button" class="linkbtn wr-again" data-wr="again">Watch again</button>
        </div>
        <div class="wr-making" hidden><div class="wr-making-card"><p class="wr-making-t">Making your video…</p><p class="wr-making-s wr-prep">Tuning the music first.</p><div class="wr-meter"><i></i></div><p class="wr-making-s">Keep Tomestead open. It takes about as long as the story.</p><button type="button" class="linkbtn" data-wr="cancel">Cancel</button></div></div>
      </div>`;
    document.body.appendChild(el);
    canvas = el.querySelector('canvas'); ctx2d = canvas.getContext('2d');
    el.addEventListener('click', onClick);
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || making) return;
      holding = { at: performance.now(), x: e.clientX, paused: false };
      setTimeout(() => { if (holding && !holding.paused) { holding.paused = true; pause(true); } }, 260);
    });
    el.addEventListener('pointerup', (e) => {
      if (!holding || making) return;
      const h = holding; holding = null;
      if (h.paused) { pause(false); return; }
      if (e.target.closest('button')) return;
      const r = el.getBoundingClientRect();
      if (e.clientX < r.left + r.width * 0.3) go(idx - 1); else go(idx + 1);
    });
    el.addEventListener('pointercancel', () => { if (holding && holding.paused) pause(false); holding = null; });
    document.addEventListener('keydown', (e) => {
      if (!el || el.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(idx + 1); }
      else if (e.key === 'ArrowLeft') go(idx - 1);
    });
    window.addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { if (el && !el.hidden && !making) pause(document.hidden); });
  }
  function size() {
    if (!el || el.hidden) return;
    const stage = el.querySelector('.wr-stage'), vw = innerWidth, vh = innerHeight;
    // 9:16, as large as fits (on iPad and Mac, a tall card in the middle)
    let w = Math.min(vw, vh * 9 / 16), h = w * 16 / 9;
    if (vw / vh < 9 / 16 + 0.02) { w = vw; h = vh; }   // phones: fill the screen
    stage.style.width = w + 'px'; stage.style.height = h + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  function paintBars() {
    const bars = el.querySelector('.wr-bars');
    if (bars.children.length !== list.length) bars.innerHTML = list.map(() => '<span><i></i></span>').join('');
    [...bars.children].forEach((b, i) => { b.firstChild.style.width = i < idx ? '100%' : i > idx ? '0%' : b.firstChild.style.width; });
  }
  let paused = false;
  function pause(on) {
    if (on === paused) return;
    paused = on;
    if (on) { pausedAt = performance.now(); if (audio && audio.ctx.state === 'running') audio.ctx.suspend(); }
    else { t0 += performance.now() - pausedAt; if (audio && audio.ctx.state === 'suspended') audio.ctx.resume(); }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (paused || making) return;
    const c = list[idx], t = (now - t0) / 1000, W = canvas.width, H = canvas.height;
    background(ctx2d, W, H, c.pal, t + idx * 3);
    c.draw(ctx2d, W, H, t, S);
    const bar = el.querySelectorAll('.wr-bars i')[idx];
    if (bar) bar.style.width = (c.summary ? 100 : clamp(t / c.dur) * 100) + '%';
    if (!c.summary && t >= c.dur) go(idx + 1);
  }
  function go(i) {
    if (i < 0) i = 0;
    if (i >= list.length) { close(); return; }
    idx = i; t0 = performance.now();
    if (paused) { paused = false; if (audio && audio.ctx.state === 'suspended') audio.ctx.resume(); }
    paintBars();
    const end = el.querySelector('.wr-end'); end.hidden = !list[idx].summary;
    el.classList.toggle('at-end', !!list[idx].summary);
    api.haptic('select');
    const say = el.querySelector('#wrSay'); say.textContent = describe(idx);
  }
  // what each card says, for VoiceOver
  function describe(i) {
    const c = list[i]; if (!c) return '';
    const n = S.finishes.length;
    const words = {
      0: `Your ${S.year} in books.`,
      1: `You finished ${n} ${n === 1 ? 'book' : 'books'} this year.`,
    };
    if (i === 0 || i === 1) return words[i];
    if (c.summary) return `Summary: ${n} books${S.pages ? `, ${fmt(S.pages)} pages` : ''}${S.topGenre ? `, top genre ${S.topGenre.name}` : ''}${S.favorite ? `, most loved ${S.favorite.title}` : ''}. ${S.persona.name}.`;
    return `Card ${i + 1} of ${list.length}.`;
  }
  async function startMusic() {
    stopMusic();
    if (muted) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), length = list.reduce((t, c) => t + c.dur, 0) + 6;
    compose(ac, ac.destination, ac.currentTime + 0.1, length);
    audio = { ctx: ac };
  }
  function stopMusic() { if (audio) { const a = audio; audio = null; try { a.ctx.close(); } catch {} } }
  function paintMute() { const b = el.querySelector('[data-wr="mute"]'); b.innerHTML = muted ? '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10H4Z" fill="currentColor"/><path d="m16.5 9.5 5 5m0-5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10H4Z" fill="currentColor"/><path d="M16 9.2a4 4 0 0 1 0 5.6M18.6 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; b.setAttribute('aria-pressed', String(!muted)); b.setAttribute('aria-label', muted ? 'Music off' : 'Music on'); }

  async function open(year) {
    year = String(year || api.thisYear());
    S = gather(year);
    if (!S) { api.toast(`No finished books in ${year} yet.`); return false; }
    build();
    list = cards(S);
    // the covers first (a moment at most), so the story starts with its pictures
    imgs = new Map();
    const want = [...new Set([...S.uniq.slice(0, 40), ...S.top, S.favorite, S.longest, S.quickest && S.quickest.b, S.quote && S.quote.b, ...(S.topGenre ? S.topGenre.books.slice(0, 5) : []), ...(S.topAuthor ? S.topAuthor.books.slice(0, 4) : [])].filter(Boolean))];
    const loads = want.map(b => coverFor(b).then(im => { if (im) imgs.set(b.id, im); }));
    await Promise.race([Promise.all(loads), new Promise(r => setTimeout(r, 2500))]);
    try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load(`80px ${SERIF}`), document.fonts.load(`italic 80px ${SERIF}`), document.fonts.load(`40px ${SANS}`)]), new Promise(r => setTimeout(r, 1200))]); } catch {}
    el.hidden = false; document.documentElement.classList.add('wrapped-on');
    for (const c of document.body.children) if (c !== el) c.inert = true;
    size(); paintMute();
    requestAnimationFrame(() => el.classList.add('show'));
    idx = -1; go(0);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    startMusic();
    setTimeout(() => { if (el && !el.hidden && !muted) videoMusic(list.reduce((t, c) => t + c.dur, 0)); }, 4000);
    setTimeout(() => { const b = el.querySelector('[data-wr="close"]'); if (b) b.focus({ preventScroll: true }); }, 80);
    return true;
  }
  function close() {
    if (!el || el.hidden) return;
    if (making) cancelVideo();
    cancelAnimationFrame(raf); stopMusic();
    el.classList.remove('show');
    for (const c of document.body.children) c.inert = false;
    document.documentElement.classList.remove('wrapped-on');
    setTimeout(() => { el.hidden = true; }, 300);
  }
  async function onClick(e) {
    const b = e.target.closest('[data-wr]'); if (!b) return;
    const a = b.dataset.wr;
    if (a === 'close') close();
    else if (a === 'mute') { muted = !muted; try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {} paintMute(); if (muted) stopMusic(); else startMusic(); }
    else if (a === 'again') { go(0); startMusic(); }
    else if (a === 'picture') savePicture();
    else if (a === 'video') makeVideo();
    else if (a === 'cancel') cancelVideo();
  }

  // ---------- saving: the summary as a picture, the whole story as a video ----------
  function renderStill(c, W, H, t) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); background(x, W, H, c.pal, 3); c.draw(x, W, H, t, S); return cv; }
  async function savePicture() {
    const cv = renderStill(list[list.length - 1], 1080, 1920, 20);
    // a Patron's wax seal in the corner
    if (window.TomesteadPatron && window.TomesteadPatron.is()) {
      const im = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'tex/seal.svg'; });
      if (im) { const x = cv.getContext('2d'); x.save(); x.translate(1080 - 120, 1920 - 140); x.rotate(-0.12); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 14; x.shadowOffsetY = 6; x.drawImage(im, -85, -85, 170, 170); x.restore(); }
    }
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    if (blob) await deliver(blob, `My ${S.year} in books.png`);
  }
  async function deliver(blob, name) {
    try { if (await api.saveFile(blob, name) !== false) api.haptic('success'); }
    catch (e) { console.warn('Tomestead: saving', e); api.toast('Couldn’t save it just now. Please try again.'); }
  }
  // the video's music, rendered quietly in the background once the story is open
  let musicFor = null;
  function videoMusic(total) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return Promise.resolve(null);
    if (musicFor && musicFor.total === total) return musicFor.p;
    const off = new OAC(2, Math.ceil(44100 * (total + 1)), 44100);
    compose(off, off.destination, 0.05, total + 0.5);
    musicFor = { total, p: off.startRendering().catch(() => null) };
    return musicFor.p;
  }
  let making = null;
  function cancelVideo() {
    if (!making) return;
    making.cancelled = true;
    el.querySelector('.wr-making').hidden = true;
    try { if (making.rec) making.rec.stop(); } catch {}
  }
  async function makeVideo() {
    if (making) return;
    const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
    const type = window.MediaRecorder && types.find(t => MediaRecorder.isTypeSupported(t));
    const probe = document.createElement('canvas');
    if (!type || !probe.captureStream) { api.toast('This device can’t make videos. Save the picture instead.'); return; }
    const W = 720, H = 1280, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const total = list.reduce((t, c) => t + c.dur, 0);
    const wait = el.querySelector('.wr-making'), meter = wait.querySelector('.wr-meter i');
    making = { rec: null, cancelled: false };
    meter.style.width = '0%'; wait.hidden = false; el.querySelector('.wr-prep').hidden = false; stopMusic();
    // the music, rendered ahead of time, then played into the recording
    const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    let ac = null, src = null, stream = cv.captureStream(30);
    try {
      const buf = AC && OAC && !muted ? await videoMusic(total) : null;
      if (buf) {
        ac = new AC(); const dest = ac.createMediaStreamDestination();
        src = ac.createBufferSource(); src.buffer = buf; src.connect(dest);
        dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
      }
    } catch (e) { console.warn('Tomestead: video music', e); }
    if (making.cancelled) { making = null; try { if (ac) ac.close(); } catch {} return; }
    el.querySelector('.wr-prep').hidden = true;
    const chunks = [], rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000 });
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    making.rec = rec;
    pause(false);
    const done = new Promise(r => { rec.onstop = r; });
    rec.start(500);
    if (src) src.start();
    const start = performance.now();
    const tick = () => {
      if (!making || making.cancelled) return;
      const T = (performance.now() - start) / 1000;
      let acc = 0, i = 0; while (i < list.length - 1 && T >= acc + list[i].dur) { acc += list[i].dur; i++; }
      const c = list[i];
      background(x, W, H, c.pal, T - acc + i * 3); c.draw(x, W, H, T - acc, S);
      meter.style.width = clamp(T / total) * 100 + '%';
      if (T >= total) { rec.stop(); return; }
      setTimeout(tick, 1000 / 30);
    };
    tick();
    await done;
    try { if (src) src.stop(); if (ac) ac.close(); } catch {}
    const cancelled = making.cancelled; making = null; wait.hidden = true;
    if (cancelled) return;
    const blob = new Blob(chunks, { type: type.split(';')[0] });
    await deliver(blob, `My ${S.year} in books.${type.includes('mp4') ? 'mp4' : 'webm'}`);
  }

  // ---------- when it's offered ----------
  // the current year from December 1; any earlier year with finished books, any time
  function years() {
    const now = api.thisYear(), set = new Set();
    for (const b of api.books()) for (const d of api.datesOf(b)) if (ISO.test(d)) set.add(d.slice(0, 4));
    return [...set].filter(y => y < now || (y === now && new Date().getMonth() === 11)).sort().reverse();
  }
  const ready = (year) => years().includes(String(year));

  return { open, close, years, ready, gather };
};
