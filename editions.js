/* Tomestead · special editions
   A book can be a special edition on your shelf: sprayed page edges (a colour, with a stencilled
   pattern if you like), foil on the spine and a ribbon bookmark hanging from the foot.
   b.edition: undefined → automatic (five-star books get one), null → a plain copy (you took it off),
   an object → your own choices. Shared by the app and the reading room (window.TomesteadEditions). */
(function () {
  'use strict';
  const EDGES = {
    gold: { name: 'Gilded', c: '#d9b25c', c2: '#9c7429', metal: true },
    claret: { name: 'Claret', c: '#7b1e2b', c2: '#4a0f19' },
    midnight: { name: 'Midnight', c: '#1f2a52', c2: '#0e1430' },
    forest: { name: 'Forest', c: '#2f5a3a', c2: '#17311f' },
    rose: { name: 'Rose', c: '#d98c9a', c2: '#a8576a' },
    lavender: { name: 'Lavender', c: '#9c8cc9', c2: '#6a5a9c' },
    teal: { name: 'Teal', c: '#2f7c80', c2: '#174a4e' },
    black: { name: 'Black', c: '#1b1a1d', c2: '#000000' },
    ember: { name: 'Ember', c: '#d9682b', c2: '#8f2f14' },
  };
  const STENCILS = { none: 'Plain', stars: 'Stars', moons: 'Moon phases', roses: 'Roses', vines: 'Vines', daggers: 'Daggers', waves: 'Waves' };
  const FOILS = { gold: { name: 'Gold foil', c: '#e8c46a' }, silver: { name: 'Silver foil', c: '#d8dde4' }, rosegold: { name: 'Rose gold', c: '#e6a58c' }, copper: { name: 'Copper', c: '#c7783f' } };
  const RIBBONS = { none: { name: 'No ribbon' }, red: { name: 'Red', c: '#9e1b24' }, gold: { name: 'Gold', c: '#c99a3c' }, green: { name: 'Green', c: '#2e5a37' }, navy: { name: 'Navy', c: '#1d2a55' }, black: { name: 'Black', c: '#151417' }, pink: { name: 'Pink', c: '#d77f98' } };

  // the edition a five-star book gets by itself: edges that suit its cloth, gold foil, a red ribbon
  const AUTO = { edge: 'gold', stencil: 'stars', foil: 'gold', ribbon: 'red' };
  function clean(e) {
    if (!e || typeof e !== 'object') return null;
    return {
      edge: EDGES[e.edge] ? e.edge : null,
      stencil: STENCILS[e.stencil] ? e.stencil : 'none',
      foil: FOILS[e.foil] ? e.foil : null,
      ribbon: RIBBONS[e.ribbon] && e.ribbon !== 'none' ? e.ribbon : null,
    };
  }
  // what a book looks like: null for a plain copy
  function of(b) {
    if (!b) return null;
    if (b.edition === null) return null;
    if (b.edition && typeof b.edition === 'object') { const c = clean(b.edition); return c && (c.edge || c.foil || c.ribbon) ? c : null; }
    return Number(b.rating) >= 5 && (b.status || 'read') === 'read' ? { ...AUTO } : null;
  }
  const auto = (b) => b && b.edition === undefined && !!of(b);
  window.TomesteadEditions = { EDGES, STENCILS, FOILS, RIBBONS, AUTO, clean, of, auto };
})();
