// Geodesic area math, Haversine distance, escaping & HTML5 Geolocation API
window.SF_GEO = (function () {
  const EARTH_RADIUS_M = 6378137;
  const SQ_METERS_PER_ACRE = 4046.8564224;
  const toRad = (d) => (d * Math.PI) / 180;

  function esc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function polygonAreaSqM(pts) {
    if (!Array.isArray(pts) || pts.length < 3) return 0;
    let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      total += (toRad(Number(p2.lng)) - toRad(Number(p1.lng))) *
        (2 + Math.sin(toRad(Number(p1.lat))) + Math.sin(toRad(Number(p2.lat))));
    }
    return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  }

  function polygonAreaAcres(pts) {
    return Math.round((polygonAreaSqM(pts) / SQ_METERS_PER_ACRE) * 100) / 100;
  }

  function centroid(pts) {
    if (!Array.isArray(pts) || pts.length === 0) return null;
    const s = pts.reduce((a, p) => ({ lat: a.lat + Number(p.lat), lng: a.lng + Number(p.lng) }), { lat: 0, lng: 0 });
    return {
      lat: Math.round((s.lat / pts.length) * 1000000) / 1000000,
      lng: Math.round((s.lng / pts.length) * 1000000) / 1000000,
    };
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))) * 100) / 100;
  }

  function fmt(val, digits = 6) {
    if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) return '—';
    return Number(val).toFixed(digits);
  }

  function navUrl(destLat, destLng, origLat, origLng) {
    let url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${destLat},${destLng}`)}&travelmode=driving`;
    if (origLat != null && origLng != null) {
      url += `&origin=${encodeURIComponent(`${origLat},${origLng}`)}`;
    }
    return url;
  }

  function getDeviceGPS() {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('GPS is not supported by this browser/device. Try Chrome/Safari on a phone or tap your field on the map.'));
        return;
      }
      if (location.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) {
        reject(new Error('Device GPS requires HTTPS or localhost. Open this site via HTTPS or tap directly on the map.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({
          latitude: Math.round(pos.coords.latitude * 1000000) / 1000000,
          longitude: Math.round(pos.coords.longitude * 1000000) / 1000000,
          accuracy: Math.round(pos.coords.accuracy * 10) / 10,
          speedKmh: pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : 0,
          updatedAt: new Date().toISOString(),
        }),
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(new Error('Location permission denied. Allow GPS access in your browser site settings and tap "Get My Field Location" again, or click on the map to set your pin.'));
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            reject(new Error('GPS signal unavailable. Move outdoors to open sky, enable High Accuracy Location, and retry.'));
          } else if (err.code === err.TIMEOUT) {
            reject(new Error('GPS request timed out. Ensure Location Services are ON and try again.'));
          } else {
            reject(new Error('Unable to read GPS location. Try again or tap your field on the map.'));
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }

  return { esc, polygonAreaSqM, polygonAreaAcres, centroid, haversineKm, fmt, navUrl, getDeviceGPS };
})();
