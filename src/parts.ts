import type { MapLine } from './maprender.js'
import { roundHalfEven, title, type Profile } from './model.js'

/** For text that is already escaped: a line break must not part a count such as "25 of 48" or "(33 rounds)". */
export function keepWhole(html: string): string {
  return html.replace(/\(\d[\d,]* [a-z]+\)|\d[\d,]*%? of \d[\d,]*/g, '<span class="keep">$&</span>')
}

export function operatorCounter(profile: Profile): string {
  if (!profile.withOperator) {
    const rounds = profile.rounds.toLocaleString('en-US')
    const roundLabel = profile.rounds === 1 ? 'round' : 'rounds'
    return `Against ${profile.team}: no Operator seen in ${rounds} ${profile.side} ${roundLabel} on ${title(profile.map)}.`
  }
  const holder = profile.holders[0]?.[0]
  const mostly = holder ? `, ${holding(profile)}on ${title(holder)}` : ''
  const pct = Math.round(profile.share * 100)
  return `Against ${profile.team}: expect an Operator in ${pct}% of ${profile.side} rounds on ${title(profile.map)}${mostly}. ${earlyKills(profile)}`
}

/** "always" is only true when one agent held it in each of those rounds. */
function holding({ holders: [[, count]], withOperator }: Profile): string {
  if (count < withOperator) return 'mostly '
  return count > 1 ? 'always ' : ''
}

function earlyKills({ kills, timing: [early] }: Profile): string {
  if (!kills) return 'No kill with it in these rounds.'
  if (kills === 1) return `Its one kill came ${early ? 'in' : 'after'} the first 20 seconds.`
  return `${early} of its ${kills} kills came in the first 20 seconds.`
}

/** Empty when nobody held it: the list above says that already. */
export function holderLine(players: number): string {
  if (!players) return ''
  return players === 1 ? 'One player held it.' : `${players} different players held it.`
}

export function opLines(profile: Profile): MapLine[] {
  return profile.lines.slice(0, 400).map(([, kx, ky, vx, vy, , kind]) => ({
    from: [kx / 1000, ky / 1000],
    to: [vx / 1000, vy / 1000],
    kind,
  }))
}

export function planText(plan: string[], labels: Record<string, string>): string {
  return plan.map((spot, index) => `Start ${index + 1}: ${labels[spot] || spot}`).join('\n')
}

/** What the planned starts do to the spot that stands out most, as a share of all starts. */
export function shareLine(before: Record<string, number>, after: Record<string, number>): string {
  const top = (uses: Record<string, number>) => {
    const most = Math.max(...Object.values(uses))
    const all = Object.values(uses).reduce((sum, n) => sum + n, 0)
    return { share: roundHalfEven((100 * most) / all), text: `${most} of ${all} (${roundHalfEven((100 * most) / all)}%)` }
  }
  return top(after).share < top(before).share
    ? `With these four starts, the top spot falls from ${top(before).text} to ${top(after).text}.`
    : `With these four starts, the top spot holds ${top(after).text}.`
}

/** One spot can take all the starts. Say why, so four equal lines do not read as a mistake. */
export function planNote(plan: string[], labels: Record<string, string>): string {
  const names = new Set(plan.map((spot) => labels[spot] || spot))
  return names.size === 1 ? `All four are ${[...names][0]}: it is the least used other spot with at least two rounds.` : ''
}

export function sheetEvidence<T>(rows: T[], limit: number): T[] {
  return rows.slice(0, Math.max(0, limit))
}