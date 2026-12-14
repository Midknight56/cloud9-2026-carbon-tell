# Carbon Tell

## Judging criteria at a glance

| Criterion | What to try |
| --- | --- |
| Technological Implementation | [Origin analysis](analysis/origins.py) checks the first recorded use and all nine boundary assignments. The [allocator](src/allocation.ts) checks the best possible maximum independently of the proposed sequence. |
| Design | The home grid keeps its numbered cells, axes and outlined leader in print. Open the count table on screen for comparison details. |
| Potential Impact | A coach can approve known alternatives, fix a repetition manually and take away one through six concrete starts. |
| Quality of the Idea | Move the grid edge before calling a concentration distinctive. Then test how much repetition a different practice mix would create. |
| Presentation | Compare the field and a single opponent, test the boundary and print the home plan. |

## In short

Choose where to rehearse the next few opening uses of a recurring ability. A map grid shows whether the team keeps starting from one area. Field and opponent comparisons show how common that area is. A printable card assigns practice repetitions to locations the team has used.

For a Cloud9 coach in the VALORANT and Game Changers category. The default is an invented, fully interactive exercise. A licensed participant can prepare private historical studies from the [official GRID starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter). Python handles analysis and local serving. TypeScript drives the interface. Development used PyCharm and WebStorm. See the [workflow evidence](AI_SHOWCASE.md), [0.3.1 checks](docs/RELEASE-0.3.1.md) and [print example](docs/evidence/0.3.1/coach-four.pdf).

![Carbon Tell practice study](docs/evidence/0.3.1/desktop.png)

## One minute with the coach

