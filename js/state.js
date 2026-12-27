// ============================================================
// state.js: the things several files need to share while the app runs
// ============================================================
// Keeping them in one object means every file sees the same values.

export const state = {
  key: '',            // the Google key in use
  google: null,       // Google Maps classes once loaded: Map, Place, Route, RouteMatrix and so on
  map: null,          // the map on screen
  info: null,         // the popup window on the map
  origin: null,       // the start point, { lat, lng }

  // Counters shown in the status line so you can keep an eye on costs
  placeSearches: 0,   // paid Google place lookups
  routeLookups: 0,    // paid Google walking routes
  freeLookups: 0      // free walking times from Valhalla
};
