import assert from 'node:assert/strict'
import test from 'node:test'
import { applyCardFilters, initialState, stateFromHash, stateToHash } from '../web/state.js'

const index = {
  featured: [
    {
      slug: 'cloud9',
      map: 'lotus',
      side: 'attack',
      agent: 'viper',
      ability: 'poison-cloud',
    },
  ],
}

test('state hashes round trip the complete scouting state', () => {
  const state = {
    ...initialState(index),
    lens: 'operator',
    map: 'icebox & split',
    side: 'defence',
    agent: 'kay/o',
    ability: 'flash',
    patch: '9.10',
    opp: 'Team A & B',
    window: 'late',
    peers: false,
    cell: '3,4',
    card: 2,
    more: true,
  }

  assert.deepEqual(stateFromHash(stateToHash(state), initialState(index)), state)
})

test('empty selections round trip as null instead of inheriting fallback values', () => {
  const state = {
    ...initialState(index),
    slug: null,
    map: null,
    side: null,
    agent: null,
    ability: null,
    patch: null,
    opp: null,
    cell: null,
    card: null,
  }

  assert.deepEqual(stateFromHash(stateToHash(state), initialState(index)), state)
})

test('invalid lens, side, and time-window values leave their defaults intact', () => {
  const fallback = initialState(index)
  const state = stateFromHash(
    '#team=cloud9&lens=other&side=mid&window=whole&map=haven&patch=9.10&opp=Sentinels',
    fallback,
  )

  assert.equal(state.slug, 'cloud9')
  assert.equal(state.map, 'haven')
  assert.equal(state.lens, 'utility')
  assert.equal(state.side, 'attack')
  assert.equal(state.window, 'all')
  assert.equal(state.patch, '9.10')
  assert.equal(state.opp, 'Sentinels')
})

test('applyCardFilters maps time windows and passes patch and opponent', () => {
  const state = {
    ...initialState(index),
    patch: '9.10',
    opp: 'Sentinels',
    window: 'early',
  }

  assert.deepEqual(applyCardFilters(state), {
    patch: '9.10',
    opp: 'Sentinels',
    toMs: 10000,
  })
  assert.deepEqual(applyCardFilters({ ...state, window: 'late' }), {
    patch: '9.10',
    opp: 'Sentinels',
    fromMs: 10000,
  })
  assert.deepEqual(applyCardFilters({ ...state, patch: null, opp: null, window: 'all' }), {})
})