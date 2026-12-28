// ============================================================
// places.js: finding places to eat (free, OpenStreetMap) and their
// details when tapped (Google, paid per tap)
// ============================================================
import { state } from './state.js';
import { metres } from './utils.js';
import { OVERPASS_MIRRORS, DETAIL_FIELDS, SERVES } from './config.js';
import { isOpenNow } from './hours.js';

const searchCache = new Map();    // remembers searches, so repeating one costs nothing
const detailCache = new Map();    // remembers tapped places for the same reason

// ---------- Step 1: search OpenStreetMap ----------
// Sends a query to Overpass, trying each copy of the server in turn until one answers.
// Gives up on a slow server after timeoutMs and moves to the next.
async function overpass(query, timeoutMs) {
  let lastErr = '';
  for (const url of OVERPASS_MIRRORS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const r = await fetch(url, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query)
      });
      clearTimeout(timer);
      if (!r.ok) { lastErr = r.status; continue; }                   // busy: try the next copy
      return { data: await r.json(), lastErr };
    } catch (e) { lastErr = e.name === 'AbortError' ? 'timeout' : e.message; }
  }
  return { data: null, lastErr };
}

// Overpass is a free search service for OpenStreetMap. We ask for every named place with the
// chosen tags inside a box around the walkable area. "out center" gives buildings a centre point.
export async function findPlaces(box, osmTags) {
  const filters = osmTags.map(([tag, values]) =>
    `nwr["${tag}"~"^(${values})$"]["name"](${box.s},${box.w},${box.n},${box.e});`).join('');
  const query = `[out:json][timeout:25];(${filters});out center tags;`;
  if (searchCache.has(query)) return searchCache.get(query);

  const { data, lastErr } = await overpass(query, 20000);
  if (!data) throw new Error(`The restaurant data servers are busy (${lastErr}). Try again in a minute.`);

  const items = data.elements.map(toItem).filter(Boolean);
  searchCache.set(query, items);
  return items;
}

