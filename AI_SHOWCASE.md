# Carbon Tell: how it was made

## The obstacle

Version 0.3.1 showed a grid with no map under it and only Cloud9 as the subject. A coach could not tell what "cell D5" meant, and could not scout an opponent. The rebuild needed a map drawn from the data, callout names, any team as the subject and an Operator lens.

## How the work was divided

Each piece was a small task file in [docs/tasks](docs/tasks) with its failing test named first. The Junie coding agent (Junie Lite) wrote the code. The lead read each diff, ran the tests, then ran a Junie review. Small faults were fixed by hand and are marked "lane lead, by hand" in the [tool log](docs/JETBRAINS-LOG.md).

| Piece | Tool |
| --- | --- |
| Round facts reader, map data, scouting cards, Operator profiles, series reader, public data writer | Junie tasks 1 to 6 |
| Screen model, map drawing, screen parts 1 and 2, release package | Junie tasks 7 to 11 |
| Bundled font test | 1 more Junie task |
| Reviews of the changes | Junie review, 6 runs |
| Code checks on the final code | PyCharm 2026.3.1 on `analysis`, WebStorm 2026.3.1 on `src` |

Junie ran 12 tasks for 68.3 minutes and 6 reviews for 9.5 minutes. The log has one row for every run.

## One real problem, and the fix

The old grid shift check marked 4,772 of 4,820 scouting cards "fragile", so the badge told a coach nothing. The new rule moves the grid edge half a cell four ways and calls a card solid when its lead keeps three quarters of its size. Now 3,743 cards are solid and 1,077 are fragile. The rule has its own tests.

## Mistakes the checks caught

- The browser flow test timed out when it unticked the Operator kill toggle. Junie had stored the toggle under the wrong state name. The test now covers the toggle.
- Junie's review found that a map without bounds raised an error. It now falls back to plain cell names, with a test.
- Junie's review found that the printed evidence could refer to a cell the printed map did not mark. The sheet now marks the chosen cell.
- At first, the lead finding was a habit at the spawn door in the first second. The featured finding now skips spawn callouts and starts under one second.

## What to check

[Scouting cards](analysis/scout.py), [Operator profiles](analysis/operator.py), [map drawing](src/maprender.ts), [browser flow on the real data](tests/flows.mjs), [outside check](docs/OUTSIDE-CHECK.md), [JetBrains inspection index](docs/INSPECTIONS.json).

## Limits

Junie Lite is a small model. It needed corrections in several places, listed in the log. The inspection counts apply to the dated runs.
