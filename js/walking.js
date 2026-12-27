// ============================================================
// walking.js: walking times and the walkable area shape
// ============================================================
import { state } from './state.js';
import { offset } from './utils.js';
import { WALK_SPEED } from './config.js';

// Real walking times from the start to a list of points, using Google's Routes library.
// Returns minutes for each point, or Infinity where Google found no walking route.
export async function walkTimesTo(origin, dests) {
  const out = [];
  for (let i = 0; i < dests.length; i += 600) {          // one request can hold up to 625 pairs
    const chunk = dests.slice(i, i + 600);
    const { matrix } = await state.google.RouteMatrix.computeRouteMatrix({
      origins: [origin], destinations: chunk, travelMode: 'WALKING',
      fields: ['durationMillis', 'condition']              // only ask for what we use (cheaper, faster)
    });
    state.routeLookups += chunk.length;
    matrix.rows[0].items.forEach(it =>
      out.push(it.durationMillis != null && it.condition !== 'ROUTE_NOT_FOUND' ? it.durationMillis / 60000 : Infinity));
  }
  return out;
}

// The walking route to one place: the path to draw, plus time and distance
export async function walkingRoute(origin, dest) {
  const { routes } = await state.google.Route.computeRoutes({
    origin, destination: dest, travelMode: 'WALKING',
    fields: ['path', 'durationMillis', 'distanceMeters']
  });
  const rt = routes && routes[0];
  if (!rt) return null;
  return {
    path: rt.path.map(pt => ({ lat: pt.lat, lng: pt.lng })),
    mins: Math.max(1, Math.round(rt.durationMillis / 60000)),
    metres: rt.distanceMeters
  };
}

// Plan A: Google's Isochrones API draws the exact walkable shape in one call.
async function isochroneArea(o, mins) {
  let r;
  try {
    r = await fetch('https://isochrones.googleapis.com/v1/isochrones:generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': state.key },
      body: JSON.stringify({
        location: { latitude: o.lat, longitude: o.lng },
        travelMode: 'WALK', travelDirection: 'FROM', travelDuration: (mins * 60) + 's', enableSmoothing: true
      })
    });
  } catch (e) { throw new Error('blocked by the browser'); }   // usually a CORS refusal
  if (!r.ok) {
    let msg = '';
    try { msg = (await r.json()).error?.message || ''; } catch (e) {}
    throw new Error(`HTTP ${r.status} ${msg}`.trim());
  }
  const g = (await r.json()).isochrone.geoJson;
  // GeoJSON is [longitude, latitude]; Google Maps wants { lat, lng }
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.map(poly => poly.map(ring => ring.map(([lng, lat]) => ({ lat, lng }))));
}

// Plan B: build the shape ourselves from real walking times.
// We send out RAYS lines from the start like spokes on a wheel, time a walk to STEPS points along
// each spoke, and find where along each spoke the walk reaches the time limit. Joining those
// points gives a shape that bends round rivers, railways and dead ends.
async function spokesArea(o, mins) {
  const RAYS = 20, STEPS = 5;
  const maxR = mins * 60 * WALK_SPEED;          // furthest you could get walking in a dead straight line
  const angle = a => a / RAYS * 2 * Math.PI;

  const pts = [];
  for (let a = 0; a < RAYS; a++) {
    for (let k = 1; k <= STEPS; k++) {
      const d = maxR * k / STEPS;
      pts.push(offset(o, d * Math.cos(angle(a)), d * Math.sin(angle(a))));
    }
  }
  const t = await walkTimesTo(o, pts);

  const ring = [];
  for (let a = 0; a < RAYS; a++) {
    let prevD = 0, prevT = 0, reach = maxR;
    for (let k = 1; k <= STEPS; k++) {
      const d = maxR * k / STEPS, tk = t[a * STEPS + k - 1];
      if (tk > mins) {
        // The limit falls between the last two points: estimate where by straight line interpolation
        reach = isFinite(tk) ? prevD + (mins - prevT) / (tk - prevT) * (d - prevD) : prevD;
        break;
      }
      prevD = d; prevT = tk;
    }
    reach = Math.max(reach, 30);
    ring.push(offset(o, reach * Math.cos(angle(a)), reach * Math.sin(angle(a))));
  }
  return [[ring]];
}

// Try Plan A, then Plan B. If both fail, stop with a message that says what to fix.
// Returns { polys, source, why }: polys is a list of polygons, each a list of rings of { lat, lng }
export async function walkArea(o, mins) {
  let why = '';
  try { return { polys: await isochroneArea(o, mins), source: 'Google Isochrones' }; }
  catch (e) { why = e.message; console.warn('Isochrones API failed:', e); }

  try { return { polys: await spokesArea(o, mins), source: 'Google walking times (spokes)', why }; }
  catch (e) {
    console.warn('Spokes method failed:', e);
    const denied = /PERMISSION_DENIED|403/.test(e.message + why);
    throw new Error(denied
      ? 'Google refused the walking time services for this key. In Google Cloud Console, enable "Routes API" (and "Isochrones API" if you have access), then add both to the key\'s API restrictions. Wait 5 minutes and refresh.'
      : 'Could not get walking times from Google: ' + e.message.slice(0, 120));
  }
}
