// ============================================================
// app.js: starts the app and connects the controls to everything else
// ============================================================
import { state } from './state.js';
import { $, setStatus, metres, inside } from './utils.js';
import { BUILT_IN_KEY, MAP_ID, WALK_SPEED, DEFAULT_CENTER, TYPES, CUISINES, TIME_TICKS } from './config.js';
import { loadGoogle } from './google.js';
import { walkArea, walkTimesTo, walkingRoute } from './walking.js';
import { findPlaces, toItem, geocode, getDetails } from './places.js';
import { drawStart, clearResults, drawArea, drawPlaces, highlight, hoverPlace, drawRoute, clearRoute, moveToMap } from './mapView.js';
import { renderList, renderDetail, showDetailView } from './list.js';
import { icon, fillIcons } from './icons.js';
import { initSheet } from './sheet.js';
import { initTheme, currentTheme } from './theme.js';

// What the controls are currently set to
const choice = { mins: 10, type: 0, cuisine: 'Any', openNow: false, minRating: 0 };
let results = [];        // the places currently shown
let selectId = 0;        // counts taps, so a slow answer for an old tap is ignored

// ---------- Step 1: build the controls ----------
fillIcons();
const sheet = initSheet($('sheet'), $('handle'));

// Light/dark: the switch shows the mode you would switch TO
const toggleTheme = initTheme(() => { paintThemeButton(); if (state.map) buildMap(); });
function paintThemeButton() { $('themeToggle').innerHTML = icon(currentTheme() === 'dark' ? 'sun' : 'moon'); }
paintThemeButton();
$('themeToggle').addEventListener('click', toggleTheme);

// Walking time: slider plus tappable marks
function setMins(v) {
  choice.mins = v;
  $('mins').value = v;
  $('minsOut').textContent = v;
  $('mins').style.setProperty('--pct', ((v - 5) / 25 * 100) + '%');      // fills the track up to the thumb
  document.querySelectorAll('#ticks button').forEach(b => b.classList.toggle('on', +b.dataset.v === v));
}
$('ticks').innerHTML = TIME_TICKS.map(v =>
  `<button type="button" data-v="${v}" style="left:${(v - 5) / 25 * 100}%">${v}</button>`).join('');
$('ticks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMins(+b.dataset.v); });
$('mins').addEventListener('input', () => setMins(+$('mins').value));
setMins(choice.mins);

// A group of buttons where only one can be on at a time (like radio buttons)
function radioGroup(el, items, render, onPick) {
  el.innerHTML = items.map((it, i) => render(it, i)).join('');
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b));
    onPick(+b.dataset.i);
  });
}

radioGroup($('typeChips'), TYPES,
  (t, i) => `<button type="button" class="tile" role="radio" data-i="${i}" aria-checked="${i === 0}">${icon(t.icon, 24)}${t.label}</button>`,
  i => { choice.type = i; });

radioGroup($('cuisineChips'), CUISINES,
  (c, i) => `<button type="button" class="chip" role="radio" data-i="${i}" aria-checked="${i === 0}">${c}</button>`,
  i => { choice.cuisine = CUISINES[i]; });

// Filters: "Open now" switches on and off; the two rating chips act as one choice (tap again to clear)
$('extraChips').innerHTML = `
  <button type="button" class="chip" id="openChip" aria-pressed="false">${icon('clock', 16)} Open now</button>
  <button type="button" class="chip rate" data-r="4" aria-pressed="false">${icon('star', 16)} 4.0+</button>
  <button type="button" class="chip rate" data-r="4.5" aria-pressed="false">${icon('star', 16)} 4.5+</button>`;
$('openChip').addEventListener('click', e => {
  choice.openNow = !choice.openNow;
  e.currentTarget.setAttribute('aria-pressed', choice.openNow);
});
document.querySelectorAll('.chip.rate').forEach(b => b.addEventListener('click', () => {
  const r = +b.dataset.r;
  choice.minRating = choice.minRating === r ? 0 : r;
  document.querySelectorAll('.chip.rate').forEach(x => x.setAttribute('aria-pressed', +x.dataset.r === choice.minRating));
}));

// ---------- Step 2: load Google Maps with the key from config.js ----------
state.key = BUILT_IN_KEY;
if (state.key) start();
else setStatus('No Google Maps API key found. Paste it into BUILT_IN_KEY in js/config.js.', true);

async function start() {
  setStatus('Loading map…');
  try {
    state.google = await loadGoogle(state.key, () =>
      setStatus('Google rejected the key. Check the key, its website restrictions and that billing is on.', true));
  } catch (e) { return setStatus(e.message, true); }
  buildMap();
  setStatus('Search for a start point, use your location or tap the map.');
}

// Creates the map in the current theme. Google only lets you pick light or dark when a map is
// created, so switching theme builds a new map in the same place and moves everything onto it.
function buildMap() {
  const view = state.map ? { center: state.map.getCenter(), zoom: state.map.getZoom() } : { center: DEFAULT_CENTER, zoom: 14 };
  state.map = new state.google.Map($('map'), {
    ...view,
    mapId: MAP_ID,                                  // carries your map style (no shop and park icons)
    colorScheme: currentTheme() === 'dark' ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT,
    disableDefaultUI: true,                         // hide Google's buttons; we have our own
    clickableIcons: false,
    gestureHandling: 'greedy'                       // one finger moves the map on phones
  });
  state.map.addListener('click', e => setOrigin(e.latLng.lat(), e.latLng.lng(), 'Start (picked on map)'));
  moveToMap();
}

