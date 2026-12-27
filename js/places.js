// ============================================================
// places.js: finding places to eat and fetching their details
// ============================================================
import { state } from './state.js';
import { offset, metres, setStatus } from './utils.js';
import { MAX_PLACE_SEARCHES, PLACE_FIELDS, DETAIL_FIELDS, CATEGORIES, DEFAULT_CATEGORY_ICON } from './config.js';

// Picks the icon for a place: its main type first, then any of its other types
function categoryIcon(p) {
  const all = [p.primaryType, ...(p.types || [])].filter(Boolean);
  for (const t of all) {
    const c = CATEGORIES.find(c => c.types.includes(t));
    if (c) return c.icon;
  }
  return DEFAULT_CATEGORY_ICON;
}

const searchCache = new Map();    // remembers search results so repeat searches cost nothing
const detailCache = new Map();    // remembers clicked place details for the same reason

// Each Google search returns at most 20 places, nearest first. To cover the whole area we tile it
// with smaller overlapping circles and run one search per circle, up to MAX_PLACE_SEARCHES.
function searchCircles(o, reach) {
  let r = Math.max(200, reach / 2.5);
  for (;;) {
    const step = r * 1.4, pts = [];               // 1.4 × radius spacing leaves no gaps between circles
    const n = Math.ceil(reach / step);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const p = offset(o, i * step, j * step);
      if (metres(o, p) <= reach + r * 0.3) pts.push(p);
    }
    if (pts.length <= MAX_PLACE_SEARCHES) return { pts, r };
    r *= 1.25;                                    // too many searches: use fewer, bigger circles
  }
}

// All places of the chosen types within `reach` metres of the start, with duplicates merged
export async function findPlaces(o, reach, types) {
  const { Place } = state.google;
  const { pts, r } = searchCircles(o, reach);
  const found = new Map();                         // keyed by place id, so duplicates merge
  for (const [n, c] of pts.entries()) {
    setStatus(`Searching for places (${n + 1} of ${pts.length})…`);
    const cacheKey = `${c.lat.toFixed(4)},${c.lng.toFixed(4)},${Math.round(r)},${types}`;
    let places = searchCache.get(cacheKey);
    if (!places) {
      ({ places } = await Place.searchNearby({
        fields: PLACE_FIELDS,
        locationRestriction: { center: c, radius: r },
        includedTypes: types.split(','),
        maxResultCount: 20,
        rankPreference: google.maps.places.SearchNearbyRankPreference.DISTANCE
      }));
      searchCache.set(cacheKey, places);
      state.placeSearches++;
    }
    places.forEach(p => found.set(p.id, p));
  }
  return [...found.values()].filter(p => p.businessStatus !== 'CLOSED_PERMANENTLY');
}

// Turns Google's Place object into the simple record the rest of the app uses
export async function toItem(p) {
  let open;
  try { open = await p.isOpen(); } catch (e) { open = undefined; }   // undefined means unknown
  return {
    ref: p,                         // keep Google's object so we can fetch more details on click
    id: p.id,
    name: p.displayName,
    lat: p.location.lat(), lng: p.location.lng(),
    kind: p.primaryTypeDisplayName || 'Place to eat',
    icon: categoryIcon(p),        // which icon to show on the map and in the list
    rating: p.rating, count: p.userRatingCount, price: p.priceLevel,
    open,
    web: p.websiteURI || '',
    mins: null                      // filled in later with the real walking time
  };
}

// Extra details for one place, fetched only when it is clicked (charged per click, so cached)
export async function getDetails(item) {
  if (detailCache.has(item.id)) return detailCache.get(item.id);
  try {
    const p = item.ref;
    await p.fetchFields({ fields: DETAIL_FIELDS });
    const today = (new Date().getDay() + 6) % 7;     // Google lists hours Monday first; JavaScript counts from Sunday
    const ph = p.photos && p.photos[0];
    const by = ph && ph.authorAttributions && ph.authorAttributions[0];
    const d = {
      address: p.formattedAddress || '',
      phone: p.nationalPhoneNumber || '',
      summary: p.editorialSummary || '',
      hours: (p.regularOpeningHours?.weekdayDescriptions?.[today] || '').replace(/^[^:]+:\s*/, ''),  // drop "Monday: "
      photo: ph ? ph.getURI({ maxWidth: 480, maxHeight: 260 }) : '',
      photoBy: by ? by.displayName : '',
      photoByUri: by ? by.uri : ''
    };
    detailCache.set(item.id, d);
    return d;
  } catch (e) { console.warn('Details failed:', e); return null; }
}

// Turns typed text into a start point: free postcodes.io for UK postcodes, Google for anything else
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
