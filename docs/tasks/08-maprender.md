# Task 08: draw the map (SVG strings, no DOM)

Repo: carbon-tell. TypeScript compiles `src/*.ts` to `web/*.js` (`npm run build`). Node 24 runs tests.

## Goal
Add `src/maprender.ts`. Pure functions that return SVG text for one map, drawn only from `public-data/maps.json` and from the counts of a card or an Operator profile. No game art. The look is a field notebook: warm paper, ink in green, rust for the team's own marks, soft green-grey for others.

## Files
- New: `src/maprender.ts`
- New: `tests/maprender.test.mjs` (Node test runner, imports `../web/maprender.js`)
- Change: `package.json`: add the script `"test:map": "npm run build && node --test tests/maprender.test.mjs"`. Nothing else in it.
- Read `src/model.ts` for the types (`MapEntry`, `Card`, `Profile`, `cellOf`). Do not edit `src/model.ts` or `src/app.ts`.

## Data (read the real `public-data/maps.json`, a few lines only)
`MapEntry`: `{bounds, callouts:[{name,region,super,nx,ny}], cellNames:[144], density:{size:64,cells:[4096]}, plants:[[nx,ny]]}`. A point `(nx, ny)` is drawn at screen `x = ny * W`, `y = (1 - nx) * H` (minimap orientation). The 12 by 12 cell `(ix, iy)` (`ix` from `nx`, `iy` from `ny`) covers screen `x` from `iy / 12 * W` to `(iy + 1) / 12 * W` and `y` from `(1 - (ix + 1) / 12) * H` to `(1 - ix / 12) * H`.

## Functions
- `toScreen(nx, ny, size = 600)` -> `{x, y}` as above.
- `cellRect(ix, iy, size = 600)` -> `{x, y, w, h}`.
- `mapSvg(entry, layers, options = {})` -> a string `<svg viewBox="0 0 {size} {size}" ...>`. `options.size` defaults to 600; `options.label` is the accessible label (`role="img"` and `aria-label`; default `"Map drawn from match positions"`); `options.title` adds a `<title>`. `layers` (all optional):
  - `cells?: Record<string, number>` (key "x,y"): own counts. Draw a filled circle at each cell centre, radius `6 + 14 * sqrt(n / maxN)`, fill rust `#b24925` at 0.75 opacity, with the count in the circle when `n >= 2` (class `cell-count`, tabular figures).
  - `peers?: Record<string, number>`: other teams' counts. Draw a ring (stroke `#5d7f64`, no fill, dashed) at the same centres, radius `4 + 14 * sqrt(n / maxPeer)`, opacity 0.7, in a group `<g class="acetate">`.
  - `leader?: [number, number]`: draw a 3px ink box (`#263d2a`) around that cell and give the `<rect>` the class `leader`.
  - `selected?: [number, number]`: a thicker rust box, class `selected`.
  - `zone?: [number, number]` (3 by 3 zone, `[gx, gy]` over the picture with `gx` the horizontal index 0 to 2 and `gy` the vertical index 0 to 2 on screen): a translucent rectangle, class `zone`. 
  - `lines?: {from: [nx, ny], to: [nx, ny], kind: "own" | "against"}[]`: arrows from `from` to `to`; own in rust, against in green; use one `<marker>` per colour defined once in `<defs>`; stroke width 1.6, opacity 0.55. Draw at most 400 lines (the first 400).
  - `plants?: boolean`: draw `entry.plants` as small ink dots (radius 2.2, opacity 0.35).
  - `labels?: "sites" | "all" | "none"` (default "sites"): "sites" labels only callouts whose `region` is "Site" or "Spawn", in bold; "all" labels every callout in 9px; callout text is placed at its position with a paper-coloured halo (`paint-order: stroke; stroke: #f6eedc; stroke-width: 3px`). Escape every name.
- Always draw first: the paper rectangle `#f6eedc`, the density picture (each of the 64 by 64 cells with a count above 0 is a `<rect>` of `size/64` pixels, fill `#7d8a64`, opacity `min(0.55, 0.12 + 0.5 * sqrt(count / maxCount))`; merge neighbours in a row into one rect to keep the string small), then a faint 12 by 12 grid (`#263d2a` at 0.12, 1px), then the layers above in the order: peers, cells, lines, plants, zone, leader, selected, labels.
- `esc(text)`: HTML escape for `& < > " '`.
- `cellKeyAt(x, y, size = 600)` -> `"ix,iy"`: the cell under a screen point (the inverse of `cellRect`), clamped to 0 to 11.

## Tests first
Test `toScreen` (`(0.25, 0.75)` gives `{x: 450, y: 450}` at 600), `cellRect` and `cellKeyAt` round trip for all 144 cells, `mapSvg` on a tiny synthetic entry (density 4 by 4 is not allowed: build a full 64 by 64 array with a few non-zero cells): the output starts with `<svg`, contains `role="img"`, has exactly one `leader` rect when given, has the right number of `<line` or `<path` elements for `lines` (and caps at 400), escapes a callout named `A <Main> & "B"`, draws `cell-count` text only for counts of 2 or more, and is deterministic (same input, same string). Also load the real `public-data/maps.json`, render `haven` with `labels: "sites"` and check the string is under 60,000 characters and holds the text "A Site" or another Site label.

## Done when
`npm run test:map` passes. Only the listed files change.
