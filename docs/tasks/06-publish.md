# Task 06: write the public data files for the scouting screen

Repo: carbon-tell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/publish.py` and a `--prepare-public` option in `serve.py`. Together they rebuild `public-data/` from the starter data: read all series, build map pictures, utility cards and Operator profiles, and write small JSON files that the static site loads. No raw match file and no per-event dump ever goes into the repo.

## Files
- New: `analysis/publish.py`
- New: `tests/test_publish.py`
- Change: `serve.py` (add the option only; keep every existing option working)
- Change: `public-data/DATA-NOTICE.md` (replace, text below)
- Change nothing else.

## `analysis/publish.py`
`build_public(rounds, facts, callouts, min_casts=8)` -> `{relative file name: JSON friendly object}`. `callouts` is the whole callout table (the top-level object with the "maps" key). `facts` is keyed `(sid, gid, rid)` (what `analysis.collect.collect` returns). Steps:
1. `bounds[map]`: the first non-None `bounds` found in the facts for that map name (use the round's `map`).
2. `names[map] = analysis.mapdata.cell_names(map, bounds[map], callouts)` for each map with bounds.
3. Points per map for the density picture: every use with `quality == "ok"` and an `origin` in the rounds (already normalised), every kill position (killer and victim) from the facts, and every plant position from the facts, all normalised with `mapdata.normalize(bounds, x, y)` (use `[nx, ny]` pairs directly for the uses). Plants per map: normalised plant positions. `maps.json` = `{map: mapdata.map_entry(map, bounds, callouts, points, plants)}`.
4. `cards = analysis.scout.utility_cards(rounds, names, min_casts=min_casts)`; `profiles = analysis.operator.operator_profiles(rounds, facts)`.
5. Team files: group cards and profiles by `(team, circuit)`. Slug: lower case, letters and digits only, other runs of characters become one dash, no leading or trailing dash; when two different `(team, circuit)` pairs give the same slug, add `-<circuit lower case>`. File `teams/<slug>.json` holds `{"team","circuit","slug","utility": [cards], "operator": [profiles]}`.
6. `index.json`: `{"teams": [...], "maps": [sorted map names with a maps.json entry], "counts": {"rounds","series","teams","utilityCards","operatorProfiles"}, "range": [first date, last date], "report": {}, "generated": "", "featured": [...]}`. Each team entry: `{"name","circuit","slug","rounds","series","maps": [sorted],"cards","profiles","dates":[first,last],"isCloud9": name contains "cloud9" (case insensitive),"facedCloud9": the team played a round against a Cloud9 team}`. Teams sorted: Cloud9 teams first, then teams that faced Cloud9, then the rest, each part by name. `rounds` and `series` count rounds where the team appears (all rounds, not only rounds with cards). `featured`: up to 6 headline entries `{"team","circuit","slug","map","side","agent","ability","headline","n","share"}` taken from cards of Cloud9 teams with `n >= 20` and `badge == "solid"`, sorted by share (highest first), then n; at most 2 per team. If fewer than 3 qualify, fill from any Cloud9 card with `n >= 12`.

`write_public(files, folder, report)`: write each file with `json.dumps(obj, separators=(",", ":"), ensure_ascii=False, sort_keys=True)`, UTF-8, atomically (`.partial` then rename), creating `teams/` as needed. Put `report` and `generated` (UTC date string `YYYY-MM-DD`) into `index.json` before writing. Refuse a folder that is not inside this repo's `public-data` (ValueError). After writing, delete any `teams/*.json` file in the folder that was not just written (so a rebuild leaves no stale team). Raise ValueError when any single file is over 3 MB or the total is over 40 MB (check before writing, write nothing).

## `serve.py`
Add `--prepare-public`: `from analysis import collect, publish`, `rounds, facts, report = collect.collect()`, `files = publish.build_public(rounds, facts, callouts)` with `callouts` loaded from `public-data/valorant-callouts.json`, then `publish.write_public(files, <repo>/public-data, report)`. Print: rounds, series, teams, cards, profiles, total bytes written. Refuse when `--prepare` or `--source` is also given. It needs `STL_DATA_DIR`, as the other prepare option does. Do not remove `valorant-callouts.json` or `DATA-NOTICE.md` from `public-data`.

## DATA-NOTICE.md (replace the file with this text)
```
# Data notice
Source: Sky's The Limit 2026 GRID starter data (VCT Americas and Game Changers North America, 2025 and 2026).
What is here: small totals only. teams/*.json hold, per team, map and side, where abilities start in the first 20 seconds (counts per grid cell, plus a short list per cast with the round it came from) and Operator profiles (who held it, kills with positions and times). maps.json holds map pictures drawn from cast, kill and plant positions, callout names and plant points. index.json lists teams and counts.
What is not here: no raw match file, no per-event dump, no copy of the starter tables.
Team and map names are shown as text. No logos. No game art.
valorant-callouts.json: map callout names and positions from valorant-api.com. No images.
Rebuild: set STL_DATA_DIR to the starter folder and run python serve.py --prepare-public.
```

## Tests first (synthetic, no real data)
1. `build_public` on a small synthetic set (build two teams with 12 rounds each on "haven", a fake callout table, facts with bounds, kills, plants, operators) returns `index.json`, `maps.json` and `teams/<slug>.json` files; `index.json` lists Cloud9 first.
2. Slug rules: "Cloud9 GC" gives "cloud9-gc"; two teams that collide get the circuit suffix.
3. `write_public` writes files `json.loads` can read; removes a stale `teams/old.json`; refuses a folder outside `public-data`; refuses a file over 3 MB.
4. `featured` has at most 2 per team and only Cloud9 teams.
5. `serve.py --prepare-public --prepare x` exits with an error (see `tests/test_access.py` for how access tests run the parser).

## Done when
New tests pass, old tests pass, only the files listed change.
