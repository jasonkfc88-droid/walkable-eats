// ============================================================
// app.js: starts the app and connects the buttons to everything else
// ============================================================
import { state } from './state.js';
import { $, setStatus, metres, inside } from './utils.js';
import { BUILT_IN_KEY, MAP_ID, WALK_SPEED, DEFAULT_CENTER } from './config.js';
import { loadGoogle } from './google.js';
import { walkArea, walkTimesTo } from './walking.js';
import { findPlaces, toItem, geocode } from './places.js';
import { drawStart, clearResults, drawArea, drawPlaces, select } from './mapView.js';
import { renderList } from './list.js';

// ---------- Step 1: load Google Maps with the key from config.js ----------
state.key = BUILT_IN_KEY;

if (state.key) {
  start();
} else {
  setStatus('No Google Maps API key found. Paste it into BUILT_IN_KEY in js/config.js.', true);
}

async function start() {
  setStatus('Loading Google Maps…');
  try {
    state.google = await loadGoogle(state.key, () =>
      setStatus('Google rejected the key. Check the key, its website restrictions and that billing is on.', true));
  } catch (e) { return setStatus(e.message, true); }

  state.map = new state.google.Map($('map'), {
    center: DEFAULT_CENTER, zoom: 14,
    mapId: MAP_ID,                  // your Map ID carries your map style (set in config.js)
    clickableIcons: false, streetViewControl: false, mapTypeControl: false
  });
  state.info = new state.google.InfoWindow();
  state.map.addListener('click', e => setOrigin(e.latLng.lat(), e.latLng.lng(), 'Start (picked on map)'));
  setStatus('Set a start point to begin.');
}

// ---------- Step 2: choose a start point ----------
function setOrigin(lat, lng, label) {
  if (!state.map) return;
  state.origin = { lat, lng };
  drawStart(state.origin, label);
  setStatus('Start point set. Choose a walking time and press Find food.');
}

$('go').addEventListener('click', async () => {
  const q = $('place').value.trim();
  if (!q || !state.map) return;
  setStatus('Looking up ' + q + '…');
  try {
    const hit = await geocode(q);
    if (!hit) return setStatus('Could not find that place. Try a postcode.', true);
    setOrigin(hit.lat, hit.lng, hit.label);
  } catch (e) { setStatus('Lookup failed: ' + e.message, true); }
});
$('place').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('go').click(); } });

$('here').addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Your browser cannot share location.', true);
  setStatus('Finding you…');
  navigator.geolocation.getCurrentPosition(
    p => setOrigin(p.coords.latitude, p.coords.longitude, 'You are here'),
    () => setStatus('Location was blocked. Type a postcode or tap the map instead.', true)
  );
});

$('mins').addEventListener('input', () => { $('minsOut').textContent = $('mins').value; });

// ---------- Step 3: the search itself ----------
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!state.map) return setStatus('Google Maps has not loaded yet.', true);
  if (!state.origin) return setStatus('Set a start point first: type a place, use your location or tap the map.', true);

  const o = state.origin;
  const mins = +$('mins').value;
  const filter = $('filter').value.trim().toLowerCase();
  const minRating = +$('minRating').value;
  const openOnly = $('openNow').checked;

  $('find').disabled = true;
  try {
    // 1. Work out the walkable area
    setStatus('Working out where you can walk…');
    const area = await walkArea(o, mins);

    // 2. Find places across that area (reach = furthest point of the shape from the start)
    const reach = Math.max(...area.polys.flat(2).map(pt => metres(o, pt)));
    const places = await findPlaces(o, reach, $('type').value);

    // 3. Turn them into simple records and check opening hours
    setStatus('Checking opening hours…');
    let list = await Promise.all(places.map(toItem));

    // 4. Cheap filters first, so we only pay for walking times to places that might qualify
    list = list.filter(p => metres(o, p) <= mins * 60 * WALK_SPEED);
    if (filter) list = list.filter(p => (p.name + ' ' + p.kind).toLowerCase().includes(filter));
    if (minRating) list = list.filter(p => (p.rating || 0) >= minRating);
    if (openOnly) list = list.filter(p => p.open === true);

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

    // 6. Show everything
    clearResults();
    drawArea(area);
    const markers = drawPlaces(list);
    renderList(list, i => select(list[i], markers[i]));

    setStatus((list.length ? `${list.length} places within a ${mins} minute walk.` : `Nothing matched within ${mins} minutes. Try a longer walk or fewer filters.`)
      + ` Area: ${area.source}.` + (area.why ? ` (Isochrones API unavailable: ${area.why.slice(0, 60)})` : '')
      + ` Times: ${timesSource}.`
      + ` This session: ${state.placeSearches} place searches, ${state.routeLookups} walking time lookups.`);
  } catch (err) {
    setStatus('Something went wrong: ' + err.message, true);
  } finally {
    $('find').disabled = false;
  }
});
