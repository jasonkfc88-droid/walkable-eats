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
// Booking. "Book a table" shows for places Google says take reservations, and opens the place's
// Google Maps page, whose Reserve button covers every booking system (OpenTable, TheFork,
// SevenRooms, the restaurant's own). Once you are an OpenTable affiliate, put your Partnerize
// tracking link here (with {name} where the restaurant name goes) and restaurants that are on
// OpenTable can be sent there instead, so you earn commission.
export const OPENTABLE_AFFILIATE_URL = '';

// ---------- Visitor numbers ----------
// Your GoatCounter site code (the "walkable" part of walkable.goatcounter.com).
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
  'utcOffsetMinutes', 'websiteURI', 'formattedAddress', 'nationalPhoneNumber', 'editorialSummary', 'photos', 'isReservable', 'googleMapsURI'];

// What a place serves and offers, shown as "Good to know" tags. These sit in the same Google price
// band as the summary above, so asking for them costs nothing extra. Label for each field:
export const SERVES = {
  servesBreakfast: 'Breakfast', servesBrunch: 'Brunch', servesLunch: 'Lunch', servesDinner: 'Dinner',
  servesVegetarianFood: 'Vegetarian options', servesCoffee: 'Coffee', servesDessert: 'Desserts',
  servesBeer: 'Beer', servesWine: 'Wine', servesCocktails: 'Cocktails',
  hasDineIn: 'Dine in', hasTakeout: 'Takeaway', hasDelivery: 'Delivery', hasOutdoorSeating: 'Outdoor seating'
};

// How Google's price levels are shown
export const PRICE = { FREE: 'Free', INEXPENSIVE: '£', MODERATE: '££', EXPENSIVE: '£££', VERY_EXPENSIVE: '££££' };
