// ============================================================
// places.js: finding places to eat (free, OpenStreetMap) and their
// details when tapped (Google, paid per tap)
// ============================================================
import { state } from './state.js';
import { metres } from './utils.js';
import { OVERPASS_MIRRORS, DETAIL_FIELDS } from './config.js';
import { isOpenNow } from './hours.js';

const searchCache = new Map();    // remembers searches, so repeating one costs nothing
const detailCache = new Map();    // remembers tapped places for the same reason

// ---------- Step 1: search OpenStreetMap ----------
// Overpass is a free search service for OpenStreetMap. We ask for every named place with the
// chosen tags inside a box around the walkable area. "out center" gives buildings a centre point.
export async function findPlaces(box, osmTags) {
  const filters = osmTags.map(([tag, values]) =>
    `nwr["${tag}"~"^(${values})$"]["name"](${box.s},${box.w},${box.n},${box.e});`).join('');
  const query = `[out:json][timeout:25];(${filters});out center tags;`;
  if (searchCache.has(query)) return searchCache.get(query);

  let data = null, lastErr = '';
  for (const url of OVERPASS_MIRRORS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);         // give up on a slow server after 20 s
      const r = await fetch(url, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query)
      });
      clearTimeout(timer);
      if (!r.ok) { lastErr = r.status; continue; }                   // busy: try the next copy
      data = await r.json();
      break;
    } catch (e) { lastErr = e.name === 'AbortError' ? 'timeout' : e.message; }
  }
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
export async function getDetails(item) {
  if (detailCache.has(item.id)) return detailCache.get(item.id);
  try {
    const { places } = await state.google.Place.searchByText({
      textQuery: item.name,
      fields: DETAIL_FIELDS,
      locationBias: { center: { lat: item.lat, lng: item.lng }, radius: 100 },
      maxResultCount: 3
    });
    state.placeSearches++;
    // Only trust a match that is really the same place: the nearest result within 120 m
    const p = places
      .map(pl => ({ pl, d: metres(item, { lat: pl.location.lat(), lng: pl.location.lng() }) }))
      .filter(x => x.d < 120)
      .sort((a, b) => a.d - b.d)[0]?.pl;
    if (!p) { detailCache.set(item.id, null); return null; }

    let open;
    try { open = await p.isOpen(); } catch (e) { open = undefined; }
    const today = (new Date().getDay() + 6) % 7;                     // Google lists hours Monday first
    const ph = p.photos && p.photos[0];
    const by = ph && ph.authorAttributions && ph.authorAttributions[0];
    const d = {
      rating: p.rating, count: p.userRatingCount, price: p.priceLevel, open,
      reservable: p.reservable === true,                            // takes table bookings
      web: p.websiteURI || '',
      address: p.formattedAddress || '',
      phone: p.nationalPhoneNumber || '',
      summary: p.editorialSummary || '',
      hours: (p.regularOpeningHours?.weekdayDescriptions?.[today] || '').replace(/^[^:]+:\s*/, ''),
      photo: ph ? ph.getURI({ maxWidth: 480, maxHeight: 260 }) : '',
      photoBy: by ? by.displayName : '',
      photoByUri: by ? by.uri : ''
    };
    detailCache.set(item.id, d);
    return d;
  } catch (e) { console.warn('Details failed:', e); return null; }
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
