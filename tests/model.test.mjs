import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  badgeText,
  cardOptions,
  cellLabels,
  labelNote,
  cellOf,
  counterLine,
  evidenceRows,
  featured,
  filterCasts,
  fromHash,
  headline,
  loadIndex,
  loadMaps,
  loadTeam,
  operatorFor,
  operatorLine,
  operatorTimingBars,
  peerLine,
  pickCards,
  teamOptions,
  tallyCasts,
  title,
  toHash,
  varyChoices,
} from '../web/model.js'
import { allocate } from '../web/allocation.js'

const positions = [
  ...Array(5).fill([200, 300]),
  ...Array(3).fill([100, 100]),
  ...Array(2).fill([350, 350]),
  ...Array(2).fill([500, 500]),
]
const refs = Array.from({ length: 12 }, (_, i) => [
  `S${Math.floor(i / 4) + 1}`,
  i + 1,
  (i % 4) + 1,
  `2024-01-${String(12 - i).padStart(2, '0')}`,
  i % 2 === 0 ? 'Falcons' : 'Sentinels',
  i % 3 === 0 ? 'P1' : 'P2',
])
const casts = positions.map(([nx, ny], refIndex) => [refIndex, nx, ny, 1000 + refIndex * 1000])
const names = Array.from({ length: 144 }, (_, i) => `Callout ${i}`)
names[3 * 12 + 2] = 'A Site'
names[1 * 12 + 1] = 'B Site'
names[4 * 12 + 4] = 'C Site'
names[6 * 12 + 6] = 'D Site'

function makeCard(overrides = {}) {
  return {
    team: 'Cloud9',
    circuit: 'VCT',
    map: 'lotus',
    side: 'attack',
    agent: 'kay/o',
    ability: 'flash',
    abilityName: 'Flashpoint',
    eligible: 20,
    recorded: 12,
    n: 12,
    series: 3,
    dates: ['2024-01-01', '2024-01-12'],
    patches: ['P1', 'P2'],
    cells: [
      [2, 3, 5],
      [1, 1, 3],
      [4, 4, 2],
      [6, 6, 2],
    ],
    leader: [2, 3],
    leaderN: 5,
    share: 5 / 12,
    callout: 'A Site',
    alternatives: [
      { cell: [1, 1], callout: 'B Site', n: 3 },
      { cell: [4, 4], callout: 'C Site', n: 2 },
    ],
    peers: [],
    peerN: 20,
    peerTeams: 4,
    peerShare: 0.25,
    badge: 'solid',
    shiftFloor: 0,
    refs,
    casts,
    headline:
      "Cloud9 most often (42%) starts KAY/O's Flashpoint at A Site on Lotus attack: 5 of 12 rounds, 3 series.",
    ...overrides,
  }
}

test('cellOf maps normalized coordinates to the 12 by 12 grid', () => {
  assert.deepEqual(cellOf(0, 0), [0, 0])
  assert.deepEqual(cellOf(83, 83), [0, 0])
  assert.deepEqual(cellOf(84, 84), [1, 1])
  assert.deepEqual(cellOf(999, 999), [11, 11])
  assert.deepEqual(cellOf(1000, 1000), [11, 11])
})

test('title formats map, agent, and hyphenated names', () => {
  assert.equal(title('kay/o'), 'KAY/O')
  assert.equal(title('fast-lane'), 'Fast Lane')
  assert.equal(title('lotus'), 'Lotus')
})

test('filterCasts applies time, patch, and opponent filters through refs', () => {
  const card = makeCard()
  assert.deepEqual(filterCasts(card, { patch: 'P1' }).map((cast) => cast[0]), [0, 3, 6, 9])
  assert.deepEqual(filterCasts(card, { opp: 'Falcons' }).map((cast) => cast[0]), [0, 2, 4, 6, 8, 10])
  assert.deepEqual(filterCasts(card, { fromMs: 5000 }).map((cast) => cast[0]), [4, 5, 6, 7, 8, 9, 10, 11])
  assert.deepEqual(filterCasts(card, { toMs: 4000 }).map((cast) => cast[0]), [0, 1, 2])
  assert.deepEqual(
    filterCasts(card, { patch: 'P2', opp: 'Sentinels', fromMs: 3000, toMs: 9000 }).map((cast) => cast[0]),
    [5, 7],
  )
})

