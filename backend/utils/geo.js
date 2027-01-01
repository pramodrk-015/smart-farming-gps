// Spherical geometry helpers (polygon area in acres & Haversine distance)

const EARTH_RADIUS_M = 6378137;
const SQ_METERS_PER_ACRE = 4046.8564224;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates approximate spherical polygon area in square meters
 * using the standard geodesic Shoelace approximation.
 */
function calculatePolygonAreaSqMeters(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const lon1 = toRad(Number(p1.lng));
    const lat1 = toRad(Number(p1.lat));
    const lon2 = toRad(Number(p2.lng));
    const lat2 = toRad(Number(p2.lat));
    total += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

function calculatePolygonAreaAcres(points) {
  const sqM = calculatePolygonAreaSqMeters(points);
  return Math.round((sqM / SQ_METERS_PER_ACRE) * 100) / 100;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))) * 100) / 100;
}

module.exports = {
  calculatePolygonAreaSqMeters,
  calculatePolygonAreaAcres,
  haversineKm,
};
