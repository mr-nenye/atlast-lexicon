# Atlas Lexicon

An interactive 3D dictionary globe. Each dot on the planet's land surface is a clickable English word — drag to rotate, click a dot to see the definition, contribute your own synonyms.

## Stack

- Vite + React + TypeScript
- `@react-three/fiber` + `three` for the 3D globe
- Tailwind CSS v4 (via `@tailwindcss/vite`)
- TopoJSON world atlas for land masking

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## How it's built

- `scripts/generate-dots.mjs` samples a uniform grid on the sphere and keeps only points that fall on land (using `world-atlas/land-110m.json` + `d3-geo`). Output is committed at `src/data/dots.json` (~9,800 dots).
- `src/data/words.ts` is a curated pool of ~200 dictionary entries (word + part of speech + definition).
- `src/lib/wordmap.ts` shuffles the pool once per page load and assigns each dot a stable word for that session. Refresh = new mapping.
- `src/components/DotGlobe.tsx` renders the dots as a single `THREE.Points` mesh with a tiny custom shader (soft circular splats, hover/select highlights, a pulsing selected state). Drag rotates the globe with inertia (`0.94` damping); auto-rotation resumes 2 seconds after release.
- `src/components/InfoPanel.tsx` is the side panel — synonym input clears on submit and the most-recent chip pops in with a small confirmation animation.

## Regenerating the dot grid

Edit `LAT_STEP` / `LON_STEP` in `scripts/generate-dots.mjs` to change density, then:

```bash
node scripts/generate-dots.mjs
```

Smaller steps = more dots = denser globe (and slower interaction).