test('tallyCasts calculates leader, ties, alternatives, counts, and summary lines', () => {
  const card = makeCard()
  const tally = tallyCasts(card, {}, names)
  assert.equal(tally.n, 12)
  assert.equal(tally.series, 3)
  assert.equal(tally.rounds, 12)
  assert.deepEqual(tally.leader, [2, 3])
  assert.equal(tally.leaderN, 5)
  assert.equal(tally.share, 5 / 12)
  assert.equal(tally.callout, 'A Site')
  assert.deepEqual(tally.cells, { '2,3': 5, '1,1': 3, '4,4': 2, '6,6': 2 })
  assert.deepEqual(tally.alternatives, [
    { cell: [1, 1], callout: 'B Site', n: 3 },
    { cell: [4, 4], callout: 'C Site', n: 2 },
  ])
  assert.equal(headline(card, tally), card.headline)
  assert.equal(headline(card, tallyCasts(card, { patch: 'missing' }, names)), 'No round matches these filters.')

  const tied = makeCard({
    casts: [
      [0, 500, 500, 1000],
      [1, 500, 500, 2000],
      [2, 250, 166, 3000],
      [3, 250, 166, 4000],
    ],
  })
  const tieTally = tallyCasts(tied, {}, names)
  assert.deepEqual(tieTally.leader, [3, 1])
  assert.deepEqual(tieTally.alternatives[0].cell, [6, 6])

  const sameRowTie = makeCard({
    casts: [
      [0, 100, 250, 1000],
      [1, 250, 250, 2000],
    ],
  })
  assert.deepEqual(tallyCasts(sameRowTie, {}, names).leader, [1, 3])
})

test('counterLine uses the leader-cell median and reports sparse data', () => {
  const card = makeCard()
  const tally = tallyCasts(card, {}, names)
  assert.equal(
    counterLine(card, tally, casts),
    "Against Cloud9: expect KAY/O's Flashpoint from A Site, 5 of 12 rounds. Median start: 3 s after the barriers open.",
  )
  const filtered = { patch: 'P1' }
  const filteredCasts = filterCasts(card, filtered)
  assert.equal(
    counterLine(card, tallyCasts(card, filtered, names), filteredCasts),
    'Not enough rounds to call a habit.',
  )
})

test('peer and badge wording follows the card values', () => {
  const card = makeCard()
  assert.equal(peerLine(card), 'Of 20 casts by other teams, 25% start here.')
  assert.equal(peerLine(makeCard({ peerN: 1135 })), 'Of 1,135 casts by other teams, 25% start here.')
  assert.equal(peerLine(makeCard({ peerN: 1, peerShare: 0 })), 'Another team used this ability here once, from another spot.')
  assert.equal(peerLine(makeCard({ peerN: 1, peerShare: 1 })), 'Another team used this ability here once, from this spot too.')
  // The mark says the real number: how many rounds the top spot keeps, at the lowest, when the grid lines move.
  assert.equal(badgeText(makeCard({ shiftFloor: 4 / 12 })), 'Solid: still 4 of 12 rounds when the grid lines move half a cell.')
  assert.equal(badgeText(makeCard({ shiftFloor: 1130 / 1507, n: 1507 })), 'Solid: still 1,130 of 1,507 rounds when the grid lines move half a cell.')
  assert.equal(
    badgeText(makeCard({ badge: 'fragile', shiftFloor: 2 / 12 })),
    'Fragile: only 2 of 12 rounds when the grid lines move half a cell. Check the cells beside it too.',
  )
  assert.equal(
    peerLine(makeCard({ peerShare: null })),
    'No other team used this ability here.',
  )
})

test('evidenceRows joins cast refs and sorts by date, series, number, and round', () => {
  const rows = evidenceRows(makeCard(), '1,1')
  assert.deepEqual(rows.map(({ date, sid, number, round }) => [date, sid, number, round]), [
    ['2024-01-05', 'S2', 8, 4],
    ['2024-01-06', 'S2', 7, 3],
    ['2024-01-07', 'S2', 6, 2],
  ])
  assert.equal(rows[0].ms, 8000)
  assert.equal(rows[0].opp, 'Sentinels')
  assert.equal(rows[0].patch, 'P2')
})

