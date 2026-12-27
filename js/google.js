// ============================================================
// google.js: loads Google Maps and the parts of it the app uses
// ============================================================

// Adds Google's script to the page and waits for it, then loads the libraries we need.
// onAuthFailure runs if Google rejects the key (this can happen after loading has finished).
export function loadGoogle(key, onAuthFailure) {
  window.gm_authFailure = onAuthFailure;

  const scriptLoaded = new Promise((resolve, reject) => {
    window.__walkableReady = resolve;   // Google calls this function by name once its script is ready
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__walkableReady`;
    s.async = true;
    s.onerror = () => reject(new Error('Could not load Google Maps. Check your internet connection.'));
    document.head.appendChild(s);
  });

  return scriptLoaded.then(async () => {
    // importLibrary downloads only the parts of Google Maps we use, all at the same time
    const [maps, marker, places, routes] = await Promise.all([
      google.maps.importLibrary('maps'),
      google.maps.importLibrary('marker'),
      google.maps.importLibrary('places'),
      google.maps.importLibrary('routes')
    ]);
    return {
      Map: maps.Map, InfoWindow: maps.InfoWindow,
      AdvancedMarkerElement: marker.AdvancedMarkerElement,
      Place: places.Place,
      Route: routes.Route, RouteMatrix: routes.RouteMatrix
    };
  });
}
