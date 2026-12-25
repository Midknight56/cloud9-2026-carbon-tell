import type { Card, Filters, MapEntry, MapsFile, TeamFile } from './model.js'
import {
  badgeText,
  cellLabels,
  counterLine,
  evidenceRows,
  filterCasts,
  headline,
  labelNote,
  peerLine,
  tallyCasts,
  title,
  varyChoices,
} from './model.js'
import { allocate } from './allocation.js'
import { cellKeyAt, esc, mapSvg } from './maprender.js'
import { keepWhole, planNote, shareLine } from './parts.js'
import { applyCardFilters, filterWords, type State } from './state.js'

export interface UtilityContext {
  team: TeamFile
  maps: MapsFile
  pickedCards: Card[]
  isCloud9: boolean
}

const html = (value: unknown) => esc(String(value))
export const cellName = (key: string, names: string[]) => {
  const [x, y] = key.split(',').map(Number)
  return names[y * 12 + x] || `Cell ${x + 1}, ${y + 1}`
}
const cellTuple = (key: string | null): [number, number] | undefined => {
  if (!key) return undefined
  const [x, y] = key.split(',').map(Number)
  return Number.isInteger(x) && Number.isInteger(y) ? [x, y] : undefined
}
const peerCounts = (card: Card) =>
  Object.fromEntries(card.peers.map(([x, y, count]) => [`${x},${y}`, count]))

function renderEvidence(card: Card, filters: Filters, key: string, callout: string): string {
  const rows = evidenceRows(card, key, filters)
  if (!rows.length) return `<section id="evidence" class="evidence"><h2>Rounds behind ${html(callout)}</h2><p>No round starts here${Object.values(filters).some((value) => value !== undefined) ? ' with these filters' : ''}.</p></section>`
  return `<section id="evidence" class="evidence">
    <h2>Rounds behind ${html(callout)}</h2>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Round evidence table"><table><caption>${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'round' : 'rounds'}. Start: seconds after the barriers open.</caption>
      <thead><tr><th>Date</th><th>Opponent</th><th>Series · game</th><th>Round</th><th>Start</th></tr></thead>
      <tbody>${rows.map((row) => `<tr><td>${html(row.date)}</td><td>${html(row.opp)}</td><td>${html(`${row.sid} · ${row.number}`)}</td><td>${html(row.round)}</td><td>${html((row.ms / 1000).toFixed(1).replace(/\.0$/, ''))} s</td></tr>`).join('')}</tbody>
    </table></div>
  </section>`
}

function renderVary(card: Card, names: string[], state: State): string {
  const { counts, choices, labels } = varyChoices(card, names)
  if (!choices.length) {
    return `<section id="vary" class="vary"><h3>Vary it</h3><p>A plan for the next four starts, on spots you already use, so one spot stands out less.</p><p>No other named spot away from the spawn has two rounds yet. Nothing to vary.</p></section>`
  }

  try {
    const plan = allocate(counts, choices, 4, state.manual)
    const notes = plan.plan.map((spot, index) => {
      const fixed = state.manual[index] !== undefined
      return `<div class="note"><p><strong>START ${index + 1}</strong> · ${fixed ? 'YOUR CHOICE' : 'PLANNED'}</p><p>${html(labels[spot] || 'Unknown spot')}</p><label for="rep${index}">Change the spot</label><select id="rep${index}"><option value="">As planned</option>${choices.map((choice) => `<option value="${html(choice)}" ${state.manual[index] === choice ? 'selected' : ''}>${html(labels[choice] || 'Unknown spot')}</option>`).join('')}</select></div>`
    }).join('')
    const why = Object.keys(state.manual).length ? '' : planNote(plan.plan, labels)
    return `<section id="vary" class="vary"><h3>Vary it</h3><p>A plan for the next four starts, on spots you already use, so one spot stands out less.</p><div class="notes">${notes}</div>${why && `<p>${html(why)}</p>`}<p>${shareLine(counts, plan.map)} Check each spot in practice, and mix the order.</p></section>`
  } catch (error) {
    if (error instanceof RangeError) {
      return `<section id="vary" class="vary"><h3>Vary it</h3><p>A plan for the next four starts, on spots you already use, so one spot stands out less.</p><p>Could not plan these starts.</p></section>`
    }
    throw error
  }
}

function renderCardList(state: State, cards: Card[], maps: MapsFile): string {
  if (!cards.length) return '<p class="empty-cards">Not enough rounds for this team with these filters.</p>'
  const visible = state.more ? cards : cards.slice(0, 12)
  return `<ol class="cards">${visible.map((card, index) => {
    const map = maps[card.map]
    const tally = tallyCasts(card, {}, map?.cellNames ?? [])
    return `<li><button class="card-pick" id="card-${index}" data-card="${index}" aria-pressed="${index === state.card}">
      <span class="card-headline">${keepWhole(html(index === state.card ? card.abilityName : headline(card, tally)))}</span>
      <span class="card-meta">${html(card.n.toLocaleString('en-US'))} ${card.n === 1 ? 'round' : 'rounds'} · ${html(card.series.toLocaleString('en-US'))} series · ${html(card.badge)}</span>
    </button></li>`
  }).join('')}</ol>${cards.length > 12 ? `<button id="more" aria-expanded="${state.more}">${state.more ? 'Show fewer cards' : `Show all ${cards.length} cards`}</button>` : ''}`
}

