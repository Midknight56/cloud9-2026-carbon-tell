# Carbon Tell 0.3.0

13 December 2026 · Windows · Invented practice studies

## Artwork in use

The rust binding now wraps a complete book. The curl exposes a green copy, with a second outline beyond the right and bottom edges. The notebook sits alongside the question. A thin green edge below the plotting sheet repeats the offset without changing cell positions.

[Desktop](evidence/0.3.0/desktop.png) · [Phone](evidence/0.3.0/mobile.png) · [Expanded guide](evidence/0.3.0/illustrated-guide.png) · [SVG](../web/copy-leaf.svg)

On Granary, compare D5 at 15/27 with the field at 12/75. D5 loses the lead in four of nine [boundary checks](evidence/0.3.0/overlay.png). Fix D3, G8, H4 and I10. The [four-start plan](evidence/0.3.0/coach-four.pdf) shows 15/31 versus 19/31. Printing from the opponent view retains the home grid. The [one-start](evidence/0.3.0/slots-1.pdf), [six-start](evidence/0.3.0/slots-6.pdf) and [observation](evidence/0.3.0/observation.pdf) cards each fit one A4 page.

## Visual source and rights

The illustration is a decorative SVG drawing. The controls, values and labels remain live. See [source and rights](../THIRD-PARTY-NOTICES.md).

| Local record | SHA-256 |
| --- | --- |
| `CT-01-03-418274764_00001_.png` | `a96fca48bfc91c14c2a66b79f391bb3250a4c69c29afd8f158b237138fcca33f` |
| Workflow | `56e8f01b6adef437f0a52248208f826fffed9473ee2d2859f677aa7c817bb9fd` |
| `web/copy-leaf.svg` | `aae6b6c4ae7c8d8f392e041d903f2f8273e14737d687662a0537b4d88cea143c` |

## Reproduction and results

Follow the [build instructions](../README.md#reproduce-the-build). Leave `STUDY_SOURCE` unset. This release keeps the [0.2.0 checks](RELEASE-0.2.0.md) and versioned evidence separately.

| Command | Result |
| --- | --- |
| `npm.cmd test` | TypeScript compiled and 21 Python tests passed. The independent allocation sweep covered 21,504 cases plus fixed and excluded choices. |
| `npm.cmd run test:browser` | Five practice studies, keyboard and simulated touch, 200% text, reduced motion, forced colors, damaged reports, retry and simulated access changes passed. Initial and expanded axe scans reported zero violations. |
| `npm.cmd run demo` | Built `dist/carbon-tell-0.3.0-practice.zip` (21,351 bytes). |
| `npm.cmd run test:package` | The rebuild matched the SHA-256 below. All 11 entries matched the expected list. Extracted cases, artwork, print and retry passed over loopback. |

Archive SHA-256 `2e7679560186732166acbb0edffcec4aa4bcb58e6694aa563c3fca5f70596f56`

[Browser measurements](evidence/0.3.0/illustration.json) compare the visible illustration with both a missing file and an invalid SVG served with HTTP 200. At [1440](evidence/0.3.0/illustration-1440.png), [390](evidence/0.3.0/illustration-390.png) and [320](evidence/0.3.0/illustration-320.png) CSS pixels, the share of the illustration area with a visible difference was 39.5%, 41.9% and 42.6%, respectively. Both principal colors remained distinct. The checks measured clear space around the heading and controls on both sides of the layout changes. The two simulated faults preserved the positions of controls and left Compare field working.

Source and extracted views produced byte-identical artwork captures at each measured width. Practice records and prior A4 print pixels matched 0.2.0. Checks used headless Chromium and invented data. This release has no physical-device, printer, screen-reader, live study or public deployment verification.
