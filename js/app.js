// ============================================================
// app.js: starts the app and connects the controls to everything else
// ============================================================
import { state } from './state.js';
import { $, setStatus, metres, inside } from './utils.js';
import { initAnalytics, track } from './analytics.js';
import { BUILT_IN_KEY, MAP_ID, WALK_SPEED, DEFAULT_CENTER, TYPES, CUISINES, TIME_TICKS } from './config.js';
import { loadGoogle } from './google.js';
import { walkArea, walkTimesTo, walkingRoute } from './walking.js';
import { findPlaces, geocode, getDetails, areaName } from './places.js';
import { drawStart, clearResults, drawArea, drawPlaces, highlight, hoverPlace, drawRoute, clearRoute, moveToMap } from './mapView.js';
import { renderList, renderDetail, showDetailView } from './list.js';
import { icon, fillIcons } from './icons.js';
import { initSheet } from './sheet.js';
import { initTheme, currentTheme } from './theme.js';
import { addToHistory, clearHistory, renderHistory } from './history.js';

// What the controls are currently set to
const choice = { mins: 10, type: 0, cuisine: 'Any', openNow: false };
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
$('ticks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setMins(+b.dataset.v); liveRerun(); } });
$('mins').addEventListener('input', () => setMins(+$('mins').value));
$('mins').addEventListener('change', () => liveRerun());     // fires when the slider is let go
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

// Switches a group's highlighted button from code (used when a recent search is run again)
function pickRadio(el, i) {
  el.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', +x.dataset.i === i));
}

radioGroup($('typeChips'), TYPES,
  (t, i) => `<button type="button" class="tile" role="radio" data-i="${i}" aria-checked="${i === 0}">${icon(t.icon, 24)}${t.label}</button>`,
  i => { choice.type = i; liveRerun(); });

radioGroup($('cuisineChips'), CUISINES,
  (c, i) => `<button type="button" class="chip" role="radio" data-i="${i}" aria-checked="${i === 0}">${c}</button>`,
  i => { choice.cuisine = CUISINES[i]; applyFilters(); });

// Filter: "Open now" switches on and off. (Rating filters need Google data for every place,
// which is what made searches expensive, so they are left out of the free search.)
$('extraChips').innerHTML = `<button type="button" class="chip" id="openChip" aria-pressed="false">${icon('clock', 16)} Open now</button>`;
$('openChip').addEventListener('click', e => {
  choice.openNow = !choice.openNow;
  e.currentTarget.setAttribute('aria-pressed', choice.openNow);
  applyFilters();
});

initAnalytics();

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
  state.map.addListener('click', e => pickOnMap(e.latLng.lat(), e.latLng.lng()));
  moveToMap();
}

// ---------- Step 3: choose a start point ----------
function setOrigin(lat, lng, label, here = false) {
  if (!state.map) return;
  state.origin = { lat, lng };
  state.originLabel = label;      // remembered for the search history
  state.originHere = here;        // true when it came from the phone's location
  state.originNaming = null;      // set by pickOnMap while it looks up a name
  drawStart(state.origin, label);
  setStatus('Start point set. Choose your filters and tap Find food.');
}

