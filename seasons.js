/* Tomestead · seasons
   The room dresses for the time of year on its own (Customize → Light → Seasons can turn it off).
   For now only winter is on: snow on the pines and the window, frost on the glass, and from December 1
   to January 6 a decorated tree, garland and stockings on the mantel. (Spring, summer and autumn are
   drawn too, in room/src/keeps.js, but stay off until they're ready: see ON below.)
   Shared by the app and the reading room (window.TomesteadSeasons). */
(function () {
  'use strict';
  const NAMES = { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' };
  const BLURB = {
    winter: 'Snow on the pines and a frosted window, and a plaid throw on the ottoman.',
    holiday: 'A tree trimmed with glass baubles and fairy lights, garland and stockings on the mantel, snow outside, and a glass ornament keepsake for every book you finish in December.',
    spring: 'Blossom in a jug, petals on the breeze outside the window, the wood turning green again.',
    summer: 'Long golden light, a glass of lemonade by the chair, fireflies over the ferns at night.',
    autumn: 'Falling leaves in the wood, pumpkins on the hearth, a wool throw for the chair.',
    halloween: 'Carved pumpkins glowing on the hearth and a raven keeping watch, for the week before Halloween.',
  };
  // the season on a date (northern hemisphere): winter Dec–Feb, spring Mar–May, summer Jun–Aug,
  // autumn Sep–Nov; the holiday dressing Dec 1 – Jan 6, Halloween Oct 24–31
  function at(d = new Date()) {
    const m = d.getMonth(), day = d.getDate();
    const season = m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
    const holiday = (m === 11 || (m === 0 && day <= 6)) ? 'holiday' : (m === 9 && day >= 24) ? 'halloween' : null;
    return { season, holiday };
  }
  // the seasons switched on so far
  const ON = { winter: true };
  // what the room shows, given Customize's setting: 'auto' (default) or 'off'
  function now(theme, d) {
    const mode = theme && theme.seasons ? theme.seasons : 'auto';
    if (mode === 'off') return { season: null, holiday: null };
    const a = at(d);
    return ON[a.season] ? a : { season: null, holiday: null };
  }
  window.TomesteadSeasons = { NAMES, BLURB, ON, at, now };
})();
