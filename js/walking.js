// ============================================================
// walking.js: the walkable area, walking times and walking routes
// ============================================================
// Area and times come from Valhalla (free, open source, OpenStreetMap based).
// The route drawn when you tap a place comes from Google (cheap: one request per tap).
import { state } from './state.js';
import { offset } from './utils.js';
import { WALK_SPEED, DETOUR, VALHALLA_URL, VALHALLA_MAX_TARGETS } from './config.js';

async function valhalla(path, body) {
  const r = await fetch(`${VALHALLA_URL}/${path}`, { method: 'POST', body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`routing service said ${r.status}`);
  return r.json();
}

// Walking minutes from the start to each point (Infinity where no walking route exists).
// The free server takes 99 places per request, so bigger lists go in batches, one after another.
export async function walkTimesTo(origin, dests, onProgress) {
  // Split into batches of up to 99 places (the server's limit), then ask for up to 3 batches at
  // once. Busy central areas can have 2,000+ places, so one at a time was slow; 3 at once is
  // about 3 times faster while staying polite to the free server.
  const chunks = [];
  for (let i = 0; i < dests.length; i += VALHALLA_MAX_TARGETS) chunks.push(dests.slice(i, i + VALHALLA_MAX_TARGETS));
  const results = new Array(chunks.length);
  let next = 0, finished = 0;
  async function worker() {
    while (next < chunks.length) {
      const k = next++;                                        // take the next batch nobody has started
      const chunk = chunks[k];
      const data = await valhalla('sources_to_targets', {
        sources: [{ lat: origin.lat, lon: origin.lng }],
        targets: chunk.map(p => ({ lat: p.lat, lon: p.lng })),
        costing: 'pedestrian'
      });
      state.freeLookups += chunk.length;
      results[k] = data.sources_to_targets[0].map(c => c.time != null ? c.time / 60 : Infinity);
      finished++;
      if (onProgress) onProgress(finished / chunks.length);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return results.flat();                                       // back in the original order
}

// The shape you can reach within `mins` minutes on foot (one free request).
// Returns { polys, source }: polys is a list of polygons, each a list of rings of { lat, lng }.
export async function walkArea(o, mins) {
  try {
    const data = await valhalla('isochrone', {
      locations: [{ lat: o.lat, lon: o.lng }], costing: 'pedestrian',
      contours: [{ time: mins }], polygons: true
    });
    const g = data.features[0].geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    // GeoJSON is [longitude, latitude]; Google Maps wants { lat, lng }
    return { polys: polys.map(poly => poly.map(ring => ring.map(([lng, lat]) => ({ lat, lng })))), source: 'walking routes' };
  } catch (e) {
    // If the free service is down, fall back to a circle the size of a typical walk, so the
    // app still works. Each place is still timed properly afterwards where possible.
    console.warn('Walkable area failed, using an estimate:', e);
    const radius = mins * 60 * WALK_SPEED / DETOUR, ring = [];
    for (let i = 0; i < 64; i++) { const a = i / 64 * 2 * Math.PI; ring.push(offset(o, radius * Math.cos(a), radius * Math.sin(a))); }
    return { polys: [[ring]], source: 'estimate' };
  }
}

// The walking route to one place, from Google: the path to draw, plus time and distance
export async function walkingRoute(origin, dest) {
  const { routes } = await state.google.Route.computeRoutes({
    origin, destination: dest, travelMode: 'WALKING',
    fields: ['path', 'durationMillis', 'distanceMeters']
  });
  state.routeLookups++;
  const rt = routes && routes[0];
  if (!rt) return null;
  return {
    path: rt.path.map(pt => ({ lat: pt.lat, lng: pt.lng })),
    mins: Math.max(1, Math.round(rt.durationMillis / 60000)),
    metres: rt.distanceMeters
  };
}