// Tapping the map sets the start point straight away, then looks up a friendly name for it
// (nearest station or area) in the background. The name shows in the search bar and history.
function pickOnMap(lat, lng) {
  setOrigin(lat, lng, 'Point on map');
  $('place').value = 'Point on map';
  const naming = areaName(lat, lng).then(name => {
    if (state.origin && state.origin.lat === lat && state.origin.lng === lng) {   // still the same point?
      state.originLabel = name;
      $('place').value = name;
    }
    return name;
  });
  state.originNaming = naming;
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

// Asks the phone or browser where you are. then() runs once the start point is set.
function locate(then) {
  if (!navigator.geolocation) return setStatus('Your browser cannot share location.', true);
  setStatus('Finding you…');
  navigator.geolocation.getCurrentPosition(
    p => {
      $('place').value = 'Your location';
      setOrigin(p.coords.latitude, p.coords.longitude, 'Your location', true);
      if (then) then();
    },
    () => setStatus('Location was blocked. Search for a place or tap the map instead.', true),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}
$('here').addEventListener('click', () => locate());

$('recenter').addEventListener('click', () => {
  if (state.map && state.origin) { state.map.panTo(state.origin); state.map.setZoom(15); }
});

// ---------- Step 4: the search itself ----------
// The search runs in two parts:
//   runSearch()    does the slow work: walking area, places, walking times. It keeps every place
//                  inside the area in `base`, before the cuisine and Open now filters.
//   applyFilters() picks from `base` instantly, so changing those filters after a search
//                  updates the results live without searching again.
// Changing the walking time or the type of place needs new data, so those run the search again.
let base = null;          // { area, list, timesSource, mins } from the last search
let searchRun = 0;        // counts searches, so an older one that finishes late is ignored

$('find').addEventListener('click', () => runSearch());

async function runSearch() {
  if (!state.map) return setStatus('The map has not loaded yet.', true);
  if (!state.origin) return setStatus('Set a start point first: search, use your location or tap the map.', true);

  const o = state.origin, mins = choice.mins;
  const run = ++searchRun;
  const stale = () => run !== searchRun;            // true once a newer search has started
  $('find').disabled = true;
  try {
    // 1. Work out the walkable area (free: Valhalla)
    setStatus('Working out where you can walk…');
    const area = await walkArea(o, mins);
    if (stale()) return;

    // 2. Find every place in a box around that area (free: OpenStreetMap)
    setStatus('Finding places to eat…');
    const pts = area.polys.flat(2);
    const box = {
      s: Math.min(...pts.map(p => p.lat)), n: Math.max(...pts.map(p => p.lat)),
      w: Math.min(...pts.map(p => p.lng)), e: Math.max(...pts.map(p => p.lng))
    };
    // Copies, so the walking times we add below never change the remembered search
    let list = (await findPlaces(box, TYPES[choice.type].osm)).map(p => ({ ...p }));
    if (stale()) return;

    // 3. Keep places inside the walkable shape
    list = list.filter(p => inside(p, area.polys));

    // 4. Walking time to each place (free: Valhalla). The shape is an outline, so a few places
    //    just inside it can be a little over the limit; those are dropped here.
    // Busy central areas can hold 2,000+ places, and the free server times about 100 a second.
    // So the 500 nearest (in a straight line) get exact walking times, and the rest get an
    // estimate scaled from those: if streets make the near walks 1.3 times longer than a straight
    // line, the far ones are assumed to be too. Every place is already inside the walking area.
    let timesSource = 'walking routes';
    const EXACT = 500;
    try {
      list.forEach(p => { p.straight = metres(o, p); });
      list.sort((a, b) => a.straight - b.straight);
      const near = list.slice(0, EXACT), far = list.slice(EXACT);
      setStatus(`Timing the walk to ${near.length} places…`);
      const t = await walkTimesTo(o, near, f => {
        if (!stale()) setStatus(`Timing the walk to ${near.length} places… ${Math.round(f * 100)}%`);
      });
      near.forEach((p, i) => { p.mins = t[i]; });
      if (far.length) {
        const ratios = near.filter(p => isFinite(p.mins) && p.straight > 50).map(p => p.mins / p.straight).sort((a, b) => a - b);
        const perMetre = ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1.3 / WALK_SPEED / 60;   // the middle value
        far.forEach(p => { p.mins = Math.min(mins, p.straight * perMetre); p.estimated = true; });
        timesSource = `walking routes (${near.length} exact, ${far.length} estimated)`;
      }
      list = list.filter(p => p.mins <= mins + 0.5);
    } catch (err) {
      console.warn('Walking times failed, using estimates instead:', err);
      list.forEach(p => { p.mins = metres(o, p) * 1.3 / WALK_SPEED / 60; });
      timesSource = 'estimated';
    }
    if (stale()) return;
    list.sort((a, b) => a.mins - b.mins);
    base = { area, list, timesSource, mins };
    track('search');

    // 5. Remember this search on this device. A "Your location" search keeps no coordinates:
    //    running it again asks for your location afresh, since you have probably moved.
    //    A map point's name may still be on its way; wait up to 3 seconds for it.
    if (state.originNaming) await Promise.race([state.originNaming, new Promise(r => setTimeout(r, 3000))]);
    addToHistory({
      label: state.originLabel || 'Point on map', here: !!state.originHere,
      lat: state.originHere ? null : o.lat, lng: state.originHere ? null : o.lng,
      mins, type: choice.type, cuisine: choice.cuisine, openNow: choice.openNow
    });

    // 6. Apply the filters and show everything
    applyFilters(true);
    $('status').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    if (!stale()) setStatus(err.message, true);
  } finally {
    if (!stale()) $('find').disabled = false;
  }
}

// Filters the last search's places by cuisine and Open now, then redraws the list and pins.
// fit=true moves the map to the area (after a new search); a filter change leaves the map alone.
function applyFilters(fit = false) {
  if (!base) return;
  let list = base.list;
  if (choice.cuisine !== 'Any') {
    const c = choice.cuisine.toLowerCase();
    list = list.filter(p => (p.name + ' ' + p.cuisine + ' ' + p.kind).toLowerCase().includes(c) || (c === 'vegan' && p.vegan));
  }
  if (choice.openNow) list = list.filter(p => p.open === true);
  results = list;

  clearResults();
  drawArea(base.area, fit);
  drawPlaces(results, select, hover);
  renderList(results, select, hover);
  showDetailView(false);
  showHistory();

  const mins = base.mins;
  setStatus(results.length
    ? `${results.length} ${results.length === 1 ? 'place' : 'places'} within a ${mins} minute walk`
    : `Nothing matched within ${mins} minutes. Try a longer walk or fewer filters.`);
  $('usage').textContent = `Data: OpenStreetMap · Area: ${base.area.source} · Times: ${base.timesSource} · Paid Google lookups this session: ${state.placeSearches + state.routeLookups}`;
}

// Live updates once there are results. The walking time waits until you let go of the slider
// (and a short pause), so dragging it does not start a search for every minute it passes.
let rerunTimer = 0;
function liveRerun() {
  if (!base) return;
  clearTimeout(rerunTimer);
  rerunTimer = setTimeout(() => runSearch(), 400);
}

// ---------- Step 5: hovering and tapping a place ----------
// Hovering a result (or its pin) lifts the pin into a location marker and shows its name.
// The matching row is tinted too, so you can see which pin belongs to which result.
function hover(i) {
  hoverPlace(i);
  document.querySelectorAll('#list li').forEach(li => li.classList.toggle('hovered', +li.dataset.i === i));
}

async function select(i) {
  const p = results[i], id = ++selectId;
  track('place');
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
  // Keep Google's rating, price and hours on the place, so its row shows stars from now on
  if (d) Object.assign(p, {
    rating: d.rating, count: d.count, price: d.price,
    open: d.open !== undefined ? d.open : p.open, web: p.web || d.web
  });
  if (r) drawRoute(r);
  renderDetail(p, d, r, back);
}

function back() {
  selectId++;
  highlight(-1);
  clearRoute();
  renderList(results, select, hover);               // redraw, so rows of tapped places show their stars
  showDetailView(false);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('detailView').hidden) back(); });

