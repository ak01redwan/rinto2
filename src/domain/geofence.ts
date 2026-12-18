/**
 * Rinto Al Mukalla GPS Geofencing Engine
 * Uses ray-casting point-in-polygon check over the Al Mukalla municipal boundary.
 */

import type { GeofencePoint, GeofenceZone } from './types';

export const AL_MUKALLA_GEOFENCE: GeofenceZone = {
  id: 'geo_mukalla_core',
  name_ar: 'نطاق المكلا المعتمد (فوة — الشرج — الديس — المكلا القديمة — خلف)',
  name_en: 'Al Mukalla Approved Zone (Fuwwah — Al-Sharj — Al-Dis — Old Mukalla — Khalaf)',
  is_active: true,
  polygon: [
    { lat: 14.480, lng: 49.020 }, // Southwest (Fuwwah Coast)
    { lat: 14.565, lng: 49.020 }, // Northwest (Fuwwah Heights)
    { lat: 14.585, lng: 49.115 }, // North (Al-Dis / Buwaysh)
    { lat: 14.570, lng: 49.190 }, // Northeast (Khalaf / Port Road)
    { lat: 14.505, lng: 49.180 }, // Southeast (Khalaf Coast)
    { lat: 14.495, lng: 49.105 }, // South (Al-Mukalla Corniche)
  ],
};

/**
 * Standard ray-casting point-in-polygon check.
 * Returns true if (lat, lng) lies inside the approved Al Mukalla geofence polygon.
 */
export function isPointInsideGeofence(
  point: GeofencePoint,
  polygon: GeofencePoint[]
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;

    if (intersect) inside = !inside;
  }
  return inside;
}

export function evaluateTelemetryGeofence(
  point: GeofencePoint,
  zone: GeofenceZone = AL_MUKALLA_GEOFENCE
): { inside: boolean; alert_triggered: boolean } {
  if (!zone.is_active) {
    return { inside: true, alert_triggered: false };
  }
  const inside = isPointInsideGeofence(point, zone.polygon);
  return {
    inside,
    alert_triggered: !inside,
  };
}
