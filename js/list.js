// ============================================================
// list.js: the results list and the place detail card in the sheet
// ============================================================
import { $, esc, safeUrl, formatDistance } from './utils.js';
import { PRICE, OPENTABLE_AFFILIATE_URL } from './config.js';
import { icon, stars } from './icons.js';
import { state } from './state.js';

function openLabel(open) {
  if (open === true) return '<span class="open">Open</span>';
  if (open === false) return '<span class="shut">Closed</span>';
  return '';
}
const ratingLabel = p => p.rating ? `<span class="rating">${stars(p.rating, 13)}<span class="count">(${p.count})</span></span>` : '';

// The square picture beside each result: the category icon, with the place's website icon on
// top when it has one (for chains this is usually their logo). The image stays invisible until
// it has loaded, and removes itself if it fails, so the category icon shows instead.
function logo(p) {
  let host = '';
  const web = safeUrl(p.web);
  try { host = web ? new URL(web).hostname.replace(/^www\./, '') : ''; } catch (e) {}
  const img = host ? `<img src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico" alt="" loading="lazy">` : '';
  return `<span class="logo">${icon(p.icon || 'utensils', 22)}${img}</span>`;
}

// Hooks up the logo images (done here rather than inside the HTML so the page's security
// policy can forbid inline code)
function wireLogos(root) {
  root.querySelectorAll('.logo img').forEach(img => {
    const done = () => { if (img.naturalWidth < 16) img.remove(); else img.classList.add('ok'); };
    img.addEventListener('error', () => img.remove());
    img.addEventListener('load', done);
    if (img.complete && img.naturalWidth) done();              // already loaded from the cache
  });
}

// The results list; onPick(index) runs when a row is tapped, onHover(index) when the mouse
// moves over a row (-1 when it leaves the list)
// Rows are drawn 150 at a time, with a "Show more" button, because drawing 2,000 rows at once
// froze the page for several seconds in busy areas.
const PAGE = 150;
function row(p, i) {
  const meta = [esc(p.kind), PRICE[p.price] || '', openLabel(p.open)].filter(Boolean).join('<span>·</span>');
  return `<li data-i="${i}">
      ${logo(p)}
      <span class="row-main">
        <span class="name">${esc(p.name)}</span>
        ${ratingLabel(p)}
        <span class="meta">${meta}</span>
      </span>
      <span class="walk">${p.estimated ? '~' : ''}${Math.max(1, Math.round(p.mins))}<small>min</small></span>
    </li>`;
}

export function renderList(list, onPick, onHover) {
  let shown = 0;
  $('list').innerHTML = '';
  const more = () => {
    $('list').querySelector('.more')?.remove();
    const next = list.slice(shown, shown + PAGE);
    $('list').insertAdjacentHTML('beforeend', next.map((p, k) => row(p, shown + k)).join(''));
    shown += next.length;
    if (shown < list.length) $('list').insertAdjacentHTML('beforeend',
      `<li class="more"><button type="button" class="link-btn">Show ${Math.min(PAGE, list.length - shown)} more of ${list.length - shown}</button></li>`);
    wireLogos($('list'));
  };
  more();
  $('list').onmouseover = e => {
    const li = e.target.closest('li[data-i]');
    onHover(li ? +li.dataset.i : -1);
  };
  $('list').onmouseleave = () => onHover(-1);
  $('list').onclick = e => {
    if (e.target.closest('.more')) return more();
    const li = e.target.closest('li[data-i]');
    if (li) onPick(+li.dataset.i);
  };
}

