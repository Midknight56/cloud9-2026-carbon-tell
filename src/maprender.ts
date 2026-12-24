import type { MapEntry } from './model.js'

type Cell = [number, number]

export interface MapLine {
  from: [number, number]
  to: [number, number]
  kind: 'own' | 'against'
}

export interface MapLayers {
  cells?: Record<string, number>
  peers?: Record<string, number>
  leader?: Cell
  selected?: Cell
  zone?: [number, number]
  lines?: MapLine[]
  plants?: boolean
  labels?: 'sites' | 'all' | 'none'
}

export interface MapOptions {
  size?: number
  label?: string
  title?: string
  /** One page can hold two maps. This word keeps the arrow names of the second map apart from the first. */
  name?: string
}

// The Operator look: a dark floor, orange marks, blue for what happens against the team.
const FLOOR = '#120d0a'
const INK = '#f3e6d9'
const ORANGE = '#ff6a2a'
const BLUE = '#8fb4ff'
const TILE = '#b8a595'

export function toScreen(nx: number, ny: number, size = 600): { x: number; y: number } {
  return { x: ny * size, y: (1 - nx) * size }
}

export function cellRect(ix: number, iy: number, size = 600): { x: number; y: number; w: number; h: number } {
  return {
    x: (iy / 12) * size,
    y: (1 - (ix + 1) / 12) * size,
    w: size / 12,
    h: size / 12,
  }
}

export function cellKeyAt(x: number, y: number, size = 600): string {
  const ix = Math.max(0, Math.min(11, Math.floor(((size - y) / size) * 12)))
  const iy = Math.max(0, Math.min(11, Math.floor((x / size) * 12)))
  return `${ix},${iy}`
}

export function esc(text: string): string {
  return text.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&': return '&amp;'
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '"': return '&quot;'
      default: return '&#39;'
    }
  })
}

function cellCenter([ix, iy]: Cell, size: number): { x: number; y: number } {
  const rect = cellRect(ix, iy, size)
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
}

function densitySvg(entry: MapEntry, size: number): string {
  const { cells, size: densitySize } = entry.density
  const maxCount = Math.max(0, ...cells)
  if (maxCount <= 0 || densitySize !== 64) return ''

  // One path per brightness step. A round line join softens the tile corners.
  const scale = size / 64
  const steps = new Map<string, string[]>()
  for (let ix = 0; ix < 64; ix += 1) {
    for (let iy = 0; iy < 64; iy += 1) {
      const count = cells[ix * 64 + iy] ?? 0
      if (count <= 0) continue
      const opacity = (Math.round(Math.min(0.8, 0.12 + 0.68 * Math.sqrt(count / maxCount)) * 20) / 20).toFixed(2)
      const tiles = steps.get(opacity) ?? []
      tiles.push(`M${iy + 0.15} ${63 - ix + 0.15}h.7v.7h-.7z`)
      steps.set(opacity, tiles)
    }
  }
  const paths = [...steps.entries()]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([opacity, tiles], index) => `<path class="t${index}" opacity="${opacity}" d="${tiles.join('')}"/>`)
  return `<g class="d" transform="scale(${scale})" fill="${TILE}" stroke="${TILE}" stroke-width="0.24" stroke-linejoin="round">${paths.join('')}</g>`
}

function gridSvg(size: number): string {
  const cells: string[] = []
  for (let i = 0; i <= 12; i += 1) {
    const position = (i / 12) * size
    cells.push(`<rect x="${position}" y="0" width="1" height="${size}"/>`)
    cells.push(`<rect x="0" y="${position}" width="${size}" height="1"/>`)
  }
  return `<g fill="${INK}" fill-opacity="0.05">${cells.join('')}</g>`
}

function peerSvg(peers: Record<string, number> | undefined, size: number): string {
  if (!peers) return ''
  const values = Object.values(peers).filter((count) => count > 0)
  const maxPeer = Math.max(0, ...values)
  if (maxPeer <= 0) return '<g class="acetate"></g>'

  const circles = Object.entries(peers).flatMap(([key, count]) => {
    if (count <= 0) return []
    const [ix, iy] = key.split(',').map(Number) as Cell
    const { x, y } = cellCenter([ix, iy], size)
    const radius = 4 + 14 * Math.sqrt(count / maxPeer)
    return [`<circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="${BLUE}" stroke-width="1.8" stroke-dasharray="3 2" opacity="0.85"/>`]
  })
  return `<g class="acetate">${circles.join('')}</g>`
}

function cellSvg(counts: Record<string, number> | undefined, size: number): string {
  if (!counts) return ''
  const values = Object.values(counts).filter((count) => count > 0)
  const maxCount = Math.max(0, ...values)
  if (maxCount <= 0) return ''

  const marks = Object.entries(counts).flatMap(([key, count]) => {
    if (count <= 0) return []
    const [ix, iy] = key.split(',').map(Number) as Cell
    const { x, y } = cellCenter([ix, iy], size)
    const radius = 6 + 14 * Math.sqrt(count / maxCount)
    const circle = `<circle cx="${x}" cy="${y}" r="${radius}" fill="${ORANGE}" opacity="0.88"/>`
    const text = count >= 2
      ? `<text class="cell-count" x="${x}" y="${y}" fill="#1a0f08" font-size="10" font-weight="700" font-variant-numeric="tabular-nums" text-anchor="middle" dominant-baseline="central">${count}</text>`
      : ''
    return [circle + text]
  })
  return `<g>${marks.join('')}</g>`
}

