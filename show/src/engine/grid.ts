/** The grid as a graph. Same rules as grid.py, kept free of any drawing code. */
import data from '../data/network.json'

export interface City { id: string; name: string; lat: number; lon: number; gen: number; load: number }
export interface Line { a: string; b: string; cap: number; dc?: number }
export interface Round { dark: string[]; tripped: string[]; flows: Record<string, number>; islands: string[][] }

export const CITIES = data.nodes as City[]
export const BASE_LINES = data.edges as Line[]
export const BACKUP_LINES = data.backup as Line[]
export const ALL_LINES = [...BASE_LINES, ...BACKUP_LINES]
export const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)
export const lineKey = (l: Line) => key(l.a, l.b)
export const CITY = Object.fromEntries(CITIES.map(c => [c.id, c])) as Record<string, City>

const length = (l: Line) =>
  Math.hypot((CITY[l.a].lon - CITY[l.b].lon) * 0.866, CITY[l.a].lat - CITY[l.b].lat)

export class Grid {
  adj = new Map<string, string[]>()
  lines = new Map<string, Line>()

  constructor(lines: Line[] = BASE_LINES) {
    for (const c of CITIES) this.adj.set(c.id, [])
    for (const l of lines) this.addLine(l)
  }

  addLine(l: Line) {
    this.lines.set(lineKey(l), l)
    this.adj.get(l.a)!.push(l.b)
    this.adj.get(l.b)!.push(l.a)
  }

  removeLine(k: string) {
    const l = this.lines.get(k)
    if (!l) return
    this.lines.delete(k)
    this.adj.set(l.a, this.adj.get(l.a)!.filter(x => x !== l.b))
    this.adj.set(l.b, this.adj.get(l.b)!.filter(x => x !== l.a))
  }

  removeCity(id: string) {
    for (const m of [...(this.adj.get(id) ?? [])]) this.removeLine(key(id, m))
    this.adj.delete(id)
  }

  /** Breadth-first search, recording the queue at each step so the show can draw it. */
  bfsSteps(start: string, skipDc = false) {
    const steps: { city: string; visited: string[]; queue: string[] }[] = []
    this.bfs(start, skipDc, (city, order, head) => steps.push({ city, visited: [...order], queue: order.slice(head) }))
    return steps
  }

  /** O(V + E). `order` is the queue: cities before `head` have been taken out, the rest are waiting. */
  bfs(start: string, skipDc = false, watch?: (city: string, order: string[], head: number) => void) {
    const seen = new Set([start]), order = [start]
    for (let head = 0; head < order.length;) {
      const city = order[head++]
      for (const next of this.adj.get(city)!) {
        if (seen.has(next) || (skipDc && this.lines.get(key(city, next))!.dc !== undefined)) continue
        seen.add(next); order.push(next)
      }
      watch?.(city, order, head)
    }
    return order
  }

  islands(skipDc = false) {
    const seen = new Set<string>(), found: string[][] = []
    for (const n of this.adj.keys()) {
      if (seen.has(n)) continue
      const part = this.bfs(n, skipDc)
      part.forEach(x => seen.add(x))
      found.push(part)
    }
    return found
  }

  criticalPoints() {
    const before = this.islands().length
    return [...this.adj.keys()].filter(n => {
      const g = new Grid([...this.lines.values()])
      for (const id of [...g.adj.keys()]) if (!this.adj.has(id)) g.adj.delete(id)
      g.removeCity(n)
      return g.islands().length > before
    })
  }

  flows(): Record<string, number> {
    const flow: Record<string, number> = {}
    const acAll = this.islands(true)
    for (const part of this.islands()) {
      const { supply, demand } = balance(part)
      const scale = supply ? demand / supply : 0
      const push: Record<string, number> = {}
      for (const n of part) push[n] = CITY[n].gen * scale - CITY[n].load
      const acParts = acAll.filter(p => part.includes(p[0]))
      for (const [k, l] of this.lines) {
        if (l.dc === undefined || !part.includes(l.a)) continue
        const side = acParts.find(p => p.includes(l.a))!
        const f = side.includes(l.b) ? l.dc : side.reduce((s, n) => s + push[n], 0)
        flow[k] = f
        push[l.a] -= f
        push[l.b] += f
      }
      for (const p of acParts) {
        const angle = this.solve(p, push)
        for (const [k, l] of this.lines)
          if (l.dc === undefined && p.includes(l.a)) flow[k] = (angle[l.a] - angle[l.b]) / length(l)
      }
    }
    return flow
  }

  private solve(part: string[], push: Record<string, number>) {
    const rest = part.slice(1), size = rest.length
    const idx = new Map(rest.map((n, i) => [n, i]))
    const m = rest.map(n => [...Array(size).fill(0), push[n]] as number[])
    for (const l of this.lines.values()) {
      if (l.dc !== undefined || !part.includes(l.a)) continue
      const w = 1 / length(l), i = idx.get(l.a), j = idx.get(l.b)
      if (i !== undefined) m[i][i] += w
      if (j !== undefined) m[j][j] += w
      if (i !== undefined && j !== undefined) { m[i][j] -= w; m[j][i] -= w }
    }
    for (let c = 0; c < size; c++) {
      let p = c
      for (let r = c; r < size; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
      ;[m[c], m[p]] = [m[p], m[c]]
      for (let r = 0; r < size; r++) {
        if (r === c) continue
        const f = m[r][c] / m[c][c]
        for (let q = c; q <= size; q++) m[r][q] -= f * m[c][q]
      }
    }
    const angle: Record<string, number> = { [part[0]]: 0 }
    rest.forEach((n, i) => (angle[n] = m[i][size] / m[i][i]))
    return angle
  }

  cascade(): Round[] {
    const rounds: Round[] = []
    for (;;) {
      const islands = this.islands()
      const dark = islands.filter(collapses).flat()
      dark.forEach(n => this.removeCity(n))
      const flows = this.flows()
      const tripped = dark.length ? [] : Object.keys(flows).filter(k => Math.abs(flows[k]) > this.lines.get(k)!.cap)
      tripped.forEach(k => this.removeLine(k))
      if (!dark.length && !tripped.length) return rounds
      rounds.push({ dark, tripped, flows, islands })
    }
  }
}

export function balance(part: string[]) {
  return {
    supply: part.reduce((s, n) => s + CITY[n].gen, 0),
    demand: part.reduce((s, n) => s + CITY[n].load, 0),
  }
}

export function collapses(part: string[]) {
  const { supply, demand } = balance(part)
  return !supply || !demand || Math.abs(supply - demand) / Math.max(supply, demand) > data.maxMismatch
}
