import assert from 'node:assert/strict'
import test from 'node:test'
import { renderSheet } from '../web/view-sheet.js'
import { opLines, operatorCounter, planNote, planText, sheetEvidence } from '../web/parts.js'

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
  assert.match(sheet, /<caption>1 of 1 matching rounds behind C Lobby<\/caption>/)
})

test('print sheet names the lead spot in the evidence caption when no cell is selected', () => {
  const sheet = renderSheet({ lens: 'utility', card: 0, cell: null, window: 'all' }, sheetContext)
  assert.match(sheet, /<caption>1 of 1 matching rounds behind A Lobby<\/caption>/)
})

test('operatorCounter formats the scouting line and the no-Operator case', () => {
  assert.equal(
    operatorCounter(profile),
    'Against Sentinels: expect an Operator in 40% of attack rounds on Haven, mostly on Jett. 3 of 7 of its kills come in the first 20 seconds.',
  )
  assert.equal(
    operatorCounter({ ...profile, rounds: 1, withOperator: 0, holders: [], kills: 0, timing: [0, 0, 0] }),
    'Against Sentinels: no Operator seen in 1 attack round on Haven.',
  )
  assert.equal(
    operatorCounter({ ...profile, holders: [] }),
    'Against Sentinels: expect an Operator in 40% of attack rounds on Haven. 3 of 7 of its kills come in the first 20 seconds.',
  )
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

test('planText produces one labeled line per repetition', () => {
  assert.equal(
    planText(['2,3', '1,4'], { '2,3': 'A Main', '1,4': 'B Site' }),
    'Rep 1: A Main\nRep 2: B Site',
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
