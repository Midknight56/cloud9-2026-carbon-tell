# Carbon Tell 0.2.0

13 December 2026 · Local Windows practice build

## Try the decision

Choose Granary. D5 holds 15 of 27 usable opening origins. Compare it with 12/75 for the field and 4/25 for Ibis. Ibis leads at J11 with 6/25. Open the boundary table, select a row and use the arrow buttons to advance. D5 loses the lead in four of nine assignments. The home share stays higher than the field share throughout.

The automatic four starts are D3, D3, H4 and I10. Withdrawing D3 changes them to H4, I10, H4 and G8. Reapprove D3 and set D3, G8, H4 and I10 manually. That projects a leading count of 15/31, compared with 19/31 by repeating D5. History stays at 15/27. Print from the opponent view and check that the home grid appears.

[Study](evidence/0.2.0/desktop.png) · [Phone layout](evidence/0.2.0/mobile.png) · [Boundary checks](evidence/0.2.0/overlay.png) · [Four fixed choices](evidence/0.2.0/coach-four.pdf) · [One repetition](evidence/0.2.0/slots-1.pdf) · [Six repetitions](evidence/0.2.0/slots-6.pdf) · [Observation card](evidence/0.2.0/observation.pdf)

## What changed

- The viewer checks grid totals, home ranking, field and opponent counts, the nine boundary assignments, signs, lost leads, coverage and evidence gates before rendering. It can check the relationships among those aggregates. Only the Python analysis has the coordinates needed to recompute each shifted count.
- The selected outline tests one assignment without moving cells or axes. A 200 ms top edge highlights layer changes. Only changed slots receive the 180 ms outline. Status and focus changes work without sound or motion.
- A [paper curl](../web/copy-leaf.svg) stays outside the plotting area. The grid, labels and choices remain live. The paper key distinguishes the boxed original leader and approved underlined alternatives even with print backgrounds off.
- A4 checks include one, four and six repetitions and a sparse observation card. The home grid and writing space stay on one page.

## Local verification

Use the [build instructions](../README.md#reproduce-the-build). The commands below use the existing project dependencies. Leave `STUDY_SOURCE` unset.

| Command | Local result |
| --- | --- |
| `npm.cmd test` | TypeScript compiled, 21 Python tests passed and the independent sweep checked 21,504 allocations plus fixed choices, exclusions and unchanged history. |
| `npm.cmd run test:browser` | Five practice cases. Checked keyboard and simulated touch, five viewport sizes, 200% desktop text, all nine boundary outlines, edit cancellation, corrupt reports, retry and access changes using invented responses. |
| `npm.cmd run demo` | Created `dist/carbon-tell-0.2.0-practice.zip`. |
| `npm.cmd run test:package` | Rebuilt with identical SHA-256, checked 11 entries, loaded all five cases from an extracted copy on loopback, set four starts, printed and retried after a simulated 503. |

SHA-256 `4fbe9c587a20b6ef58ad2e1666c14b042f762a80ff878e0ea0db18885245957f`

Headless Chromium and axe checked the initial and expanded views. The tests also covered delayed or missing art, forced colors and reduced motion. The results in `test-results/0.2.0/` are local. No live study, human coaching trial, physical phone, physical printer, screen reader or public deployment was tested. [Earlier checks](VERIFICATION.md) apply to their named revisions.
