# Carbon Tell: how it was made

## The obstacle

Version 0.3.1 showed a grid with no map under it and only Cloud9 as the subject. A coach could not tell what "cell D5" meant, and could not scout an opponent. The rebuild needed a map drawn from the data, callout names, any team as the subject and an Operator lens.

## How the work was divided

Each coding job was a small task file in [docs/tasks](docs/tasks). It names the tests to write first. Only the release task does not. The Junie coding agent (Junie Lite) wrote the code. The lead read each diff and ran the tests. Junie then reviewed the changes in 7 runs. The lead fixed small faults without Junie. Those rows are marked "lane lead, by hand" in the [tool log](docs/JETBRAINS-LOG.md).

| Piece | Tool |
| --- | --- |
| Round facts reader, map data, scouting cards, Operator profiles, series reader, public data writer | Junie tasks 1 to 6 |
| Screen model, map drawing, screen parts 1 and 2, release package | Junie tasks 7 to 11 |
| Bundled font test, the spot name on the print sheet and pasted links | 2 more Junie tasks |
| Reviews of the changes | Junie review, 7 runs |
| Fault hunt on the finished code | JetBrains Air, 1 run of 3 minutes |
| Code checks on the final code | PyCharm 2026.3.1 on `analysis`, WebStorm 2026.3.1 on `src` |

Junie ran 13 tasks for 74.5 minutes and 7 reviews for 14.0 minutes. The log has a row for each of these runs.

## One real problem, and the fix

The old grid shift check marked 4,772 of 4,820 scouting cards "fragile", so the badge told a coach nothing. The new rule counts again with the grid lines moved half a cell (sideways, down, and both) and calls a card solid when the biggest count stays at least three quarters as big each time. Now 3,743 cards are solid and 1,077 are fragile. The rule has its own tests.

## A fault hunt with JetBrains Air

On 23 December, with every test green, a coding agent ran inside JetBrains Air. Its brief was one page: find one real fault that the tests miss, prove it with a test that fails, then fix it. It checked 8 possible faults in 3 minutes. The worst one: on 166 of 4,820 cards the list of rounds did not match the headline count. Its report also said what its own fix could not settle. That led to the cause: a rounded position could land in the next cell. The data step is now exact. Junie then fixed the next two faults on the list. Junie's review of the whole branch found one more, and it is fixed too. [The table, the failing test and the fix](docs/AIR-FAULT-HUNT.md)

## Mistakes the checks caught

- The browser flow test timed out when it unticked the Operator kill toggle. Junie had stored the toggle under the wrong state name. The test now covers the toggle.
- Junie's review found that the tool stopped with an error when the data gave no size for a map. It now uses plain cell names, with a test.
- Junie's review found that the printed evidence could refer to a cell the printed map did not mark. The sheet now marks the chosen cell.
- At first, the lead finding was a habit at the spawn door in the first second. The featured finding now skips spawn callouts and starts under one second.
- WebStorm listed the same row filter in two screen files. The headline count had its own filter. All three now use one rule. A new test compares count and list on all 4,820 cards.

## What to check

[Scouting cards](analysis/scout.py), [Operator profiles](analysis/operator.py), [map drawing](src/maprender.ts), [browser flow on the real data](tests/flows.mjs), [outside check](docs/OUTSIDE-CHECK.md), [JetBrains inspection index](docs/INSPECTIONS.json).

## Limits

Junie Lite is a small model. It needed corrections in several places, listed in the log. The inspection counts apply to the dated runs.
