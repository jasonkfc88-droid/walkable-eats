// ============================================================
// config.js: every setting you might want to change, in one place
// ============================================================

// Your Google Maps API key. Paste it between the quotes so every device works without typing it in.
// Only safe because the key is restricted to your web addresses and these Maps APIs,
// with daily quotas and a budget alert set in Google Cloud Console.
export const BUILT_IN_KEY = 'AIzaSyArcw5EZDSd-O1CR51gpYw9xNjDRNicNXc';

// Your Map ID from Google Cloud Console (it carries your map style, e.g. no shop and park icons).
// Linked to the "walkable eats" map style. 'DEMO_MAP_ID' is Google's test ID with the normal look.
export const MAP_ID = 'aa5e7933c8409cfd96627757';

// Walking assumptions (only used for rough estimates; real times come from Google)
export const WALK_SPEED = 1.39;   // metres per second, roughly 5 km/h
export const DETOUR = 1.3;        // streets are about 30% longer than a straight line

// Cost control
export const MAX_PLACE_SEARCHES = 12;   // most Places searches one "Find food" click may use

// Where the map starts before you pick a point
export const DEFAULT_CENTER = { lat: 51.5074, lng: -0.1278 };   // central London

// Place fields fetched for every result. These set the price tier of each search:
// rating, price level and opening hours put it in the Enterprise tier.
export const PLACE_FIELDS = ['id', 'displayName', 'location', 'primaryTypeDisplayName', 'rating', 'userRatingCount',
  'priceLevel', 'regularOpeningHours', 'utcOffsetMinutes', 'businessStatus', 'googleMapsURI', 'websiteURI'];

// Extra fields fetched only when you click a place
export const DETAIL_FIELDS = ['formattedAddress', 'nationalPhoneNumber', 'editorialSummary', 'photos', 'regularOpeningHours'];

// How Google's price levels are shown
export const PRICE = { FREE: 'Free', INEXPENSIVE: '£', MODERATE: '££', EXPENSIVE: '£££', VERY_EXPENSIVE: '££££' };