function linesSvg(lines: MapLine[] | undefined, size: number, name: string): string {
  const defs = '<defs><marker id="' + name + 'arrow-own" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto" markerUnits="strokeWidth"><polygon points="0,0 6,3 0,6" fill="' + ORANGE + '"/></marker><marker id="' + name + 'arrow-against" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto" markerUnits="strokeWidth"><polygon points="0,0 6,3 0,6" fill="' + BLUE + '"/></marker></defs>'
  if (!lines?.length) return defs

  const rendered = lines.slice(0, 400).map(({ from, to, kind }) => {
    const start = toScreen(from[0], from[1], size)
    const end = toScreen(to[0], to[1], size)
    const color = kind === 'own' ? ORANGE : BLUE
    return `<line class="line-${kind}" x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}" stroke="${color}" stroke-width="2" opacity="0.8" marker-end="url(#${name}arrow-${kind})"/>`
  })
  return `${defs}<g>${rendered.join('')}</g>`
}

function plantsSvg(entry: MapEntry, enabled: boolean, size: number): string {
  if (!enabled) return ''
  const dots = entry.plants.map(([nx, ny]) => {
    const { x, y } = toScreen(nx, ny, size)
    return `<circle cx="${x}" cy="${y}" r="2.2" fill="${INK}" opacity="0.5"/>`
  })
  return `<g>${dots.join('')}</g>`
}

function boxSvg(cell: Cell | undefined, size: number, className: string, stroke: string, width: number): string {
  if (!cell) return ''
  const { x, y, w, h } = cellRect(cell[0], cell[1], size)
  return `<rect class="${className}" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`
}

function zoneSvg(zone: [number, number] | undefined, size: number): string {
  if (!zone) return ''
  const [gx, gy] = zone
  const third = size / 3
  return `<rect class="zone" x="${gx * third}" y="${gy * third}" width="${third}" height="${third}" fill="${BLUE}" fill-opacity="0.18"/>`
}

type LabelBox = { x: number; y: number; w: number; h: number }

/** The box round the number in each circle, so a place name can stay clear of it. */
function countBoxes(counts: Record<string, number> | undefined, size: number): LabelBox[] {
  return Object.entries(counts ?? {}).filter(([, count]) => count >= 2).map(([key, count]) => {
    const { x, y } = cellCenter(key.split(',').map(Number) as Cell, size)
    const w = String(count).length * 6 + 4
    return { x: x - w / 2, y: y - 6, w, h: 12 }
  })
}

/** Place text boxes inside the map, apart from each other and clear of the taken boxes: clamp to the edges, then move up or down by the least. */
export function placeTextLabels(
  items: { name: string; x: number; y: number }[],
  size: number,
  fontSize: number,
  taken: LabelBox[] = [],
): { name: string; x: number; y: number }[] {
  const margin = 6
  const placed: LabelBox[] = [...taken]
  return items.map((item) => {
    const w = item.name.length * fontSize * 0.62 + 4
    const h = fontSize + 4
    const x = Math.min(Math.max(item.x - w / 2, margin), size - margin - w)
    let y = Math.min(Math.max(item.y, margin + fontSize), size - margin - 4)
    const clash = (top: number) => placed.some((p) => x < p.x + p.w && p.x < x + w && top - fontSize < p.y + p.h && p.y < top - fontSize + h)
    const start = y
    for (let shift = 3; shift <= 12 * (h + 1) && clash(y); shift += 3) {
      const down = start + shift
      const up = start - shift
      if (down <= size - margin - 4 && !clash(down)) { y = down; break }
      if (up >= margin + fontSize && !clash(up)) { y = up; break }
    }
    placed.push({ x, y: y - fontSize, w, h })
    return { name: item.name, x, y }
  })
}

function labelsSvg(entry: MapEntry, labels: MapLayers['labels'], size: number, taken: LabelBox[]): string {
  const mode = labels ?? 'sites'
  if (mode === 'none') return ''
  const fontSize = mode === 'all' ? 9 : 13
  const callouts = entry.callouts.filter((callout) => mode === 'all' || callout.region === 'Site' || callout.region === 'Spawn')
  const spots = placeTextLabels(
    callouts.map((callout) => ({ name: callout.name, ...toScreen(callout.nx, callout.ny, size) })),
    size,
    fontSize,
    taken,
  )
  const weight = mode === 'all' ? '' : ' font-weight="700"'
  const text = spots.map((spot) =>
    `<text x="${Math.round(spot.x * 10) / 10}" y="${Math.round(spot.y * 10) / 10}" font-size="${fontSize}"${weight} fill="${INK}" letter-spacing="0.03em" style="paint-order: stroke; stroke: ${FLOOR}; stroke-width: 3px;">${esc(spot.name)}</text>`,
  )
  return `<g>${text.join('')}</g>`
}

export function mapSvg(entry: MapEntry, layers: MapLayers = {}, options: MapOptions = {}): string {
  const size = options.size ?? 600
  const label = options.label ?? 'Map drawn from match positions'
  const title = options.title === undefined ? '' : `<title>${esc(options.title)}</title>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}">${title}<rect x="0" y="0" width="${size}" height="${size}" fill="${FLOOR}"/>${densitySvg(entry, size)}${gridSvg(size)}${peerSvg(layers.peers, size)}${cellSvg(layers.cells, size)}${linesSvg(layers.lines, size, options.name ?? '')}${plantsSvg(entry, layers.plants ?? false, size)}${zoneSvg(layers.zone, size)}${boxSvg(layers.leader, size, 'leader', INK, 3)}${boxSvg(layers.selected, size, 'selected', '#ffd2b5', 4)}${labelsSvg(entry, layers.labels, size, countBoxes(layers.cells, size))}</svg>`
}