import type { MapLine } from './maprender.js'
import { title, type Profile } from './model.js'

/** For text that is already escaped: a line break must not part a count such as "25 of 48". */
export function keepWhole(html: string): string {
  return html.replace(/\d[\d,]*%? of \d[\d,]*/g, '<span class="keep">$&</span>')
}

export function operatorCounter(profile: Profile): string {
  if (!profile.withOperator) {
    const rounds = profile.rounds.toLocaleString('en-US')
    const roundLabel = profile.rounds === 1 ? 'round' : 'rounds'
    return `Against ${profile.team}: no Operator seen in ${rounds} ${profile.side} ${roundLabel} on ${title(profile.map)}.`
  }
  const holder = profile.holders[0]?.[0]
  const mostly = holder ? `, mostly on ${title(holder)}` : ''
  const pct = Math.round(profile.share * 100)
  return `Against ${profile.team}: expect an Operator in ${pct}% of ${profile.side} rounds on ${title(profile.map)}${mostly}. ${profile.timing[0]} of ${profile.kills} of its kills come in the first 20 seconds.`
}

export function opLines(profile: Profile): MapLine[] {
  return profile.lines.slice(0, 400).map(([, kx, ky, vx, vy, , kind]) => ({
    from: [kx / 1000, ky / 1000],
    to: [vx / 1000, vy / 1000],
    kind,
  }))
}

export function planText(plan: string[], labels: Record<string, string>): string {
  return plan.map((spot, index) => `Rep ${index + 1}: ${labels[spot] || spot}`).join('\n')
}

/** One spot can take all the starts. Say why, so four equal lines do not read as a mistake. */
export function planNote(plan: string[], labels: Record<string, string>): string {
  const names = new Set(plan.map((spot) => labels[spot] || spot))
  return names.size === 1 ? `All four are ${[...names][0]}: it is the least used other spot with at least two rounds.` : ''
}

export function sheetEvidence<T>(rows: T[], limit: number): T[] {
  return rows.slice(0, Math.max(0, limit))
}