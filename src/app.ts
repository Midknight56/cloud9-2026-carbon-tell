const root = document.querySelector<HTMLElement>('#app')!
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
const plural = (n: number, word: string) => (n === 1 ? word : word + 's')
const pct = (n: number, d: number) =>
  d ? String(Math.round((n * 1000) / d) / 10) + '%' : 'No opportunity'
const el = (selector: string) => document.querySelector<HTMLElement>(selector)
const option = (id: number | string, text: string, current: number | string) =>
  '<option value="' +
  esc(id) +
  '" ' +
  (id === current ? 'selected' : '') +
  '>' +
  esc(text) +
  '</option>'
let cards: Card[] = [],
  historyMode = false,
  report: Record<string, number> = {},
  ix = 0
function redraw(source?: HTMLElement) {
  const inPlan = source?.closest('#plan')
  const oldId = source?.id || (document.activeElement as HTMLElement | null)?.id
  const x = window.scrollX,
    y = window.scrollY
  const open = ['reset', 'study'].includes(oldId || '')
    ? []
    : Array.from(root.querySelectorAll('details'), (d) => d.open)
  render()
  root.querySelectorAll('details').forEach((d, i) => {
    d.open = open[i] || false
  })
  if (oldId) document.getElementById(oldId)?.focus({ preventScroll: true })
  window.scrollTo(x, y)
  if (inPlan && oldId)
    document.getElementById(oldId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function notice() {
  return (
    '<span class="source">' +
    (historyMode ? 'Historical study · Local use' : 'Practice · Invented data') +
    '</span>'
  )
}
function method(text: string) {
  return (
    '<details class="method"><summary>How to read this study</summary><p>' +
    text +
    '</p>' +
    (historyMode
      ? '<h3>Import checks</h3><ul>' +
        Object.entries(report)
          .map(([k, n]) => '<li>' + esc(k) + ' · ' + esc(n) + '</li>')
          .join('') +
        '</ul>'
      : '<p>Names and events in practice mode are invented. This exercise demonstrates the calculation. It does not describe a real match.</p>') +
    '</details>'
  )
}
function showRecovery() {
  cards = []
  historyMode = false
  report = {}
  allowed.clear()
  manual = {}
  root.innerHTML =
    '<section role="alert"><h2>Study unavailable</h2><p>Check the local server and case file, then retry.</p><button id="retry">Retry</button></section>'
  el('#retry')?.addEventListener('click', (event) => {
    event.stopPropagation()
    location.reload()
  })
}
// A failed selection or redraw must never leave another study's print action available.
function onStudy(type: 'click' | 'change', handle: (event: Event) => void) {
  root.addEventListener(type, (event) => {
    if (!cards[ix]) return
    try {
      handle(event)
    } catch {
      showRecovery()
    }
  })
}

const label = (value: unknown) => typeof value === 'string' && value.trim().length > 0
const count = (n: number) => Number.isSafeInteger(n) && n >= 0
const counts = (values: Record<string, number>) =>
  !!values && typeof values === 'object' && !Array.isArray(values) && Object.values(values).every(count)

function position(cell: number[], min = 0) {
  return Array.isArray(cell) && cell.length === 2 &&
    cell.every((n) => Number.isInteger(n) && n >= min && n < 12)
}

function grid(rows: Cell[], total: number) {
  return (
    Array.isArray(rows) &&
    rows.every((row) => Array.isArray(row) && row.length === 3 &&
      position(row.slice(0, 2)) && count(row[2]) && row[2] > 0) &&
    new Set(rows.map(key)).size === rows.length &&
    rows.reduce((n, row) => n + row[2], 0) === total
  )
}

function usableStudy(c: Card) {
  if (!c || !c.opponent) return false
  const other = c.opponent
  const peers = c.peerN > 0
  return (
    [c.team, c.map, c.side, c.circuit, c.patch, c.event, c.agent, c.ability].every(label) &&
    Array.isArray(c.dates) && c.dates.length === 2 && c.dates.every(label) &&
    [c.eligible, c.recorded, c.n, c.series, c.peerN, c.peerRecorded, c.peerTeams, c.peerSeries, other.n].every(count) &&
    c.n > 0 && c.n <= c.recorded && c.recorded <= c.eligible &&
    c.peerN <= c.peerRecorded && other.n <= c.peerN &&
    Number.isFinite(c.rate) && c.rate > 0 &&
    [c.excluded, c.peerExcluded, other.excluded].every(counts) &&
    grid(c.data, c.n) && grid(c.peers, c.peerN) && grid(other.data, other.n) &&
    position(c.leader) && c.data.some((row) => key(row) === key(c.leader)) &&
    (peers ? label(other.team) && other.n > 0 : other.team === '') &&
    Array.isArray(other.dates) && other.dates.length === (peers ? 2 : 0) && other.dates.every(label) &&
    typeof c.lost === 'boolean' && typeof c.robust === 'boolean' &&
    (peers ? typeof c.sensitive === 'boolean' : c.sensitive === null) &&
    Array.isArray(c.checks) && c.checks.length === 9 &&
    c.checks.every((row) =>
      row && Array.isArray(row.shift) && row.shift.length === 2 &&
      row.shift.every((n) => n === 0 || n === 0.5) &&
      // A shifted boundary can extend one cell beyond the original grid.
      position(row.cell, -1) && count(row.own) && count(row.other) &&
      typeof row.first === 'boolean' &&
      (peers ? row.sign === -1 || row.sign === 0 || row.sign === 1 : row.sign === null),
    )
  )
}

async function boot() {
  try {
    const r = await fetch('/cases', { cache: 'no-store' })
    if (!r.ok) return showRecovery()
    const d = await r.json()
    if (d?.kind !== 'practice' && d?.kind !== 'historical') return showRecovery()
    if (d.kind === 'historical' && !counts(d.report)) return showRecovery()
    if (!Array.isArray(d.cards) || !d.cards.length || !d.cards.every(usableStudy))
      return showRecovery()
    historyMode = d.kind === 'historical'
    cards = d.cards
    report = d.report ?? {}
    const param = Number(new URLSearchParams(location.search).get('case'))
    ix = Number.isInteger(param) && param >= 0 && param < cards.length ? param : 0
    render()
  } catch {
    showRecovery()
  }
}
function saveRoute() {
  const u = new URL(location.href)
  u.search = ''
  u.hash = ''
  if (ix) u.searchParams.set('case', String(ix))
  history.replaceState({}, '', u)
}
let verifying = false
async function refreshPermission() {
  if (!historyMode || verifying) return
  verifying = true
  try {
    const r = await fetch('/status', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    if (!r.ok || (await r.json()).kind !== 'historical') {
      cards = []
      historyMode = false
      root.replaceChildren()
      location.reload()
    }
  } catch {
    root.innerHTML = '<p>Offline. Reload to check study access.</p>'
    cards = []
    historyMode = false
  } finally {
    verifying = false
  }
}
window.addEventListener('pageshow', () => {
  if (historyMode) void refreshPermission()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void refreshPermission()
})
window.setInterval(() => {
  if (historyMode) void refreshPermission()
}, 15000)

type Cell = [number, number, number]
type Check = {
  shift: number[]
  cell: number[]
  own: number
  other: number
  first: boolean
  sign: number | null
}
type Card = {
  team: string
  event: string
  circuit: string
  agent: string
  ability: string
  dates: string[]
  patch: string
  map: string
  side: string
  rate: number
  eligible: number
  recorded: number
  excluded: Record<string, number>
  n: number
  series: number
  data: Cell[]
  peers: Cell[]
  peerN: number
  peerRecorded: number
  peerTeams: number
  peerSeries: number
  peerExcluded: Record<string, number>
  leader: number[]
  checks: Check[]
  sensitive: boolean | null
  robust: boolean
  lost: boolean
  opponent: {
    team: string
    n: number
    data: Cell[]
    dates: string[]
    excluded: Record<string, number>
  }
}
let mode = 'own',
  shifted = false,
  reps = 4,
  allowed = new Set<string>(),
  manual: Record<number, string> = {},
  edited = false
const key = (cell: number[]) => String.fromCharCode(65 + cell[0]) + (cell[1] + 1)
const exclusions = (c: Record<string, number>) =>
  Object.entries(c)
    .map(([k, v]) => esc(k) + ' × ' + v)
    .join(', ') || 'None'
function prepare() {
  const c = cards[ix]
  mode = 'own'
  shifted = false
  reps = 4
  manual = {}
  edited = false
  allowed = new Set(c.data.filter((d) => d[2] >= 2 && key(d) !== key(c.leader)).map(key))
}
import { allocate } from './allocation.js'
function distribution(c: Card) {
  const map = Object.fromEntries(c.data.map((d) => [key(d), d[2]])) as Record<string, number>
  const choices = c.data
    .filter((d) => d[2] >= 2)
    .map(key)
    .filter((k) => allowed.has(k))
  return allocate(map, choices, reps, manual)
}
function chart(c: Card, view = mode) {
  const own = Object.fromEntries(c.data.map((d) => [key(d), d[2]]))
  const selected = view === 'field' ? c.peers : view === 'opponent' ? c.opponent.data : c.data
  const other = Object.fromEntries(selected.map((d) => [key(d), d[2]]))
  const n = view === 'field' ? c.peerN : view === 'opponent' ? c.opponent.n : c.n
  const peak = Math.max(...selected.map((d) => d[2]), 1)
  const squares = Array.from({ length: 144 }, (_, i) => {
    const x = i % 12,
      y = 11 - Math.floor(i / 12),
      k = key([x, y]),
      v = other[k] || 0
    return `<span class="sq ${k === key(c.leader) ? 'lead' : ''} ${allowed.has(k) ? 'approved' : ''}" style="--heat:${v / peak}" title="${k}, ${v} of ${n}, ${own[k] || 0} home"><b>${v || ''}</b>${view === 'field' && own[k] ? `<i style="--d:${Math.max(12, Math.sqrt(own[k] / c.n) * 70)}%"></i>` : ''}</span>`
  }).join('')
  return `<div class="chart"><div class="axis y">${Array.from({ length: 12 }, (_, i) => '<span>' + (12 - i) + '</span>').join('')}</div>
 <div class="grid ${view}">${squares}</div><div class="axis x">${Array.from('ABCDEFGHIJKL')
   .map((v) => '<span>' + v + '</span>')
   .join('')}</div></div>`
}
let ready = false
function render() {
  if (!ready) {
    prepare()
    ready = true
  }
  const c = cards[ix],
    top = c.checks[0],
    lead = key(c.leader),
    d = distribution(c)
  const compare = mode === 'opponent' ? c.opponent.data : c.peers
  const otherMap = Object.fromEntries(compare.map((d) => [key(d), d[2]]))
  const count = mode === 'opponent' ? c.opponent.n : c.peerN
  const peerLead = [...c.opponent.data].sort((a, b) => b[2] - a[2])[0]
  const allCells = Array.from(new Set([...c.data, ...compare].map(key)))
  const actual = Object.fromEntries(c.data.map((d) => [key(d), d[2]]))
  const shiftLabel =
    c.sensitive === null
      ? 'No peer comparison'
      : c.sensitive
        ? 'Boundary sensitive'
        : c.robust
          ? 'Robust excess'
          : top.sign === -1
            ? 'Stable and below peers'
            : top.sign === 0
              ? 'Stable and level'
              : 'Stable direction · Limited coverage'
  const targets = c.data.filter((d) => d[2] >= 2)
  const alternativeCount = targets.filter((d) => key(d) !== lead).length
  const noPeers = c.peerN === 0
  const rankNote =
    c.n === 1
      ? 'These checks describe one start. A single start cannot establish a pattern.'
      : c.lost
        ? 'Another area takes the lead after a grid shift.'
        : 'This area leads or ties in all nine grid checks.'
  const selectedLabel =
    mode === 'own'
      ? c.team
      : mode === 'field'
        ? c.peerTeams + ' peer ' + plural(c.peerTeams, 'team')
        : c.opponent.team
  const comparisonQuality =
    mode === 'opponent'
      ? `${esc(c.opponent.team)} · ${c.opponent.n} usable. Excluded · ${exclusions(c.opponent.excluded)}.`
      : `Peer · ${exclusions(c.peerExcluded)}. ${c.peerN} usable of ${c.peerRecorded} peer ${plural(c.peerRecorded, 'cast')}.`
  root.innerHTML = `<header><div class="brand"><img src="/mark.svg" alt="">Carbon Tell</div>${notice()}<button id="reset">Reset study</button></header>
 <div class="toolbar"><label><small>Team / map / side / ability / patch</small><select id="study">${cards.map((t, i) => option(i, [t.team, t.map, t.side, t.agent, t.ability, t.patch].join(' / '), ix)).join('')}</select></label>
 <button id="showPlan" class="primary">${alternativeCount ? 'Plan ' + reps + ' ' + plural(reps, 'rep') : 'Review observations'} ↓</button></div>
 <div class="title"><div class="eyebrow">${esc(c.circuit)} · ${esc(c.event)} · ${esc(c.team)} · ${esc(c.dates.join(' to '))}</div>
 <h1>Where do we start ${esc(c.ability.replaceAll('-', ' '))}?</h1>
 <p>${esc(c.agent)} · ${esc(c.map)} · ${esc(c.side)} · Patch ${esc(c.patch)} · One five-player roster</p></div>
 <div class="layout"><div class="panel sheet">
 <div class="row modes">${[
   ['own', 'Our openings'],
   ['field', 'Compare field'],
   ['opponent', 'Inspect opponent'],
 ]
   .filter(([m]) => m === 'own' || !noPeers)
   .map(([m, l]) => `<button id="${m}" data-mode="${m}" aria-pressed="${m === mode}">${l}</button>`)
   .join('')}</div>
 <div class="screen-only"><div class="caption"><b>${esc(selectedLabel)}</b><span>${mode === 'own' ? c.n : count} usable ${plural(mode === 'own' ? c.n : count, 'origin')}</span></div>
 ${chart(c)}</div>
 <div class="print-only home-print"><div class="caption"><b>${esc(c.team)}</b><span>${c.n} usable ${plural(c.n, 'origin')}</span></div>${chart(c, 'own')}</div>
 <p class="legend">${mode === 'field' ? 'Rust rings show our share. Numbers count peer uses.' : 'Numbers count usable first casts.'} Box = our leading cell. Underline = approved for practice.</p>
 <p class="muted">Map coordinates rise upward. Each square is 1/12 of the map on each axis. Color scales to this view’s peak.</p>
 </div>
 <div class="panel notes"><div class="eyebrow">Leading origin / ${lead}</div>
 <div class="headline"><strong>${pct(top.own, c.n)}</strong><div>${top.own} of ${c.n} usable ${plural(c.n, 'origin')}<br><small>${c.series} series</small></div></div>
 <p>${c.n === 1 && !noPeers ? 'One usable start cannot establish a pattern. ' : ''}We used this ability in <b>${c.recorded} of ${c.eligible}</b> ${plural(c.eligible, 'round')} with this character. The leading share uses only first casts with usable locations.</p>
 ${
   noPeers
     ? `<p>No other team has a usable location in this setup. ${rankNote}</p>`
     : `
 <div class="comparison"><span>Home · ${lead}</span><b>${top.own}/${c.n}</b><div><i style="width:${(top.own * 100) / c.n}%"></i></div><span>${esc(mode === 'opponent' ? c.opponent.team : 'Peers')} · ${lead}</span><b>${otherMap[lead] || 0}/${count}</b><div><i style="width:${count ? ((otherMap[lead] || 0) * 100) / count : 0}%"></i></div></div>
 <p>${mode === 'opponent' && peerLead ? `${esc(c.opponent.team)} most often started in ${key(peerLead)} (${peerLead[2]}/${count}). ${esc(c.opponent.dates.join(' to '))}. Excluded · ${exclusions(c.opponent.excluded)}.` : `The matched field covers ${c.peerTeams} other ${plural(c.peerTeams, 'team')} across ${c.peerSeries} series. Compare the same cell and ability.`}</p>`
 }
 <div class="stamp">${noPeers ? '' : 'Field · '}${shiftLabel}</div>
 <p>${c.sensitive ? 'A different grid edge changes the comparison. Check the neighboring cells before planning practice.' : 'The historical grid remains fixed when you edit practice.'}</p>
 <button id="shift" aria-expanded="${shifted}">${shifted ? 'Hide boundary checks' : 'Shift grid · 9 checks'}</button>
 ${
   shifted
     ? `<div class="shifts" tabindex="0" role="region" aria-label="Grid boundary checks"><p>${noPeers ? 'These checks track the home team’s leading area only.' : 'Peer check at the original cell center. Each row tests a possible boundary assignment. Numbers are home / field counts.'}</p>
 <table><thead><tr><th>Shift</th><th>Cell</th><th>Counts</th><th>Lead</th></tr></thead><tbody>${c.checks.map((r, i) => `<tr><td>${['Original', 'Horizontal', 'Horizontal', 'Vertical', 'Vertical', 'Both', 'Both', 'Both', 'Both'][i]}</td><td>${r.cell.map((n) => n + 1).join(', ')}</td><td>${r.own} / ${noPeers ? '—' : r.other}</td><td>${r.first ? 'Yes' : 'No'}</td></tr>`).join('')}</tbody></table></div>`
     : ''
 }
 <p class="muted">${c.rate} position ${plural(c.rate, 'sample')} per second. ${c.rate === 1 ? 'Locations are less precise at this rate. ' : ''}These are origins, never landing points.</p>
 <details><summary>Data quality and cell counts</summary><p>Excluded home · ${exclusions(c.excluded)}. ${comparisonQuality}</p>
 <table><thead><tr><th>Cell</th><th>Home</th><th>${mode === 'opponent' ? 'Opponent' : 'Peers'}</th></tr></thead><tbody>${allCells.map((k) => `<tr><td>${k}</td><td>${actual[k] || 0}</td><td>${noPeers ? '—' : otherMap[k] || 0}</td></tr>`).join('')}</tbody></table></details>
 </div></div>
 <section id="plan"><div class="row"><div><div class="eyebrow">Coach practice card</div><h2>${alternativeCount ? 'Rehearse an alternative' : 'Observation card'}</h2></div>
 ${
   alternativeCount
     ? `<label class="push screen-only">Repetitions <select id="count">${[1, 2, 3, 4, 5, 6].map((n) => option(n, String(n), reps)).join('')}</select></label>
 <button id="clear">Clear edits</button>`
     : ''
 }<button id="print" class="primary">Print card</button></div>
 ${
   alternativeCount
     ? `<p class="screen-only">${alternativeCount === 1 ? 'Only one observed alternative qualifies. ' : ''}Approve starting cells seen in at least two rounds. Auto fills the least-used approved area. Check each location in practice.</p>
 <div class="row choices">${targets.map((cell) => `<label><input id="c${key(cell)}" data-cell="${key(cell)}" type="checkbox" ${allowed.has(key(cell)) ? 'checked' : ''}>${key(cell)} · ${cell[2]} uses</label>`).join('')}</div>
 ${
   d.choices.length
     ? `<div class="tabs">${d.plan.map((k, i) => `<div class="note"><small>REP ${i + 1} · ${manual[i] ? 'FIXED' : 'AUTO'}</small><b>${k}</b><select id="rep${i}" aria-label="Repetition ${i + 1}" data-slot="${i}">${option('', 'Auto', manual[i] || '')}${d.choices.map((v) => option(v, 'Set ' + v, manual[i] || '')).join('')}</select></div>`).join('')}</div>
 <p><b>${d.plan.length} ${plural(d.plan.length, 'rep')} across ${new Set(d.plan).size} starting ${new Set(d.plan).size === 1 ? 'cell' : 'cells'}.</b> Repeating an area is allowed.</p>
 <p><b>Hypothetical leading share</b> · ${d.max}/${c.n + reps} (${pct(d.max, c.n + reps)}) versus ${top.own + reps}/${c.n + reps} by repeating ${lead}. ${d.max === top.own + reps ? 'No improvement under this plan.' : ''}</p>
 <p>Best possible maximum with your fixed choices · ${d.bound}. Projected counts · ${Array.from(
   new Set(d.plan),
 )
   .map((k) => k + ' ' + d.map[k])
   .join(' · ')}.</p>`
     : '<p>No approved alternatives. Print observations or approve a previously used cell if available.</p>'
 }`
     : '<p>No alternative has two recorded starts. Review the observations before planning a rotation.</p>'
 }
 <p>History remains ${top.own}/${c.n} in ${lead}. This calculation makes no performance prediction.</p>
 <p class="print-only">${shiftLabel} · ${c.n} usable from ${c.recorded} first ${plural(c.recorded, 'cast')} in ${c.eligible} eligible ${plural(c.eligible, 'round')}. ${noPeers ? rankNote : `Compare ${top.other}/${c.peerN} among peers.`} Use the original grid.</p></section>
 ${method('We take the first use in the first 20 seconds before checking location. Shifting by half a cell tests whether another cell leads or the difference changes sign. Ties count as leading. A robust excess requires all nine tests, 20 team observations across three series, 40 peer observations from three other teams and 80% usable on both sides. Practice minimizes the largest final cell count while respecting manual choices.')}`
}
onStudy('click', (e) => {
  const t = (e.target as HTMLElement).closest('button')
  if (!t) return
  if (t.id === 'print') {
    window.print()
    return
  }
  if (t.id === 'showPlan') {
    el('#plan')?.scrollIntoView({ block: 'start' })
    const target = el('#count') ?? el('#print')
    target?.focus({ preventScroll: true })
    return
  }
  if (t.id === 'shift') shifted = !shifted
  if (t.id === 'clear') {
    const old = mode
    const oldShift = shifted
    prepare()
    mode = old
    shifted = oldShift
  }
  if (t.id === 'reset') {
    if (edited && !confirm('Discard your practice edits and reset to the first study?')) return
    ix = 0
    prepare()
    saveRoute()
  }
  if (t.dataset.mode) mode = t.dataset.mode
  redraw(t)
})
onStudy('change', (e) => {
  const t = e.target as HTMLInputElement
  if (t.id === 'study') {
    if (edited && !confirm('Discard your practice edits and load another case?')) {
      t.value = String(ix)
      return
    }
    ix = Number(t.value)
    prepare()
    saveRoute()
  } else if (t.id === 'count') {
    const next = Number(t.value)
    if (
      Object.keys(manual).some((i) => Number(i) >= next) &&
      !confirm('Fewer repetitions will remove fixed choices from the discarded slots. Continue?')
    ) {
      t.value = String(reps)
      return
    }
    reps = next
    for (const i in manual) if (+i >= reps) delete manual[i]
    edited = true
  } else if (t.dataset.cell) {
    const k = t.dataset.cell
    if (t.checked) allowed.add(k)
    else {
      if (
        Object.values(manual).includes(k) &&
        !confirm('Remove this cell and clear its fixed assignments?')
      ) {
        t.checked = true
        return
      }
      allowed.delete(k)
      for (const i in manual) if (manual[i] === k) delete manual[i]
    }
    edited = true
  } else if (t.dataset.slot !== undefined) {
    const i = Number(t.dataset.slot)
    if (t.value && allowed.has(t.value)) manual[i] = t.value
    else delete manual[i]
    edited = true
  }
  redraw(t)
})

void boot()
