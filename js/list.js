// ============================================================
// list.js: the results list in the sidebar
// ============================================================
import { $, esc } from './utils.js';
import { PRICE } from './config.js';

// Shows the list; onPick(index) runs when a row is clicked
export function renderList(list, onPick) {
  $('list').innerHTML = list.map((p, i) => {
    const extras = [
      esc(p.kind),
      p.rating ? `★ ${p.rating.toFixed(1)}` : '',
      PRICE[p.price] || '',
      p.open === true ? '<span class="open">Open</span>' : p.open === false ? '<span class="shut">Closed</span>' : ''
    ].filter(Boolean).join(' · ');
    return `<li data-i="${i}">
      <span class="time">${Math.max(1, Math.round(p.mins))} min</span>
      <span><span class="name">${esc(p.name)}</span><br><span class="meta">${extras}</span></span>
    </li>`;
  }).join('');

  $('list').onclick = e => {
    const li = e.target.closest('li');
    if (li) onPick(+li.dataset.i);
  };
}
