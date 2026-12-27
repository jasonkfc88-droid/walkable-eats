// ============================================================
// mapView.js: everything drawn on the map (start point, area, dots, route, popup)
// ============================================================
import { state } from './state.js';
import { esc, formatDistance } from './utils.js';
import { PRICE } from './config.js';
import { getDetails } from './places.js';
import { walkingRoute } from './walking.js';

let startMarker = null;
let areaShapes = [];
let placeMarkers = [];
let routeLine = null;
let selectId = 0;     // counts clicks, so a slow answer for an old click is ignored

// A small coloured circle used as a map marker (styled by .dot or .start in styles.css)
function dot(cls) { const d = document.createElement('div'); d.className = cls; return d; }

export function drawStart(origin, label) {
  if (startMarker) startMarker.map = null;
  startMarker = new state.google.AdvancedMarkerElement({ map: state.map, position: origin, content: dot('start'), title: label || 'Start' });
  state.map.panTo(origin);
  state.map.setZoom(15);
}

function clearRoute() { if (routeLine) { routeLine.setMap(null); routeLine = null; } }

export function clearResults() {
  areaShapes.forEach(s => s.setMap(null)); areaShapes = [];
  placeMarkers.forEach(m => { m.map = null; }); placeMarkers = [];
  clearRoute();
}

// Shades the walkable area and zooms the map to fit it
export function drawArea(area) {
  const bounds = new google.maps.LatLngBounds();
  area.polys.forEach(poly => {
    areaShapes.push(new google.maps.Polygon({
      map: state.map, paths: poly, clickable: false,
      strokeColor: '#2a9d8f', strokeWeight: 2, fillColor: '#2a9d8f', fillOpacity: 0.12
    }));
    poly[0].forEach(pt => bounds.extend(pt));
  });
  state.map.fitBounds(bounds, 20);
}

// One orange dot per place; returns the markers in the same order as the list
export function drawPlaces(list) {
  placeMarkers = list.map(p => {
    const m = new state.google.AdvancedMarkerElement({
      map: state.map, position: { lat: p.lat, lng: p.lng }, content: dot('dot'), title: p.name, gmpClickable: true
    });
    m.addListener('click', () => select(p, m));
    return m;
  });
  return placeMarkers;
}

// Builds the popup. p = basic info, d = extra details (or 'loading'), r = walking route summary
function popupHtml(p, d, r) {
  const o = state.origin;
  const gmaps = `https://www.google.com/maps/dir/?api=1&origin=${o.lat},${o.lng}&destination=${p.lat},${p.lng}&destination_place_id=${encodeURIComponent(p.id)}&travelmode=walking`;
  const full = d && typeof d === 'object' ? d : null;
  let h = '<div class="iw">';
  if (full && full.photo) {
    h += `<img class="photo" src="${esc(full.photo)}" alt="">`;
    // Google requires the photographer's credit to be shown with the photo
    if (full.photoBy) h += `<div class="credit">Photo: ${full.photoByUri
      ? `<a href="${esc(full.photoByUri)}" target="_blank" rel="noopener">${esc(full.photoBy)}</a>` : esc(full.photoBy)}</div>`;
  }
  h += `<b>${esc(p.name)}</b><br>`;
  h += r ? `<b>${r.mins} min walk</b> (${esc(formatDistance(r.metres))}) · ${esc(p.kind)}`
         : `${Math.max(1, Math.round(p.mins))} min walk · ${esc(p.kind)}`;
  if (p.rating) h += `<br>★ ${p.rating.toFixed(1)} (${p.count}) ${esc(PRICE[p.price] || '')}`;
  if (p.open === true) h += '<br><span class="open">Open now</span>';
  if (p.open === false) h += '<br><span class="shut">Closed now</span>';
  if (d === 'loading') h += '<div class="meta">Loading details and route…</div>';
  if (full) {
    if (full.summary) h += `<p class="sum">${esc(full.summary)}</p>`;
    if (full.hours) h += `<div class="meta">Today: ${esc(full.hours)}</div>`;
    if (full.address) h += `<div class="meta">${esc(full.address)}</div>`;
    if (full.phone) h += `<div class="meta">${esc(full.phone)}</div>`;
  }
  h += `<div class="links"><a href="${esc(gmaps)}" target="_blank" rel="noopener">Open in Google Maps</a>`
    + (p.web ? ` · <a href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : '') + '</div></div>';
  return h;
}

// Draws the walking route as a blue line and zooms to show all of it
function drawRoute(route) {
  clearRoute();
  routeLine = new google.maps.Polyline({
    map: state.map, path: route.path, clickable: false,
    strokeColor: '#1a73e8', strokeOpacity: 0.9, strokeWeight: 6, zIndex: 10
  });
  const b = new google.maps.LatLngBounds();
  route.path.forEach(pt => b.extend(pt));
  state.map.fitBounds(b, 90);
}

// What happens when you click a dot or a list item
export async function select(p, marker) {
  const id = ++selectId;
  clearRoute();
  state.info.setContent(popupHtml(p, 'loading', null));
  state.info.open({ map: state.map, anchor: marker });

  // Fetch details and route at the same time, then update the popup once both arrive
  const [d, r] = await Promise.all([
    getDetails(p),
    walkingRoute(state.origin, { lat: p.lat, lng: p.lng }).catch(e => { console.warn('Route failed:', e); return null; })
  ]);
  if (id !== selectId) return;          // a newer click has happened: ignore this one
  if (r) drawRoute(r);
  state.info.setContent(popupHtml(p, d, r));
}
