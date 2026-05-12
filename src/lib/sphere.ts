import { Vector3 } from "three";

/**
 * Convert a (longitude, latitude) pair in degrees to a 3D point on a sphere
 * of the given radius. Uses the +Y up, +Z toward camera at lat=0,lon=0
 * convention.
 */
export function latLonToVec3(lonDeg: number, latDeg: number, radius = 1): Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return new Vector3(
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  );
}
