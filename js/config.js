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
export const PLACE_FIELDS = ['id', 'displayName', 'location', 'primaryType', 'types', 'primaryTypeDisplayName', 'rating', 'userRatingCount',
  'priceLevel', 'regularOpeningHours', 'utcOffsetMinutes', 'businessStatus', 'googleMapsURI', 'websiteURI'];

// Extra fields fetched only when you click a place
export const DETAIL_FIELDS = ['formattedAddress', 'nationalPhoneNumber', 'editorialSummary', 'photos', 'regularOpeningHours'];

// The type tiles: label, icon name (see icons.js) and the Google place types each one searches
export const TYPES = [
  { label: 'All', icon: 'grid', types: 'restaurant,cafe,coffee_shop,fast_food_restaurant,meal_takeaway,bar,pub,bakery' },
  { label: 'Dine', icon: 'utensils', types: 'restaurant' },
  { label: 'Café', icon: 'cup', types: 'cafe,coffee_shop,bakery' },
  { label: 'Quick', icon: 'burger', types: 'fast_food_restaurant,meal_takeaway' },
  { label: 'Drinks', icon: 'beer', types: 'bar,pub' }
];

// Cuisine chips: matched against each place's name and type (e.g. "Japanese Restaurant")
export const CUISINES = ['Any', 'Italian', 'Japanese', 'Indian', 'Chinese', 'Thai', 'Turkish', 'Mexican', 'Pizza', 'Burger', 'Vegan'];

// The tappable marks under the walking time slider
export const TIME_TICKS = [5, 10, 15, 20, 25, 30];

// Which icon each kind of place gets on the map and in the list.
// Checked in order against the place's Google types; the first match wins.
export const CATEGORIES = [
  { icon: 'cup', types: ['cafe', 'coffee_shop', 'bakery', 'tea_house', 'cafeteria', 'dessert_shop', 'ice_cream_shop'] },
  { icon: 'beer', types: ['bar', 'pub', 'wine_bar', 'night_club', 'cocktail_bar'] },
  { icon: 'burger', types: ['fast_food_restaurant', 'meal_takeaway', 'hamburger_restaurant', 'sandwich_shop', 'food_court'] },
  { icon: 'pizza', types: ['pizza_restaurant'] }
];
export const DEFAULT_CATEGORY_ICON = 'utensils';   // restaurants and anything else

// How Google's price levels are shown
export const PRICE = { FREE: 'Free', INEXPENSIVE: '£', MODERATE: '££', EXPENSIVE: '£££', VERY_EXPENSIVE: '££££' };
