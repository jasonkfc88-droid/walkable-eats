// ============================================================
// history.js: remembers recent searches on this device only
// ============================================================
// Searches are saved in the browser's own storage (localStorage). Nothing is sent anywhere,
// and the person can clear the list at any time with the Clear button.
import { esc } from './utils.js';
import { icon } from './icons.js';

const KEY = 'walkable.history';
const MAX = 8;                 // how many searches to keep

// Reads the saved list. If storage is blocked or the data is damaged, it starts empty.
export function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}

function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* private mode: just skip */ }
}

// Two searches count as the same if the start point and every filter match
const same = (a, b) => a.label === b.label && a.here === b.here &&
  a.mins === b.mins && a.type === b.type && a.cuisine === b.cuisine && a.openNow === b.openNow;

// Adds a search to the top of the list. A repeat moves to the top instead of appearing twice.
export function addToHistory(entry) {
  const list = loadHistory().filter(e => !same(e, entry));
  list.unshift({ ...entry, at: Date.now() });
  save(list.slice(0, MAX));
}

export function clearHistory() {
  try { localStorage.removeItem(KEY); } catch (e) {}
}

// "just now", "5 min ago", "yesterday", "3 days ago"
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

// Draws the "Recent searches" section. typeLabel turns a type number into its name (Dine, Café…).
// onPick(i) runs a saved search again; onClear empties the list.
export function renderHistory(el, typeLabel, onPick, onClear) {
  const list = loadHistory();
  el.hidden = list.length === 0;
  if (!list.length) { el.innerHTML = ''; return; }

  el.innerHTML = `
    <div class="recent-head">
      <span class="label">${icon('clock', 16)} Recent searches</span>
      <button type="button" class="link-btn" data-clear>Clear</button>
    </div>
    <ul class="recent-list">
      ${list.map((e, i) => {
        const bits = [`${e.mins} min`, typeLabel(e.type)];
        if (e.cuisine && e.cuisine !== 'Any') bits.push(e.cuisine);
        if (e.openNow) bits.push('Open now');
        return `<li><button type="button" data-i="${i}">
          <span class="recent-icon">${icon(e.here ? 'locate' : 'pin', 18)}</span>
          <span class="recent-text">
            <span class="recent-place">${esc(e.label)}</span>
            <span class="recent-meta">${esc(bits.join(' · '))} · ${esc(ago(e.at))}</span>
          </span>
        </button></li>`;
      }).join('')}
    </ul>`;

  el.querySelector('[data-clear]').addEventListener('click', onClear);
  el.querySelectorAll('li button').forEach(b =>
    b.addEventListener('click', () => onPick(list[+b.dataset.i])));
}
