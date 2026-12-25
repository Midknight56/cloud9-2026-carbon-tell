import type { Filters, HashState, Index } from './model.js'
import { fromHash, toHash } from './model.js'

export type State = {
  slug: string | null
  lens: 'utility' | 'operator'
  map: string | null
  side: 'attack' | 'defence' | null
  agent: string | null
  ability: string | null
  patch: string | null
  opp: string | null
  window: 'all' | 'early' | 'late'
  peers: boolean
  cell: string | null
  card: number | null
  more: boolean
  opOwn: boolean
  opAgainst: boolean
  manual: Record<number, string>
}

const nonEmpty = (value: string | undefined): string | null =>
  value && value.trim() ? value : null

const emptyState = (): State => ({
  slug: null,
  lens: 'utility',
  map: null,
  side: null,
  agent: null,
  ability: null,
  patch: null,
  opp: null,
  window: 'all',
  peers: true,
  cell: null,
  card: null,
  more: false,
  opOwn: true,
  opAgainst: true,
  manual: {},
})

/** The filters that are on, in words. Empty when all rounds count. */
export function filterWords(state: Pick<State, 'patch' | 'opp' | 'window'>): string {
  return [
    state.patch && `patch ${state.patch}`,
    state.opp && `against ${state.opp}`,
    state.window === 'early' && 'first 10 s',
    state.window === 'late' && '10 to 20 s',
  ].filter(Boolean).join(', ')
}

function validCell(value: string | null): value is string {
  if (!value || !/^\d{1,2},\d{1,2}$/.test(value)) return false
  const [x, y] = value.split(',').map(Number)
  return x < 12 && y < 12 && value === `${x},${y}`
}

export function initialState(index: Pick<Index, 'featured'>, slug?: string): State {
  const first = index.featured[0]
  return {
    slug: slug ?? first?.slug ?? null,
    lens: 'utility',
    map: first?.map ?? null,
    side: first?.side ?? null,
    agent: first?.agent ?? null,
    ability: first?.ability ?? null,
    patch: null,
    opp: null,
    window: 'all',
    peers: true,
    cell: null,
    card: 0,
    more: false,
    opOwn: true,
    opAgainst: true,
    manual: {},
  }
}

export function stateFromHash(
  text: string,
  fallback: State = emptyState(),
  validSlugs?: readonly string[],
): State {
  const parsed = fromHash(text)
  const params = new URLSearchParams(text.startsWith('#') ? text.slice(1) : text)
  const slug = nonEmpty(parsed.team)
  const parsedSide = parsed.side === 'attack' || parsed.side === 'defence' ? parsed.side : null
  const lensValue = params.get('lens')
  const windowValue = params.get('window')
  const cellValue = params.get('cell')
  const cardValue = params.get('card')
  const peerValue = params.get('peers')
  const moreValue = params.get('more')
  const cardNumber = cardValue === null ? NaN : Number(cardValue)
  const rawSlug = params.get('team')
  const rawSide = params.get('side')

  const nullable = (key: string, value: string | undefined, defaultValue: string | null): string | null => {
    if (!params.has(key)) return defaultValue
    const raw = params.get(key)
    return raw === '' ? null : nonEmpty(value) ?? defaultValue
  }

  return {
    slug: rawSlug === '' ? null : slug && (!validSlugs || validSlugs.includes(slug)) ? slug : fallback.slug,
    lens: lensValue === 'utility' || lensValue === 'operator' ? lensValue : fallback.lens,
    map: nullable('map', parsed.map, fallback.map),
    side: rawSide === '' ? null : parsedSide ?? fallback.side,
    agent: nullable('agent', parsed.agent, fallback.agent),
    ability: nullable('ability', parsed.ability, fallback.ability),
    patch: nullable('patch', params.get('patch') ?? undefined, fallback.patch),
    opp: nullable('opp', params.get('opp') ?? undefined, fallback.opp),
    window: windowValue === 'early' || windowValue === 'late' || windowValue === 'all'
      ? windowValue
      : fallback.window,
    peers: peerValue === '1' ? true : peerValue === '0' ? false : fallback.peers,
    cell: cellValue === '' ? null : validCell(cellValue) ? cellValue : fallback.cell,
    card: cardValue === '' ? null : Number.isSafeInteger(cardNumber) && cardNumber >= 0 ? cardNumber : fallback.card,
    more: moreValue === '1' ? true : moreValue === '0' ? false : fallback.more,
    opOwn: fallback.opOwn,
    opAgainst: fallback.opAgainst,
    manual: fallback.manual,
  }
}

export function stateToHash(state: State): string {
  const hashState: HashState = {
    ...(state.slug ? { team: state.slug } : {}),
    lens: state.lens,
    ...(state.map ? { map: state.map } : {}),
    ...(state.side ? { side: state.side } : {}),
    ...(state.agent ? { agent: state.agent } : {}),
    ...(state.ability ? { ability: state.ability } : {}),
    ...(state.cell ? { cell: state.cell } : {}),
  }
  const hash = toHash(hashState)
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  for (const [key, value] of Object.entries({
    team: state.slug,
    map: state.map,
    side: state.side,
    agent: state.agent,
    ability: state.ability,
    cell: state.cell,
  })) {
    if (value === null) params.set(key, '')
  }
  params.set('window', state.window)
  params.set('peers', state.peers ? '1' : '0')
  params.set('more', state.more ? '1' : '0')
  params.set('patch', state.patch ?? '')
  params.set('opp', state.opp ?? '')
  params.set('card', state.card === null ? '' : String(state.card))
  return '#' + params.toString()
}

export function applyCardFilters(state: State): Filters {
  return {
    ...(state.patch ? { patch: state.patch } : {}),
    ...(state.opp ? { opp: state.opp } : {}),
    ...(state.window === 'early' ? { toMs: 10000 } : {}),
    ...(state.window === 'late' ? { fromMs: 10000 } : {}),
  }
}