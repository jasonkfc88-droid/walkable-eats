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

// Shades the walkable area and fits the map to it
export function drawArea(area) {
  const bounds = new google.maps.LatLngBounds();
  area.polys.forEach(poly => {
    areaShapes.push(new google.maps.Polygon({
      map: state.map, paths: poly, clickable: false,
      strokeColor: BLUE, strokeOpacity: .7, strokeWeight: 2, fillColor: BLUE, fillOpacity: .08
    }));
    poly[0].forEach(pt => bounds.extend(pt));
  });
  state.map.fitBounds(bounds, fitPadding());
}

// One blue dot per place. onPick(index) runs when a dot is tapped.
export function drawPlaces(list, onPick) {
  placeMarkers = list.map((p, i) => {
    const m = new state.google.AdvancedMarkerElement({
      map: state.map, position: { lat: p.lat, lng: p.lng }, content: dot('dot', p.icon), title: p.name, gmpClickable: true
    });
    m.addListener('click', () => onPick(i));
    return m;
  });
}

// Makes one dot bigger and darker; -1 clears the highlight
export function highlight(i) {
  placeMarkers.forEach((m, j) => {
    m.content.classList.toggle('selected', j === i);
    m.zIndex = j === i ? 999 : null;
  });
}

// The walking route: a dark outline under a blue line, so it stands out in light and dark mode
export function drawRoute(route) {
  clearRoute();
  routeLines = [
    new google.maps.Polyline({ map: state.map, path: route.path, clickable: false, strokeColor: NAVY, strokeOpacity: .9, strokeWeight: 9, zIndex: 9 }),
    new google.maps.Polyline({ map: state.map, path: route.path, clickable: false, strokeColor: BLUE, strokeOpacity: 1, strokeWeight: 5, zIndex: 10 })
  ];
  const b = new google.maps.LatLngBounds();
  route.path.forEach(pt => b.extend(pt));
  state.map.fitBounds(b, fitPadding());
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
