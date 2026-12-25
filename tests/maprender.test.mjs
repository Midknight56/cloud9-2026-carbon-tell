import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { cellKeyAt, cellRect, esc, mapSvg, toScreen } from '../web/maprender.js'
import { cellLabels } from '../web/model.js'

const emptyEntry = {
  bounds: {},
  callouts: [],
  cellNames: Array(144).fill(''),
  density: { size: 64, cells: Array(64 * 64).fill(0) },
  plants: [],
}

test('toScreen uses the minimap orientation', () => {
  assert.deepEqual(toScreen(0.25, 0.75), { x: 450, y: 450 })
})

test('cellRect and cellKeyAt round trip every cell', () => {
  const size = 600
  for (let ix = 0; ix < 12; ix += 1) {
    for (let iy = 0; iy < 12; iy += 1) {
      const rect = cellRect(ix, iy, size)
      assert.deepEqual(cellKeyAt(rect.x + rect.w / 2, rect.y + rect.h / 2, size), `${ix},${iy}`)
    }
  }
})

test('cellKeyAt clamps points to the map', () => {
  assert.equal(cellKeyAt(-5, -5), '11,0')
  assert.equal(cellKeyAt(700, 700), '0,11')
})

test('esc encodes HTML-sensitive characters', () => {
  assert.equal(esc(`&<>'"`), '&amp;&lt;&gt;&#39;&quot;')
})

test('mapSvg renders accessible, deterministic map layers', () => {
  const entry = {
    ...emptyEntry,
    callouts: [
      { name: 'A <Main> & "B"', region: 'Site', super: 'A', nx: 0.25, ny: 0.75 },
      { name: 'A <Main> & "B"', region: 'Hall', super: 'A', nx: 0.5, ny: 0.5 },
    ],
  }
  entry.density.cells[0] = 4
  const layers = {
    peers: { '2,3': 4 },
    cells: { '2,3': 1, '3,4': 2 },
    lines: [
      { from: [0.25, 0.75], to: [0.5, 0.5], kind: 'own' },
      { from: [0.5, 0.5], to: [0.75, 0.25], kind: 'against' },
    ],
    plants: true,
    zone: [1, 2],
    leader: [2, 3],
    selected: [3, 4],
    labels: 'sites',
  }

  const svg = mapSvg(entry, layers, { label: 'Notebook map', title: 'Haven <map>' })
  assert.ok(svg.startsWith('<svg'))
  assert.match(svg, /role="img"/)
  assert.match(svg, /aria-label="Notebook map"/)
  assert.match(svg, /<title>Haven &lt;map&gt;<\/title>/)
  assert.equal((svg.match(/class="leader"/g) ?? []).length, 1)
  assert.equal((svg.match(/class="selected"/g) ?? []).length, 1)
  assert.equal((svg.match(/<line\b/g) ?? []).length, 2)
  assert.match(svg, /class="acetate"/)
  assert.match(svg, /class="cell-count"[^>]*>2<\/text>/)
  assert.doesNotMatch(svg, /class="cell-count"[^>]*>1<\/text>/)
  assert.match(svg, /A &lt;Main&gt; &amp; &quot;B&quot;/)
  assert.doesNotMatch(svg, /region="Hall"/)
  assert.equal(svg, mapSvg(entry, layers, { label: 'Notebook map', title: 'Haven <map>' }))
})

test('mapSvg caps rendered lines at 400', () => {
  const line = { from: [0.25, 0.75], to: [0.5, 0.5], kind: 'own' }
  const svg = mapSvg(emptyEntry, { lines: Array(405).fill(line) })
  assert.equal((svg.match(/<line\b/g) ?? []).length, 400)
})

test('two maps on one page keep their own arrow heads', () => {
  const lines = [{ from: [0.25, 0.75], to: [0.5, 0.5], kind: 'own' }, { from: [0.5, 0.5], to: [0.25, 0.75], kind: 'against' }]
  const names = (svg) => [...svg.matchAll(/<marker id="([^"]+)"/g)].map(([, name]) => name)
  const screen = mapSvg(emptyEntry, { lines })
  const paper = mapSvg(emptyEntry, { lines }, { name: 'sheet-' })
  assert.deepEqual(names(screen), ['arrow-own', 'arrow-against'])
  assert.deepEqual(names(paper), ['sheet-arrow-own', 'sheet-arrow-against'])
  for (const [svg, prefix] of [[screen, ''], [paper, 'sheet-']]) {
    assert.match(svg, new RegExp(`<line class="line-own"[^>]*marker-end="url\\(#${prefix}arrow-own\\)"`))
    assert.match(svg, new RegExp(`<line class="line-against"[^>]*marker-end="url\\(#${prefix}arrow-against\\)"`))
  }
})