export function renderUtility(state: State, ctx: UtilityContext): string {
  const cards = ctx.pickedCards
  const card = state.card === null ? undefined : cards[state.card]
  if (!card) {
    return `<section class="utility-layout"><p class="empty-cards">Not enough rounds for this team with these filters.</p>${renderCardList(state, cards, ctx.maps)}</section>`
  }

  const map: MapEntry | undefined = ctx.maps[card.map]
  const filters = applyCardFilters(state)
  const tally = tallyCasts(card, filters, map?.cellNames ?? [])
  const leaderKey = tally.leader ? `${tally.leader[0]},${tally.leader[1]}` : null
  const selectedKey = state.cell ?? leaderKey
  const labels = cellLabels(Object.keys(tally.cells), map?.cellNames ?? [])
  const labelOf = (key: string) => labels[key] || cellName(key, map?.cellNames ?? [])
  const selectedCallout = selectedKey ? labelOf(selectedKey) : 'No leading spot'
  const alternatives = tally.alternatives.length
    ? tally.alternatives.map(({ cell, n }) => `${labelOf(cell.join(','))} · ${n} ${n === 1 ? 'round' : 'rounds'}`).join(', ')
    : 'None with two or more rounds'
  const cells = Object.entries(tally.cells)
    .sort(([keyA, countA], [keyB, countB]) => countB - countA || keyA.localeCompare(keyB))
  const svg = map
    ? mapSvg(map, {
      cells: tally.cells,
      peers: state.peers ? peerCounts(card) : undefined,
      leader: cellTuple(leaderKey),
      selected: cellTuple(selectedKey),
      labels: 'sites',
    }, {
      size: 600,
      label: `${title(card.map)} ${card.side} utility starts for ${card.team}`,
      title: `${title(card.map)} ${title(card.side)}`,
    }).replace('<svg ', '<svg tabindex="0" data-map-interactive ')
    : '<p class="map-missing">Map positions are unavailable.</p>'
  const counter = ctx.isCloud9 ? '' : `<p class="counter">${html(counterLine(card, tally, filterCasts(card, filters)))}</p>`

  const tiles = `<div class="stat-tiles" aria-label="Counts behind this habit">
          <div class="stat"><b>${html(tally.leaderN)}</b><span>Rounds at this spot</span></div>
          <div class="stat"><b>${html(tally.n)}</b><span>Rounds with the ability</span></div>
          <div class="stat"><b>${html(tally.series)}</b><span>Series</span></div>
        </div>`
  const badge = `<p class="badge">${html(badgeText(card))}</p>
        <p class="peer-line">${keepWhole(html(peerLine(card)))}</p>`
  const next = `<p class="alternatives">Next spots: ${html(alternatives)}.</p>`
  const recorded = `<p>We recorded this ability in ${html(card.recorded)} of ${html(card.eligible)} rounds with ${html(card.agent[0].toUpperCase() + card.agent.slice(1))}.</p>
        ${ctx.isCloud9 ? renderVary(card, map?.cellNames ?? [], state) : ''}`
  // A filter changes the count of the headline. The badge, the other teams, the recorded rounds and the plan always count all rounds, so they
  // stand under their own words then, and they stay away when no round is left.
  const words = filterWords(state)
  const filterNote = words ? `<div class="filter-note"><p>Filter on: ${html(words)}.</p><button id="clear-filters" type="button">Show all ${html(card.n.toLocaleString('en-US'))} rounds</button></div>` : ''
  const body = !words ? [tiles, badge, counter, next, recorded].join('\n        ')
    : tally.n ? [tiles, counter, next, `<p class="scope-note">All ${html(card.n.toLocaleString('en-US'))} rounds, with no filter:</p>`, badge, recorded].join('\n        ')
    : ''

  return `<section class="utility-layout">
    <div class="map-column">
      <figure id="map-panel" class="map-sheet" tabindex="0">
        ${svg}
        <figcaption>${html(card.map[0].toUpperCase() + card.map.slice(1))} ${html(card.side)}. Orange circles: ${html(card.team)}. Dashed blue rings: other teams. White box: top spot. A circle is where the player stood, not where the ability landed.${labelNote(labels)}</figcaption>
      </figure>
      <label class="peer-toggle"><input id="peers" type="checkbox" ${state.peers ? 'checked' : ''}> Compare with other teams</label>
      <section class="cell-section" aria-labelledby="cell-heading">
        <h2 id="cell-heading">Map cells</h2>
        <ol class="cell-list">${cells.map(([key, count]) => `<li><button class="cell-pick" id="cell-${key.replace(',', '-') }" data-cell="${html(key)}" aria-pressed="${key === selectedKey}">${html(labelOf(key))} · ${html(count)} ${count === 1 ? 'round' : 'rounds'}</button></li>`).join('')}</ol>
      </section>
    </div>
    <div class="detail-column">
      <article class="card-detail">
        <h2>${keepWhole(html(headline(card, tally)))}</h2>
        ${filterNote}
        ${body}
      </article>
      ${renderCardList(state, cards, ctx.maps)}
      ${selectedKey ? renderEvidence(card, filters, selectedKey, selectedCallout) : '<section id="evidence" class="evidence"><h2>Rounds behind the leading spot</h2><p>No rounds match these filters.</p></section>'}
    </div>
  </section>`
}

export function mapCellFromEvent(event: MouseEvent, svg: SVGSVGElement): string {
  const bounds = svg.getBoundingClientRect()
  const x = ((event.clientX - bounds.left) / bounds.width) * 600
  const y = ((event.clientY - bounds.top) / bounds.height) * 600
  return cellKeyAt(x, y, 600)
}