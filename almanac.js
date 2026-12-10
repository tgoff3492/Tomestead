/* Tomestead · the Almanac (a Patron letter)
   On the first opening of each month, a letter about the month just gone: what you finished, your
   pace against your usual, where your taste is drifting, and how the year's goal stands. The first
   Almanac of each season (March, June, September, December) carries a short story for it. Someone who
   has just become a Patron gets last month's Almanac at once. Letters arrive through letters.js.
   window.TomesteadAlmanac(api) → { check, story, STORIES }
   api: { books(), goal(year), post(letter), patron() } */
window.TomesteadAlmanac = function (api) {
  'use strict';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const words = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
  const plural = (n, one, many) => `${words(n)} ${n === 1 ? one : many || one + 's'}`;
  const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

  // every finish (first reads and rereads), with the book
  function finishes() {
    const out = [];
    for (const b of api.books()) {
      if (!b) continue;
      for (const d of [b.finished, ...(Array.isArray(b.rereads) ? b.rereads : [])]) if (d && /^\d{4}-\d\d-\d\d/.test(d)) out.push({ b, d: String(d).slice(0, 10) });
    }
    return out;
  }
  const pagesOf = (b) => Number(b.pages) || (b.format === 'audio' && b.hours ? Math.round(Number(b.hours) * 30) : 0);
  const genreOf = (b) => String(b.genre || '').trim();

  // the letter for one month (key 'alm-YYYY-MM' is the month it's about)
  function letterFor(month) {
    const [Y, M] = month.split('-').map(Number);
    const name = MONTHS[M - 1];
    const all = finishes();
    const inMonth = all.filter((f) => f.d.slice(0, 7) === month);
    // the six months before it, for "your usual"
    const prev = [];
    for (let k = 1; k <= 6; k++) { const d = new Date(Y, M - 1 - k, 1); prev.push(ym(d)); }
    const usual = prev.map((m) => all.filter((f) => f.d.slice(0, 7) === m).length);
    const active = usual.filter((n) => n > 0);
    const avg = active.length ? usual.reduce((a, n) => a + n, 0) / 6 : 0;
    const n = inMonth.length, pages = inMonth.reduce((a, f) => a + pagesOf(f.b), 0);
    // minutes and days from the reading log
    let minutes = 0; const days = new Set();
    for (const b of api.books()) for (const e of (Array.isArray(b && b.log) ? b.log : [])) if (e && String(e.d).slice(0, 7) === month) { minutes += Number(e.m) || 0; days.add(e.d); }
    for (const f of inMonth) days.add(f.d);

    const body = [];
    // 1. the month
    if (n) {
      const titles = inMonth.slice(0, 4).map((f) => `“${f.b.title}”`);
      const best = inMonth.slice().sort((a, b) => (Number(b.b.rating) || 0) - (Number(a.b.rating) || 0))[0];
      body.push(`${name} brought ${plural(n, 'finished book')} to the shelves: ${list(titles)}${n > 4 ? `, and ${words(n - 4)} more` : ''}.${pages ? ` That is ${pages.toLocaleString()} pages turned.` : ''}`
        + (best && Number(best.b.rating) >= 4 ? ` The one you loved most was “${best.b.title}”.` : ''));
    } else {
      body.push(`${name} was a quiet month on the shelves: no book finished. That happens to every reader, and the room keeps your place.`);
    }
    if (days.size) body.push(`You read on ${plural(days.size, 'day')}${minutes >= 60 ? `, ${Math.round(minutes / 60)} ${Math.round(minutes / 60) === 1 ? 'hour' : 'hours'} of it with the timer running` : ''}.`);
    // 2. pace
    if (avg > 0) {
      const r = n / avg;
      body.push(r >= 1.4 ? `That is well ahead of your usual pace of about ${avg.toFixed(1).replace(/\.0$/, '')} a month. Whatever you did differently, it suited you.`
        : r <= 0.6 ? `That is slower than your usual ${avg.toFixed(1).replace(/\.0$/, '')} a month. A slow month often means a long or difficult book, and those are worth it.`
        : `That is right about your usual pace of ${avg.toFixed(1).replace(/\.0$/, '')} a month. Steady as a clock.`);
    }
    // 3. taste: the last three months against the nine before
    const recentM = [month, prev[0], prev[1]];
    const earlier = all.filter((f) => !recentM.includes(f.d.slice(0, 7)) && f.d < month + '-32');
    const recent = all.filter((f) => recentM.includes(f.d.slice(0, 7)));
    const top = (xs) => { const c = {}; for (const f of xs) { const g = genreOf(f.b); if (g) c[g] = (c[g] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1])[0]; };
    const tr = top(recent), te = top(earlier);
    if (tr && te && tr[0] !== te[0] && tr[1] >= 2) body.push(`Your taste is drifting. Lately you have reached for ${tr[0].toLowerCase()} more than anything, where before it was ${te[0].toLowerCase()}.`);
    else if (tr && tr[1] >= 2) body.push(`${tr[0]} is still where your heart is: ${plural(tr[1], 'book')} of it in the last three months.`);
    // 4. the goal
    const goal = api.goal(Y);
    if (goal && goal.target) {
      const done = goal.done, left = goal.target - done, monthsLeft = 12 - M;
      if (left <= 0) body.push(`Your ${Y} goal of ${goal.target} books is met. Every book from here is for the joy of it.`);
      else if (monthsLeft <= 0) body.push(`You finished ${Y} with ${done} of your ${goal.target} books. A good year, whatever the number says.`);
      else {
        const expected = goal.target * (M / 12);
        const per = Math.ceil((left / monthsLeft) * 10) / 10;
        body.push(done >= expected ? `For your ${Y} goal you have ${done} of ${goal.target}: on track, with room to spare.`
          : `For your ${Y} goal you have ${done} of ${goal.target}. About ${String(per).replace(/\.0$/, '')} a month from here will see it done.`);
      }
    }
    const L = { key: 'alm-' + month, kind: 'almanac', title: `The Almanac for ${name}`, body, sign: 'Yours by the fire,' };
    // the first Almanac of a season brings its story (written for the month the letter arrives in)
    const arrive = new Date(Y, M, 1), am = arrive.getMonth() + 1;
    const season = { 3: 'spring', 6: 'summer', 9: 'autumn', 12: 'winter' }[am];
    if (season) { const S = STORIES[season]; L.body.push(`A story for the ${season}: “${S.title}”`, ...S.text); }
    return L;
  }

  // on each opening: a Patron gets last month's Almanac if it hasn't come yet
  function check() {
    if (!api.patron()) return false;
    const d = new Date(), last = ym(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    return api.post(letterFor(last));
  }

  // ---------- the season's stories (written for Tomestead) ----------
  const STORIES = {
    winter: { title: 'The Lamplighter’s Last Book', text: [
      'In the village of Harrowmere there was one lamplighter, and he was old, and every winter evening he walked the long street with his pole and his little flame and lit the lamps one by one.',
      'He carried a book in his coat pocket. Between lamps he read a page by the glow of the one he had just lit, then walked on to the next, and lit it, and read another page. In this way the length of the street was exactly one chapter long, and the old man had read a great many books in pieces of forty lamps each.',
      'One December the snow came early and hard. The children watched him from their windows: the flame bobbing up the street, the pause under each lamp, the coat white with snow. On the last lamp he stopped longer than usual. He was at the end of a book, and there were still pages left.',
      'The baker’s daughter, who was nine and not afraid of anything, put on her boots and went out with a candle. “You can finish it at ours,” she said. “There’s a fire.”',
      'So he did. He sat by the bakery fire with the snow melting off his shoulders and read the last eleven pages while the bread came out of the oven, and when he closed the book he said it had a very good ending, and he would not tell anyone what it was.',
      'The next evening the baker’s daughter walked the street beside him with her own book. Under each lamp they both read a page. By the end of the winter half the village came out at dusk, and the street of Harrowmere was the best-lit, slowest, quietest street in the county, and nobody minded in the least.',
    ] },
    spring: { title: 'The Book That Flowered', text: [
      'Mrs. Abernathy pressed flowers in books. Everyone in the family knew it, and nobody minded, because it meant that every book in her house opened with a small surprise: a violet in a cookbook, a sprig of lavender in a novel about the sea.',
      'When she moved into the little flat above the post office, she gave her books away to the grandchildren, a few each, wrapped in brown paper. The youngest, Tom, got a battered copy of a book about gardens. He was seven and did not much like gardens, so he put it on a shelf and forgot about it.',
      'He found it again the spring he turned twelve, looking for something, anything, to read on a wet Saturday. On page forty there was a pressed primrose, still faintly yellow. On page ninety, a forget-me-not. Beside it, in pencil, in his grandmother’s small hand: “The year your mother was born.”',
      'He read the whole book that afternoon, flower by flower. There was a daisy from her own wedding day, a snowdrop from the winter she was ill and got better, a clover with four leaves and no explanation at all. It was not a book about gardens. It was a book about her, hidden in a book about gardens.',
      'That evening he walked to the post office and up the stairs and knocked. She opened the door and saw what he was holding, and laughed, and put the kettle on.',
      '“The clover,” he said. “What was the clover?”',
      '“Ah,” said Mrs. Abernathy. “Now that is a much longer story. Sit down.”',
    ] },
    summer: { title: 'Reading on the Roof', text: [
      'The summer the twins were eleven, the house got too hot to read in. The fans pushed warm air from one side of the room to the other, and the pages of their library books stuck to their fingers.',
      'So they climbed out of the attic window onto the flat bit of the roof, where the chimney made a strip of shade until about four o’clock, and they read there. They took cushions, a jug of lemonade, and a rule: no talking until the end of a chapter.',
      'Their mother found them on the third day and nearly had a fit, and then she looked at the view, the whole town spread out below and the river glittering at the end of it, and went back down for a cushion of her own.',
      'By August the roof had a small library: a crate of books under a tarpaulin, a lantern for the long evenings, a notebook where they wrote down the best line from each book they finished. The neighbour’s cat started coming over the gutter at six for the readings aloud.',
      'They grew up, as twins do, and went to different cities. But every summer since, on the first truly hot day, each of them climbs somewhere high, a fire escape, a hill, a balcony, with a book and something cold to drink, and sends the other one a single line from whatever they are reading. Neither has ever missed a year.',
    ] },
    autumn: { title: 'The Library at the End of the Line', text: [
      'The last stop on the number nine bus was a turning circle in the woods, and beside it, for reasons nobody remembered, a library. It was one room with a stove, a long table, and books to the ceiling.',
      'The bus waited there for twenty minutes before it turned back. Most passengers never got that far. But in October, when the woods went copper and gold, a few people always rode to the end of the line on purpose.',
      'There was the night-shift nurse who read poetry with her coat still on. There was a boy studying for something enormous who fell asleep on the long table every Tuesday. There was an old man who read only atlases, and an even older woman who was, very slowly, reading every book on the bottom shelf from left to right.',
      'The librarian never asked for cards. She kept the stove going and a kettle on it and stamped nothing. When the bus driver honked, people put their books back exactly where they had found them, bookmarks in, and went out into the leaves.',
      'One year the council came to close it. They arrived in a car, measured the room, and asked the librarian how many members it had. She thought about it, and then she took down the bottom shelf’s last book, where the old woman’s bookmark was, and handed it to the man from the council.',
      '“Read a page,” she said. “The bus goes in twenty minutes.”',
      'He missed the bus. The library is still there.',
    ] },
  };

  return { check, letterFor, STORIES };
};
