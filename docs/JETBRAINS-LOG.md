# JetBrains tool log

| Date | Tool | Task | Branch | Result | Minutes |
| --- | --- | --- | --- | --- | --- |
| 2026-12-18 11:40 | Junie task (Junie Lite) | ct-01-facts | task/facts | finished | 2.2 |
| 2026-12-18 11:42 | Junie review (Junie Lite) | ct-01-facts-review | task/facts | finished | 0.4 |
| 2026-12-18 11:46 | Junie task (Junie Lite) | ct-02-mapdata | task/mapdata | finished | 2.4 |
| 2026-12-18 11:49 | Junie review (Junie Lite) | ct-02-mapdata-review | task/mapdata | finished | 2 |
| 2026-12-18 11:52 | Junie task (Junie Lite) | ct-03-scout | task/scout | finished | 2.3 |
| 2026-12-18 11:57 | Junie task (Junie Lite) | ct-04-operator | task/operator | finished | 2.1 |
| 2026-12-18 12:03 | Junie task (Junie Lite) | ct-05-collect | task/collect | finished | 2.5 |
| 2026-12-18 12:09 | Junie task (Junie Lite) | ct-06-publish | task/publish | finished | 5.6 |
| 2026-12-18 12:16 | Junie review (Junie Lite) | ct-06-publish-review | task/publish | finished | 2.2 |
| 2026-12-18 12:23 | Junie task (Junie Lite) | ct-07-model | task/model | finished | 6.3 |
| 2026-12-18 12:30 | Junie task (Junie Lite) | ct-08-maprender | task/maprender | finished | 6.6 |
| 2026-12-18 12:46 | Junie task (Junie Lite) | ct-09-screen | task/screen1 | finished | 13.8 |
| 2026-12-18 13:02 | Junie task (Junie Lite) | ct-10-lenses | task/lenses | finished | 14.5 |
| 2026-12-18 13:09 | Junie review (Junie Lite) | ct-10-lenses-review | task/lenses | finished | 2.8 |
| 2026-12-18 13:19 | Junie task (Junie Lite) | ct-11-release | task/release | finished | 8.6 |
| 2026-12-18 13:22 | Junie review (Junie Lite) | ct-11-release-review | task/release | finished | 0.4 |
| 2026-12-18 13:30 | lane lead, by hand | facts.py: round that starts without a game start event is kept (matches the research probe: 0 mismatches on 2 series); map data guard for missing bounds | task/facts, task/mapdata | done | - |
| 2026-12-18 13:30 | lane lead, by hand | scout.py: boundary badge replaced (half cell shift keeps three quarters of the lead); publish.py featured rule skips spawn callouts | task/scout, task/publish | done | - |
| 2026-12-18 13:30 | lane lead, by hand | serve.py rewrite; removed the old study (sample, scope, prepare, old tests); tests/test_grid.py and tests/test_access.py | task/publish | done | - |
| 2026-12-18 13:30 | lane lead, by hand | map label anchoring; team label fix; Operator toggle state fix; default Operator profile; printed map marks the chosen cell | task/lenses | done | - |
| 2026-12-18 13:30 | lane lead, by hand | tests/flows.mjs: browser flow on the real public data, three phone widths, print, accessibility; tools/outside_check.py and docs/OUTSIDE-CHECK.md | task/lenses, task/release | pass | - |
| 2026-12-18 13:30 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, final code | task/release | 1 finding (a comma in a comment, fixed) | - |
| 2026-12-18 13:30 | WebStorm 2026.3.1 inspect (src) | Contest profile, final code | task/release | 99 findings: template string parse noise and exports used by tests; no defect left | - |
| 2026-12-18 13:40 | lane lead, by hand | map label placement (clamp inside the map, nudge apart) after the lead found a cut label; flow test on every Cloud9 map, both lenses, two widths | task/labels | pass | - |
| 2026-12-18 13:40 | lane lead, by hand | .junie/guidelines.md and .gitignore exception | task/labels | done | - |
| 2026-12-18 14:40 | lane lead, by hand | team slugs folded to plain ASCII (the film showed two teams that would not load), test first; version 0.4.2 | task/film | done | - |
| 2026-12-18 14:40 | lane lead, by hand | film capture, voice, music bed and mix scripts (docs/film) | task/film | done | - |
| 2026-12-18 14:41 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, final code | task/film | 0 problems | - |
| 2026-12-18 14:41 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, final code | task/film | 33 findings: template string parse noise and style notes | - |
| 2026-12-19 11:02 | Junie task (Junie Lite) | ct-09-fonts-test | task/look-050 | finished | 1.4 |
| 2026-12-19 11:17 | Junie review (Junie Lite) | ct-look-review | task/look-050 | finished | 1.7 |
| 2026-12-19 11:50 | lane lead, by hand | Operator look 0.5.0: poster lead, carbon panels, tile map (written test first), stat tiles, top bar, bundled fonts, print sheet kept black on white | task/look-050 | done | - |
| 2026-12-19 12:09 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, final 0.5.0 code | main | 0 problems | 1 |
| 2026-12-19 12:11 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, final 0.5.0 code | main | 32 findings: template string noise, plus 4 style notes that are not defects (exported helper covered by a test, a throw caught by the load error handler, one simplifiable if, a repeated-word false alarm) | 1 |
