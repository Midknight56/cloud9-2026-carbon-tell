# Task 13: the print sheet names the spot, and links work in an open tab

The fault hunt of task 12 found two more faults. Fix both. Small changes only: no new colour, size or position, no new dependency, no change in `public-data/`.

## Fault 1: the print sheet lists the rounds of a spot and does not name it

`src/view-sheet.ts`, function `utilitySheet`. When a coach clicks another map cell and prints, the headline is about the lead spot and the table lists the rounds of the clicked cell. The sheet never names that cell.

1. The caption of `table.sheet-evidence` becomes `<a> of <b> matching rounds behind <spot>`. The spot comes from the same `cellName(key, cellNames)` that `src/view-utility.ts` uses for "Rounds behind C Lobby".
2. When there is no cell, keep today's caption.

## Fault 2: a second link in the same tab does nothing

`src/app.ts` has no `hashchange` listener. A person who pastes another share link into the tab that shows the page sees no change.

1. Add a `hashchange` listener. When `location.hash` differs from `stateToHash(state)`, do what `boot()` does after the data is loaded: `stateFromHash(location.hash, initialState(indexData), <team slugs>)`, load the team file, `ensureSelection`, `render()`. Put the shared lines in one function that `boot()` and the listener both use.
2. A slow team file must not win over a later link. Keep a counter and drop an answer that is not the newest.
3. The app writes the address with `history.replaceState`. That does not fire `hashchange`, so there is no loop. Do nothing before the data is loaded. A team file that fails to load shows the same error as today.

## Tests first. Show each one fail, then make it pass

1. A new test in `tests/parts.test.mjs` that calls `renderSheet` with one small card and a state whose `cell` is not the lead. The caption names the clicked cell. A second case with no `cell` names the lead.
2. `tests/flows.mjs`: with the page open, set `location.hash` to the link of another team in the same tab, with no reload. The team picker and the headline then show the other team.

## Done when

`npm run build`, then `node --test tests/model.test.mjs tests/maprender.test.mjs tests/state.test.mjs tests/parts.test.mjs` and `node tests/flows.mjs` pass. Do not commit. Do not run git.
