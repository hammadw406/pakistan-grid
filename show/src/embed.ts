/** Lets the web page around the presentation press its buttons, and tells that page what is on screen. */
import type { Group } from './ui/Cover'
import * as show from './show/director'
import { STEPS } from './show/steps'

export const GROUP: Group = {
  course: 'CS210 Data Structures', teacher: 'Ms. Attia Shabbir',
  names: ['Waqar Ahmed, F25607101', 'M. Hammad, F25607151', 'Abdul Rehman, F25607113', 'Abid Haider, F25607121', 'M. Umair, F25607105', 'M. Abdullah, F25607141'],
}
export const embedded = window.parent !== window
export const tell = (m: object) => embedded && window.parent.postMessage({ from: 'grid', ...m }, location.origin)

export function connect() {
  let last = ''
  const report = () => {
    const s = show.getState(), step = show.currentStep()
    const m = { kind: 'state', index: s.index, total: STEPS.length, id: step.id, part: step.part, free: s.free, backup: s.backup }
    const j = JSON.stringify(m); if (j !== last) { last = j; tell(m) }
  }
  const act: Record<string, (v?: any) => void> = {
    next: show.next, back: show.back, replay: show.replay, free: show.toggleFree, backup: show.toggleBackup, jump: v => show.jump(+v), hello: () => { last = ''; report() },
    // no drawing while the visitor is reading another part of the page
    pause: v => (window as any).__r3f?.setFrameloop(v ? 'never' : 'always'),
  }
  window.addEventListener('message', e => { if (e.source === window.parent && e.origin === location.origin && typeof e.data?.do === 'string') act[e.data.do]?.(e.data.value) })
  show.subscribe(report); report()
}
