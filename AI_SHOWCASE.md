# Carbon Tell | Keep the home grid on the card

## The obstacle

A coach needs the home grid on the practice sheet, even while comparing another team. PyCharm found three callbacks that reused a name from an outer scope. Giving each input its own name made it easier to see which record supplied each count. A separate comparison between the screen and the printed page exposed a different issue. The sheet could show the other team's grid beside the home allocation.

## How the work was divided

The task was to implement the Carbon Tell design, test its assumptions independently and prepare the judge path. PyCharm 2026.3.1 analyzed the Python code. WebStorm 2026.3.1 examined the TypeScript source. Both used their command-line inspection tools on separate source snapshots. No licensed match archive or prepared study was included in the inspection projects.

The revised callbacks name each record they process. The print chart is now separate from the interactive comparison. It takes the home view explicitly. A browser check now opens the opponent, changes and clears the plan, switches to print, checks the team and leading count and confirms there is no visible opponent grid.

## What changed and how to check it

On December 13, PyCharm reported three shadowed names at 17:01:15. The 17:04:27 and 17:37:05 analysis reports listed none. Nine template-related HTML and CSS findings remained in the 17:34:46 WebStorm report. The [print check](tests/flows.mjs) leaves the other team on screen, then checks the home grid and leading count on paper. An independent test compared 21,504 small practice allocations with the production result and found no disagreement.

Read the [implementation](analysis/origins.py), [regression test](tests/allocations.mjs), [inspection profile](.idea/inspectionProfiles/Contest.xml) and [verification notes](docs/VERIFICATION.md). See the [dated inspection index](docs/INSPECTIONS.json) and [Windows inspection launcher](scripts/inspect.ps1). The index records the tool, start time, area, diagnostic line numbers and hash of each private completion log. The line numbers refer to each original inspection snapshot. The command sequence in the [README](README.md) reproduces the practice exercise and tests. An editor user can inspect the analysis folder in PyCharm and the src folder in WebStorm with the same Contest profile. The recorded findings apply to the dated snapshots and can change with tool versions.

## Limits of the evidence

The code review, first-use exercise and recorded tests were automated. They measure software behavior. They provide no evidence of time saved by a human coach, player endorsement or any change in match results. Historical checks used local code. The practice exercise uses invented examples.