test('mapSvg renders the real Haven map compactly with site labels', async () => {
  const maps = JSON.parse(await readFile(new URL('../public-data/maps.json', import.meta.url), 'utf8'))
  const svg = mapSvg(maps.haven, { labels: 'sites' })
  assert.ok(svg.length < 60_000, `expected SVG under 60,000 chars, got ${svg.length}`)
  assert.match(svg, /A Site|[^<]+ Site/)
})
test('placeTextLabels keeps every label inside the map and apart from the others', async () => {
  const { placeTextLabels } = await import('../web/maprender.js')
  const items = [
    { name: 'Attacker Spawn', x: 596, y: 300 },
    { name: 'A Site', x: 2, y: 20 },
    { name: 'B Site', x: 300, y: 300 },
    { name: 'C Site', x: 304, y: 304 },
  ]
  const placed = placeTextLabels(items, 600, 13)
  const boxes = placed.map((p) => ({ x: p.x, y: p.y - 13, w: p.name.length * 13 * 0.62 + 4, h: 17 }))
  for (const b of boxes) assert.ok(b.x >= 6 && b.x + b.w <= 594 && b.y >= 0 && b.y + b.h <= 600)
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]
    assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${i} and ${j} overlap`)
  }
  assert.deepEqual(placeTextLabels(items, 600, 13), placed)
})

test('a place name never covers a count, on every card of every team, and stays near its place', async () => {
  const { tallyCasts } = await import('../web/model.js')
  const read = async (name) => JSON.parse(await readFile(new URL('../public-data/' + name, import.meta.url), 'utf8'))
  const maps = await read('maps.json')
  const { teams } = await read('index.json')
  let cards = 0
  const covered = []
  const far = []
  for (const { slug } of teams) {
    const team = await read(`teams/${slug}.json`)
    for (const card of team.utility) {
      const map = maps[card.map]
      if (!map) continue
      cards += 1
      const svg = mapSvg(map, { cells: tallyCasts(card, {}, map.cellNames).cells, labels: 'sites' })
      const counts = [...svg.matchAll(/class="cell-count" x="([\d.]+)" y="([\d.]+)"/g)].map(([, x, y]) => [Number(x), Number(y)])
      for (const [, left, base, name] of svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)" font-size="13"[^>]*>([^<]+)</g)) {
        const x = Number(left)
        const y = Number(base)
        const width = name.length * 13 * 0.62 + 4
        if (counts.some(([cx, cy]) => cx + 5 > x && cx - 5 < x + width && cy + 5 > y - 11 && cy - 5 < y + 3)) covered.push(`${slug} ${card.map} ${card.agent} ${name}`)
        const place = map.callouts.find((callout) => callout.name === name)
        if (place && Math.abs(y - (1 - place.nx) * 600) > 60) far.push(`${slug} ${card.map} ${name}`)
      }
    }
  }
  assert.ok(cards > 4000, `${cards} cards`)
  assert.deepEqual(covered.slice(0, 5), [], `${covered.length} covered counts on ${cards} cards`)
  assert.deepEqual(far.slice(0, 5), [], `${far.length} names far from their place`)
})

test('mapSvg draws the Operator look: a dark floor of tiles, orange marks, blue kills against', () => {
  const entry = { ...emptyEntry, density: { size: 64, cells: Array(64 * 64).fill(0) } }
  entry.density.cells[0] = 4
  entry.density.cells[1] = 9
  const svg = mapSvg(entry, {
    cells: { '2,3': 2 },
    lines: [{ from: [0.25, 0.75], to: [0.5, 0.5], kind: 'own' }, { from: [0.5, 0.5], to: [0.75, 0.25], kind: 'against' }],
  })
  assert.doesNotMatch(svg, /#f6eedc|#263d2a|#b24925|#5d7f64/i, 'no colour of the old paper look')
  assert.match(svg, /fill="#120d0a"/, 'dark floor')
  assert.match(svg, /#ff6a2a/i, 'orange marks')
  assert.match(svg, /#8fb4ff/i, 'blue for kills against')
  assert.equal((svg.match(/class="t\d+"/g) ?? []).length, 2, 'one path per brightness step, two steps here')
  assert.match(svg, /stroke-linejoin="round"/, 'tile corners are rounded')
})

test('the names of cells that share a callout agree with the drawn map, on every map', async () => {
  const maps = JSON.parse(await readFile(new URL('../public-data/maps.json', import.meta.url), 'utf8'))
  let pairs = 0
  let numbered = 0
  for (const [map, { cellNames }] of Object.entries(maps.maps ?? maps)) {
    const groups = new Map()
    cellNames.forEach((name, i) => { if (name) groups.set(name, [...(groups.get(name) ?? []), [i % 12, Math.floor(i / 12)]]) })
    for (const [name, cells] of groups) {
      const place = (cell) => cellRect(...cell, 1200)
      for (const a of cells) for (const b of cells) {
        if (a === b) continue
        const label = cellLabels([a.join(','), b.join(',')], cellNames)[a.join(',')]
        const [p, q] = [place(a), place(b)]
        const word = p.y < q.y ? 'upper' : p.y > q.y ? 'lower' : p.x < q.x ? 'left' : 'right'
        assert.equal(label, `${name} (${word})`, `${map} ${a} beside ${b}`)
        pairs += 1
      }
      if (cells.length > 2) {
        const labels = cellLabels(cells.map((cell) => cell.join(',')), cellNames)
        const order = [...cells].sort((a, b) => place(a).y - place(b).y || place(a).x - place(b).x).map((cell) => labels[cell.join(',')])
        assert.deepEqual(order, cells.map((_, i) => `${name} (${i + 1})`), `${map}: ${name} counts from the top`)
        numbered += 1
      }
    }
  }
  assert.ok(pairs > 1000 && numbered > 20, `${pairs} pairs and ${numbered} numbered names checked`)
})