// The detail card. p = the place, d = Google details (or 'loading' / null), r = walking route summary
export function renderDetail(p, d, r, onBack) {
  const o = state.origin;
  const directions = `https://www.google.com/maps/dir/?api=1&origin=${o.lat},${o.lng}&destination=${p.lat},${p.lng}&travelmode=walking`;
  const full = d && typeof d === 'object' ? d : null;
  const mins = r ? r.mins : Math.max(1, Math.round(p.mins));
  const open = full && full.open !== undefined ? full.open : p.open;   // Google's hours win when we have them
  const web = safeUrl((full && full.web) || p.web);

  let h = `<button type="button" class="back" id="backBtn">${icon('back', 18)} Results</button>`;
  // Swipeable photo strip. Google requires each photographer's credit to be shown with the photos.
  const photos = (full?.photos || []).filter(ph => safeUrl(ph.url));
  if (photos.length) {
    h += `<div class="photos">${photos.map((ph, i) =>
      `<img src="${esc(ph.url)}" alt="" ${i ? 'loading="lazy"' : ''}>`).join('')}</div>`;
    const credits = [...new Map(photos.filter(ph => ph.by).map(ph => [ph.by, ph])).values()].map(ph =>
      safeUrl(ph.byUri) ? `<a href="${esc(ph.byUri)}" target="_blank" rel="noopener noreferrer">${esc(ph.by)}</a>` : esc(ph.by));
    if (credits.length) h += `<div class="credit">${photos.length > 1 ? 'Photos' : 'Photo'}: ${credits.join(', ')}</div>`;
  }
  h += `<h2 class="detail-title">${esc(p.name)}</h2>`;
  h += `<div class="meta">${[esc(p.kind), PRICE[full?.price] || '', openLabel(open)].filter(Boolean).join('<span>·</span>')}</div>`;

  h += '<div class="stats">';
  h += `<span class="stat blue">${icon('walk', 16)} ${mins} min${r ? ' · ' + esc(formatDistance(r.metres)) : ''}</span>`;
  if (full && full.rating) h += `<span class="stat">${stars(full.rating, 16)} <span class="meta">${full.count} reviews</span></span>`;
  h += '</div>';

  if (d === 'loading') h += '<p class="loading">Loading details and walking route…</p>';
  if (full) {
    if (full.summary) h += `<p class="summary">${esc(full.summary)}</p>`;
    h += '<ul class="info">';
    if (full.hours) h += `<li>${icon('clock', 18)}<span>Today: ${esc(full.hours)}</span></li>`;
    if (full.address) h += `<li>${icon('pin', 18)}<span>${esc(full.address)}</span></li>`;
    if (full.phone) h += `<li>${icon('phone', 18)}<span>${esc(full.phone)}</span></li>`;
    h += '</ul>';
    // "Good to know": what they serve and how (from Google), to help decide without leaving the site
    if (full.serves?.length) h += `<div class="good-to-know"><span class="label">Good to know</span><div class="tags">${
      full.serves.map(t => `<span class="tag-pill">${esc(t)}</span>`).join('')}</div></div>`;
  }

  // Buttons
  // - Directions: always
  // - Book a table: when Google says the place takes reservations. Opens its Google Maps page,
  //   whose Reserve button works with every booking system (or OpenTable once you are an affiliate)
  // - Menu: the menu link from OpenStreetMap when someone has mapped it, otherwise the Google Maps
  //   page, which shows the menu and diners' menu photos
  // - Website: when there is one
  const mapsUrl = safeUrl(full?.mapsUrl);
  const menuUrl = safeUrl(p.menu) || mapsUrl;
  const bookUrl = OPENTABLE_AFFILIATE_URL ? safeUrl(OPENTABLE_AFFILIATE_URL.replace('{name}', encodeURIComponent(p.name))) : mapsUrl;
  const button = (cls, track, url, iconName, label, rel = 'noopener noreferrer') =>
    `<a class="action ${cls}" data-track="${track}" href="${esc(url)}" target="_blank" rel="${rel}">${icon(iconName, 18)} ${label}</a>`;
  const buttons = [button('main', 'directions', directions, 'navigate', 'Directions')];
  if (full && full.reservable && bookUrl) buttons.push(button('', 'book', bookUrl, 'clock', 'Book a table', 'noopener sponsored'));
  if (menuUrl) buttons.push(button('', 'menu', menuUrl, 'menu', safeUrl(p.menu) ? 'Menu' : 'Menu &amp; photos'));
  if (web) buttons.push(button('', 'website', web, 'external', 'Website'));
  h += `<div class="actions">${buttons.join('')}</div>`;

  if (!full && d !== 'loading') h += '<p class="loading">No extra details found for this place.</p>';

  $('detailView').innerHTML = h;
  $('backBtn').onclick = onBack;

  // On a computer, Book a table and Menu open Google Maps (or the menu page) in a small window
  // beside the site instead of a new tab, so the site stays where it was. On a phone the normal
  // link is kept, because it opens the Google Maps app, where Reserve and Menu work best.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $('detailView').querySelectorAll('[data-track="book"], [data-track="menu"]').forEach(a => {
      a.addEventListener('click', e => {
        const w = 520, hgt = Math.min(880, screen.availHeight - 40);
        const left = screen.availLeft + screen.availWidth - w - 40, topPx = screen.availTop + 20;
        const win = window.open(a.href, 'walkable-popup', `popup,width=${w},height=${hgt},left=${left},top=${topPx}`);
        if (win) { e.preventDefault(); win.opener = null; win.focus(); }   // blocked? fall back to a tab
      });
    });
  }
}

// Swap between the search/results view and the detail card
export function showDetailView(show) {
  $('detailView').hidden = !show;
  $('browseView').hidden = show;
  $('sheetBody').scrollTop = 0;
}