// ---------- Step 3: choose a start point ----------
function setOrigin(lat, lng, label) {
  if (!state.map) return;
  state.origin = { lat, lng };
  drawStart(state.origin, label);
  setStatus('Start point set. Choose your filters and tap Find food.');
}

$('searchForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('place').value.trim();
  if (!q || !state.map) return;
  $('place').blur();                                // close the phone keyboard
  setStatus('Looking up ' + q + '…');
  try {
    const hit = await geocode(q);
    if (!hit) return setStatus('Could not find that place. Try a postcode.', true);
    setOrigin(hit.lat, hit.lng, hit.label);
  } catch (err) { setStatus('Lookup failed: ' + err.message, true); }
});

$('here').addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Your browser cannot share location.', true);
  setStatus('Finding you…');
  navigator.geolocation.getCurrentPosition(
    p => { $('place').value = 'Your location'; setOrigin(p.coords.latitude, p.coords.longitude, 'You are here'); },
    () => setStatus('Location was blocked. Search for a place or tap the map instead.', true),
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

$('recenter').addEventListener('click', () => {
  if (state.map && state.origin) { state.map.panTo(state.origin); state.map.setZoom(15); }
});

// ---------- Step 4: the search itself ----------
$('find').addEventListener('click', async () => {
  if (!state.map) return setStatus('The map has not loaded yet.', true);
  if (!state.origin) return setStatus('Set a start point first: search, use your location or tap the map.', true);

  const o = state.origin, mins = choice.mins;
  $('find').disabled = true;
  try {
    // 1. Work out the walkable area
    setStatus('Working out where you can walk…');
    const area = await walkArea(o, mins);

    // 2. Find places across that area (reach = furthest point of the shape from the start)
    const reach = Math.max(...area.polys.flat(2).map(pt => metres(o, pt)));
    const places = await findPlaces(o, reach, TYPES[choice.type].types);

    // 3. Simple records with opening hours checked
    setStatus('Checking opening hours…');
    let list = await Promise.all(places.map(toItem));

    // 4. Cheap filters first, so we only pay for walking times to places that might qualify
    list = list.filter(p => metres(o, p) <= mins * 60 * WALK_SPEED);
    if (choice.cuisine !== 'Any') {
      const c = choice.cuisine.toLowerCase();
      list = list.filter(p => (p.name + ' ' + p.kind).toLowerCase().includes(c));
    }
    if (choice.minRating) list = list.filter(p => (p.rating || 0) >= choice.minRating);
    if (choice.openNow) list = list.filter(p => p.open === true);

    // 5. The real test: can you walk there in time?
    let timesSource;
    try {
      setStatus(`Timing the walk to ${list.length} places…`);
      const t = await walkTimesTo(o, list.map(p => ({ lat: p.lat, lng: p.lng })));
      list.forEach((p, i) => { p.mins = t[i]; });
      list = list.filter(p => p.mins <= mins);
      timesSource = 'Google walking routes';
    } catch (err) {
      console.warn('Walking times failed, using the area shape instead:', err);
      list = list.filter(p => inside(p, area.polys));
      list.forEach(p => { p.mins = metres(o, p) * 1.3 / WALK_SPEED / 60; });
      timesSource = 'estimated';
    }
    list.sort((a, b) => a.mins - b.mins);
    results = list;

    // 6. Show everything
    clearResults();
    drawArea(area);
    drawPlaces(results, select, hover);
    renderList(results, select, hover);
    showDetailView(false);

    setStatus(results.length
      ? `${results.length} ${results.length === 1 ? 'place' : 'places'} within a ${mins} minute walk`
      : `Nothing matched within ${mins} minutes. Try a longer walk or fewer filters.`);
    $('usage').textContent = `Area: ${area.source} · Times: ${timesSource} · This session: ${state.placeSearches} place searches, ${state.routeLookups} walking time lookups`;
    $('status').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    $('find').disabled = false;
  }
});

// ---------- Step 5: hovering and tapping a place ----------
// Hovering a result (or its pin) lifts the pin into a location marker and shows its name.
// The matching row is tinted too, so you can see which pin belongs to which result.
function hover(i) {
  hoverPlace(i);
  document.querySelectorAll('#list li').forEach(li => li.classList.toggle('hovered', +li.dataset.i === i));
}

async function select(i) {
  const p = results[i], id = ++selectId;
  highlight(i);
  clearRoute();
  renderDetail(p, 'loading', null, back);
  showDetailView(true);
  sheet.peek();                                     // leave room to see the route on the map

  // Fetch details and the walking route at the same time
  const [d, r] = await Promise.all([
    getDetails(p),
    walkingRoute(state.origin, { lat: p.lat, lng: p.lng }).catch(e => { console.warn('Route failed:', e); return null; })
  ]);
  if (id !== selectId) return;                      // a newer tap has happened: ignore this one
  if (r) drawRoute(r);
  renderDetail(p, d, r, back);
}

function back() {
  selectId++;
  highlight(-1);
  clearRoute();
  showDetailView(false);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('detailView').hidden) back(); });
