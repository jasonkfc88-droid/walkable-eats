// ============================================================
// mapView.js: everything drawn on the map (start point, area, dots, route)
// ============================================================
import { state } from './state.js';
import { icon } from './icons.js';

let startMarker = null;
let areaShapes = [];
let placeMarkers = [];
let routeLines = [];

const BLUE = '#2563eb';
const NAVY = '#1e3a8a';

// A small circle used as a map marker (styled by .dot or .start in styles.css)
function dot(cls, iconName) {
  const d = document.createElement('div');
  d.className = cls;
  if (iconName) d.innerHTML = icon(iconName, 14);   // e.g. a coffee cup for a café
  return d;
}

export function drawStart(origin, label) {
  if (startMarker) startMarker.map = null;
  startMarker = new state.google.AdvancedMarkerElement({ map: state.map, position: origin, content: dot('start'), title: label || 'Start', zIndex: 1000 });
  state.map.panTo(origin);
  state.map.setZoom(15);
}

export function clearRoute() { routeLines.forEach(l => l.setMap(null)); routeLines = []; }

export function clearResults() {
  areaShapes.forEach(s => s.setMap(null)); areaShapes = [];
  placeMarkers.forEach(m => { m.map = null; }); placeMarkers = [];
  clearRoute();
}

// Shades the walkable area and fits the map to it (fit=false keeps the map where it is,
// used when a filter changes and the area itself has not)
export function drawArea(area, fit = true) {
  const bounds = new google.maps.LatLngBounds();
  area.polys.forEach(poly => {
    areaShapes.push(new google.maps.Polygon({
      map: state.map, paths: poly, clickable: false,
      strokeColor: BLUE, strokeOpacity: .7, strokeWeight: 2, fillColor: BLUE, fillOpacity: .08
    }));
    poly[0].forEach(pt => bounds.extend(pt));
  });
  if (fit) state.map.fitBounds(bounds, fitPadding());
}

// Each place's marker: a round pin with its category icon, plus a name tag that only shows
// when the pin is lifted. Lifting (on hover) or selecting (on tap) turns the round pin into a
// teardrop location marker, all done in styles.css by adding a class.
function placeMarker(p) {
  const wrap = document.createElement('div');
  wrap.className = 'marker';
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = p.name;                         // textContent keeps the name as plain text
  wrap.append(tag, dot('dot', p.icon));
  return wrap;
}

let hovered = -1;     // the pin currently lifted by hovering
let selected = -1;    // the pin of the place that is open in the sheet

// Busy areas can have hundreds of places, which buries the map in pins. So the map shows at most
// MAX_PINS of them, chosen by pickPins() below, while the list still shows every place.
// A place without a pin gets one as soon as you hover or tap it in the list.
const MAX_PINS = 60;
let pinList = [], pinPick = null, pinHover = null;

export function drawPlaces(list, onPick, onHover) {
  hovered = selected = -1;
  pinList = list; pinPick = onPick; pinHover = onHover;
  placeMarkers = new Array(list.length);            // a gap where a place has no pin
  pickPins(list, MAX_PINS).forEach(i => ensureMarker(i));
}

// Makes the pin for place i if it does not have one yet
function ensureMarker(i) {
  if (i < 0 || placeMarkers[i] || !pinList[i]) return;
  const p = pinList[i];
  const m = new state.google.AdvancedMarkerElement({
    map: state.map, position: { lat: p.lat, lng: p.lng }, content: placeMarker(p), title: p.name, gmpClickable: true
  });
  m.addListener('click', () => pinPick(i));
  m.content.addEventListener('mouseenter', () => pinHover(i));
  m.content.addEventListener('mouseleave', () => pinHover(-1));
  placeMarkers[i] = m;
}

// How "well known" a place looks from the data we have for free. A Google rating counts most
// (we have it once someone has tapped the place); otherwise places with a cuisine, opening
// hours, a website or a menu link tend to be the established ones.
function score(p) {
  let s = 0;
  if (p.rating) s += p.rating * 2 + (p.count > 100 ? 2 : p.count > 20 ? 1 : 0);
  if (p.cuisine) s += 1.5;
  if (p.open !== undefined) s += 1;
  if (p.web) s += 1;
  if (p.menu) s += 0.5;
  return s;
}

