# Task 04: Operator profile for any team

Repo: carbon-tell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/operator.py`. For each team, map and side it answers: how often does the team have an Operator (the sniper rifle) in a round, who holds it, where do its Operator kills happen on the map, and when in the round. It uses the reader's rounds plus the round facts of `analysis/facts.py`.

## Files
- New: `analysis/operator.py`
- New: `tests/test_operator.py`
- Change nothing else. You may import `normalize` from `analysis.mapdata`.

## Inputs (pure data, no file reading)
- `rounds`: as `analysis.reader.series(row, spatial=True)` returns: `sid`, `gid`, `rid`, `round`, `number`, `date`, `map`, `circuit`, `patch`, `teams` (`[{id, name, side, ...}]`, side "attacker" or "defender").
- `facts`: `{(gid, rid): fact}` per series, as `analysis.facts.round_facts` returns, merged over all series into one dict keyed `(sid, gid, rid)`. A fact has `bounds`, `kills` (each `{ms, killer, kteam, victim, vteam, weapon, kx, ky, vx, vy}`) and `operators` (each `{player, team, agent}`; `team` is a team id).

## Definitions
- A round is **studied** for a team when `facts` has the key `(sid, gid, rid)` and the fact has bounds.
- Side words: "attacker" is "attack", "defender" is "defence". Team key is `(name, circuit)`.
- An **Operator kill** is a kill whose `weapon` lower-cased contains "operator".
- The team's own Operator kill: `kteam` equals the team id. An Operator kill **against** the team: `vteam` equals the team id.
- Positions are normalised with `mapdata.normalize(bounds, x, y)`; a kill with a position that does not normalise keeps its time but is left out of `lines`.

## Function
`operator_profiles(rounds, facts, min_rounds=10)` -> list of profile dicts, one per `(team, circuit, map, side)` with at least `min_rounds` studied rounds:
```
{"team","circuit","map","side",
 "rounds": studied rounds,
 "withOperator": rounds where one of the team's players is in `operators` for that round,
 "share": withOperator / rounds,
 "holders": [[agent, rounds], ...] sorted by rounds descending then agent (count rounds, one per agent per round),
 "holderPlayers": number of distinct player ids that held it for the team,
 "series": distinct sid among studied rounds,
 "kills": the team's Operator kills, "killsAgainst": Operator kills against the team,
 "timing": [kills with ms < 20000, kills with 20000 <= ms < 40000, kills with ms >= 40000]   # the team's own,
 "openingPicks": rounds where the team's Operator kill is the first kill of the round (smallest ms among all kills of the round; ties: not counted),
 "refs": [[sid, number, round, date, opp, patch], ...] one per studied round that has an Operator kill by or against the team, sorted by date, sid, number, round,
 "lines": [[refIndex, kx1000, ky1000, vx1000, vy1000, ms, "own" | "against"], ...]   # coordinates normalised then round(v * 1000); one entry per Operator kill with both positions,
 "headline": str}
```
Headline form: `"{team} had an Operator in {withOperator} of {rounds} {side} rounds on {Map} ({pct}%){holder_part}{kill_part}."` where `pct = round(100 * share)`, `holder_part` is `", most often on {Agent} ({n} rounds)"` when there are holders, `kill_part` is `". Its Operator kills: {kills}, {early} of them in the first 20 seconds"` when kills > 0. Map and Agent are capitalised words ("kay/o" becomes "Kay/O"). When `withOperator` is 0: `"{team} had no Operator in {rounds} {side} rounds on {Map}."`.
Sort by `(team, circuit, map, side)`.

## Tests first (synthetic only)
1. Four attack rounds of team "Alpha" on "haven" with ten studied rounds (add six more with no Operator): Operator held in 4 rounds (3 by "jett", 1 by "raze"), two different players. Check `withOperator == 4`, `holders == [["jett", 3], ["raze", 1]]`, `holderPlayers == 2`, `share == 0.4`.
2. A kill with weapon "Operator" (mixed case) by the team's player at ms 12500 counts in `kills` and in `timing[0]`; a kill with weapon "vandal" does not.
3. `openingPicks`: counted when the Operator kill is the earliest kill; not counted when another kill has an equal or smaller ms.
4. An Operator kill against the team sits in `killsAgainst` and its line has "against".
5. A team with 9 studied rounds gets no profile.
6. Headline text for the with and without cases.
7. A kill whose position is outside the bounds is counted but has no `lines` entry.
8. `json.dumps` accepts the result.

## Done when
New tests pass, old tests pass, only the two files change.
