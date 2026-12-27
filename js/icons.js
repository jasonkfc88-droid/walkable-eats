// ============================================================
// icons.js: simple line icons drawn as SVG
// ============================================================
// Each icon is just the inside of a 24×24 SVG. icon() wraps it so it picks up
// the text colour around it (stroke="currentColor"), which is how chips change
// colour when selected.

const PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  moon: '<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.5 6.5 0 0 0 10 10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  utensils: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3"/><path d="M17 21V3c-2 1-3.5 3.5-3.5 7.5H17"/>',
  cup: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/>',
  burger: '<path d="M4 10.5C4 7 7.6 4.5 12 4.5s8 2.5 8 6z"/><path d="M3 14.5h18"/><path d="M5 18h14a2 2 0 0 1-2 2.5H7A2 2 0 0 1 5 18z"/>',
  beer: '<path d="M6 8h10v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M16 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2"/><path d="M6 8a3 3 0 0 1 5-2.2A3 3 0 0 1 16 8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  walk: '<circle cx="13" cy="4.5" r="2"/><path d="M10 21l2.5-6 2.5 2.5V21"/><path d="M12.5 15l-1-5.5 3.5 2 2.5 1"/><path d="M11.5 9.5L8.5 11.5 7.5 14.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  navigate: '<path d="M3 11l18-8-8 18-2-8z"/>',
  pizza: '<path d="M12 3c3.6 0 6.8 1.4 9 3.6L12 21 3 6.6C5.2 4.4 8.4 3 12 3z"/><path d="M4.6 9.2c2-1.4 4.6-2.2 7.4-2.2s5.4.8 7.4 2.2"/><circle cx="10" cy="11.5" r="1"/><circle cx="14" cy="14" r="1"/>',
  menu: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"/>'
};

export function icon(name, size = 20) {
  return `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

// Fills every element written as <span data-icon="name"> in the page with its icon
export function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
}

// Five stars, filled in to match the rating (4.6 → four full stars and most of the fifth).
// Two rows of stars sit on top of each other: grey ones underneath, and blue ones on top
// that are cut off at the right width.
const STAR = '<path d="M12 2.8l2.8 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2-4.6-4.4 6.3-.9z"/>';
export function stars(rating, size = 14) {
  const row = Array.from({ length: 5 }, () =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">${STAR}</g></svg>`).join('');
  const pct = Math.max(0, Math.min(100, rating / 5 * 100));
  return `<span class="stars" role="img" aria-label="Rated ${rating.toFixed(1)} out of 5">`
    + `<span class="stars-row empty">${row}</span>`
    + `<span class="stars-row full" style="width:${pct}%">${row}</span></span>`;
}
