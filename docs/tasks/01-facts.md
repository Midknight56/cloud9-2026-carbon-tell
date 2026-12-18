# Task 01: read kills, plants and Operator holders from a series feed

Repo: carbon-tell. Branch: task/facts (already created). Python 3.12 with orjson and zstandard. Run tests with:
`python -m unittest discover -s tests`

## Goal
Add `analysis/facts.py`. It reads one VALORANT series feed and returns, for every round whose freeze time ended: the map and its bounds, the sides, the plant, the winner, every kill (with weapon and both positions) and every player who held an Operator when freeze time ended. Carbon Tell uses this for its Operator lens and to draw maps from data.

## Files
- New: `analysis/facts.py`
- New: `tests/test_facts.py`
- Do not change any other file. Do not touch `analysis/reader.py`.

## Write the test first. Show it fail. Then write the code.

## Event facts (all you need)
Each feed line is an envelope: `{"seriesId": str, "occurredAt": ISO string ending in Z, "events": [event, ...]}`. Event types that matter:
- `series-started-game`: `target.id` is the game id. Sets the current game and clears the current round.
- `series-!started-game`: `target.id` is a game id that was undone. Drop every round of that game from the result.
- `game-started-round`: `actor.id` is the game id, `target.id` is the round id (like `round-3`). Starts a round record keyed `(gameId, roundId)`.
- `round-ended-freezetime`: freeze time ended. Remember this envelope's `occurredAt` (UTC seconds) as the round clock zero. In `seriesState.games[]`, find the game whose `id` equals the current game id. Read `map.name` and `map.bounds`. For each `teams[]` entry: `id`, `side`; for each `players[]` entry: if any name in `inventory.items[]` (field `name`, fall back to `id`), lower-cased, contains `operator`, add a holder record `{player: players[].id, team: team id, agent: players[].character.name}`. Items may be missing or null: treat as empty.
- `player-completed-plantBomb`: `actor.id` is the planter. Position is `actor.state.game.position` (`x`, `y`). Team is `actor.state.teamId`. Time is the envelope `occurredAt`.
- `team-won-round`: `actor.id` is the winning team id. Win type is `actor.state.round.winType`.
- `player-killed-player`: killer is `actor`, victim is `target`. Killer team `actor.state.teamId`, victim team `target.state.teamId`. Killer position `actor.state.game.position`, victim position `target.state.game.position`. Weapon: the first key of `actor.stateDelta.round.weaponKills` (a dict), else None. Time is the envelope `occurredAt`.
- Ignore all other types. Ignore events before the first `game-started-round` of a game, and events in a round that has not had `round-ended-freezetime` yet.

## What to return
```
round_facts(envelopes) -> dict
{(gameId, roundId): {
  "map": str|None, "bounds": dict|None, "sides": {teamId: side},
  "plant": {"ms": int, "x": float, "y": float, "team": str|None, "player": str} | None,
  "winner": str|None, "winType": str|None,
  "kills": [{"ms": int, "killer": str, "kteam": str|None, "victim": str, "vteam": str|None,
             "weapon": str|None, "kx": float|None, "ky": float|None, "vx": float|None, "vy": float|None}],
  "operators": [{"player": str, "team": str, "agent": str|None}]
}}
```
- All `ms` values are whole milliseconds after the freeze end.
- A round that never reached `round-ended-freezetime` is not in the result.
- Rounds of an undone game are not in the result.

Also add `series_facts(row)`: `row` is a `series.csv` record (it has `file`). Open `<STL_DATA_DIR>/<row["file"]>` with zstandard and stream the lines. Only run orjson on lines that contain one of these byte strings: `round-ended-freezetime`, `plantBomb`, `player-killed-player`, `team-won-round`, `game-started-round`, `series-started-game`, `series-!started-game`. Use `analysis.reader.data_dir()` for the folder. Return `round_facts(...)`. Never copy a feed file anywhere.

## Tests to write (synthetic envelopes only)
1. One round: freeze end, a kill 12.5 s later with weapon `operator`, a plant at 40 s, a winner. Check every field.
2. A holder with an `Operator` item (mixed case in the name) is listed; a holder with items null is not; a second team's holder is listed with its team id.
3. A kill with no `weaponKills` has weapon None; missing positions give None coordinates.
4. A round with no freeze end is missing. A round before any game is ignored.
5. An undone game leaves no rounds.
6. Same round id `round-1` in two games: both kept.
7. `series_facts` on a tiny `.jsonl.zst` written to a temp folder outside the repo, with `STL_DATA_DIR` set to a temp starter folder that has `val/series.csv` (see how `tests/test_reader.py` builds one).

## Done when
- New tests pass. All old tests still pass.
- Only the two files above change.
- No real match data in any file.
