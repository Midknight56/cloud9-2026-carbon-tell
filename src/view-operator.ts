import type { MapsFile, Profile, TeamFile } from './model.js'
import { operatorLine, operatorTimingBars, title } from './model.js'
import { esc, mapSvg } from './maprender.js'
import { holderLine, keepWhole, opLines, operatorCounter } from './parts.js'
import type { State } from './state.js'

export interface OperatorContext {
  team: TeamFile
  maps: MapsFile
  isCloud9: boolean
}

const html = (value: unknown) => esc(String(value))
const rounds = (value: number) => value.toLocaleString('en-US')

function bestProfile(profiles: Profile[]): Profile | undefined {
  return [...profiles].sort((a, b) => b.withOperator - a.withOperator || b.rounds - a.rounds || a.map.localeCompare(b.map) || a.side.localeCompare(b.side))[0]
}

function selectedProfile(state: State, profiles: Profile[]): Profile | undefined {
  return profiles.find((profile) => profile.map === state.map && profile.side === state.side) ?? bestProfile(profiles)
}

function bar(label: string, value: number, max: number, valueLabel: string): string {
  const width = max > 0 ? Math.min(100, 100 * value / max) : 0
  return `<div class="operator-bar"><div class="operator-bar-label"><span>${html(label)}</span><span>${html(valueLabel)}</span></div><div class="bar-track" role="img" aria-label="${html(`${label}: ${valueLabel}`)}"><span style="width:${width}%"></span></div></div>`
}

function renderRounds(profile: Profile): string {
  const refs = profile.refs.slice(0, 40)
  const kills = (index: number) => (['own', 'against'] as const).flatMap((side) => {
    const count = profile.lines.filter(([ref, , , , , , by]) => ref === index && by === side).length
    return count ? [`${count} ${side === 'own' ? 'by' : 'against'} them`] : []
  }).join(', ')
  return `<section class="evidence operator-rounds"><h3>Rounds with an Operator kill</h3><p>${rounds(profile.refs.length)} ${profile.refs.length === 1 ? 'round' : 'rounds'} total. An Operator that a player picks up during a round counts here too.</p><div class="table-wrap" tabindex="0" role="region" aria-label="Operator kill rounds"><table><thead><tr><th>Date</th><th>Opponent</th><th>Series · game</th><th>Round</th><th>Operator kills</th></tr></thead><tbody>${refs.map(([sid, number, round, date, opponent], index) => `<tr><td>${html(date)}</td><td>${html(opponent)}</td><td>${html(`${sid} · ${number}`)}</td><td>${html(round)}</td><td>${html(kills(index))}</td></tr>`).join('')}</tbody></table></div></section>`
}

