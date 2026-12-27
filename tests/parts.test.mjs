import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { renderMethod, renderSheet } from '../web/view-sheet.js'
import { renderOperator } from '../web/view-operator.js'
import { renderUtility } from '../web/view-utility.js'
import { holderLine, keepWhole, opLines, operatorCounter, planNote, planText, shareLine, sheetEvidence } from '../web/parts.js'

const profile = {
  team: 'Sentinels',
  circuit: 'VCT',
  map: 'haven',
  side: 'attack',
  rounds: 20,
  withOperator: 8,
  share: 0.4,
  holders: [['jett', 4], ['chamber', 2]],
  holderPlayers: 5,
  series: 3,
  kills: 7,
  killsAgainst: 0,
  timing: [3, 2, 2],
  openingPicks: 1,
  refs: [],
  lines: [[0, 100, 200, 300, 400, 5000, 'own']],
  headline: 'Sentinels use an Operator on Haven attack.',
}

const utilityCard = {
  team: 'Sentinels', circuit: 'VCT', map: 'haven', side: 'attack', agent: 'jett', ability: 'updraft',
  abilityName: 'Updraft', eligible: 2, recorded: 2, n: 2, series: 2, dates: ['2024-01-01', '2024-01-02'],
  patches: ['9.0'], cells: [[0, 0, 1], [1, 1, 1]], leader: [0, 0], leaderN: 1, share: 0.5,
  callout: 'A Lobby', alternatives: [], peers: [], peerN: 0, peerTeams: 0, peerShare: null,
  badge: 'solid', shiftFloor: 0, refs: [
    ['series-a', 1, 1, '2024-01-01', 'Cloud9', '9.0'],
    ['series-b', 1, 1, '2024-01-02', 'Cloud9', '9.0'],
  ], casts: [[0, 10, 10, 1000], [1, 100, 100, 2000]],
  headline: 'Sentinels most often start Updraft at A Lobby.',
}
const cellNames = Array(144).fill('')
cellNames[0] = 'A Lobby'
cellNames[13] = 'C Lobby'
const sheetContext = {
  team: { team: 'Sentinels', circuit: 'VCT', slug: 'sentinels', utility: [utilityCard], operator: [] },
  maps: { haven: {
    bounds: {}, callouts: [], cellNames,
    density: { size: 64, cells: Array(64 * 64).fill(0) }, plants: [],
  } },
  pickedCards: [utilityCard], isCloud9: false,
  index: { counts: { rounds: 2 }, report: {} },
}

test('print sheet names a selected non-lead spot in the evidence caption', () => {
  const sheet = renderSheet({ lens: 'utility', card: 0, cell: '1,1', window: 'all' }, sheetContext)
  assert.match(sheet, /<caption>1 round behind C Lobby<\/caption>/)
})

test('print sheet names the lead spot in the evidence caption when no cell is selected', () => {
  const sheet = renderSheet({ lens: 'utility', card: 0, cell: null, window: 'all' }, sheetContext)
  assert.match(sheet, /<caption>1 round behind A Lobby<\/caption>/)
  assert.match(sheet, /<th>Series · game<\/th>/)
})

test('a filter that leaves no round hides every line about all rounds', () => {
  const state = { lens: 'utility', card: 0, cell: null, window: 'all', patch: '9.9', opp: null, more: false, peers: true, manual: {} }
  const rounds = { ...utilityCard, cells: [[0, 0, 3], [1, 1, 2]], n: 5 }
  const view = renderUtility(state, { ...sheetContext, pickedCards: [rounds], isCloud9: true })
  assert.match(view, /<h2>No round matches these filters\.<\/h2>/)
  assert.match(view, /Filter on: patch 9\.9\./)
  assert.match(view, /<button id="clear-filters"[^>]*>Show all 5 rounds<\/button>/)
  for (const line of [/Solid:/, /Other teams|No other team/, /We recorded this ability/, /id="vary"/, /class="stat-tiles"/, /Next spots/]) assert.doesNotMatch(view, line)
  const sheet = renderSheet(state, { ...sheetContext, pickedCards: [rounds], isCloud9: true })
  assert.match(sheet, /No round matches these filters\./)
  for (const line of [/Solid:/, /Vary /, /<table/]) assert.doesNotMatch(sheet, line)
})

