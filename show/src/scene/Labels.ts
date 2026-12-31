import * as THREE from 'three'
import { currentStep, getState } from '../show/director'
import { SHOWN_CITIES } from '../show/view'
import { arcOf, lineShape } from './Lines'
import { JUNAGADH, POS, TOP } from './look'

const v = new THREE.Vector3()
const screen = (p: THREE.Vector3, cam: THREE.Camera, w: number, h: number) => { v.copy(p).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h] as const }
const junagadh = new THREE.Vector3(JUNAGADH.x, TOP, -JUNAGADH.y)
let last: { cam: THREE.Camera; w: number; h: number } | null = null

/** Called once per frame after drawing: keeps the names glued to their cities. */
export function placeLabels(cam: THREE.Camera, w: number, h: number) {
  last = { cam, w, h }
  const { view } = getState(), step = currentStep()
  for (const c of SHOWN_CITIES) {
    const el = document.getElementById(`label-${c.id}`)
    if (!el) continue
    const [x, y] = screen(POS[c.id], cam, w, h)
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    el.dataset.state = step.stage === 'map' && (!step.names || step.names.includes(c.id)) ? view.cities[c.id] : 'hidden'
  }
  const place = document.getElementById('label-junagadh')
  if (place) {
    const [x, y] = screen(junagadh, cam, w, h)
    place.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    place.dataset.state = step.stage === 'map' && !step.flat && !['birth', 'close', 'team'].includes(step.id) ? 'on' : 'hidden'
  }
}

/** What is under the pointer? Measured on screen, so thin lines are still easy to hit. */
export function pick(mx: number, my: number): { kind: 'city' | 'line'; id: string } | null {
  if (!last) return null
  const { cam, w, h } = last, { view } = getState(), step = currentStep(), unit = h / 1080
  let best = 42 * unit, hit: { kind: 'city' | 'line'; id: string } | null = null
  for (const c of SHOWN_CITIES) {
    if (view.cities[c.id] !== 'on') continue
    const p = POS[c.id].clone(); p.y += step.flat ? 0.1 : 0.35
    const [x, y] = screen(p, cam, w, h), d = Math.hypot(x - mx, y - my)
    if (d < best) { best = d; hit = { kind: 'city', id: c.id } }
  }
  if (hit) return hit
  best = 20 * unit
  for (const s of lineShape) {
    if (!['on', 'over'].includes(view.lines[s.k].s)) continue
    const dir = s.b.clone().sub(s.a).normalize(), bend = s.bow * (step.flat ? 1 : 0.35)
    for (let u = 0.1; u <= 0.9; u += 0.04) {
      const hump = 4 * u * (1 - u), p = s.a.clone().lerp(s.b, u)
      p.x += -dir.z * bend * hump; p.z += dir.x * bend * hump; p.y += step.flat ? 0.12 : 0.62 + arcOf(s.len) * hump
      const [x, y] = screen(p, cam, w, h), d = Math.hypot(x - mx, y - my)
      if (d < best) { best = d; hit = { kind: 'line', id: s.k } }
    }
  }
  return hit
}
