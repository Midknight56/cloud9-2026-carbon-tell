# Data notice
Source: Sky's The Limit 2026 GRID starter data (VCT Americas and Game Changers North America, 2025 and 2026).
What is here: small totals only. teams/*.json hold, per team, map and side, where abilities start in the first 20 seconds (counts per grid cell, plus a short list per cast with the round it came from) and Operator profiles (who held it, kills with positions and times). maps.json holds map pictures drawn from cast, kill and plant positions, callout names and plant points. index.json lists teams and counts.
What is not here: no raw match file, no per-event dump, no copy of the starter tables.
Team and map names are shown as text. No logos. No game art.
valorant-callouts.json: map callout names and positions from valorant-api.com. No images.
Rebuild: set STL_DATA_DIR to the starter folder and run python serve.py --prepare-public.