// Chooses which places get pins: the area is cut into a grid and the best scoring place in each
// square is picked, so pins spread over the whole area instead of piling up in the busiest
// street. Any spare pins go to the next best places overall.
function pickPins(list, max) {
  if (list.length <= max) return list.map((_, i) => i);
  const lats = list.map(p => p.lat), lngs = list.map(p => p.lng);
  const s = Math.min(...lats), n = Math.max(...lats), w = Math.min(...lngs), e = Math.max(...lngs);
  const cells = Math.ceil(Math.sqrt(max));                // e.g. 8 x 8 squares for 60 pins
  const best = new Map();
  list.forEach((p, i) => {
    const r = Math.min(cells - 1, Math.floor((p.lat - s) / (n - s || 1) * cells));
    const c = Math.min(cells - 1, Math.floor((p.lng - w) / (e - w || 1) * cells));
    const key = r * cells + c, cur = best.get(key);
    if (cur === undefined || score(p) > score(list[cur]) || (score(p) === score(list[cur]) && p.mins < list[cur].mins)) best.set(key, i);
  });
  const chosen = new Set(best.values());
  const rest = list.map((_, i) => i).filter(i => !chosen.has(i)).sort((a, b) => score(list[b]) - score(list[a]));
  for (const i of rest) { if (chosen.size >= max) break; chosen.add(i); }
  return [...chosen].slice(0, max);
}

// A lifted or selected pin is drawn above all the others
function restack() {
  placeMarkers.forEach((m, j) => { m.zIndex = j === hovered ? 1001 : j === selected ? 1000 : null; });
}

// Lifts one pin into a location marker with its name; -1 drops it again
export function hoverPlace(i) {
  if (i === hovered) return;
  if (placeMarkers[hovered]) placeMarkers[hovered].content.classList.remove('lift');
  hovered = i;
  ensureMarker(i);                                  // a place without a pin gets one now
  if (placeMarkers[i]) placeMarkers[i].content.classList.add('lift');
  restack();
}

// Marks the place that is open in the sheet (stays a location marker); -1 clears it
export function highlight(i) {
  if (placeMarkers[selected]) placeMarkers[selected].content.classList.remove('selected');
  selected = i;
  ensureMarker(i);
  if (placeMarkers[i]) placeMarkers[i].content.classList.add('selected');
  restack();
}

// The walking route: a dark outline under a blue line, so it stands out in light and dark mode.
// Its corners are rounded off slightly so it reads as a walk rather than a rigid zigzag.
export function drawRoute(route) {
  clearRoute();
  const path = smooth(route.path.map(pt => ({
    lat: typeof pt.lat === 'function' ? pt.lat() : pt.lat,
    lng: typeof pt.lng === 'function' ? pt.lng() : pt.lng
  })));
  routeLines = [
    new google.maps.Polyline({ map: state.map, path, clickable: false, strokeColor: NAVY, strokeOpacity: .9, strokeWeight: 9, zIndex: 9 }),
    new google.maps.Polyline({ map: state.map, path, clickable: false, strokeColor: BLUE, strokeOpacity: 1, strokeWeight: 5, zIndex: 10 })
  ];
  // Fit the route, then widen the view by about half again on every side, so you can see the
  // streets around it and where it sits in the neighbourhood, not just the line itself
  const b = new google.maps.LatLngBounds();
  path.forEach(pt => b.extend(pt));
  const ne = b.getNorthEast(), sw = b.getSouthWest();
  const dLat = Math.max((ne.lat() - sw.lat()) * 0.5, 0.0025), dLng = Math.max((ne.lng() - sw.lng()) * 0.5, 0.004);
  b.extend({ lat: ne.lat() + dLat, lng: ne.lng() + dLng });
  b.extend({ lat: sw.lat() - dLat, lng: sw.lng() - dLng });
  state.map.fitBounds(b, fitPadding());
  google.maps.event.addListenerOnce(state.map, 'idle', () => {
    if (state.map.getZoom() > 16) state.map.setZoom(16);         // never closer than street level
  });
}

// Rounds the corners of a line (Chaikin's method): each corner is replaced by two points a short
// way along each side of it. Run twice for a smooth curve. Each cut is at most about 8 m, so the
// line still follows the streets closely and never cuts across a building.
function smooth(pts, rounds = 2) {
  const M = 111320;                                               // metres per degree of latitude
  for (let k = 0; k < rounds; k++) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot((b.lat - a.lat) * M, (b.lng - a.lng) * M * Math.cos(a.lat * Math.PI / 180));
      const f = len > 0 ? Math.min(0.25, 8 / len) : 0;              // a quarter of the side, or 8 m
      const at = t => ({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
      if (i > 0) out.push(at(f));
      if (i < pts.length - 2) out.push(at(1 - f));
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

// After switching light/dark the map is rebuilt, so move everything onto the new map
export function moveToMap() {
  if (startMarker) startMarker.map = state.map;
  areaShapes.forEach(s => s.setMap(state.map));
  placeMarkers.forEach(m => { m.map = state.map; });
  routeLines.forEach(l => l.setMap(state.map));
}

// Keep fitted shapes clear of the search bar and the sheet that cover parts of the map
function fitPadding() {
  if (matchMedia('(min-width: 900px)').matches) return { top: 40, right: 80, bottom: 40, left: 440 };
  const sheet = document.getElementById('sheet').getBoundingClientRect().height;
  return { top: 90, right: 30, bottom: sheet + 20, left: 30 };
}
