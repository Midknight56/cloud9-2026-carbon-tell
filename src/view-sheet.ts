import type { Card, Index, Profile, TeamFile } from './model.js'
import {
  badgeText,
  cellLabels,
  counterLine,
  evidenceRows,
  filterCasts,
  headline,
  operatorLine,
  operatorTimingBars,
  reportLines,
  tallyCasts,
  title,
  varyChoices,
} from './model.js'
import { allocate } from './allocation.js'
import { esc, mapSvg } from './maprender.js'
import { opLines, operatorCounter, planNote, planText, sheetEvidence } from './parts.js'
import { applyCardFilters, filterWords, type State } from './state.js'
import { cellName, type UtilityContext } from './view-utility.js'

export interface SheetContext extends UtilityContext {
  index: Index
}

const html = (value: unknown) => esc(String(value))
const number = (value: number) => value.toLocaleString('en-US')
const countOf = (value: number, noun: string) => `${number(value)} ${noun}${value === 1 ? '' : 's'}`

function utilityPlan(card: Card, names: string[], state: State): string {
  const { counts, choices, labels } = varyChoices(card, names)
  if (!choices.length) return 'No other named spot away from the spawn has two rounds yet. Nothing to vary.'
  try {
    const { plan } = allocate(counts, choices, 4, state.manual)
    const note = Object.keys(state.manual).length ? '' : planNote(plan, labels)
    return `Vary ${title(card.agent)}'s ${card.abilityName}: where to start the next four.\n${planText(plan, labels)}${note && `\n${note}`}`
  } catch (error) {
    if (error instanceof RangeError) return 'Could not plan these starts.'
    throw error
  }
}

function operatorProfile(state: State, team: TeamFile): Profile | undefined {
  return team.operator.find((profile) => profile.map === state.map && profile.side === state.side) ??
    [...team.operator].sort((a, b) => b.rounds - a.rounds || a.map.localeCompare(b.map) || a.side.localeCompare(b.side))[0]
}

function sheetHeader(): string {
  const date = new Date()
  return `<h1>Carbon Tell scouting sheet</h1><p class="sheet-date">${html(date.toLocaleDateString('en-US'))}</p>`
}

function utilitySheet(state: State, ctx: SheetContext): string {
  const card = state.card === null ? undefined : ctx.pickedCards[state.card]
  if (!card) return '<p>No utility card is selected.</p>'
  const map = ctx.maps[card.map]
  const filters = applyCardFilters(state)
  const tally = tallyCasts(card, filters, map?.cellNames ?? [])
  const words = filterWords(state)
  const filter = words && `<p>Filter on: ${html(words)}.</p>`
  if (!tally.n) return `<h2>${html(headline(card, tally))}</h2>${filter}`
  const key = state.cell ?? (tally.leader ? `${tally.leader[0]},${tally.leader[1]}` : null)
  const rows = key ? evidenceRows(card, key, filters) : []
  const evidence = sheetEvidence(rows, 12)
  const svg = map
    ? mapSvg(map, {
      cells: tally.cells,
      leader: tally.leader ?? undefined,
      selected: key ? (key.split(',').map(Number) as [number, number]) : undefined,
      labels: 'sites',
    }, {
      size: 520,
      name: 'sheet-',
      label: `${title(card.map)} ${card.side} utility starts for ${card.team}`,
      title: `${title(card.map)} ${title(card.side)}`,
    })
    : '<p>Map positions are unavailable.</p>'
  const countsLine = ctx.isCloud9
    ? utilityPlan(card, map?.cellNames ?? [], state)
    : counterLine(card, tally, filterCasts(card, filters))
  const names = map?.cellNames ?? []
  const spot = key ? ` behind ${html(cellLabels(Object.keys(tally.cells), names)[key] || cellName(key, names))}` : ''
  const listed = evidence.length < rows.length ? `The first ${number(evidence.length)} of ${number(rows.length)} rounds` : countOf(rows.length, 'round')

  return `<h2>${html(headline(card, tally))}</h2>${filter}<p class="badge">${words ? 'All rounds. ' : ''}${html(badgeText(card))}</p><figure class="sheet-map">${svg}<figcaption>A circle is where the player stood. Its number counts the rounds, no number means one. The box is the spot in the table below.</figcaption></figure><p class="sheet-guidance">${html(countsLine)}</p><table class="sheet-evidence"><caption>${listed}${spot}</caption><thead><tr><th>Date</th><th>Opponent</th><th>Series · game</th><th>Round</th><th>Start</th></tr></thead><tbody>${evidence.map((row) => `<tr><td>${html(row.date)}</td><td>${html(row.opp)}</td><td>${html(`${row.sid} · ${row.number}`)}</td><td>${html(row.round)}</td><td>${html((row.ms / 1000).toFixed(1).replace(/\.0$/, ''))} s</td></tr>`).join('')}</tbody></table><p>Counts come from ${number(ctx.index.counts.rounds)} rounds of professional play, first casts in the first 20 seconds.</p>`
}

