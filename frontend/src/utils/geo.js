// Shared geodesic area calculation, Haversine distance, navigation URLs,
// and user-friendly HTML5 Geolocation API helpers.

const EARTH_RADIUS_M = 6378137;
const SQ_METERS_PER_ACRE = 4046.8564224;

const toRad = (deg) => (deg * Math.PI) / 180;

export function calculatePolygonAreaSqMeters(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    total +=
      (toRad(Number(p2.lng)) - toRad(Number(p1.lng))) *
      (2 + Math.sin(toRad(Number(p1.lat))) + Math.sin(toRad(Number(p2.lat))));
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function calculatePolygonAreaAcres(points) {
  const sqM = calculatePolygonAreaSqMeters(points);
  return Math.round((sqM / SQ_METERS_PER_ACRE) * 100) / 100;
}

export function calculatePolygonCentroid(points) {
  if (!Array.isArray(points) || points.length === 0) return null;
  const sum = points.reduce(
    (acc, p) => ({ lat: acc.lat + Number(p.lat), lng: acc.lng + Number(p.lng) }),
    { lat: 0, lng: 0 }
  );
  return {
    lat: Math.round((sum.lat / points.length) * 1000000) / 1000000,
    lng: Math.round((sum.lng / points.length) * 1000000) / 1000000,
  };
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))) * 100) / 100;
}

export function formatCoord(val, digits = 6) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  return Number(val).toFixed(digits);
}

export function googleMapsNavUrl(lat, lng, originLat = null, originLng = null) {
  const base = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}&travelmode=driving`;
  if (originLat != null && originLng != null) {
    return `${base}&origin=${encodeURIComponent(`${originLat},${originLng}`)}`;
  }
  return base;
}

export function osmNavUrl(lat, lng) {
  return `https://www.openstreetmap.org/directions?route=;${encodeURIComponent(`${lat},${lng}`)}`;
}

/**
 * Wraps navigator.geolocation.getCurrentPosition with clear, actionable error
 * messages for farmers when GPS permission is denied or unavailable.
 */
export function getCurrentDevicePosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('GPS is not supported on this browser or device. Please try Chrome/Safari on a smartphone or pick your field manually on the map.'));
      return;
    }

    if (
      window.location.protocol !== 'https:' &&
      !['localhost', '127.0.0.1'].includes(window.location.hostname)
    ) {
      reject(new Error('Device GPS requires a secure HTTPS connection (or localhost). Please open the site over HTTPS or tap your field directly on the map.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: Math.round(pos.coords.latitude * 1000000) / 1000000,
          longitude: Math.round(pos.coords.longitude * 1000000) / 1000000,
          accuracy: Math.round(pos.coords.accuracy * 10) / 10,
          speedKmh: pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : 0,
          timestamp: new Date(pos.timestamp).toISOString(),
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(
              new Error(
                'Location permission was denied. Please allow GPS access in your browser settings (tap the lock icon beside the address bar) and click "Get My Field Location" again, or click directly on the map to place your pin.'
              )
            );
            break;
          case err.POSITION_UNAVAILABLE:
            reject(
              new Error(
                'GPS signal is currently unavailable. Move to an open sky area away from buildings/trees, turn on Device Location (High Accuracy), and retry.'
              )
            );
            break;
          case err.TIMEOUT:
            reject(
              new Error(
                'GPS request timed out before getting a fix. Ensure Location Services are enabled and tap retry, or select your field location on the map.'
              )
            );
            break;
          default:
            reject(new Error('Unable to fetch GPS location. Please try again or mark your field on the map.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
        ...options,
      }
    );
  });
}
