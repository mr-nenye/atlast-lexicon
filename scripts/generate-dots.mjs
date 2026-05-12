import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";
import { geoContains } from "d3-geo";

const __dirname = dirname(fileURLToPath(import.meta.url));

const topo = JSON.parse(
  readFileSync(
    resolve(__dirname, "../node_modules/world-atlas/land-110m.json"),
    "utf-8",
  ),
);
const land = feature(topo, topo.objects.land);

// Build a uniform grid of candidate points on the sphere. Latitude in
// [-85, 85] avoids polar singularities; longitude in [-180, 180].
// LAT_STEP / LON_STEP control density.
const LAT_STEP = 1.1; // degrees
const LON_STEP = 1.1;

const dots = [];
for (let lat = -85; lat <= 85; lat += LAT_STEP) {
  // Distribute longitude points based on latitude (Fibonacci-style spacing
  // for more even coverage on a sphere).
  const latRad = (lat * Math.PI) / 180;
  const circumferenceFactor = Math.cos(latRad);
  if (circumferenceFactor < 0.05) continue;
  const lonCount = Math.max(8, Math.round(360 / LON_STEP * circumferenceFactor));
  const lonStep = 360 / lonCount;
  for (let i = 0; i < lonCount; i++) {
    const lon = -180 + i * lonStep;
    if (geoContains(land, [lon, lat])) {
      dots.push([
        Math.round(lon * 100) / 100,
        Math.round(lat * 100) / 100,
      ]);
    }
  }
}

console.log(`Generated ${dots.length} land dots`);

writeFileSync(
  resolve(__dirname, "../src/data/dots.json"),
  JSON.stringify(dots),
);
