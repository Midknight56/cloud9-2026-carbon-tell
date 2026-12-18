# Task 10: the scouting screen, part 2 (Operator lens, "Vary it" card, print sheet, how to read this)

Repo: carbon-tell. Read first: `src/model.ts`, `src/maprender.ts`, `src/allocation.ts`, `src/state.ts`, `src/app.ts`, `src/view-utility.ts`, `src/view-operator.ts` (a stub), `web/style.css`, `web/index.html`, and a few lines of the real `public-data/teams/cloud9.json` (`operator` list) and `public-data/index.json`. TypeScript compiles `src/*.ts` to `web/*.js` (`npm run build`). `python serve.py --port 9182` serves the page.

## Goal
Finish the screen: the Operator lens, the "Vary it" practice card for our own teams, a print sheet, and a "How to read this" fold.

## Files
- Overwrite: `src/view-operator.ts`
- New: `src/parts.ts` (pure helpers), `src/view-sheet.ts` (`renderSheet(state, ctx): string`, `renderMethod(ctx): string`), `tests/parts.test.mjs`
- Change: `src/view-utility.ts` (add the Vary it section), `src/app.ts` (wire events), `web/style.css` (append; keep earlier rules), `package.json` (add `"test:parts": "npm run build && node --test tests/parts.test.mjs"`)
- Do not touch `src/model.ts`, `src/maprender.ts`, `src/allocation.ts`, `analysis/`, `serve.py`, `public-data/`.

## Fix first
The data line shows `13659 rounds`: use thousands separators (`toLocaleString('en-US')`), also for series and teams. The evidence table can be 40 rows long: put it in a box with `max-height: 480px; overflow: auto` (focusable, `tabindex="0"`, `role="region"` with an `aria-label`), with a sticky header row. The lead heading, the right-hand heading and the selected card all repeat the same headline: keep the lead and the right-hand heading, but show the selected card in the list with the short form `{n} rounds · {series} series · {badge}` plus the ability name only.

## Operator lens (`renderOperator`, shown when `state.lens === 'operator'`)
- The Operator tab uses the team file's `operator` profiles. Pickers: `select#op-map` and `select#op-side` (only maps and sides that have a profile; reuse `state.map` and `state.side` when valid, else the profile with the most rounds). Store the choice in `state.map` and `state.side` (same fields as the utility lens).
- Empty: `No Operator data for this team yet. At least 10 rounds on a map and side are needed.`
- For the chosen profile: `h2` = `operatorLine(profile)`. A share bar: `{withOperator} of {rounds} rounds` with the percent. `Who holds it`: one bar per agent from `holders` (`{Agent} · {n} rounds`) and the line `{holderPlayers} different players held it.` (singular for 1). `When the kills come`: three bars from `operatorTimingBars` (`0 to 20 s`, `20 to 40 s`, `Later`). `Opening picks`: `{openingPicks} rounds opened with an Operator kill.` `Against us`: `{killsAgainst} Operator kills against this team.`
- Map figure `#op-map-fig`: `mapSvg(entry, {lines, labels: "sites"})` where `lines` are the profile's `lines` turned into `{from: [kx/1000, ky/1000], to: [vx/1000, vy/1000], kind}`; two checkboxes `#op-own` `Their Operator kills` and `#op-against` `Kills against them` (both on by default; keep in the state as `opOwn` and `opAgainst`; add them to `State` with defaults true; do not change other fields). Caption: `Lines run from the shooter to the target. Rust: their Operator. Green: against them.`
- Rounds table `Rounds with an Operator kill`: from `refs` (date, opponent, game, round), at most 40 rows, with the count above.
- Scouting line `p.counter` for teams that are not Cloud9 teams, from `operatorCounter(profile)` in `src/parts.ts`: `Against {team}: expect an Operator in {pct}% of {side} rounds on {Map}{, mostly on {Agent}}. {early} of {kills} of its kills come in the first 20 seconds.`; when `withOperator` is 0: `Against {team}: no Operator seen in {rounds} {side} rounds on {Map}.`

## "Vary it" (in the utility lens, only for Cloud9 teams)
Section `#vary` under the card detail, heading `Vary it`, text `Spread the next four starts over spots you already use, so a scout reads less.` Use `varyChoices(card, names)` and `allocate(counts, choices, 4, manual)` from `allocation.ts`. Show four note tabs `div.note` (`REP 1` ... `REP 4`, `FIXED` or `AUTO`) each with the planned spot's callout and a `select` (`Auto` or `Set {callout}`) with ids `rep0` to `rep3`; keep `manual` in the state as `manual: Record<number, string>` (default `{}`; reset when the card changes). Under them: `After this plan the most used spot has {max} uses. Check each spot in practice.` When there are no choices: `No second spot seen in at least two rounds yet. Nothing to vary.` Catch `RangeError` from `allocate` and show `Could not plan these starts.`

## Print sheet (`renderSheet`, element `#sheet`, hidden on screen, the only thing printed) and `#print` button
A button `Print this page as a sheet` (`#print`, calls `window.print()`) above the utility detail and the Operator lens. The sheet for the utility lens: title `Carbon Tell scouting sheet`, date, the headline, the badge text, the map figure (`mapSvg` size 520 with the card's cells, leader and labels, no peers), the counter line or the Vary it plan (as text, one line per rep), the evidence table (at most 12 rounds) and the line `Counts come from {counts.rounds} rounds of professional play, first casts in the first 20 seconds.` For the Operator lens: the headline, the map with lines, holder list and timing list. Print CSS (`@media print`): hide everything except `#sheet`, white paper, black ink, 11pt, 14mm margins (`@page { margin: 14mm }`), map no wider than 120mm, fits one page.

## How to read this (`renderMethod`, `details.method`)
`<summary>How to read this</summary>`: `First casts`: we take the first time a player uses an ability in the first 20 seconds of a round and where they stood. `The grid`: the map is cut into 12 by 12 cells; a cell is named by its nearest callout. `Other teams`: dashed rings show where all other teams start the same ability. `Solid or fragile`: we move the grid edge by half a cell four ways; solid means the lead keeps at least three quarters of its size. `Operator`: a round counts when a player holds an Operator when freeze time ends; kills come from the feed with both positions. `What we left out`: overtime rounds and rounds without a clean feed; then the `report` items from `index.json` as `name · count`. `Limits`: `A habit is a lead, not a rule. Teams change between patches. Check the rounds on film.` plus a relative link `Data notice` to `public-data/DATA-NOTICE.md`.

## Tests first (`tests/parts.test.mjs` imports `../web/parts.js`)
Export from `src/parts.ts` and test: `operatorCounter(profile)` both texts (including the singular and the no-holder case), `opLines(profile)` (turns `lines` into maprender lines, caps at 400), `planText(plan, labels)` (one line per rep, `Rep 1: {label}`), `sheetEvidence(rows, 12)` (limits and keeps order).

## Done when
`npm run build` clean; `test:model`, `test:map`, `test:state`, `test:parts` and the Python tests pass; start the server, fetch `/` and `/parts.js` (200), stop it by process id. Only the listed files change.