test('a filter that leaves some rounds says which lines still count all rounds', () => {
  const state = { lens: 'utility', card: 0, cell: null, window: 'early', patch: '9.0', opp: 'Cloud9', more: false, peers: true, manual: {} }
  const view = renderUtility(state, sheetContext)
  assert.match(view, /Filter on: patch 9\.0, against Cloud9, first 10 s\./)
  const [mine, all] = view.split('All 2 rounds, with no filter:')
  assert.ok(all, 'the card has a part for all rounds')
  assert.match(mine, /class="stat-tiles"/)
  for (const line of [/Solid:/, /No other team/, /We recorded this ability/]) {
    assert.doesNotMatch(mine, line)
    assert.match(all, line)
  }
  assert.match(renderSheet(state, sheetContext), /Filter on: patch 9\.0, against Cloud9, first 10 s\./)
  assert.doesNotMatch(renderUtility({ ...state, patch: null, opp: null, window: 'all' }, sheetContext), /Filter on|with no filter/)
})

test('the Operator page writes one round as one round, and says who made each kill', () => {
  const refs = [['s1', 1, 4, '2024-01-01', 'Cloud9', '9.0'], ['s1', 1, 9, '2024-01-01', 'Cloud9', '9.0']]
  const lines = [[0, 1, 1, 2, 2, 5000, 'own'], [0, 1, 1, 2, 2, 6000, 'own'], [1, 1, 1, 2, 2, 5000, 'against']]
  const one = { ...profile, withOperator: 1, openingPicks: 1, killsAgainst: 1, refs, lines }
  const view = renderOperator({ map: 'haven', side: 'attack', opOwn: true, opAgainst: true }, { ...sheetContext, team: { team: 'Sentinels', operator: [one] } })
  assert.match(view, /<b>1<\/b><span>Round with an Operator<\/span>/)
  assert.match(view, /<b>1<\/b><span>Opening pick<\/span>/)
  assert.match(view, /<b>1<\/b><span>Kill against them<\/span>/)
  assert.match(view, /<h3>Against them<\/h3><p>1 kill by a rival Operator, in all \d+ rounds\.<\/p>/, 'the count says which rounds it covers')
  assert.match(view, /<th>Operator kills<\/th>/)
  assert.match(view, /<td>4<\/td><td>2 by them<\/td>/)
  assert.match(view, /<td>9<\/td><td>1 against them<\/td>/)
  assert.match(operatorCounter({ ...profile, withOperator: 4, holders: [['jett', 4]] }), /, always on Jett\./)
  assert.match(operatorCounter({ ...profile, withOperator: 1, holders: [['jett', 1]] }), /, on Jett\./)
})

test('print sheet says when its table holds only the first rounds', () => {
  const casts = Array.from({ length: 18 }, (_, i) => [i, 10, 10, 1000])
  const refs = casts.map((_, i) => ['series-a', 1, i + 1, '2024-01-01', 'Cloud9', '9.0'])
  const card = { ...utilityCard, casts, refs, n: 18 }
  const sheet = renderSheet({ lens: 'utility', card: 0, cell: null, window: 'all' }, { ...sheetContext, pickedCards: [card] })
  assert.match(sheet, /<caption>The first 12 of 18 rounds behind A Lobby<\/caption>/)
})