export function renderOperator(state: State, ctx: OperatorContext): string {
  const profiles = ctx.team.operator
  if (!profiles.length) {
    return '<section class="operator-layout"><p class="empty">No Operator data for this team yet. At least 10 rounds on a map and side are needed.</p></section>'
  }

  const profile = selectedProfile(state, profiles)!
  const maps = [...new Set(profiles.map(({ map }) => map))]
    .sort((a, b) => (bestProfile(profiles.filter((item) => item.map === b))?.rounds ?? 0) - (bestProfile(profiles.filter((item) => item.map === a))?.rounds ?? 0) || a.localeCompare(b))
  const sides = [...new Set(profiles.filter((item) => item.map === profile.map).map(({ side }) => side))]
    .sort((a, b) => a.localeCompare(b))
  const share = Math.round(profile.share * 100)
  const mapEntry = ctx.maps[profile.map]
  const lines = opLines(profile).filter(({ kind }) => kind === 'own' ? state.opOwn : state.opAgainst)
  const svg = mapEntry
    ? mapSvg(mapEntry, { lines, labels: 'sites' }, {
      label: `${title(profile.map)} ${profile.side} Operator kills for ${ctx.team.team}`,
      title: `${title(profile.map)} ${title(profile.side)}`,
    })
    : '<p class="map-missing">Map positions are unavailable.</p>'
  const maxHolder = Math.max(0, ...profile.holders.map(([, count]) => count))
  const maxTiming = Math.max(0, ...operatorTimingBars(profile).map(({ n }) => n))
  const openingPicks = `${rounds(profile.openingPicks)} ${profile.openingPicks === 1 ? 'round' : 'rounds'}`
  const ownEnabled = state.opOwn ? 'checked' : ''
  const againstEnabled = state.opAgainst ? 'checked' : ''

  return `<section class="operator-layout">
    <div class="operator-map-column">
      <div class="operator-pickers">
        <label class="picker" for="op-map"><span>Map</span><select id="op-map">${maps.map((map) => `<option value="${html(map)}" ${map === profile.map ? 'selected' : ''}>${html(title(map))}</option>`).join('')}</select></label>
        <label class="picker" for="op-side"><span>Side</span><select id="op-side">${sides.map((side) => `<option value="${html(side)}" ${side === profile.side ? 'selected' : ''}>${html(title(side))}</option>`).join('')}</select></label>
      </div>
      <figure id="op-map-fig" class="map-sheet">
        ${svg}
        <figcaption>Lines run from the shooter to the target. Orange: their Operator. Blue: against them.</figcaption>
      </figure>
      <div class="operator-toggles"><label><input id="op-own" type="checkbox" ${ownEnabled}> Their Operator kills</label><label><input id="op-against" type="checkbox" ${againstEnabled}> Kills against them</label></div>
    </div>
    <div class="operator-detail-column">
      <article class="card-detail operator-detail">
        <div class="operator-head"><div class="poster-num" aria-hidden="true"><b>${html(share)}</b><i>%</i></div>
        <h2>${keepWhole(html(operatorLine(profile)))}</h2></div>
        <div class="stat-tiles" aria-label="Operator counts">
          <div class="stat"><b>${html(rounds(profile.withOperator))}</b><span>${profile.withOperator === 1 ? 'Round' : 'Rounds'} with an Operator</span></div>
          <div class="stat"><b>${html(rounds(profile.openingPicks))}</b><span>Opening ${profile.openingPicks === 1 ? 'pick' : 'picks'}</span></div>
          <div class="stat"><b>${html(rounds(profile.killsAgainst))}</b><span>${profile.killsAgainst === 1 ? 'Kill' : 'Kills'} against them</span></div>
        </div>
        <section><h3>Operator share</h3>${bar('Rounds with an Operator', profile.withOperator, profile.rounds, `${rounds(profile.withOperator)} of ${rounds(profile.rounds)} rounds · ${share}%`)}</section>
        <section><h3>Who holds it</h3><div class="operator-bars">${profile.holders.map(([agent, count]) => bar(title(agent), count, maxHolder, `${rounds(count)} ${count === 1 ? 'round' : 'rounds'}`)).join('') || '<p>No holders recorded.</p>'}</div>${profile.holderPlayers ? `<p>${holderLine(profile.holderPlayers)}</p>` : ''}</section>
        <section><h3>When the kills come</h3><div class="operator-bars">${operatorTimingBars(profile).map(({ label, n }) => bar(label, n, maxTiming, `${rounds(n)} ${n === 1 ? 'kill' : 'kills'}`)).join('')}</div></section>
        <section><h3>Opening picks</h3><p>${openingPicks} opened with an Operator kill.</p></section>
        <section><h3>Against them</h3><p>${rounds(profile.killsAgainst)} ${profile.killsAgainst === 1 ? 'kill' : 'kills'} by a rival Operator, in all ${rounds(profile.rounds)} rounds.</p></section>
        ${ctx.isCloud9 ? '' : `<p class="counter">${html(operatorCounter(profile))}</p>`}
      </article>
      ${renderRounds(profile)}
    </div>
  </section>`
}