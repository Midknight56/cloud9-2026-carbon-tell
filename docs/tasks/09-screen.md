# Task 09: the scouting screen, part 1 (shell, lead finding, pickers, utility lens, map, evidence)

Repo: carbon-tell. TypeScript compiles `src/*.ts` to `web/*.js` (`npm run build`). `python serve.py --port 9182` serves `web/` and `public-data/` (the page loads them with relative URLs). Python tests: `python -m unittest discover -s tests`. JS tests: `npm run test:model`, `npm run test:map`.

## Goal
Replace the old screen. The first thing a coach reads is a real finding about Cloud9, then a map with real positions. Build the shell, the lead finding, the team and filter pickers, the utility lens (map plus card list plus detail) and the evidence list. A later task adds the Operator lens, the "Vary it" card, the print sheet and the method fold. Use `src/model.ts` for all words and counts (read it first) and `src/maprender.ts` for the map (read it first; if it does not exist yet, the lead will merge it before you start).

## Files
- Overwrite: `src/app.ts`, `web/index.html`, `web/style.css`
- New: `src/state.ts` (the `State` type, `initialState`, `stateFromHash`, `stateToHash` using `fromHash` and `toHash` from the model, and `applyCardFilters`), `src/view-utility.ts` (`renderUtility(state, ctx): string`), `src/view-operator.ts` (exports `renderOperator(state, ctx): string` returning `""` for now)
- Keep: `src/allocation.ts`, `web/mark.svg`, `web/copy-leaf.svg` only if used (delete the svg if unused)
- Do not touch `src/model.ts`, `src/maprender.ts`, `analysis/`, `serve.py`, `public-data/`.

