// ============================================================
// list.js: the results list and the place detail card in the sheet
// ============================================================
import { $, esc, formatDistance } from './utils.js';
import { PRICE } from './config.js';
import { icon, stars } from './icons.js';
import { state } from './state.js';

function openLabel(p) {
  if (p.open === true) return '<span class="open">Open</span>';
  if (p.open === false) return '<span class="shut">Closed</span>';
  return '';
}
const ratingLabel = p => p.rating ? `<span class="rating">${stars(p.rating, 13)}<span class="count">(${p.count})</span></span>` : '';

// The square picture beside each result. We try the place's website icon (for chains this is
// usually their logo). Underneath sits the category icon, so if the website has no icon, or the
// place has no website, the image removes itself and the category icon shows instead. The image stays invisible until it
// has fully loaded, so a slow website never leaves an empty square.
function logo(p) {
  let host = '';
  try { host = p.web ? new URL(p.web).hostname.replace(/^www\./, '') : ''; } catch (e) {}
  const img = host
    ? `<img src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico" alt="" loading="lazy"
         onerror="this.remove()" onload="if (this.naturalWidth < 16) this.remove(); else this.classList.add('ok')">`
    : '';
  return `<span class="logo">${icon(p.icon || 'utensils', 22)}${img}</span>`;
}

// The results list; onPick(index) runs when a row is tapped, onHover(index) when the mouse
// moves over a row (-1 when it leaves the list)
export function renderList(list, onPick, onHover) {
  $('list').innerHTML = list.map((p, i) => {
    const meta = [esc(p.kind), PRICE[p.price] || '', openLabel(p)].filter(Boolean).join('<span>·</span>');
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

// The detail card. p = basic info, d = extra details (or 'loading'), r = walking route summary
export function renderDetail(p, d, r, onBack) {
  const o = state.origin;
  const gmaps = `https://www.google.com/maps/dir/?api=1&origin=${o.lat},${o.lng}&destination=${p.lat},${p.lng}&destination_place_id=${encodeURIComponent(p.id)}&travelmode=walking`;
  const full = d && typeof d === 'object' ? d : null;
  const mins = r ? r.mins : Math.max(1, Math.round(p.mins));

  let h = `<button type="button" class="back" id="backBtn">${icon('back', 18)} Results</button>`;
  if (full && full.photo) {
    h += `<img class="photo" src="${esc(full.photo)}" alt="">`;
    // Google requires the photographer's credit to be shown with the photo
    if (full.photoBy) h += `<div class="credit">Photo: ${full.photoByUri
      ? `<a href="${esc(full.photoByUri)}" target="_blank" rel="noopener">${esc(full.photoBy)}</a>` : esc(full.photoBy)}</div>`;
  }
  h += `<h2 class="detail-title">${esc(p.name)}</h2>`;
  h += `<div class="meta">${[esc(p.kind), PRICE[p.price] || '', openLabel(p)].filter(Boolean).join('<span>·</span>')}</div>`;

  h += '<div class="stats">';
  h += `<span class="stat blue">${icon('walk', 16)} ${mins} min${r ? ' · ' + esc(formatDistance(r.metres)) : ''}</span>`;
  if (p.rating) h += `<span class="stat">${stars(p.rating, 16)} <span class="meta">${p.count} reviews</span></span>`;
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

  h += '<div class="actions">';
  h += `<a class="action main" href="${esc(gmaps)}" target="_blank" rel="noopener">${icon('navigate', 18)} Directions</a>`;
  h += p.web
    ? `<a class="action" href="${esc(p.web)}" target="_blank" rel="noopener">${icon('external', 18)} Website</a>`
    : '<span></span>';
  h += '</div>';

  $('detailView').innerHTML = h;
  $('backBtn').onclick = onBack;
}

// Swap between the search/results view and the detail card
export function showDetailView(show) {
  $('detailView').hidden = !show;
  $('browseView').hidden = show;
  $('sheetBody').scrollTop = 0;
}
