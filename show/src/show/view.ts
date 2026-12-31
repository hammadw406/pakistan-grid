/** What the audience should see at one instant. The 3D scene and the panels both read this. */
import { ALL_LINES, BACKUP_LINES, BASE_LINES, CITIES, CITY, Grid, key, lineKey, type Line } from '../engine/grid'

export type CityState = 'on' | 'off' | 'hidden'
export type LineState = 'on' | 'over' | 'cut' | 'idle' | 'hidden'
export type Mark = 'current' | 'queued' | 'critical' | 'soft'
export interface LineView { s: LineState; flow: number; hot?: boolean; fresh?: boolean }
/** The adjacency list as shown beside the graph while it changes. */
export interface Ledger { rows: { id: string; fresh?: boolean; links: { id: string; s?: 'new' | 'gone' }[] }[]; focus?: string; cost?: string; why?: string }
export interface View {
  cities: Record<string, CityState>
  lines: Record<string, LineView>
  marks: Record<string, Mark>
  /** fade every line that is not highlighted */
  dim?: boolean
  bfs?: { city: string; visited: string[]; queue: string[]; done: boolean }
  ledger?: Ledger
  test?: { n: number; total: number; name: string; done?: boolean }
}

/** Gwadar only appears when Speaker 4 shows how a city is inserted. It takes no part in the calculations. */
export const GUEST = { id: 'gwadar', name: 'Gwadar', lat: 25.35, lon: 62.5, gen: 0, load: 0 }
export const GUEST_LINE: Line = { a: 'gwadar', b: 'karachi', cap: 1000 }
export const SHOWN_CITIES = [...CITIES, GUEST]
export const SHOWN_LINES = [...ALL_LINES, GUEST_LINE]

export const DIRECT = key('hyderabad', 'lahore')
export const MAIN = key('guddu', 'multan')
const backupKeys = new Set(BACKUP_LINES.map(lineKey))

export function emptyView(): View {
  return {
    cities: Object.fromEntries(SHOWN_CITIES.map(c => [c.id, 'hidden'])),
    lines: Object.fromEntries(SHOWN_LINES.map(l => [lineKey(l), { s: 'hidden', flow: 0 }])),
    marks: {},
  }
}

export function viewOf(g: Grid, opts: { backup?: boolean; hot?: string[] } = {}): View {
  const v = emptyView()
  const flows = g.flows()
  for (const c of CITIES) v.cities[c.id] = g.adj.has(c.id) ? 'on' : 'off'
  for (const l of ALL_LINES) {
    const k = lineKey(l)
    if (backupKeys.has(k) && !opts.backup) continue
    const live = g.lines.has(k)
    v.lines[k] = {
      s: !live ? 'cut' : Math.abs(flows[k]) > l.cap ? 'over' : 'on',
      flow: live ? Math.round(flows[k] * 100) / 100 : 0,
      hot: opts.hot?.includes(k), fresh: backupKeys.has(k),
    }
  }
  return v
}

/** Connection only: every line that exists looks the same, whatever it carries. */
export function plainView(g: Grid, backup = false): View {
  const v = emptyView()
  for (const c of CITIES) v.cities[c.id] = g.adj.has(c.id) ? 'on' : 'off'
  for (const l of backup ? ALL_LINES : BASE_LINES) v.lines[lineKey(l)] = { s: g.lines.has(lineKey(l)) ? 'on' : 'cut', flow: 1200, fresh: backupKeys.has(lineKey(l)) }
  return v
}

const far = (a: string, b: string) => Math.hypot((CITY[a].lon - CITY[b].lon) * 0.866, CITY[a].lat - CITY[b].lat)

