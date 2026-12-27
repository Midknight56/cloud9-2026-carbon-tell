# Carbon Tell

In 2024, at VCT Americas, the VALORANT team NRG lost to Leviatán on both maps and won only eight rounds. NRG had practiced a push through its own smoke. Leviatán read it and punished it. A reporter asked NRG's head coach, Chet Singh, what went wrong. "It just kind of felt like they knew everything," he said. For the next days, he wanted his team to look at itself first. ([Strafe interview with Chet Singh](https://www.strafe.com/news/read/nrg-chet-talks-about-the-loss-to-leviatan-we-kind-of-got-exploited))

Carbon Tell is for VALORANT coaches and analysts. It draws its maps from the player positions in 13,659 real rounds and shows where a team starts the abilities it repeats. See what your next opponent will read about you. Then read them the same way. It is built with PyCharm, WebStorm, JetBrains Air and the Junie coding agent.

![A real habit of Cloud9 GC on the Lotus map](docs/evidence/0.5.0/main-screen-1920.png)

Cloud9 GC most often (58%) starts Fade's Haunt at C Lobby on Lotus attack: 31 of 53 rounds, 6 series.
Of 1,135 casts by other teams, 12% start here.

## Judging criteria at a glance

**Technological Implementation**. The [public index](public-data/index.json) records 13,659 rounds across 277 series and 59 teams, with 4,820 scouting cards and 737 Operator profiles. The [publisher](analysis/publish.py) creates these files, and [publisher tests](tests/test_publish.py) check their contents. Junie wrote the code task by task, PyCharm and WebStorm inspected it, and [a fault hunt in JetBrains Air](docs/AIR-FAULT-HUNT.md) found a fault that the tests had missed ([tool log](docs/JETBRAINS-LOG.md)).

**Design**. The [utility view](web/view-utility.js) and [map renderer](web/maprender.js) show ability starts on maps drawn from match positions, with other teams available for comparison. The [print view](web/view-sheet.js) keeps the selected team's map and notes on one sheet.

**Potential Impact**. The [Cloud9 team data](public-data/teams/cloud9.json) records Jett in 57 rounds with an Operator, Raze in 13, Yoru in 13 and Neon in 7. The [Operator view](web/view-operator.js) shows holders, kills and positions for coaches to inspect.

**Quality of the Idea**. Carbon Tell asks where an opponent starts each ability and how much of the count at that spot is left when the grid lines move half a cell. The [outside check](docs/OUTSIDE-CHECK.md) compares nine series with public match pages: all 417 round winners and sides matched.

**Presentation**. The headline leads with a finding, and the [one page sheet](web/view-sheet.js) makes the study easy to carry. The [package test](tests/test_package.py) checks that each file that the page links to, and each JavaScript file that another one imports, is in the release archive.

## Try it

**Live page:** <https://carbon-tell.pages.dev/> (no login). **Film, 2:54:** <https://youtu.be/mZZTntCUAhM>. **Download:** <https://github.com/Midknight56/cloud9-2026-carbon-tell/releases/latest>

After a change to the source, run `npm ci` once and then `npm run build`. The compiled `web/*.js` files are checked in, so a ready copy only needs Python.

```powershell
python serve.py
```

Then open [http://127.0.0.1:9182/](http://127.0.0.1:9182/). The page loads the checked in `public-data/` files and makes no remote network request.

## What it does

Pick a team to see where its players stand when they start each ability, on a map drawn from match positions. Compare those starts with all other teams. Switch to the Operator lens to inspect holder rounds, kills and positions. For our teams, "Vary it" plans the next four starts on spots that the team already uses. Print a one page sheet.

## Rebuild the data

Set `STL_DATA_DIR` to your GRID starter folder, then run:

```powershell
python -m pip install -r requirements.txt
$env:STL_DATA_DIR = 'path\to\starter'
python serve.py --prepare-public
```

This writes the public index, map positions and per team scouting cards under `public-data/`. The raw match files are never copied into this repo.

## Solid or fragile

A grid line can cut one group of starts in two. So the tool counts again with the lines moved half a cell: sideways, down, and both. A card is solid when the biggest count stays at least three quarters as big each time. The team files contain 3,743 solid cards and 1,077 fragile cards.

## Checked against an outside record

The [outside check](docs/OUTSIDE-CHECK.md) compares nine series with public match pages. All 417 round winners and sides matched, and team kill totals matched in the 16 games where every round was read, 2,275 to 2,275. The check lists the differences in how three rounds ended and the one round without a matching record.

## Tests

You need Python 3.12 and Node.js 24. Install the parts once:

```powershell
python -m pip install -r requirements.txt
npm ci
npx playwright install chromium
```

Python checks:

```powershell
python -m unittest discover -s tests
```

JavaScript, browser and package checks:

```powershell
npm run test:model
npm run test:map
npm run test:state
npm run test:parts
node tests/allocations.mjs
node tests/flows.mjs
npm run test:package
```

## Data and rights

See the [data notice](public-data/DATA-NOTICE.md) for the source and what the public files contain. Carbon Tell isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## Tools

Built in PyCharm and WebStorm, with the Junie coding agent and JetBrains Air. The log of the tool runs is [docs/JETBRAINS-LOG.md](docs/JETBRAINS-LOG.md). The workflow story is [AI_SHOWCASE.md](AI_SHOWCASE.md). The fault hunt in Air is in [docs/AIR-FAULT-HUNT.md](docs/AIR-FAULT-HUNT.md).

[MIT license](LICENSE) · [Source and rights](THIRD-PARTY-NOTICES.md)
