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
| 2026-12-23 10:20 | JetBrains Air (command line tool, one coding agent) | docs/tasks/12-air-fault-hunt.md: 8 possible faults checked; the worst one fixed with two tests that failed first: on 166 of 4,820 cards the list of rounds did not match the headline count | air-hunt | finished | 2.9 |
| 2026-12-23 10:39 | Junie task (Junie Lite) | ct-13-sheet-and-links | air-hunt | finished | 6.2 |
| 2026-12-23 10:52 | lane lead, by hand | after task 13: a late team file does not replace a newer choice (with a test); both browser scripts read the server log, because a full log pipe stopped the server after about 1,200 calls; serve.py holds 128 calls in line | air-hunt | done | - |
| 2026-12-23 10:57 | Junie review (Junie Lite) | ct-13-review | air-hunt | finished; one real finding: a click made while a pasted link loads was lost | 4.5 |
| 2026-12-23 11:01 | lane lead, by hand | after the review: a click made while a pasted link loads stays, with a test that failed first | air-hunt | done | - |
| 2026-12-23 11:32 | lane lead, by hand | the cause behind the fault of task 12: a rounded position could cross a cell border (885 of 301,156 values). The data step now keeps each rounded position in its true cell, so the list is exact on all 4,820 cards and the screen code of task 12 could go. Two tests, both failed first; 567 positions moved by 1/1000 of the map, no count changed | air-hunt | done | - |
| 2026-12-23 12:16 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, code after the fault hunt | air-hunt | 0 problems | 0.6 |
| 2026-12-23 12:19 | lane lead, by hand | WebStorm listed the row filter twice, in the print sheet and in the round list. Both now use the filter of the headline count, with a test on all 4,820 cards that failed first | air-hunt | done | - |
| 2026-12-23 12:22 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code after the fault hunt | air-hunt | 28 findings: 24 on text inside template strings, 2 grammar notes, 1 function that only a test uses, 1 style note; no defect. The first run listed the row filter twice, in two screen files; it is one rule now | 0.5 |
| 2026-12-23 14:04 | lane lead, by hand | "Vary it": on 64 of the 208 Cloud9 cards the plan named the leading spot, or its list held one name twice. On one card all four starts were C Mound. Now each named spot comes once, with at least two rounds, and never the leading one. Tests failed first | film-take | done | - |
| 2026-12-23 14:04 | lane lead, by hand | the printed sheet: one page on A4 and on Letter paper for all 5,557 sheets (3 empty pages came after it before), an open box round the chosen spot, white counts, arrow heads, dashed lines for the kills against the team. Each with a test that failed first | film-take | done | - |
| 2026-12-23 14:04 | lane lead, by hand | words and dates in the tables and number tiles stay whole at eight screen widths from 320 to 1920, with a test that failed first | film-take | done | - |
| 2026-12-23 14:23 | lane lead, by hand | a count such as "1 of 64" is never parted by a line break in the headlines and finding buttons, checked at eleven screen widths with a test that failed first; the width tests now wait until the fonts are loaded | film-take | done | - |
| 2026-12-24 04:27 | lane lead, by hand | WebKit, the engine of Safari, drew the menus as white boxes with our light text on them. They use the dark colour scheme now, with a test that failed first. Chrome draws the same picture as before | menus | done | - |
| 2026-12-24 05:31 | lane lead, by hand | in windows of 1500 pixels and wider the two habit buttons stood on top of each other beside an empty column, because a rule asked for three columns and the row has two parts. The team menu, both buttons and the four menus stand in one row now. The browser test opens five window widths and failed first | one-row | done | - |
| 2026-12-24 06:02 | lane lead, by hand | the map menu and the map panel had one name for two parts of the page. The panel has its own name now, with a test that failed first. Nothing looks different | one-name | done | - |
| 2026-12-24 06:15 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code of December 24 | one-name | 28 findings, the same as before: text inside template strings; no defect | 0.8 |
| 2026-12-24 12:51 | lane lead, by hand | we used the tool on a real phone. A tap on a lens, a finding or a card changed a map that was out of sight, so nothing seemed to happen. The page brings the map into sight now, on a PC too when a card is far down the list. The new check in tests/flows.mjs opens five window sizes and failed first | phone-fit | done | - |
| 2026-12-24 17:38 | lane lead, by hand | Safari on an iPhone zooms in when a finger opens a box with letters under 16 pixels, and the page stays zoomed. The page asks Safari on an iPhone not to do that. Two fingers still zoom, and no other browser gets the line. The page also asks each phone to leave the letters at their size when the phone lies on its side. The new check in tests/flows.mjs opens the page as an iPhone and as another browser, and failed first | iphone-boxes | done | - |
| 2026-12-24 19:17 | lane lead, by hand | we opened the page in Safari on a Mac and on a simulated iPhone. Safari ignores the inner space and the smallest height of a list, so the lists were thinner there than in other browsers. Each list has a set height now. After a mouse press Safari also put a frame around the part that has the focus, as if a key had moved there. The frame waits for a key now, as in other browsers. The new checks in tests/flows.mjs put both habits of Safari on the page and failed first. Real presses on the simulated iPhone also showed that a text box with small letters zooms the page there and a list does not | safari-shapes | done | - |
| 2026-12-24 23:57 | lane lead, by hand | a blind check: the tool was used and its texts were read with no knowledge of the project, and we checked each remark in the code. A filter says that it is on and can be taken off in one press. A card with no round left shows no old number, and lines that count all rounds stand under their own words. The name above each list says what its numbers count. Two map spots with one callout have two names. The Operator page says who made each kill and writes one round as one round. The public data was built again from the match files: only the Operator sentence changed. The new checks in tests/flows.mjs, tests/model.test.mjs, tests/parts.test.mjs and tests/test_operator.py failed first | blind-fixes | done | - |
| 2026-12-25 01:13 | WebStorm 2026.3.1 inspect (src) | Contest profile, fresh index, code of December 25 | blind-fixes | 28 findings, the same as before: text inside template strings; no defect | 2.1 |
| 2026-12-25 01:13 | PyCharm 2026.3.1 inspect (analysis) | Contest profile, fresh index, code of December 25 | blind-fixes | 0 findings | 1.7 |
| 2026-12-25 07:25 | lane lead, by hand | the film and the gallery pictures are new. The film opens on a match that was lost because the other team had read the habits, and it shows the fault that the card check found, before and after, in place of pages of text. The first list of the page says in plain words why 12 series are left out, the data notice opens as plain text on the local server, and the README names the install command. The browser test failed first for both changes | blind-fixes | done | - |
