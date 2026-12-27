// ============================================================
// list.js: the results list and the place detail card in the sheet
// ============================================================
import { $, esc, safeUrl, formatDistance } from './utils.js';
import { PRICE, BOOKING_URL } from './config.js';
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
export function renderList(list, onPick, onHover) {
  $('list').innerHTML = list.map((p, i) => {
    const meta = [esc(p.kind), PRICE[p.price] || '', openLabel(p.open)].filter(Boolean).join('<span>·</span>');
    return `<li data-i="${i}">
      ${logo(p)}
      <span class="row-main">
        <span class="name">${esc(p.name)}</span>
        ${ratingLabel(p)}
        <span class="meta">${meta}</span>
      </span>
      <span class="walk">${Math.max(1, Math.round(p.mins))}<small>min</small></span>
    </li>`;
  }).join('');
  wireLogos($('list'));
  $('list').onmouseover = e => {
    const li = e.target.closest('li');
    onHover(li ? +li.dataset.i : -1);
  };
  $('list').onmouseleave = () => onHover(-1);
  $('list').onclick = e => {
    const li = e.target.closest('li');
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
  if (full && safeUrl(full.photo)) {
    h += `<img class="photo" src="${esc(full.photo)}" alt="">`;
    // Google requires the photographer's credit to be shown with the photo
    if (full.photoBy) h += `<div class="credit">Photo: ${safeUrl(full.photoByUri)
      ? `<a href="${esc(full.photoByUri)}" target="_blank" rel="noopener noreferrer">${esc(full.photoBy)}</a>` : esc(full.photoBy)}</div>`;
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
  }

  // Buttons: directions always; "Book a table" when Google says the place takes reservations;
  // the website when there is one
  const buttons = [`<a class="action main" data-track="directions" href="${esc(directions)}" target="_blank" rel="noopener noreferrer">${icon('navigate', 18)} Directions</a>`];
  if (full && full.reservable) {
    const book = BOOKING_URL.replace('{name}', encodeURIComponent(p.name)).replace('{lat}', p.lat).replace('{lng}', p.lng);
    buttons.push(`<a class="action" data-track="book" href="${esc(book)}" target="_blank" rel="noopener sponsored">${icon('clock', 18)} Book a table</a>`);
  }
  if (web) buttons.push(`<a class="action" data-track="website" href="${esc(web)}" target="_blank" rel="noopener noreferrer">${icon('external', 18)} Website</a>`);
  h += `<div class="actions">${buttons.join('')}</div>`;

  if (!full && d !== 'loading') h += '<p class="loading">No extra details found for this place.</p>';

  $('detailView').innerHTML = h;
  $('backBtn').onclick = onBack;
}

// Swap between the search/results view and the detail card
export function showDetailView(show) {
  $('detailView').hidden = !show;
  $('browseView').hidden = show;
  $('sheetBody').scrollTop = 0;
}
