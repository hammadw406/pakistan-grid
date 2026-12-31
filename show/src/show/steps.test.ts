import { expect, test } from 'vitest'
import { ALL_LINES, CITIES, Grid, lineKey } from '../engine/grid'
import { DIRECT, MAIN, SHOWN_LINES, playFailure, spanningTree } from './view'
import { BFS_END, DEMO_CUT, RISKY_BEFORE, RISKY_NOW, STEPS, STRESS_BEAT, STRESS_START } from './steps'

const lit = (v: { cities: Record<string, string> }) => Object.values(v.cities).filter(s => s === 'on').length
const step = (id: string) => STEPS.find(s => s.id === id)!

test('every step gives a sane picture at every moment', () => {
  const wrong: string[] = []
  for (const s of STEPS) for (let t = 0; t <= s.hold + 3; t += 0.1) {
    const v = s.view(t)
    for (const l of SHOWN_LINES) {
      const e = v.lines[lineKey(l)], live = e?.s === 'on' || e?.s === 'over'
      if (!e || !Number.isFinite(e.flow) || (live && (v.cities[l.a] !== 'on' || v.cities[l.b] !== 'on'))) wrong.push(`${s.id} at ${t.toFixed(1)}: ${lineKey(l)}`)
    }
  }
  expect(wrong).toEqual([])
}, 20000)
test('the collapse ends with 0 of 15 and the fix with 15 of 15', () => {
  expect(lit(step('collapse').view(step('collapse').hold - 2))).toBe(0)
  expect(lit(step('fall').view(step('fall').hold - 2))).toBe(0)
  expect(lit(step('fixed').view(20))).toBe(15)
})
test('as in the inquiry report, the Guddu road fails first and the direct line second', () => {
  const v = step('overload').view(3)
  expect(v.lines[MAIN].s).toBe('cut')
  expect(v.lines[DIRECT]).toMatchObject({ s: 'over' })
  expect(Math.abs(v.lines[DIRECT].flow)).toBeCloseTo(4130, 0)
})
test('the tree loses seven cities, the graph loses none, and free mode agrees', () => {
  expect(spanningTree()).toHaveLength(14)
  expect(lit(step('treecut').view(8))).toBe(8)
  expect(lit(step('graphcut').view(8))).toBe(15)
  expect(playFailure({ line: DEMO_CUT, start: 0, beat: 1, spread: 0.1 }).powered).toBe(15)
})
test('BFS on the broken grid stops at 6 of 15 inside its scene', () => {
  const v = step('bfs').view(BFS_END + 0.1)
  expect(BFS_END).toBeLessThan(step('bfs').hold - 8)
  expect(v.bfs).toMatchObject({ done: true, queue: [] })
  expect(v.bfs!.visited).toHaveLength(6)
  expect(lit(v)).toBe(6)
})
test('the living list matches the graph beside it', () => {
  const v = step('delete').view(20), gone = v.ledger!.rows.flatMap(r => r.links.filter(l => l.s === 'gone').map(l => [r.id, l.id].sort().join('|')))
  expect(new Set(gone)).toEqual(new Set([MAIN, DIRECT]))
  expect(gone).toHaveLength(4)
  expect(v.lines[MAIN].s).toBe('cut'); expect(v.lines[DIRECT].s).toBe('cut')
  const i = step('insert').view(10).ledger!.rows
  expect(i.find(r => r.id === 'karachi')!.links.map(l => l.id)).toEqual(['hyderabad', 'gwadar'])
})
test('every one of the 22 lines can fail alone and the country stays lit', () => {
  expect([RISKY_BEFORE, RISKY_NOW]).toEqual([4, 0])
  const s = step('stress'), seen = new Set<string>()
  for (let t = 0; t < s.hold; t += 0.1) { const v = s.view(t); expect(lit(v)).toBe(15); if (v.test!.name) seen.add(v.test!.name) }
  expect(seen.size).toBe(22)
  expect(STRESS_START + 22 * STRESS_BEAT).toBeLessThan(s.hold - 5)
})
test('free mode survives every single failure, with and without backup', () => {
  for (const backup of [false, true]) {
    const lines = new Grid(ALL_LINES).lines
    for (const f of [...[...lines.keys()].map(line => ({ line })), ...CITIES.map(c => ({ city: c.id }))]) {
      const p = playFailure({ ...f, backup, start: 0.2, beat: 1, spread: 0.1 })
      for (let t = 0; t < p.end + 1; t += 0.2) expect(lit(p.view(t))).toBeGreaterThanOrEqual(p.powered)
      expect(lit(p.view(p.end + 1))).toBe(p.powered)
    }
  }
})
