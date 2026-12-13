# Carbon Tell | Keep the home grid on the card

## The obstacle

With one grid for the home team and another for the field, it is easy to apply a count to the wrong population. The Python code originally reused a round variable in three nested callbacks. PyCharm identified all three names. Later, a printed practice sheet showed an opponent grid next to a home allocation after the screen had switched teams.

## How the work was divided

The task was to implement the approved Carbon Tell design, test its assumptions independently and prepare the judge path. PyCharm 2026.3.1 analyzed the Python code. WebStorm 2026.3.1 examined the TypeScript source. Both used their command-line inspection tools on separate source snapshots. No licensed match archive or prepared study was included in the inspection projects.

The revised callbacks name each record they process. The print chart is now separate from the interactive comparison. It takes the home view explicitly. A browser check now opens the opponent, changes and clears the plan, switches to print, checks the team and leading count and confirms there is no visible opponent grid.

## What changed and how to check it

The December 13 PyCharm report at 17:01:15 showed three shadowed names. A repeated inspection on a fresh analysis copy at 17:04:27 had no problem records. The printing error came from comparing the rendered PDF to the screen. In Practice, the print check verified the home grid while the comparison stayed on screen. A separate test enumerated 21,504 small practice allocations and found no disagreement with the production code.

Read the [implementation](analysis/origins.py), [regression test](tests/allocations.mjs), [inspection profile](.idea/inspectionProfiles/Contest.xml) and [verification notes](docs/VERIFICATION.md). See the [dated inspection index](docs/INSPECTIONS.json) and [Windows inspection launcher](scripts/inspect.ps1). The index records the tool, start time, area, diagnostic line numbers and hash of each private completion log. The line numbers refer to each original inspection snapshot. The command sequence in the [README](README.md) reproduces the practice exercise and tests. An editor user can inspect the analysis folder in PyCharm and the src folder in WebStorm with the same Contest profile. The recorded findings apply to the dated snapshots and can change with tool versions.

## Limits of the evidence

The code review, cold use and recorded test actions were automated. No human test of the finished product is recorded. No time saving, player endorsement or competitive result was measured. Historical checks ran locally in deterministic code. The practice exercise uses invented data.
