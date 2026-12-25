# Carbon Tell 0.5.0

## Changes from 0.4.2

A new look for the whole app: the Operator look. Carbon black panels on a rust poster, one orange for what the team does, blue for what happens against it. The finding is a poster: a huge number with its sentence. The same look runs through both lenses, the filters, the evidence tables, the Vary it plan, the method notes and the print sheet (the sheet stays black on white paper).

The map is drawn as a floor of tiles from the cast, kill and plant positions, with orange marks and blue kills against. The lens tabs and the print button sit in the top bar. Each card shows three count tiles: rounds at the spot, rounds with the ability, series. The Operator lens shows its share as a poster number with three tiles.

Anton and Inter are bundled in the app (Latin subset, SIL Open Font License 1.1, `FONT-LICENSE.txt`), so the look is the same on every machine and nothing is loaded from the web.

The new look changes no number. Every count comes from the same matches as 0.4.2.

Fixes of December 23: the list of rounds always matches the count in the headline. Before, 166 of 4,820 cards did not match. Vary it no longer names the leading spot, and it spreads the four starts over more spots. The printed sheet is one page for every card, names its spot and shows its counts. A pasted link opens in the same tab. A line break never parts a word or a count. A place name never covers the number in a circle. Before, 409 of 4,820 maps had a covered number. The Operator sentences, the printed sheet and the list of what the data step left out are in plain words now. Agents and abilities have the names that the game gives them, for example FRAG/ment, and a team name has no counter behind it. How the first faults were found: [AIR-FAULT-HUNT.md](AIR-FAULT-HUNT.md).

Clear words of December 25: the map and the sheet say that a circle is where the player stood, not where the ability landed. Solid and fragile say what they mean. Vary it names each start, says what the plan does to the top spot, for example from 58 to 54 percent, and never sends a player to the spawn. The help list says when the clock starts and what a number behind a place name is for. Each menu follows the menus before it and shows how many cards stand behind a choice, for example Lotus (23), so another agent or map is one pick away; before, the menus held each other and offered one choice each.

Fix of December 24: WebKit, the engine of Safari, drew the menus as white boxes with our light text on them. They are dark there now too. In windows of 1500 pixels and wider the team menu, the two habit buttons and the four menus stand in one row; the buttons stood on top of each other there. On a phone, a tap on a lens, a finding or a card changed a map that was out of sight. The page brings the map into sight now. On a PC, a click on a card far down the list does the same. The page asks Safari on an iPhone not to zoom in when a finger opens a small box; two fingers still zoom. The letters keep their size when a phone lies on its side. Safari draws a list thinner than other browsers do. Each list has its full height there now. After a mouse press Safari put a frame around the part that has the focus; the frame waits for a key now, as in other browsers.

## Release package

File: `dist/carbon-tell-0.5.0.zip` (the hash prints at the end of `npm run package`).

## Tests

- Python discovery, including package and font tests: run with `npm test`.
- Node: 53 passed (new: `reportLines`, a place name stays clear of every number, the Operator sentence for one kill, each Operator bar says its number once).
- Map look test (dark floor, orange, blue, tiles) written first and shown failing on the old map code.
- Browser flow on the real public data (`node tests/flows.mjs`): new checks for the poster number, bundled fonts, carbon cards in both lenses, a dark map floor and no sideways scroll at 1920x1080, 1366x768 and 1280x720. Phones at 320, 390 and 768 and accessibility (no serious or critical findings) still pass. New on December 23: one printed page on Letter and A4, and no word or count cut in two at eleven widths.
- Pictures of every main screen: `docs/evidence/0.5.0/` (`npm run evidence`).

## Known limits

The public data contains counts and round references, not raw match files. A habit is a pattern in past rounds, not a plan for the next one. See `docs/OUTSIDE-CHECK.md` for the outside comparison.