test('cellLabels tells two cells with one callout apart', () => {
  const spots = Array(144).fill('')
  for (const [x, y, name] of [[1, 1, 'A Lobby'], [4, 4, 'B Pillars'], [4, 5, 'B Pillars'], [7, 2, 'C Main'], [8, 2, 'C Main'], [2, 8, 'B Main'], [3, 8, 'B Main'], [2, 9, 'B Main'], [9, 9, 'Mid'], [10, 9, 'Mid'], [11, 9, 'Mid']]) spots[y * 12 + x] = name
  assert.deepEqual(cellLabels(['1,1', '4,4', '4,5', '7,2', '8,2'], spots), {
    '1,1': 'A Lobby', '4,4': 'B Pillars (left)', '4,5': 'B Pillars (right)', '7,2': 'C Main (lower)', '8,2': 'C Main (upper)',
  })
  assert.deepEqual(cellLabels(['2,8', '3,8', '2,9'], spots), { '3,8': 'B Main (1)', '2,8': 'B Main (2)', '2,9': 'B Main (3)' })
  assert.deepEqual(cellLabels(['9,9', '10,9', '11,9'], spots), { '11,9': 'Mid (1)', '10,9': 'Mid (2)', '9,9': 'Mid (3)' })
  assert.equal(labelNote(cellLabels(['9,9', '10,9', '11,9'], spots)), ' Cells that share a name carry a number, counted from the top.')
  assert.equal(labelNote({ '1,1': 'A Main', '1,2': 'B Main (upper)' }), '')
})

test('varyChoices lists non-leader alternatives and their callouts', () => {
  const result = varyChoices(makeCard(), names)
  assert.deepEqual(result.counts, { '2,3': 5, '1,1': 3, '4,4': 2, '6,6': 2 })
  assert.deepEqual(result.choices, ['1,1', '4,4', '6,6'])
  assert.deepEqual(result.labels, {
    '2,3': 'A Site',
    '1,1': 'B Site',
    '4,4': 'C Site',
    '6,6': 'D Site',
  })
})

test('varyChoices gives each named spot once, never the leading name, and has no limit of three', () => {
  const spots = Array.from({ length: 144 }, (_, i) => `Callout ${i}`)
  for (const [x, y, name] of [[2, 3, 'A Site'], [3, 3, 'A Site'], [1, 1, 'B Site'], [1, 2, 'B Site'], [4, 4, 'C Site'], [6, 6, 'D Site'], [7, 7, 'E Site'], [8, 8, 'F Site']])
    spots[y * 12 + x] = name
  const card = makeCard({ cells: [[2, 3, 9], [3, 3, 7], [1, 1, 5], [1, 2, 4], [4, 4, 2], [6, 6, 2], [7, 7, 2], [8, 8, 1]] })
  const { choices, labels } = varyChoices(card, spots)
  assert.deepEqual(choices.map((key) => labels[key]), ['B Site', 'C Site', 'D Site', 'E Site'])
  assert.deepEqual(choices, ['1,1', '4,4', '6,6', '7,7'])
})

test('a plan never sends a player to the spawn, because a start there says little', () => {
  const spots = Array.from({ length: 144 }, (_, i) => `Callout ${i}`)
  for (const [x, y, name] of [[2, 3, 'A Site'], [1, 1, 'Attacker Spawn'], [4, 4, 'B Site'], [6, 6, 'Defender Spawn']]) spots[y * 12 + x] = name
  const card = makeCard({ cells: [[2, 3, 9], [1, 1, 5], [4, 4, 2], [6, 6, 2]] })
  assert.deepEqual(varyChoices(card, spots).choices, ['4,4'])
  assert.deepEqual(varyChoices({ ...card, cells: [[2, 3, 9], [1, 1, 5]] }, spots).choices, [])
})

test('each menu follows the menus before it, so another map, side or agent is one pick away', () => {
  const cards = [
    makeCard({ map: 'lotus', side: 'attack', agent: 'kay/o', ability: 'flash', abilityName: 'Flashpoint' }),
    makeCard({ map: 'haven', side: 'attack', agent: 'kay/o', ability: 'knife', abilityName: 'Blade Storm' }),
    makeCard({ map: 'lotus', side: 'defence', agent: 'omen', ability: 'smoke', abilityName: 'Dark Cover' }),
    makeCard({ map: 'lotus', side: 'attack', agent: 'omen', ability: 'smoke', abilityName: 'Dark Cover' }),
  ]
  const options = cardOptions(cards, { map: 'lotus', side: 'attack', agent: 'kay/o', ability: 'flash' })
  assert.deepEqual(options.ability, [{ value: 'flash', label: 'Flashpoint', cards: 1 }])
  const counted = (field) => options[field].map(({ value, cards: count }) => [value, count])
  assert.deepEqual(counted('map'), [['lotus', 3], ['haven', 1]])
  assert.deepEqual(counted('side'), [['attack', 2], ['defence', 1]])
  assert.deepEqual(counted('agent'), [['kay/o', 1], ['omen', 1]])
  assert.deepEqual(cardOptions(cards, { map: 'lotus' }).ability.map(({ label }) => label), [
    'Dark Cover',
    'Flashpoint',
  ])
})

