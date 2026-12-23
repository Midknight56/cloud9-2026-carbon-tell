# A fault hunt with JetBrains Air

23 December 2026. A coding agent ran inside JetBrains Air (the command line tool) in its own copy of this repo. Its whole brief was one page: [the task file](tasks/12-air-fault-hunt.md). All tests were green before it began. The job: find one real fault that the tests miss, prove it with a test that fails, then fix it. The run took 2.9 minutes.

## What it looked at

| # | Where | How a coach meets it | Real? | What happened then |
| --- | --- | --- | --- | --- |
| 1 | Cards | Open a card. The headline says 7 rounds and the list shows 6. | Yes | Fixed in this run, and at the source later that day |
| 2 | Print sheet | Click another map cell and print. The list holds the rounds of that cell, but the sheet does not name it. | Yes | Fixed by Junie, [task 13](tasks/13-sheet-and-links.md) |
| 3 | Links | Paste a second share link into the tab that shows the page. Nothing changes. | Yes | Fixed by Junie, task 13 |
| 4 | Links | Open a link with a mistyped team. Cloud9 GC opens with no message. | Yes | Open. The page still works |
| 5 | Links | Open a link with an unknown agent. The first card of the team opens, and the map and side of the link are lost. | Yes | Open. The page still works |
| 6 | Team picker | Cloud9 and Cloud9 GC have the same name in the list. | No | All names in the list differ |
| 7 | Map | A marker is cut off at the edge of the map. | No | The largest circle still fits in an edge cell |
| 8 | Operator sheet | The sheet shows another map or side than the screen. | No | Both read the same profile |

## The fault it fixed

A card counts its rounds from exact positions. The list of rounds used positions rounded to 1/1000 of the map. A start on the border between two cells could land in the wrong one. So the headline and the list did not match on 166 of 4,820 cards. The old test looked at Cloud9 only and missed it.

## Then the cause

The fix of the Air run was on the screen side. It put each border start on the side that makes the counts add up. Its report also said what that cannot do: on 49 cards it cannot tell which border start belongs to the lead.

So the lead fixed the cause the same day. The [data step](../analysis/origins.py) now keeps each rounded position inside its true cell. 567 positions moved by 1/1000 of the map. No count changed. The extra screen code could go again. The two tests of the Air run stay and guard it.

## The test failed first

```text
every public card lists as many leader rounds as its headline counts
  AssertionError [ERR_ASSERTION]: 166 of 4820 cards differ [card, headline, table]
  [ 'Cloud9 ascent defence omen dark-cover', 7, 6 ]
a filter that removes no cast keeps the lead of every public card
  AssertionError [ERR_ASSERTION]: 170 of 4820 cards differ [card, spot, n, filtered spot, filtered n]
```

## How the result was checked

- The fix was taken out again: the new test fails. With the fix back, every test passes.
- A third test recounts every cell of all 4,820 cards from the listed positions. It failed on 495 cards before the data step changed, and on none after.
- Junie fixed faults 2 and 3, with the tests first.
- Junie then reviewed the whole branch and found one more: a click made while a pasted link loads was lost. It is fixed, with a test that failed first.
- All suites ran on the finished branch: 37 Node tests, 67 Python tests, 21,504 checked allocations, the browser flow, the package and the package test.
