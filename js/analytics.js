// ============================================================
// analytics.js: visitor numbers with GoatCounter (free, no cookies, no personal data)
// ============================================================
// Counts page views, plus a few events so you can see if people actually use the app:
// "search" (Find food), "place" (tapped a result), and taps on Directions, Book and Website.
// Switched off until you put your GoatCounter code in config.js.
import { GOATCOUNTER_CODE } from './config.js';

export function initAnalytics() {
  if (!GOATCOUNTER_CODE) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = `https://${GOATCOUNTER_CODE}.goatcounter.com/count`;
  document.head.appendChild(s);

  // Any link or button with data-track="name" is counted when tapped
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-track]');
    if (el) track(el.dataset.track);
  });
}

export function track(name) {
  if (window.goatcounter && window.goatcounter.count) {
    window.goatcounter.count({ path: name, title: name, event: true });
  }
}