test('pickCards sorts by count, share, then stable names', () => {
  const cards = [
    makeCard({ team: 'Zulu', n: 12, share: 0.4 }),
    makeCard({ team: 'Alpha', map: 'haven', n: 12, share: 0.5 }),
    makeCard({ team: 'Beta', n: 12, share: 0.5 }),
    makeCard({ team: 'First', n: 13, share: 0.1 }),
  ]
  assert.deepEqual(pickCards(cards, {}).map(({ team }) => team), ['First', 'Alpha', 'Beta', 'Zulu'])
  assert.deepEqual(pickCards(cards, { map: 'haven' }), cards.slice(1, 2))
})

test('teamOptions groups and labels teams without changing order', () => {
  const index = {
    teams: [
      { slug: 'cloud9', name: 'Cloud9', circuit: 'VCT', isCloud9: true, facedCloud9: false },
      { slug: 'gc-team', name: 'GC Team', circuit: 'GC', isCloud9: false, facedCloud9: true },
      { slug: 'other', name: 'Other', circuit: 'VCT', isCloud9: false, facedCloud9: false },
    ],
  }
  assert.deepEqual(teamOptions(index), [
    { slug: 'cloud9', label: 'Cloud9', group: 'Our teams' },
    { slug: 'gc-team', label: 'GC Team (GC)', group: 'Teams that faced Cloud9' },
    { slug: 'other', label: 'Other', group: 'Other teams' },
  ])
})

test('operator helpers and featured data are direct and predictable', () => {
  const profile = {
    map: 'lotus',
    side: 'attack',
    timing: [2, 3, 4],
    headline: 'Operator headline',
  }
  const team = { operator: [profile] }
  assert.equal(operatorFor(team, { map: 'lotus', side: 'attack' }), profile)
  assert.equal(operatorFor(team, { map: 'haven', side: 'attack' }), undefined)
  assert.deepEqual(operatorTimingBars(profile), [
    { label: '0 to 20 s', n: 2 },
    { label: '20 to 40 s', n: 3 },
    { label: 'Later', n: 4 },
  ])
  assert.equal(operatorLine(profile), 'Operator headline')
  const cards = [{ team: 'Cloud9' }]
  assert.equal(featured({ featured: cards }), cards)
  assert.deepEqual(featured({}), [])
})

test('hash state round trips and ignores unknown or invalid fields', () => {
  const state = {
    team: 'cloud9',
    lens: 'utility',
    map: 'icebox & split',
    side: 'attack',
    agent: 'kay/o',
    ability: 'flash',
    cell: '3,4',
  }
  const hash = '#team=cloud9&lens=utility&map=icebox%20%26%20split&side=attack&agent=kay%2Fo&ability=flash&cell=3%2C4'
  assert.equal(toHash(state), hash)
  assert.deepEqual(fromHash(hash), state)
  assert.deepEqual(fromHash('#team=cloud9&lens=other&unknown=x&map=lotus'), {
    team: 'cloud9',
    map: 'lotus',
  })
})

test('loaders use relative URLs and reject invalid slugs, bad responses, and shapes', async () => {
  const requested = []
  const fetchOk = async (url) => {
    requested.push(url)
    const body = url.endsWith('index.json')
      ? { teams: [], maps: [] }
      : url.endsWith('maps.json')
        ? {}
        : { utility: [], operator: [] }
    return { ok: true, json: async () => body }
  }
  assert.deepEqual(await loadIndex(fetchOk), { teams: [], maps: [] })
  assert.deepEqual(await loadMaps(fetchOk), {})
  assert.deepEqual(await loadTeam(fetchOk, 'team-9'), { utility: [], operator: [] })
  assert.deepEqual(requested, [
    'public-data/index.json',
    'public-data/maps.json',
    'public-data/teams/team-9.json',
  ])
  await assert.rejects(loadTeam(fetchOk, '../cloud9'), /Invalid team slug/)

  const fetchNotOk = async () => ({ ok: false, json: async () => ({}) })
  await assert.rejects(loadTeam(fetchNotOk, 'cloud9'), {
    name: 'Error',
    message: 'Could not load public-data/teams/cloud9.json',
  })
  await assert.rejects(loadIndex(async () => ({ ok: true, json: async () => ({ teams: [] }) })), {
    name: 'Error',
    message: 'Unexpected data shape',
  })
  await assert.rejects(loadMaps(async () => ({ ok: true, json: async () => [] })), {
    name: 'Error',
    message: 'Unexpected data shape',
  })
  await assert.rejects(loadTeam(async () => ({ ok: true, json: async () => ({ utility: [] }) })), {
    name: 'Error',
    message: 'Unexpected data shape',
  })
})

