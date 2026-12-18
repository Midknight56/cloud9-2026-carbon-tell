# Task 07: the data model for the scouting screen (TypeScript, no DOM)

Repo: carbon-tell. TypeScript 5.9 compiles `src/*.ts` into `web/*.js` with `npm run build` (see `tsconfig.json`, module ES2022). Node 24 runs the tests.

## Goal
Add `src/model.ts`: types for the public data files and pure functions that turn them into coach words, so the screen code (a later task) only draws. No DOM. Only `loadIndex`, `loadMaps` and `loadTeam` take a fetch function.

## Files
- New: `src/model.ts`
- New: `tests/model.test.mjs` (Node's test runner; imports `../web/model.js` after `npm run build`)
- Change: `package.json`: add the script `"test:model": "npm run build && node --test tests/model.test.mjs"`. Change nothing else in it.
- Do not touch `src/app.ts` or `src/allocation.ts`. If `npm run build` fails because of an old file, tell the lead; do not edit it.

## The data (already written by the Python side; read the real files to see them)
Folder `public-data/` holds `index.json`, `maps.json`, `teams/<slug>.json` and `valorant-callouts.json`. Open `public-data/index.json`, `public-data/maps.json` and `public-data/teams/cloud9.json` and look at the keys (these are small totals, fine to read; never print more than a few lines).
- `index.json`: `{teams:[{name,circuit,slug,rounds,series,maps:[...],cards,profiles,dates:[a,b],isCloud9,facedCloud9}], maps:[names], counts, range, report, generated, featured:[{team,circuit,slug,map,side,agent,ability,headline,n,share}]}`.
- `maps.json`: `{<map>:{bounds, callouts:[{name,region,super,nx,ny}], cellNames:[144 labels, index iy*12+ix], density:{size:64,cells:[4096 counts]}, plants:[[nx,ny],...]}}`. Screen position of a normalised point: `x = ny`, `y = 1 - nx` (the in-game minimap orientation). Cell `(ix, iy)` of the 12 by 12 grid comes from `ix = min(11, floor(12 * nx))`, `iy = min(11, floor(12 * ny))` where `(nx, ny)` are the first and second numbers of an origin.
- `teams/<slug>.json`: `{team,circuit,slug,utility:[card],operator:[profile]}`.
  - card: `{team,circuit,map,side("attack"|"defence"),agent,ability,abilityName,eligible,recorded,n,series,dates,patches,cells:[[x,y,n]],leader:[x,y],leaderN,share,callout,alternatives:[{cell:[x,y],callout,n}],peers:[[x,y,n]],peerN,peerTeams,peerShare,badge("solid"|"fragile"),shiftFloor,refs:[[sid,number,round,date,opp,patch]],casts:[[refIndex,nx1000,ny1000,ms]],headline}`.
  - profile: `{team,circuit,map,side,rounds,withOperator,share,holders:[[agent,rounds]],holderPlayers,series,kills,killsAgainst,timing:[a,b,c],openingPicks,refs:[[sid,number,round,date,opp,patch]],lines:[[refIndex,kx1000,ky1000,vx1000,vy1000,ms,"own"|"against"]],headline}`.

## Functions (names exact)
- Types: `Index`, `TeamEntry`, `Card`, `Profile`, `TeamFile`, `MapEntry`, `MapsFile`, `Filters`, `Tally`.
- `loadIndex(fetchFn)`, `loadMaps(fetchFn)`, `loadTeam(fetchFn, slug)`: fetch `public-data/index.json`, `public-data/maps.json`, `public-data/teams/<slug>.json` (relative URLs, no leading slash). Throw `Error("Could not load " + url)` when a response is not ok; throw `Error("Unexpected data shape")` when the main keys are missing (`teams` and `maps` for the index, an object for maps, `utility` and `operator` arrays for a team). `loadTeam` rejects a slug that is not `[a-z0-9-]+`.
- `title(s)`: "kay/o" gives "Kay/O", "fast-lane" gives "Fast Lane", "lotus" gives "Lotus".
- `teamOptions(index)`: list of `{slug, label, group}`; `label` is the name plus " (GC)" when circuit is "GC"; `group` is "Our teams" for Cloud9 teams, "Teams that faced Cloud9" for `facedCloud9`, otherwise "Other teams"; keep the order of the file.
- `cardOptions(card list, selected: {map?, side?, agent?, ability?})`: the choices that still lead to at least one card for each of `map`, `side`, `agent`, `ability`, each as `[{value, label, cards}]` sorted by cards then label. A field's choices are computed with the other three selected values applied (so choosing a map narrows the abilities). Labels use `title` (for ability use `abilityName`).
- `pickCards(cards, selected)`: cards that match the selection, sorted by `n` descending, then `share` descending, then team, map, agent, ability.
- `cellOf(nx1000, ny1000)` -> `[ix, iy]` using the rule above.
- `filterCasts(card, filters)`: `Filters` is `{patch?: string, opp?: string, fromMs?: number, toMs?: number}`; return the casts that pass (`ms >= fromMs` when set, `ms < toMs` when set; `patch` and `opp` are matched on the cast's `refs` entry: `refs[i][5]` is the patch and `refs[i][4]` the opponent).
- `tallyCasts(card, filters = {})`: `Tally = {n, series, rounds, cells: Record<string, number> (key "x,y"), leader: [x,y]|null, leaderN, share, callout, alternatives: [{cell, callout, n}] (up to 2 other cells with n >= 2, most used first)}`. `series` counts distinct `sid` over the refs used. The leader is the cell with the most casts (ties: smaller y, then smaller x). `callout` needs the map's `cellNames`: pass it as the argument `names: string[]`: `tallyCasts(card, filters, names)`.
- `headline(card, tally)`: `"{team} most often ({pct}%) starts {Agent}'s {Ability} at {callout} on {Map} {side}: {leaderN} of {n} rounds, {series} series."` (`pct` is round(100 * share)). It must equal `card.headline` when there are no filters. When `n` is 0 return `"No usable casts for this filter."`
- `counterLine(card, tally, casts)`: for scouting an opponent. `"Against {team}: expect {Agent}'s {Ability} from {callout}, {leaderN} of {n} rounds. Median start: {s} s into the round."` where `s` is the median `ms` of the casts in the leader cell, in seconds with one decimal (drop a trailing .0). Built from numbers only. When `n < 8` return `"Not enough rounds to call a habit."`
- `peerLine(card)`: `"Other teams use this spot in {round(100 * peerShare)}% of {peerN} casts."`; when `peerShare` is null: `"No other team used this ability here."`
- `badgeText(card)`: "solid" gives `"Solid: the lead holds when the grid edge moves half a cell."`; "fragile" gives `"Fragile: the spot sits on a cell border. Check the neighbour cells."`
- `evidenceRows(card, cellKey)`: rounds behind one cell: `[{sid, number, round, date, opp, patch, ms}]` for casts in that cell (`cellKey` like "6,6"), sorted by date, sid, number, round.
- `varyChoices(card)`: for self scouting: `{counts: Record<string, number>, choices: string[], labels: Record<string, string>}` where `counts` is every cell with n at least 1 (key "x,y"), `choices` are the non-leader cells with n at least 2 (most used first, at most 3), `labels` maps each key to its callout (from `names`). Take `names` as the second argument.
- `operatorFor(team file, {map, side})` -> the profile or undefined. `operatorTimingBars(profile)` -> `[{label:"0 to 20 s", n}, {label:"20 to 40 s", n}, {label:"Later", n}]`. `operatorLine(profile)`: the profile `headline`.
- `featured(index)`: `index.featured` as is, or `[]`.
- `toHash(state)` / `fromHash(text)`: state `{team?, lens?: "utility"|"operator", map?, side?, agent?, ability?, cell?}` to `#team=cloud9&lens=utility&map=haven&...` (only set keys; `encodeURIComponent`) and back. `fromHash` ignores unknown keys and a `lens` that is not one of the two.

## Tests first (`tests/model.test.mjs`, synthetic data you write inside the test, plus one test on the real files)
Synthetic: build a tiny `Card` with 12 casts over 3 series. Test `cellOf` (including 1000 → cell 11), `filterCasts` for each filter, `tallyCasts` leader, tie rule and alternatives, `headline` text, `counterLine` median, `peerLine`, `badgeText`, `evidenceRows` order, `varyChoices`, `cardOptions` cascade, `pickCards` order, `teamOptions` groups, `toHash`/`fromHash` round trip, `loadTeam` bad slug and not-ok fetch.
Real files: read `public-data/teams/cloud9.json` and `public-data/maps.json` with `fs`; for every card of that file assert that `tallyCasts(card, {}, names)` gives the same `n`, `leader`, `leaderN` and the same cell counts as the card's `cells`, and that `headline(card, tally) === card.headline`. This ties the screen maths to the Python numbers.

## Done when
`npm run test:model` passes; `python -m unittest discover -s tests` still passes; only the files listed change.