On Windows with Python 3.12 installed, double-click **run.cmd** or run the command below from the project folder. Go to [the local study](http://127.0.0.1:9182/). Ctrl+C in the server window stops it. Practice works offline with the checked-in JavaScript and the standard Python library. It needs no sign-in or match archive.

```powershell
python serve.py
```

1. Open the invented Granary study. D5 contains 15 of 27 usable first casts. There are 29 recorded uses. The missing locations do not count as a different area.
2. Choose **Compare field** and **Shift grid**. Select a row to outline its area. Use the **←** and **→** buttons to cycle through all nine checks. D5 loses the lead in four of them. The original counts stay in place.
3. Click **Inspect opponent** and compare that team’s leading cell with ours. Then **Plan 4 reps**. The automatic plan uses D3 twice, H4 once and I10 once.
4. Fix a repetition, uncheck its cell and try canceling the change. Clear edits and set the four repetitions to D3, G8, H4 and I10. The projected maximum is 15/31 versus 19/31 if you keep repeating D5. Print the card. Even when the screen shows an opponent, the printed grid and the practice plan are both for the home team.

5. Clear edits, then uncheck D3, H4, G8 and I10. The card now offers observations. Approve only D5 to see four repeats with no improvement. Check D3 to restore an alternative.

## How it works

### Select the first use before testing quality

Take the first matching live use in the first 20 seconds after freeze time. A poor location is an exclusion. A later use cannot replace it. The supplement must match the series, event, player, game, ability and timestamp. Only unique joins with usable interpolated positions inside the map bounds qualify. A cast origin is where the user started the ability. It says nothing about where it landed or whether an opponent saw it.

### Keep the area fixed

Use equal twelfths of the map. Coordinates increase rightward and upward. A point on a boundary goes into the higher cell, with the top edge kept inside the grid. The largest count wins and ties use row then column order. Compare the same cell with the field excluding the subject. Team, roster, circuit, map, side, patch, character, ability and movement sampling rate define the home context. The comparison team is the peer with the most usable first casts in that context.

The selector, study heading and printed card show a roster number. This distinguishes five-player lineups for the same team in one preparation without exposing player identifiers. Numbers may change when the source or date range changes. The viewer checks calendar dates and the order of each team’s range. Older prepared reports show the study number and say the roster is unnumbered. Prepare the study again to get lineup numbers.

Move the grid half a cell horizontally, vertically and together. Include all neighbors touching the original cell center. The original, two horizontal, two vertical and four diagonal assignments give nine checks. If the tracked cell stops leading or the difference from the field changes sign, label it sensitive. A robust excess also needs 20 usable team casts across three series, 40 from three or more other teams and at least 80% usable positions on each side. These are descriptive safeguards.

The viewer checks that each set of shifted cells fits the total in the original cells it overlaps. Shared source cells count once per set. Every shifted strip must fit inside the two diagonal cells covering it. After allowing for the original cell and both strips, any remaining diagonal starts must fit in the four neighboring corners. The largest opponent must have at least the peer average and leave at least one cast per remaining team. These checks catch inconsistent reports. The summary lacks individual coordinates, which prevents it from establishing the exact location of every cast.

### Print the plan

The shortlist puts studies with peer evidence and at least two alternatives first. Narrow the historical context to find smaller examples. Without peers, the display reports only the team's own observations and grid shifts. Without a second area observed twice, print an observation card and collect more examples before designing a rotation.

Only cells observed at least twice can be approved. Apply fixed choices first. Place each other repetition in a least-used approved cell. Increase a separate candidate cap until the space below it in all approved cells can hold the remaining repetitions. Compare that lower bound with the largest final count across every cell, even ones that were excluded. Repeating the original leader is a reference at the same practice volume. If every assigned start is the original leader, the card labels this as a repeat. Clearing all approvals leaves an observation card, with the controls still available. A projection describes a hypothetical count. It does not predict a change in performance.

## Reproduce the build

Tested with Python 3.12.10, Node.js 24.19.0 and npm 11.17.0. Use the locked versions in the two dependency files. Installing dependencies and a browser may require internet access. Run these PowerShell commands from the project root.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:Path = (Resolve-Path .venv\Scripts).Path + ";" + $env:Path
npm.cmd ci --ignore-scripts
npx.cmd playwright install chromium
npm.cmd test
npm.cmd run test:browser
npm.cmd run demo
npm.cmd run test:package
```

The package check rebuilds `dist/carbon-tell-0.3.1-practice.zip`, checks its contents and opens every invented case from an extracted copy on loopback. Stop any other server on port 9282 before the check.

The demo archive in `dist/` contains an explicit list of web assets, a fresh practice study, the license and third-party notices. Extract it to an empty folder and serve the folder at the root of a local origin with `python -m http.server 9282 --bind 127.0.0.1`. Then open [the static demo](http://127.0.0.1:9282/). It has no private mode. Do not serve the project or data directory with a general web server.

## Challenge the Granary result

Select **Orchard** for a stable comparison. F7 accounts for 16 of 20 usable starts and zero of 45 peer starts. Move the grid. The direction holds through all nine checks. Fix a practice slot, choose **Reset study** and cancel. The slot stays fixed.

Then choose **Quarry** and confirm the change. There are five usable starts, no peer sample and no qualifying alternative. A coach can print observations. There is no suggested rotation. Both are invented exercises.

## Prepare an authorized local study

Only eligible participants who have read and accepted the [GRID license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md) should use this section. Point `STL_DATA_DIR` at the separately obtained starter. Keep all inputs and outputs outside repositories, sync folders and public servers. Use the same environment as above. These commands assume the starter is already in your private working area.

```powershell
$study = Join-Path $env:LOCALAPPDATA 'Cloud9Contest2026'
$env:STL_DATA_DIR = Join-Path $study 'grid'
$file = Join-Path $study 'carbon-tell-local.json'
python serve.py --prepare $file
python serve.py --source $file
```

The local server listens on 127.0.0.1. If no case qualifies it stops before writing a new file. Use a new output path for a different study. Optional `--start YYYY-MM-DD` and `--end YYYY-MM-DD` are inclusive. Repeated `--where field=value` options match the source label ignoring case. Quote terms containing spaces. Available fields are `circuit`, `team`, `map`, `side`, `patch`, `agent`, `ability`, `rate`. Example filters for a smaller preparation are `--where circuit=VCT --where side=attacker`. Coverage requirements still apply.

The private results are for local contest use only. Closing the browser does not erase a prepared file. To disable it, put an empty `carbon-tell-local.stop` file beside it. A stopped server can also be started with `STL_STOP=1`. Private access closes at 23:00 UTC on February 3, 2027, or sooner if permission ends. An open view checks every 15 seconds and when visible again. Respect any earlier termination. Do not retain screenshots, copies or printouts past permission. Review the [notices](THIRD-PARTY-NOTICES.md) for rights and scope.
