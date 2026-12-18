# Carbon Tell 0.4.2

## What changed from 0.4.1

Two team names hold an accent (KRÜ Esports and Leviatán Esports). Their file names kept the accent and the screen refused to load them ("Invalid team slug"). The film exposed it. Slugs are now plain ASCII (`kru-esports`, `leviatan-esports`), a test checks the slug rules, and the browser flow now opens the file of every team in the index.

## What changed from 0.4.0

Map labels are now placed inside the map and kept apart. Before, a name near the edge (for example "Attacker Spawn" on Bind) could be cut. The browser flow now checks every Cloud9 map, in both lenses, at 1440 and 390 px. The repo also holds `.junie/guidelines.md`, its own rules for coding agents.

## What changed from 0.3.1

The question moved from planning a practice allocation to seeing what an opponent may read from repeated ability starts, then reading other teams the same way. The screen now selects real teams, maps first ability starts, compares the field, shows an Operator lens, offers a Vary it card for our teams and prints a one page sheet.

The checked in public data has 13,659 rounds across 277 series and 59 teams. It contains 4,820 scouting cards and 737 Operator profiles. The data notice describes the GRID starter source and the limits of these small totals.

The outside check compared nine series with public match pages. All 417 round winners and sides matched. Round endings matched in 414 of 417 cases, plant status in 415 of 417, and team kill totals in all 16 games at 2,275 to 2,275. The [outside check](OUTSIDE-CHECK.md) lists the differences.

## Release package

File: `dist/carbon-tell-0.4.2.zip`

SHA-256: `19b8994341cd1c42b3dab6e64ea3042509ea8170d2569cc7cb9d1adb072e54d1`

The archive contains the compiled site, public data, notices and security headers. It is below the 6 MB limit and contains no raw match files.

## Tests

- Python 3.12 discovery: 60 tests passed.
- `npm run test:model`: 15 tests passed.
- `npm run test:map`: 8 tests passed.
- `npm run test:state`: 4 tests passed.
- `npm run test:parts`: 4 tests passed.
- `node tests/allocations.mjs`: 21,504 allocations and history checks verified.
- `npm run test:package`: 2 tests passed.
- TypeScript builds passed as part of each JavaScript test command.
- Browser flow on the real public data (`node tests/flows.mjs`): passed. It covers the default finding, scouting an opponent, our own habits and Vary it, a map click, filters, the Operator lens, print sheet, a broken link hash, a data failure, three phone widths and accessibility (no serious or critical findings).
- JetBrains checks on the final code: PyCharm on `analysis` 1 finding (a comma in a comment, fixed). WebStorm on `src` 99 findings, none a defect (see `docs/JETBRAINS-LOG.md`).

## Known limits

The outside check covers nine series, not the full dataset. Round ending labels matched in 414 of 417 cases and plant status in 415 of 417. One round had no matching fact or public row; the check lists each difference. A recorded start is an observation, not evidence that a team will repeat it or that changing it improves results. Operator profiles require at least ten rounds for a map and side. Raw match files and starter tables are not included; rebuilding requires the separately obtained starter data and its license.