/** Plays a failure and everything that follows from it. `beat` is the seconds per round. */
export function playFailure(o: { backup?: boolean; hot?: string[]; dim?: boolean; line?: string; city?: string; lines?: string[]; cities?: string[]; start: number; beat: number; spread: number }) {
  const make = () => new Grid(o.backup ? ALL_LINES : BASE_LINES)
  const g = make()
  const lines = [...(o.lines ?? []), ...(o.line ? [o.line] : [])]
  const cities = [...(o.cities ?? []), ...(o.city ? [o.city] : [])]
  const look = (g: Grid): View => ({ ...viewOf(g, o), dim: o.dim })
  const before = look(g)
  lines.forEach(k => g.removeLine(k))
  cities.forEach(c => g.removeCity(c))
  const origin = cities[0] ?? (lines[0] ? lines[0].split('|')[1] : 'lahore')

  const frames: { at: number; view: View; dark?: { from: View; order: string[] } }[] = [{ at: 0, view: before }]
  let at = o.start
  frames.push({ at, view: look(g) })
  const probe = make()
  lines.forEach(k => probe.removeLine(k)); cities.forEach(c => probe.removeCity(c))
  const rounds = g.cascade()
  for (const r of rounds) {
    at += o.beat
    const from = look(probe)
    r.tripped.forEach(k => probe.removeLine(k))
    if (r.dark.length) {
      const order = [...r.dark].sort((a, b) => far(a, origin) - far(b, origin))
      const cutBefore = { ...from.lines }
      r.dark.forEach(c => probe.removeCity(c))
      const view = look(probe)
      // lines inside a dark area are unbroken, they simply carry nothing
      for (const k in view.lines) if (view.lines[k].s === 'cut' && cutBefore[k].s !== 'cut') view.lines[k] = { ...view.lines[k], s: 'idle' }
      frames.push({ at, view, dark: { from, order } })
      at += (order.length - 1) * o.spread
    } else frames.push({ at, view: look(probe) })
  }
  // keep idle lines idle in every later frame
  const idle = new Set<string>()
  for (const f of frames) for (const k in f.view.lines) {
    if (f.view.lines[k].s === 'idle') idle.add(k)
    else if (f.view.lines[k].s === 'cut' && idle.has(k)) f.view.lines[k] = { ...f.view.lines[k], s: 'idle' }
  }
  const view = (t: number): View => {
    const f = frames.findLast(x => t >= x.at) ?? frames[0]
    if (!f.dark) return f.view
    const n = Math.min(f.dark.order.length, 1 + Math.floor((t - f.at) / o.spread))
    if (n === f.dark.order.length) return f.view
    const gone = new Set(f.dark.order.slice(0, n))
    const v: View = { cities: { ...f.dark.from.cities }, lines: { ...f.dark.from.lines }, marks: {} }
    gone.forEach(c => (v.cities[c] = 'off'))
    for (const l of SHOWN_LINES) if (gone.has(l.a) || gone.has(l.b)) v.lines[lineKey(l)] = f.view.lines[lineKey(l)]
    return v
  }
  return { view, end: at, rounds, powered: g.adj.size }
}

/** The BFS tree from Karachi: 15 cities, 14 lines, only one way to reach each. */
export function spanningTree(): Line[] {
  const g = new Grid(BASE_LINES), seen = new Set(['karachi']), queue = ['karachi'], tree: Line[] = []
  // leave out the direct line so the tree follows the ground route the class has just watched
  g.removeLine(DIRECT)
  while (queue.length) {
    const c = queue.shift()!
    for (const n of g.adj.get(c)!) if (!seen.has(n)) { seen.add(n); queue.push(n); tree.push(g.lines.get(key(c, n))!) }
  }
  return tree
}

/** Connection only, no loads: which cities can still be reached from Karachi after a cut? */
export function reachView(lines: Line[], cut: string | null, t: number, cutAt: number): View {
  const g = new Grid(lines)
  const v = emptyView()
  const broken = cut !== null && t >= cutAt
  if (broken) g.removeLine(cut!)
  const reach = new Set(g.bfs('karachi'))
  const lost = CITIES.filter(c => !reach.has(c.id)).map(c => c.id).sort((a, b) => far(a, 'multan') - far(b, 'multan'))
  const gone = new Set(lost.slice(0, broken ? Math.max(0, Math.floor((t - cutAt - 0.5) / 0.13)) : 0))
  for (const c of CITIES) v.cities[c.id] = gone.has(c.id) ? 'off' : 'on'
  for (const l of lines) {
    const k = lineKey(l)
    v.lines[k] = { s: broken && k === cut ? 'cut' : gone.has(l.a) || gone.has(l.b) ? 'idle' : 'on', flow: 1200 }
  }
  return v
}