async function publicCards() {
  const read = async (path) => JSON.parse(await readFile(new URL(`../public-data/${path}`, import.meta.url), 'utf8'))
  const [index, maps] = await Promise.all([read('index.json'), read('maps.json')])
  const teams = await Promise.all(index.teams.map((team) => read(`teams/${team.slug}.json`)))
  return { index, maps, cards: teams.flatMap((team) => team.utility) }
}

const cardName = (card) => `${card.team} ${card.map} ${card.side} ${card.agent} ${card.ability}`

test('every public card lists as many leader rounds as its headline counts', async () => {
  const { cards } = await publicCards()
  const wrong = cards
    .map((card) => [cardName(card), card.leaderN, evidenceRows(card, card.leader.join(',')).length])
    .filter(([, counted, listed]) => counted !== listed)
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${cards.length} cards differ [card, headline, table]`)
})

test('under each time filter, every public card lists as many rounds as it counts', async () => {
  const { cards } = await publicCards()
  const wrong = [{ toMs: 10000 }, { fromMs: 10000 }].flatMap((filters) => cards.flatMap((card) =>
    Object.entries(tallyCasts(card, filters).cells)
      .map(([key, counted]) => [cardName(card), key, counted, evidenceRows(card, key, filters).length])
      .filter(([, , counted, listed]) => counted !== listed)))
  assert.deepEqual(wrong.slice(0, 3), [], `${wrong.length} spots differ [card, spot, count, list]`)
})

test('the listed positions of every public card give its cell counts', async () => {
  const { cards } = await publicCards()
  const wrong = cards.filter((card) => {
    const counts = {}
    for (const [, nx, ny] of card.casts) counts[cellOf(nx, ny)] = (counts[cellOf(nx, ny)] ?? 0) + 1
    return Object.keys(counts).length !== card.cells.length || card.cells.some(([x, y, n]) => counts[[x, y]] !== n)
  })
  assert.deepEqual(wrong.slice(0, 5).map(cardName), [], `${wrong.length} of ${cards.length} cards differ`)
})

test('a filter that removes no cast keeps the lead of every public card', async () => {
  const { maps, cards } = await publicCards()
  const wrong = cards
    .map((card) => {
      const tally = tallyCasts(card, { fromMs: 0 }, maps[card.map].cellNames)
      return [cardName(card), card.callout, card.leaderN, tally.callout, tally.leaderN]
    })
    .filter(([, spot, n, filteredSpot, filteredN]) => spot !== filteredSpot || n !== filteredN)
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${cards.length} cards differ [card, spot, n, filtered spot, filtered n]`)
})

test('a plan for our own teams never names the leading spot, and no two of its spots share a name', async () => {
  const { maps, cards } = await publicCards()
  const own = cards.filter((card) => ['Cloud9', 'Cloud9 GC'].includes(card.team))
  assert.ok(own.length > 200)
  const wrong = own
    .map((card) => {
      const { counts, choices, labels } = varyChoices(card, maps[card.map].cellNames)
      const plan = choices.length ? allocate(counts, choices, 4, {}).plan.map((key) => labels[key]) : []
      return [cardName(card), card.callout, plan.join(', '), choices.map((key) => labels[key])]
    })
    .filter(([, lead, plan, spots]) => plan.split(', ').includes(lead) || new Set(spots).size < spots.length)
  assert.deepEqual(wrong.slice(0, 3), [], `${wrong.length} of ${own.length} cards [card, leading spot, plan, spots]`)
})

test('real Cloud9 utility cards match Python cell counts and headlines', async () => {
  const [teamText, mapsText] = await Promise.all([
    readFile(new URL('../public-data/teams/cloud9.json', import.meta.url), 'utf8'),
    readFile(new URL('../public-data/maps.json', import.meta.url), 'utf8'),
  ])
  const team = JSON.parse(teamText)
  const maps = JSON.parse(mapsText)
  for (const card of team.utility) {
    const tally = tallyCasts(card, {}, maps[card.map].cellNames)
    const counts = Object.fromEntries(card.cells.map(([x, y, n]) => [`${x},${y}`, n]))
    assert.equal(tally.n, card.n, `${card.map} ${card.agent} ${card.ability} count`)
    assert.deepEqual(tally.leader, card.leader, `${card.map} ${card.agent} ${card.ability} leader`)
    assert.equal(tally.leaderN, card.leaderN, `${card.map} ${card.agent} ${card.ability} leader count`)
    assert.deepEqual(tally.cells, counts, `${card.map} ${card.agent} ${card.ability} cells`)
    assert.equal(headline(card, tally), card.headline, `${card.map} ${card.agent} ${card.ability} headline`)
  }
})