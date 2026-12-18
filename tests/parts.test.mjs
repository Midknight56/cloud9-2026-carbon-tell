import assert from 'node:assert/strict'
import test from 'node:test'
import { opLines, operatorCounter, planText, sheetEvidence } from '../web/parts.js'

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