// ---------- Step 2: turn OpenStreetMap data into our simple records ----------
const LABELS = {
  restaurant: 'Restaurant', cafe: 'Café', fast_food: 'Fast food', pub: 'Pub', bar: 'Bar',
  food_court: 'Food court', ice_cream: 'Ice cream', bakery: 'Bakery', coffee: 'Coffee shop'
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

function toItem(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
  if (lat == null || !t.name) return null;

  const type = t.amenity || t.shop;                                   // e.g. "restaurant", "bakery"
  const cuisines = (t.cuisine || '').split(';').map(c => c.trim().replace(/_/g, ' ')).filter(Boolean);
  // "Italian restaurant" reads better than "Restaurant" when we know the cuisine
  const kind = type === 'restaurant' && cuisines[0] ? `${cap(cuisines[0])} restaurant` : (LABELS[type] || 'Place to eat');

  return {
    id: `${el.type}/${el.id}`,                                        // OpenStreetMap's own id
    name: t.name,
    lat, lng, kind,
    type,
    cuisine: cuisines.join(', '),
    icon: pickIcon(type, cuisines),
    open: isOpenNow(t.opening_hours),                                 // true, false or undefined (unknown)
    web: t.website || t['contact:website'] || t['brand:website'] || '',
    menu: t['website:menu'] || t['menu:url'] || t['contact:menu'] || '',  // a link to the menu, when mapped
    vegan: t['diet:vegan'] === 'yes' || t['diet:vegan'] === 'only',
    mins: null                                                        // walking time, filled in later
  };
}

function pickIcon(type, cuisines) {
  if (cuisines.includes('pizza')) return 'pizza';
  if (['cafe', 'ice_cream', 'bakery', 'coffee'].includes(type)) return 'cup';
  if (['pub', 'bar'].includes(type)) return 'beer';
  if (type === 'fast_food' || cuisines.includes('burger')) return 'burger';
  return 'utensils';
}

// ---------- Step 3: Google details, only when a place is tapped ----------
// OpenStreetMap has no ratings or photos, so on tap we ask Google once for the same place
// (by name, near the same spot) and remember the answer.

// Asks Google for places matching a name near a point; returns the nearest one within maxM metres
async function findOnGoogle(query, item, radius, maxM, fields) {
  const { places } = await state.google.Place.searchByText({
    textQuery: query, fields: ['location', ...fields],
    locationBias: { center: { lat: item.lat, lng: item.lng }, radius },
    maxResultCount: 3
  });
  state.placeSearches++;
  return places
    .map(pl => ({ pl, d: metres(item, { lat: pl.location.lat(), lng: pl.location.lng() }) }))
    .filter(x => x.d < maxM)
    .sort((a, b) => a.d - b.d)[0]?.pl || null;
}

export async function getDetails(item) {
  if (detailCache.has(item.id)) return detailCache.get(item.id);
  // Field sets to try, fullest first. If Google rejects a field name (it renames them now and
  // then), the next, smaller set is tried, so one bad field can never blank every place.
  const fieldSets = [
    [...DETAIL_FIELDS, ...Object.keys(SERVES)],
    DETAIL_FIELDS,
    ['id', 'rating', 'userRatingCount', 'websiteURI', 'googleMapsURI']
  ];
  let p = null, found = false;
  for (const fields of fieldSets) {
    try {
      // First try: the exact name within 120 m. Second try: name plus "London" a little wider,
      // because names in OpenStreetMap and Google sometimes differ slightly.
      p = await findOnGoogle(item.name, item, 100, 120, fields)
        || await findOnGoogle(item.name + ' London', item, 250, 250, fields);
      found = true;
      break;
    } catch (e) { console.warn('Details lookup failed, trying fewer fields:', e); }
  }
  if (!found) return null;                    // not remembered, so a later tap tries again
  if (!p) { detailCache.set(item.id, null); return null; }

  let open;
  try { open = await p.isOpen(); } catch (e) { open = undefined; }
  const today = (new Date().getDay() + 6) % 7;                       // Google lists hours Monday first
  // Up to 6 photos, each with its photographer's credit (Google requires the credit to be shown).
  // Diners often post menu boards and dishes, so these help people decide.
  const photos = (p.photos || []).slice(0, 6).map(ph => {
    const by = ph.authorAttributions && ph.authorAttributions[0];
    return { url: ph.getURI({ maxWidth: 480, maxHeight: 320 }), by: by ? by.displayName : '', byUri: by ? by.uri : '' };
  });
  const d = {
    rating: p.rating, count: p.userRatingCount, price: p.priceLevel, open,
    reservable: p.isReservable === true,                            // takes table bookings
    web: p.websiteURI || '',
    mapsUrl: p.googleMapsURI || '',                                 // the place's Google Maps page
    address: p.formattedAddress || '',
    phone: p.nationalPhoneNumber || '',
    summary: p.editorialSummary || '',
    hours: (p.regularOpeningHours?.weekdayDescriptions?.[today] || '').replace(/^[^:]+:\s*/, ''),
    photos,
    serves: Object.keys(SERVES).filter(k => p[k] === true).map(k => SERVES[k])   // e.g. ['Lunch', 'Takeaway']
  };
  detailCache.set(item.id, d);
  return d;
}

// ---------- A friendly name for a point picked on the map ----------
// 1. The nearest station within about 900 m, e.g. "Near Elephant & Castle" (free: OpenStreetMap)
// 2. Otherwise the council ward or postcode area, e.g. "Near Newington" or "Near SE1" (free: postcodes.io)
// 3. Otherwise just "Point on map"
export async function areaName(lat, lng) {
  try {
    const q = `[out:json][timeout:8];(node(around:900,${lat},${lng})["railway"="station"]["name"];` +
              `node(around:900,${lat},${lng})["station"="subway"]["name"];);out tags center;`;
    const { data } = await overpass(q, 8000);
    const stations = (data?.elements || []).map(e => ({ name: e.tags.name, d: metres({ lat, lng }, { lat: e.lat, lng: e.lon }) }));
    if (stations.length) {
      stations.sort((a, b) => a.d - b.d);
      return 'Near ' + stations[0].name.replace(/\s*\((Underground|Overground|London Overground|DLR|Elizabeth line|National Rail)\)\s*$/i, '');
    }
  } catch (e) { /* fall through to postcodes.io */ }
  try {
    const r = await fetch(`https://api.postcodes.io/postcodes?lon=${lng}&lat=${lat}&limit=1&radius=1000`);
    const hit = r.ok ? (await r.json()).result?.[0] : null;
    if (hit) return 'Near ' + (hit.admin_ward || hit.outcode);
  } catch (e) {}
  return 'Point on map';
}

// ---------- Start point search ----------
// UK postcodes: free postcodes.io. Anything else: Google (one cheap lookup per search).
const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
export async function geocode(q) {
  if (POSTCODE.test(q)) {
    const r = await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(q));
    if (!r.ok) return null;
    const d = (await r.json()).result;
    return { lat: d.latitude, lng: d.longitude, label: d.postcode };
  }
  const { places } = await state.google.Place.searchByText({
    textQuery: q, fields: ['displayName', 'location'], maxResultCount: 1, locationBias: state.map.getCenter()
  });
  state.placeSearches++;
  if (!places.length) return null;
  return { lat: places[0].location.lat(), lng: places[0].location.lng(), label: places[0].displayName };
}
