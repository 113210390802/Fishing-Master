# Expanded specimen plates

The historical fish illustrations in this directory were retrieved from Wikimedia
Commons on 2026-12-04. Each selected file is marked **Public domain** on its source
page. `sources.json` preserves the exact original file URL, source page, artist and
credit metadata; this provenance file is also included in the micro-app package.
The collection includes NOAA / US Fish Commission and University of Washington
Freshwater and Marine Image Bank plates, and older natural-history illustrations.

The files named `plate_*.webp` are derivatives with paper backgrounds, disconnected
captions and scale rules removed. `plates.json` stores the corresponding mouth
and tail coordinates. Original source files are retained for inspection.

Rebuild the local plates with:

```powershell
node tools/prepare-species-plates.cjs
node tools/bake-species.cjs
```

The first step needs `sharp` (`SHARP_MODULE` can supply its path); the second needs
Playwright and Chrome (`PLAYWRIGHT_MODULE` can supply its path). Neither is needed
to play the game. Both tools work from the checked-in files without network access.

Related game species share anatomical plates, with separately configured palettes,
markings and proportions. These are stylized game variants rather than exact
taxonomic illustrations of every named species. Every variant is baked into the
offline `js/art-bundle.js`, including landmarks that follow the same body scaling.
The game's original illustrations and their original save IDs remain in use.
