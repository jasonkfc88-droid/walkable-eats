// ============================================================
// utils.js: small helpers used all over the app
// ============================================================

// Shortcut for finding an element on the page by its id
export const $ = id => document.getElementById(id);

// Makes text safe to put inside HTML, so a place called "<b>Joe's</b>" shows as text, not code
export const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Writes a message in the status line under the button (red if it is an error)
export function setStatus(msg, isErr = false) {
  $('status').textContent = msg;
  $('status').className = isErr ? 'err' : '';
}

// Straight line distance in metres between two points on the Earth (haversine formula)
export function metres(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Moves a point a number of metres north and east, returning the new { lat, lng }
export function offset(o, north, east) {
  return { lat: o.lat + north / 111320, lng: o.lng + east / (111320 * Math.cos(o.lat * Math.PI / 180)) };
}

// Is point p inside any of the polygons? Draw a line from the point and count how many edges it
// crosses: an odd number means inside. Counting over every ring also handles holes.
export function inside(p, polys) {
  return polys.some(poly => {
    let c = false;
    for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a.lat > p.lat) !== (b.lat > p.lat) && p.lng < (b.lng - a.lng) * (p.lat - a.lat) / (b.lat - a.lat) + a.lng) c = !c;
    }
    return c;
  });
}

// 450 → "450 m", 1234 → "1.2 km"
export const formatDistance = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km';

// Only lets ordinary web links through. A link from outside data such as "javascript:..."
// could run code when tapped, so anything that is not http or https becomes an empty string.
export function safeUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch (e) { return ''; }
}
