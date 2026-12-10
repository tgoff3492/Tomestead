/* Tomestead · seasons
   The room dresses for the time of year on its own (Customize → Light → Seasons can turn it off).
   For now only winter is on (from November 29 to the end of February): snow on the pines and the window,
   frost on the glass. Christmas runs December 1–26 (a decorated tree, garland and stockings on the mantel);
   New Year's takes over on December 27 and runs to January 6 (gold and silver on the mantel, champagne
   on the hearth, confetti, fireworks outside after dark). (Spring, summer and autumn are drawn too, in
   room/src/keeps.js, but stay off until they're ready: see ON below.)
   Shared by the app and the reading room (window.TomesteadSeasons). */
(function () {
  'use strict';
  const NAMES = { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' };
  const BLURB = {
    winter: 'Snow on the pines and a frosted window, and a plaid throw on the ottoman.',
    holiday: 'A tree trimmed with glass baubles and fairy lights, garland and stockings on the mantel, snow outside, and a glass ornament keepsake for every book you finish in December.',
    newyear: 'Gold and silver on the mantel, champagne on the hearth, confetti on the rug, and fireworks over the wood after dark.',
    spring: 'Blossom in a jug, petals on the breeze outside the window, the wood turning green again.',
    summer: 'Long golden light, a glass of lemonade by the chair, fireflies over the ferns at night.',
    autumn: 'Falling leaves in the wood, pumpkins on the hearth, a wool throw for the chair.',
    halloween: 'Carved pumpkins glowing on the hearth and a raven keeping watch, for the week before Halloween.',
  };
  // the season on a date (northern hemisphere): winter Nov 29 – Feb, spring Mar–May, summer Jun–Aug,
  // autumn Sep – Nov 28; Christmas Dec 1–26, New Year's Dec 27 – Jan 6, Halloween Oct 24–31.
  // year: the New Year being welcomed (2027 for Dec 27, 2026 – Jan 6, 2027)
  function at(d = new Date()) {
    const m = d.getMonth(), day = d.getDate();
    const season = m === 11 || m <= 1 || (m === 10 && day >= 29) ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
    const holiday = m === 11 && day <= 26 ? 'holiday' : (m === 11 || (m === 0 && day <= 6)) ? 'newyear' : (m === 9 && day >= 24) ? 'halloween' : null;
    const year = m === 11 ? d.getFullYear() + 1 : d.getFullYear();
    return { season, holiday, year };
  }
  // the seasons switched on so far
  const ON = { winter: true };
  // what the room shows, given Customize's setting: 'auto' (default) or 'off'
  function now(theme, d) {
    const mode = theme && theme.seasons ? theme.seasons : 'auto';
    if (mode === 'off') return { season: null, holiday: null, year: null };
    let a = at(d);
    // Patrons get each season and holiday a week before everyone else (early access): what arrives in
    // seven days arrives now (a holiday already under way isn't cut short)
    if (window.TomesteadPatron && window.TomesteadPatron.is()) {
      const b = at(new Date((d || new Date()).getTime() + 7 * 86400000));
      if (ON[b.season] && ((!a.holiday && b.holiday) || (b.season !== a.season && !a.holiday))) a = { ...b, early: true };
    }
    return ON[a.season] ? a : { season: null, holiday: null, year: null };
  }
  window.TomesteadSeasons = { NAMES, BLURB, ON, at, now };
})();