function operatorSheet(state: State, ctx: SheetContext): string {
  const profile = operatorProfile(state, ctx.team)
  if (!profile) return '<p>No Operator data for this team yet. At least 10 rounds on a map and side are needed.</p>'
  const map = ctx.maps[profile.map]
  const lines = opLines(profile).filter(({ kind }) => kind === 'own' ? state.opOwn : state.opAgainst)
  const svg = map
    ? mapSvg(map, { lines, labels: 'sites' }, {
      size: 520,
      name: 'sheet-',
      label: `${title(profile.map)} ${profile.side} Operator kills for ${ctx.team.team}`,
      title: `${title(profile.map)} ${title(profile.side)}`,
    })
    : '<p>Map positions are unavailable.</p>'
  const holders = profile.holders.map(([agent, count]) => `<li>${html(title(agent))} · ${countOf(count, 'round')}</li>`).join('') || '<li>No holders recorded.</li>'
  const timing = operatorTimingBars(profile).map(({ label, n }) => `<li>${html(label)} · ${number(n)}</li>`).join('')
  return `<h2>${html(operatorLine(profile))}</h2><p>${number(profile.withOperator)} of ${number(profile.rounds)} rounds · ${Math.round(profile.share * 100)}%</p><figure class="sheet-map">${svg}<figcaption>Lines run from the shooter to the target. Solid: their Operator. Dashed: against them.</figcaption></figure><h3>Who holds it</h3><ul>${holders}</ul><h3>When the kills come</h3><ul>${timing}</ul>${ctx.isCloud9 ? '' : `<p>${html(operatorCounter(profile))}</p>`}`
}

export function renderSheet(state: State, ctx: SheetContext): string {
  const body = state.lens === 'utility' ? utilitySheet(state, ctx) : operatorSheet(state, ctx)
  return `<section id="sheet" class="print-sheet">${sheetHeader()}${body}</section>`
}

export function renderMethod(ctx: Pick<SheetContext, 'index'>): string {
  const report = reportLines(ctx.index.report).map(([words, count]) => `<li>${html(words)}: ${number(count)}</li>`).join('')
  return `<details id="method" class="method"><summary>How to read this</summary><dl>
    <dt>First casts</dt><dd>We take the first time a player uses an ability in the first 20 seconds after the barriers open. The spot is where the player stood, not where the ability landed.</dd>
    <dt>The grid</dt><dd>The map is cut into 12 by 12 cells. A cell has the name of the nearest place that players call out. When cells share a name, a number or a side tells them apart, as in B Pillars (2).</dd>
    <dt>Other teams</dt><dd>Dashed rings show where all other teams start the same ability.</dd>
    <dt>Solid or fragile</dt><dd>A grid line can cut one group of starts in two. So we count again with the lines moved half a cell: sideways, down, and both. The card shows the lowest of these counts. Solid: it is at least three quarters of the first count. Fragile: it is less.</dd>
    <dt>Operator</dt><dd>A round with an Operator: a player of the team holds one when the barriers open. The kills count every Operator kill of the round, also with one that a player picked up later.</dd>
    <dt>What we left out</dt><dd>Overtime rounds and rounds without a clean feed are not counted.<ul>${report}</ul></dd>
    <dt>Limits</dt><dd>A habit is a lead, not a rule. Teams change between patches. Check the rounds on film. <a href="public-data/DATA-NOTICE.md">Data notice</a></dd>
  </dl></details>`
}