## State
```ts
export type State = {
  slug: string | null            // team file slug
  lens: 'utility' | 'operator'
  map: string | null; side: 'attack' | 'defence' | null; agent: string | null; ability: string | null
  patch: string | null; opp: string | null; window: 'all' | 'early' | 'late'   // early = ms < 10000, late = 10000 and up
  peers: boolean                 // show other teams on the map, default true
  cell: string | null            // "x,y" cell chosen for evidence
  card: number | null            // index in the picked list
  more: boolean                  // show all cards, not only 12
}
```
## Page (ids and classes are used by tests; keep them)
1. `<header class="top">`: mark, `Carbon Tell`, the line `See what your next opponent will read about you. Then read them the same way.`, a small data line from `index.json` (`{counts.rounds} rounds · {counts.series} series · {counts.teams} teams`).
2. `<section id="lead" class="lead">`: label `A finding from the data`; the first `featured` entry's `headline` as an `h1.finding`; under it up to 3 more featured headlines as small buttons (class `finding-pick`, `data-i`); clicking one opens it (team, map, side, agent, ability set, the first matching card chosen). Real numbers show on load.
3. `<section class="controls">`:
   - `select#team` (`teamOptions` with `optgroup`s), and a button group for each Cloud9 team: `Our habits: Cloud9` (ids `self-0`, `self-1`, `aria-pressed`).
   - A tablist `#lens` with two tabs `Utility` and `Operator` (`role="tab"`, `aria-selected`); the Operator tab shows `renderOperator`.
   - `select#map`, `select#side`, `select#agent`, `select#ability` from `cardOptions` (cascading; first option `Any map`, `Any side`, `Any agent`, `Any ability`; option text `Lotus · 12`).
   - `<details id="more-filters">` `More filters`: `select#patch` (patches from the picked cards' `patches`), `select#opp` (opponents from the `refs` of picked cards, with counts), radio group `#window` (`Whole 20 s`, `First 10 s`, `10 to 20 s`).
4. Utility lens (`renderUtility`), two columns from 980px:
   - Left: `figure#map` with the SVG from `mapSvg` (size 600): layers `cells` = the tally of the selected card (after filters), `peers` = the card's `peers` as counts when `state.peers`, `leader`, `selected` (the chosen cell), `labels: "sites"`. Caption: `{Map} {side}. Rust circles: {team}. Dashed rings: other teams. Box: leading spot.` A checkbox `#peers` `Compare with other teams`. Clicking the map (or pressing Enter on the focused cell list item below) chooses the cell under the click with `cellKeyAt`.
   - Right: the selected card: `h2` = `headline(card, tally)`; line `badgeText`; line `peerLine`; `p.counter` = `counterLine(...)` only when the team is not a Cloud9 team; the alternatives (`Next spots: {callout} {n}, ...`); the line `We recorded this ability in {recorded} of {eligible} rounds with {Agent}.`
   - Below: `ol.cards` of `pickCards` (12, or all with `#more`), each a `button.card-pick` with `headline` plus `{n} rounds · {series} series · {badge}`; `aria-pressed` on the selected one. Empty: `Not enough rounds for this team with these filters.`
   - Evidence: `section#evidence`, heading `Rounds behind {callout of chosen cell or leader}`, a table (`date, opponent, game, round, start time in s`) from `evidenceRows(card, cellKey)` for the chosen cell (default the leader). Caption `{k} rounds`. Each row is plain text (no links).
5. `<footer>` with the Riot line (copy the old text: "Carbon Tell isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.").
6. Hidden live region `#updates` (`role="status"`).
The words "invented", "practice", "sample" and "demo" must not appear anywhere in the page text.

## Behaviour
- Load `loadIndex`, `loadMaps`, then `loadTeam` for the chosen slug (cache each team file in a `Map`). Show `Loading the scouting data…` meanwhile; on failure `The data could not be loaded. Reload the page.` with a button.
- Initial state: the hash if valid (`stateFromHash`); otherwise the first featured entry. Opening a featured entry selects its card.
- Changing team: load its file, clear filters, set map/side/agent/ability to the most used card's (the first of `pickCards`), `card = 0`. Changing a filter narrows the list and selects the first card. Changing patch/opp/window recomputes the tally from the casts (`tallyCasts(card, filters, names)`) without changing the selected card; the headline then reads from the new tally.
- Every change writes the hash with `history.replaceState` and updates `#updates`. Keep focus on the control that was used after a rerender.
- Event delegation on `#app`; escape every inserted string.

## Look (Carbon Tell: a field notebook)
Tokens: `--paper:#f6eedc; --ink:#253c2a; --rust:#983b20; --on:#fff8e8; --line:#bdbaa3; --quiet:#585e4d; --green:#5d7f64`. Font `'Trebuchet MS', system-ui, sans-serif`; headings in `Georgia, serif`. Body background: a dot grid (`radial-gradient(#9a7b4420 0.7px, transparent 0.8px) 0 0/5px 5px`) on the paper colour. Page `max-width: 1320px`, padding `clamp(16px, 3vw, 40px)`. The lead heading `clamp(1.6rem, 2.6vw + 0.7rem, 2.6rem)`, ink colour, a rust underline stroke under the label. Cards are paper with a 1px `--line` border, a 2px ink bottom edge and a tiny rotation-free "taped corner" (a small rust square at the top left via `::before`). Tabs look like notebook index tabs (rounded top, active tab filled ink with `--on` text). The map sits on a white-ish sheet with a soft shadow and the acetate rings feel layered. Every button and select at least 44px high; 16px from the screen edge; 12px gaps; text never leaves its box. Visible focus: `outline: 3px solid var(--rust); outline-offset: 2px`. Contrast at least 4.5 to 1. `prefers-reduced-motion` removes transitions. Phones (320px wide) must fit with no sideways scroll.

## Tests first
`tests/state.test.mjs` (Node test runner, imports `../web/state.js`): `stateFromHash`/`stateToHash` round trip; bad values ignored (lens, window, side); `applyCardFilters` maps `window: 'early'` to `{toMs: 10000}` and `'late'` to `{fromMs: 10000}` and passes patch and opp. Add the script `"test:state": "npm run build && node --test tests/state.test.mjs"` to `package.json`.

## Done when
`npm run build` is clean; `test:model`, `test:map`, `test:state` and the Python tests pass; run `python serve.py --port 9182` yourself, fetch `/`, `/app.js`, `/public-data/index.json` and `/public-data/teams/cloud9.json` with a short script, confirm each answers 200, and stop the server by its process id. Only the listed files change.
