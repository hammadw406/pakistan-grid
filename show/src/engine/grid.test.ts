import { expect, test } from 'vitest'
import { ALL_LINES, BASE_LINES, Grid, key } from './grid'
import reference from './reference.json'

const make = (backup: boolean) => new Grid(backup ? ALL_LINES : BASE_LINES)
type Case = { backup: boolean; line?: string[]; node?: string; powered?: string[]; rounds?: number; critical?: string[]; flows?: Record<string, number> }

for (const c of reference as Case[]) {
  const name = `${c.backup ? 'with backup' : 'no backup'}: ${c.critical ? 'critical points and loads' : c.line?.join('-') ?? c.node}`
  test(name, () => {
    const g = make(c.backup)
    if (c.critical) {
      expect(g.criticalPoints().sort()).toEqual(c.critical)
      const f = g.flows()
      expect(Object.keys(f).sort()).toEqual(Object.keys(c.flows!).sort())
      for (const k in f) expect(f[k]).toBeCloseTo(c.flows![k], 1)
      return
    }
    if (c.line) g.removeLine(key(c.line[0], c.line[1]))
    else g.removeCity(c.node!)
    expect(g.cascade().length).toBe(c.rounds)
    expect([...g.adj.keys()].sort()).toEqual(c.powered)
  })
}

test('the main route carries the 1,730 MW reported by the inquiry', () => {
  expect(Math.abs(make(false).flows()[key('guddu', 'multan')])).toBeCloseTo(1730, 0)
})
