// ============================================================
// config.js: every setting you might want to change, in one place
// ============================================================

// Your Google Maps API key. Only safe in a public file because the key is restricted to your
// web addresses and to these Maps APIs, with a budget alert set in Google Cloud Console.
export const BUILT_IN_KEY = 'AIzaSyArcw5EZDSd-O1CR51gpYw9xNjDRNicNXc';

// Your Map ID from Google Cloud Console (it carries your light and dark map styles).
export const MAP_ID = 'aa5e7933c8409cfd96627757';

// ---------- Free open data services (no key, no cost) ----------
// OpenStreetMap restaurant data. Volunteer run, so we try each copy in turn if one is busy.
export const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];
// Valhalla: open source routing on OpenStreetMap, run by the FOSSGIS community.
// Used for the walkable area and the walking time to every place.
export const VALHALLA_URL = 'https://valhalla1.openstreetmap.de';
export const VALHALLA_MAX_TARGETS = 99;   // the server allows 100 locations per request (1 start + 99 places)

// ---------- Money ----------
// Booking button, shown only for places Google says take reservations. {name}, {lat} and {lng}
// are filled in for each place; metroId=72 keeps OpenTable's search in London.
// When you join OpenTable's affiliate programme, add your reference to the end of this link.
export const BOOKING_URL = 'https://www.opentable.co.uk/s?term={name}&metroId=72&latitude={lat}&longitude={lng}';

// ---------- Visitor numbers ----------
// Your GoatCounter site code (the "walkableeats" part of walkableeats.goatcounter.com).
// Leave empty to switch analytics off.
export const GOATCOUNTER_CODE = '';

// ---------- Walking and map ----------
export const WALK_SPEED = 1.39;   // metres per second, roughly 5 km/h (only for rough estimates)
export const DETOUR = 1.3;        // streets are about 30% longer than a straight line
export const DEFAULT_CENTER = { lat: 51.5074, lng: -0.1278 };   // central London
export const TIME_TICKS = [5, 10, 15, 20, 25, 30];              // tappable marks under the slider

// ---------- What can be searched ----------
// The type tiles. Each lists the OpenStreetMap tags it searches: [tag, values separated by |]
export const TYPES = [
  { label: 'All', icon: 'grid', osm: [['amenity', 'restaurant|cafe|fast_food|pub|bar|food_court|ice_cream'], ['shop', 'bakery|coffee']] },
  { label: 'Dine', icon: 'utensils', osm: [['amenity', 'restaurant|food_court']] },
  { label: 'Café', icon: 'cup', osm: [['amenity', 'cafe|ice_cream'], ['shop', 'bakery|coffee']] },
  { label: 'Quick', icon: 'burger', osm: [['amenity', 'fast_food']] },
  { label: 'Drinks', icon: 'beer', osm: [['amenity', 'pub|bar']] }
];

// Cuisine chips: matched against each place's OpenStreetMap cuisine tag and its name
export const CUISINES = ['Any', 'Italian', 'Japanese', 'Indian', 'Chinese', 'Thai', 'Turkish', 'Mexican', 'Pizza', 'Burger', 'Vegan'];

// Fields fetched from Google only when a place is tapped (one lookup per tap, remembered after)
export const DETAIL_FIELDS = ['id', 'location', 'rating', 'userRatingCount', 'priceLevel', 'regularOpeningHours',
  'utcOffsetMinutes', 'websiteURI', 'formattedAddress', 'nationalPhoneNumber', 'editorialSummary', 'photos', 'isReservable'];

// How Google's price levels are shown
export const PRICE = { FREE: 'Free', INEXPENSIVE: '£', MODERATE: '££', EXPENSIVE: '£££', VERY_EXPENSIVE: '££££' };
