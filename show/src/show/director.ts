/** Keeps time, decides what is on screen, and tells the panels when it changes. */
import { useSyncExternalStore } from 'react'
import { ALL_LINES, BASE_LINES, Grid } from '../engine/grid'
import { LONE_TOWER, STEPS, firstOfPart, type Step } from './steps'
import { playFailure, viewOf, type View } from './view'

interface State { index: number; view: View; free: boolean; backup: boolean; lite: boolean; help: boolean; run: number; hover: string | null }

const FREE: Step = { id: 'free', part: 0, stage: 'map', title: 'Break anything', body: 'Click a city or a line.', cam: 'country', flat: 0, land: 1, panels: ['count'], note: 'Simplified teaching model. National totals come from NEPRA’s inquiry report; the split between cities and most line limits are illustrative.', hold: 0, view: () => viewOf(new Grid(BASE_LINES)) }

let state: State = { index: 0, view: STEPS[0].view(0), free: false, backup: false, lite: false, help: false, run: 0, hover: null }
let started = 0, signature = ''
let broken: { lines: string[]; cities: string[] } = { lines: [], cities: [] }
let freeView: (t: number) => View = FREE.view
const listeners = new Set<() => void>()

/** One clock for everything. The video recorder replaces it with exact frame times. */
export const clock = { manual: null as number | null, now: () => clock.manual ?? performance.now() / 1000 }

const set = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach(f => f()) }
export const getState = () => state
export const currentStep = () => (state.free ? FREE : STEPS[state.index])
export const elapsed = () => clock.now() - started
/** Opening scene only: how far from Karachi the country has been painted so far. */
export function painted() {
  if (currentStep().id !== 'birth') return 99
  const t = Math.max(0, elapsed() - (LONE_TOWER - 0.1)) / 3.8
  return 0.02 + 24.4 * Math.min(1, t) ** 1.1
}
export const subscribe = (f: () => void) => (listeners.add(f), () => { listeners.delete(f) })
export const useShow = () => useSyncExternalStore(subscribe, getState)

export function tick() {
  const v = state.free ? freeView(elapsed()) : STEPS[state.index].view(elapsed())
  const s = JSON.stringify(v)
  if (s !== signature) { signature = s; set({ view: v }) }
}

export function go(index: number) {
  const i = Math.max(0, Math.min(STEPS.length - 1, index))
  if (i === state.index && !state.free && index !== state.index) return
  started = clock.now(); signature = ''
  set({ index: i, free: false, help: false, hover: null, run: state.run + 1, view: STEPS[i].view(0) })
}
export const next = () => (state.free ? leaveFree() : go(state.index + 1))
export const back = () => (state.free ? leaveFree() : go(state.index - 1))
export const replay = () => (state.free ? restore() : go(state.index))
export const jump = (part: number) => go(firstOfPart(part))

const leaveFree = () => go(state.index)
export function restore(backup = state.backup) {
  broken = { lines: [], cities: [] }
  const v = viewOf(gridFor(backup), { backup })
  freeView = () => v
  started = clock.now(); signature = ''
  set({ free: true, backup, hover: null, run: state.run + 1, view: v })
}
const gridFor = (backup: boolean) => new Grid(backup ? ALL_LINES : BASE_LINES)

export function breakThing(kind: 'city' | 'line', id: string) {
  if (!state.free || id === 'gwadar') return
  if (kind === 'city' ? state.view.cities[id] !== 'on' : !['on', 'over'].includes(state.view.lines[id]?.s)) return
  broken = kind === 'city' ? { ...broken, cities: [...broken.cities, id] } : { ...broken, lines: [...broken.lines, id] }
  const p = playFailure({ ...broken, ...(kind === 'city' ? { city: id } : { line: id }), backup: state.backup, start: 0.15, beat: 1.7, spread: 0.16,
    cities: kind === 'city' ? broken.cities.slice(0, -1) : broken.cities, lines: kind === 'line' ? broken.lines.slice(0, -1) : broken.lines })
  freeView = p.view
  started = clock.now(); signature = ''
  set({ run: state.run + 1 })
}

export const toggleFree = () => (state.free ? leaveFree() : restore(false))
export const toggleBackup = () => state.free && restore(!state.backup)
export const toggleLite = () => set({ lite: !state.lite })
export const toggleHelp = () => set({ help: !state.help })
export const setHover = (hover: string | null) => hover !== state.hover && set({ hover })
