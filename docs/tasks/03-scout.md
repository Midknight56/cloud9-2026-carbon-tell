# Task 03: utility scouting cards for any team

Repo: carbon-tell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/scout.py`. For every team in the data it finds, per map and side and agent and ability, where that team most often starts the ability in the opening 20 seconds. It names the spot with a callout, compares the team with all other teams, and keeps the rounds behind the numbers. The old `analysis/origins.py` stays untouched: you may import its helpers `grid`, `tally`, `sensitive` from it.

## Files
- New: `analysis/scout.py`
- New: `tests/test_scout.py`
- Change nothing else.

## Inputs (pure data, no file reading)
- `rounds`: list of dicts as `analysis.reader.series(row, spatial=True)` returns: `sid`, `gid`, `rid`, `round`, `number`, `date`, `map` (lower case), `circuit` ("VCT"/"GC"), `patch`, `teams` (list of `{id, name, side, roster, agents}`; `side` is "attacker" or "defender"; `agents` is the team's five agent names), `uses` (list of `{team, agent, ability, ms, origin, quality}`; `ms` is under 20000; `origin` is `[nx, ny]` with 0 to 1 values or None; `quality` "ok" when usable).
- `names`: `{map: [144 cell labels]}`; label index is `iy * 12 + ix` (from `analysis.mapdata.cell_names`).

## Definitions
- Team key: the team `name` (string).
- Side words: "attacker" is "attack", "defender" is "defence".
- A **first cast**: for one round, one team, one `(agent, ability)`, the use with the smallest `ms`. A first cast is **valid** when `quality == "ok"` and `origin` is not None.
- **eligible rounds** of a card: rounds in which the team played that map, that side, and had that agent in `agents`.
- Cell: `(x, y)` from `analysis.origins.grid` logic: `axis(value) = min(11, floor(12 * value))`.

## Function
`utility_cards(rounds, names, min_casts=8, min_series=2)` -> list of card dicts, one per `(team, map, side, agent, ability)` with at least `min_casts` valid first casts from at least `min_series` series. Each card:
```
{"team","circuit","map","side","agent","ability","abilityName","eligible","recorded","n","series",
 "dates":[first,last],"patches":[sorted],
 "cells":[[x,y,n],...],            # tally of the team's valid first casts, as origins.tally returns
 "leader":[x,y],"leaderN","share", # most used cell (ties: smaller y, then smaller x); share = leaderN / n
 "callout": names[map][leader y * 12 + leader x],
 "alternatives":[{"cell":[x,y],"callout","n"}, ...up to 2 more cells with n >= 2, most used first],
 "peers":[[x,y,n],...],"peerN","peerTeams","peerShare",   # same tally for ALL OTHER teams' valid first casts of the same (map, side, agent, ability); peerShare = peers in the leader cell / peerN or None
 "badge": "solid" | "fragile" | "alone",
 "refs":[[sid, number, round, date, opp, patch], ...],
 "casts":[[refIndex, nx1000, ny1000, ms], ...],           # every valid first cast of the team: nx1000 = round(nx*1000)
 "headline": str}
```
- `recorded`: rounds of the team with a first cast of the ability (valid or not). `eligible >= recorded >= n`.
- `abilityName`: the ability id with dashes replaced by spaces and each word capitalised ("poison-cloud" becomes "Poison Cloud").
- `badge`: call `origins.sensitive(team_points, peer_points, leader)` (points are the `origin` lists). When there are no peer casts the badge is "alone". Otherwise "fragile" if the result says `lost` or `unstable`, else "solid".
- `refs` lists one entry per distinct round of the team's valid first casts (sorted by date, sid, number, round); `opp` is the other team's name.
- `headline`: `"{team} most often ({pct}%) starts {agent title}'s {abilityName} at {callout} on {map title} {side}: {leaderN} of {n} rounds, {series} series."` where `pct` is `round(100 * share)`. Example: "Cloud9 most often (57%) starts Viper's Poison Cloud at A Main on Haven attack: 28 of 49 rounds, 5 series." Agent and map names are capitalised words (title case; "kay/o" becomes "Kay/O").
- Sort the result by `(team, map, side, agent, ability)`.
- Teams with the same name but different `circuit` are different teams: the key is `(name, circuit)`; carry `circuit` on the card.

## Tests to write first (synthetic only)
1. 12 rounds, one team on attack on "haven" with agent "viper": 9 first casts of "poison-cloud" at `[0.51, 0.52]` (cell 6,6) and 3 at `[0.05, 0.05]`, over 3 series. One card; `n == 12`, `leader == [6, 6]`, `leaderN == 9`, `share == 0.75`, headline matches the form above with the callout from a fake `names`.
2. A second use of the same ability in a round is ignored (only the first counts); a use with `quality != "ok"` counts in `recorded` but not in `n`.
3. A team with 7 valid casts gets no card; a team with 8 casts from 1 series gets no card.
4. Peer tally: another team's casts of the same ability appear in `peers` and `peerN`, not in `cells`.
5. No peers: badge is "alone", `peerShare` is None.
6. `casts` entries look like `[0, 510, 520, ms]` and `refs[0]` has the six fields.
7. `json.dumps` accepts the result.
8. A cast at `[1.0, 1.0]` lands in cell (11, 11).

## Done when
New tests pass, old tests pass, only the two files change.