test('print sheet says what the four starts of a plan are for', () => {
  const casts = [[0, 10, 10, 1000], [1, 10, 10, 1000], [2, 10, 10, 1000], [3, 100, 100, 2000], [4, 100, 100, 2000]]
  const refs = casts.map((_, i) => [`series-${i}`, 1, 1, '2024-01-01', 'Sentinels', '9.0'])
  const card = { ...utilityCard, casts, refs, n: 5, cells: [[0, 0, 3], [1, 1, 2]] }
  const sheet = renderSheet({ lens: 'utility', card: 0, cell: null, window: 'all', manual: {} }, { ...sheetContext, pickedCards: [card], isCloud9: true })
  assert.match(sheet, /Vary Jett&#39;s Updraft: where to start the next four\.\nStart 1: C Lobby/)
  assert.match(sheet, /A circle is where the player stood\. Its number counts the rounds, no number means one\./)
})

test('the help list says in plain words what each count of the data report means', async () => {
  const method = renderMethod({ index: { report: { accepted: 13659, 'roster or side': 143, 'target series': 295, 'unconfirmed game': 0, 'new reason': 3 } } })
  assert.match(method, /<ul><li>Series in the data: 295<\/li><li>Rounds left out, because a player or a side was missing: 143<\/li><li>Rounds used: 13,659<\/li><li>new reason: 3<\/li><\/ul>/)
  assert.doesNotMatch(method, /index:|<\/dd>\s*<dd>/, 'each term has one text, so no text slides under a term')
  const { report } = JSON.parse(await readFile(new URL('../public-data/index.json', import.meta.url), 'utf8'))
  const real = renderMethod({ index: { report } })
  assert.deepEqual(Object.keys(report).filter((name) => real.includes(name)), [], 'no count keeps the name it has inside the data file')
})

test('operatorCounter formats the scouting line and the no-Operator case', () => {
  assert.equal(
    operatorCounter(profile),
    'Against Sentinels: expect an Operator in 40% of attack rounds on Haven, mostly on Jett. 3 of its 7 kills came in the first 20 seconds.',
  )
  assert.match(operatorCounter({ ...profile, kills: 0, timing: [0, 0, 0] }), /mostly on Jett\. No kill with it in these rounds\.$/)
  assert.match(operatorCounter({ ...profile, kills: 3, timing: [1, 0, 2] }), / 1 of its 3 kills came in the first 20 seconds\.$/)
  assert.match(operatorCounter({ ...profile, kills: 1, timing: [1, 0, 0] }), / Its one kill came in the first 20 seconds\.$/)
  assert.match(operatorCounter({ ...profile, kills: 1, timing: [0, 0, 1] }), / Its one kill came after the first 20 seconds\.$/)
  assert.equal(
    operatorCounter({ ...profile, rounds: 1, withOperator: 0, holders: [], kills: 0, timing: [0, 0, 0] }),
    'Against Sentinels: no Operator seen in 1 attack round on Haven.',
  )
  assert.equal(
    operatorCounter({ ...profile, holders: [] }),
    'Against Sentinels: expect an Operator in 40% of attack rounds on Haven. 3 of its 7 kills came in the first 20 seconds.',
  )
})

test('holderLine counts the players in words that fit the number', () => {
  assert.equal(holderLine(0), '')
  assert.equal(holderLine(1), 'One player held it.')
  assert.equal(holderLine(4), '4 different players held it.')
})

test('a line break never parts a count from its words', () => {
  assert.equal(keepWhole('in 33 of 103 attack rounds'), 'in <span class="keep">33 of 103</span> attack rounds')
  assert.equal(keepWhole('on Chamber (33 rounds). It made'), 'on Chamber <span class="keep">(33 rounds)</span>. It made')
  assert.equal(keepWhole('starts Haunt (58%) at C Lobby'), 'starts Haunt (58%) at C Lobby')
})

test('each bar on the Operator page says its number once', () => {
  const page = renderOperator({ opOwn: true, opAgainst: true }, { team: { team: 'Sentinels', operator: [profile] }, maps: {}, isCloud9: false })
  const bars = [...page.matchAll(/operator-bar-label"><span>([^<]*)<\/span><span>([^<]*)<\/span>/g)].map(([, label, value]) => [label, value])
  assert.ok(bars.some(([label, value]) => label === 'Jett' && value === '4 rounds'), JSON.stringify(bars))
  assert.deepEqual(bars.filter(([label, value]) => label.includes(value)), [], 'the label holds no number that stands beside it')
})

test('opLines converts normalized coordinates and caps the result at 400', () => {
  const line = [4, 125, 250, 750, 875, 12000, 'against']
  const lines = opLines({ ...profile, lines: Array(405).fill(line) })
  assert.equal(lines.length, 400)
  assert.deepEqual(lines[0], {
    from: [0.125, 0.25],
    to: [0.75, 0.875],
    kind: 'against',
  })
})

test('a plan says what it does to the top spot, as a share of all starts', () => {
  assert.equal(shareLine({ a: 31, b: 14, c: 8 }, { a: 31, b: 14, c: 12 }), 'With these four starts, the top spot falls from 31 of 53 (58%) to 31 of 57 (54%).')
  // One other spot takes all four starts and passes the old top spot: nothing falls, so the line does not say so.
  assert.equal(shareLine({ a: 3, b: 2 }, { a: 3, b: 6 }), 'With these four starts, the top spot holds 6 of 9 (67%).')
})

test('planText produces one labeled line per start', () => {
  assert.equal(
    planText(['2,3', '1,4'], { '2,3': 'A Main', '1,4': 'B Site' }),
    'Start 1: A Main\nStart 2: B Site',
  )
})

test('sheetEvidence keeps order and limits rows', () => {
  const rows = Array.from({ length: 15 }, (_, index) => ({ round: index + 1 }))
  assert.deepEqual(sheetEvidence(rows, 12), rows.slice(0, 12))
})

test('a plan that uses one spot for all four starts says why', () => {
  const labels = { a: 'C Mound', b: 'A Lobby' }
  assert.equal(planNote(['a', 'a', 'a', 'a'], labels), 'All four are C Mound: it is the least used other spot with at least two rounds.')
  assert.equal(planNote(['a', 'b', 'a', 'a'], labels), '')
  assert.equal(planNote([], labels), '')
})
