# Task 02: draw each map from data and name its cells with callouts

Repo: carbon-tell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/mapdata.py`. For each map it builds what the screen needs to draw the map from positions in the data (casts, kills and plants), to name any of the 12 by 12 grid cells by its nearest callout, and to place callout labels on the picture. No game art is used anywhere.

## Files
- New: `analysis/mapdata.py`
- New: `tests/test_mapdata.py`
- New: `public-data/valorant-callouts.json` (copy, unchanged, from the lead's callout table (names and positions from valorant-api.com))
- New: `public-data/DATA-NOTICE.md` with exactly this text (the lead extends it later):
```
# Data notice
This folder holds small totals computed from the Sky's The Limit 2026 GRID starter data (VCT Americas and Game Changers North America, 2025 and 2026).
It holds no raw match file and no per-event dump.
valorant-callouts.json: map callout names and positions from valorant-api.com. No images.
```
- Change nothing else.

The callout table shape: `{"source","fetched","note","maps":{"<map lower case>":{"callouts":[{"region":"Main","super":"A","x":5321.6,"y":-4710.1}, ...]}}}`. Coordinates are game units in the same frame as the feed positions. `region == "Site"` is a bomb site. A `region == "Spawn"` callout has a `super` of "Attacker Side" or "Defender Side". Map bounds look like `{"min": {"x": -500.0, "y": -6100.0}, "max": {"x": 11250.0, "y": 6550.0}}`.

## Write the tests first. Show them fail. Then write the code.

## Functions
- `callout_label(callout)`: `{"region":"Site","super":"A"}` -> "A Site"; `{"region":"Spawn","super":"Attacker Side"}` -> "Attacker Spawn"; `{"region":"Spawn","super":"Defender Side"}` -> "Defender Spawn"; `{"region":"Main","super":"A"}` -> "A Main"; `{"region":"Catwalk","super":"Mid"}` -> "Mid Catwalk".
- `normalize(bounds, x, y)` -> `(nx, ny)` floats from 0 to 1 using the bounds, or `None` when either value is outside 0 to 1 or any input is None.
- `to_world(bounds, nx, ny)` -> `(x, y)` (the inverse).
- `cell_names(map_name, bounds, callouts, size=12)` -> list of `size * size` labels, index `iy * size + ix`. For each cell, take its center, convert to world units, and pick the nearest callout (straight world distance) of that map; ties go to the callout that comes first in the table. A map missing from the table gives the label `"cell " + letter-number` like "C4" (column letter A to L, row number 1 to 12).
- `density_grid(points, size=64)` -> `{"size": 64, "cells": [counts, row-major, iy * size + ix]}` from normalized points (ignore points outside 0 to 1; a value of exactly 1 goes to the last cell).
- `map_entry(map_name, bounds, callouts, points, plants)` -> JSON friendly dict:
  `{"bounds": bounds, "callouts": [{"name": label, "region": ..., "super": ..., "nx": ..., "ny": ...}], "cellNames": [...144 labels...], "density": {...}, "plants": [[nx, ny], ...]}`.
  `callouts` keeps only callouts inside the map (normalize works), nx and ny rounded to 4 decimals. `plants` is a list of normalized plant positions rounded to 3 decimals, plants outside the map dropped, sorted. `points` and `plants` arrive as normalized `(nx, ny)` pairs.

## Tests (synthetic only)
1. `callout_label` for the five cases above.
2. `normalize` and `to_world` round trip; outside values and None give None.
3. `cell_names` on a fake two-callout map: the cell nearest each callout gets its label; a map not in the table gives "A1" for the first cell (ix 0, iy 0) and "L12" for the last.
4. `density_grid`: counts add up to the number of valid points; a point at exactly (1.0, 1.0) lands in the last cell; outside points are ignored.
5. `map_entry` on the fake map returns the five keys, plants sorted and rounded, and `json.dumps` accepts it.
6. Reads `public-data/valorant-callouts.json` and checks that "haven" and "lotus" each have three "Site" callouts.

## Done when
New tests pass. Old tests pass. Only the files listed change.