// ---------- Step 6: recent searches ----------
// Tapping one puts back its start point and filters, then runs the search again.
function rerun(e) {
  setMins(e.mins);
  choice.type = e.type; pickRadio($('typeChips'), e.type);
  const ci = Math.max(0, CUISINES.indexOf(e.cuisine));
  choice.cuisine = CUISINES[ci]; pickRadio($('cuisineChips'), ci);
  choice.openNow = !!e.openNow; $('openChip').setAttribute('aria-pressed', choice.openNow);
  track('history');
  if (e.here) return locate(() => $('find').click());
  if (!state.map) return setStatus('The map has not loaded yet.', true);
  $('place').value = e.label;
  setOrigin(e.lat, e.lng, e.label);
  state.map.panTo(state.origin);
  $('find').click();
}

// The list appears in two places: in the panel before a search, and as a dropdown under the
// search bar whenever you tap into it.
function showHistory() {
  const typeLabel = i => TYPES[i]?.label || 'All';
  const clear = () => { clearHistory(); showHistory(); };
  renderHistory($('recent'), typeLabel, rerun, clear);
  if (results.length) $('recent').hidden = true;        // once results are showing, the dropdown is the way in
  renderHistory($('recentDrop'), typeLabel, e => { closeDrop(); rerun(e); }, clear);
  $('recentDrop').hidden = true;
}
function openDrop() { if ($('recentDrop').innerHTML) $('recentDrop').hidden = false; }
function closeDrop() { $('recentDrop').hidden = true; }
$('place').addEventListener('focus', openDrop);
$('place').addEventListener('input', () => ($('place').value ? closeDrop() : openDrop()));
$('place').addEventListener('blur', closeDrop);
// Pressing on the dropdown would normally take focus from the search box and close it first,
// so the press is told not to move focus; the click then goes through.
$('recentDrop').addEventListener('mousedown', e => e.preventDefault());
showHistory();
