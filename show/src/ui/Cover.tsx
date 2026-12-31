import gsap from 'gsap'
import { useLayoutEffect, useRef } from 'react'
import { BASE_LINES, CITIES, Grid, lineKey } from '../engine/grid'
import { POS } from '../scene/look'
import { Slab } from './Panels'

export interface Group { course?: string; teacher?: string; group?: string; names: string[] }
/** "Waqar Ahmed, F25607101" in the details file is a name and a roll number. */
export const person = (t: string) => { const [name, roll = ''] = t.split(',').map(x => x.trim()); return { name, roll } }

/** The network on the cover is the real one: the class meets it again, as Pakistan, two minutes later. */
const at = (id: string) => [1370 + POS[id].x * 82, 520 + POS[id].z * 82]
const wire = (a: string, b: string) => {
  const [x, y] = at(a), [u, v] = at(b), bend = lineKey({ a, b, cap: 0 }) === 'hyderabad|lahore' ? 84 : 0, d = Math.hypot(u - x, v - y)
  return `M${x} ${y}Q${(x + u) / 2 - ((v - y) / d) * bend * 2} ${(y + v) / 2 + ((u - x) / d) * bend * 2} ${u} ${v}`
}
const order = new Grid().bfs('lahore')

/** A finished, lit title page. Then its power fails, the way the country's did. */
export function Cover({ stage, run, group }: { stage: string; run: number; group: Group }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = el.current!, q = gsap.utils.selector(root)
    gsap.set([root, ...q('*')], { clearProps: 'opacity,visibility,display' })
    root.dataset.dead = ''
    q('[data-node]').forEach(n => (n.dataset.off = 'false')); q('[data-wire]').forEach(n => (n.dataset.off = 'false'))
    if (stage === 'map') { root.style.display = 'none'; return }
    const tl = gsap.timeline()
    if (stage === 'slide') {
      tl.fromTo(q('.reach'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.05, ease: 'power2.inOut' }, 0.2)
        .fromTo(q('[data-node]'), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.45, stagger: 0.05, ease: 'back.out(2)' }, 0.1)
      return () => { tl.progress(1).kill() }
    }
    // the power dips, city after city goes out, then the words, then the page itself
    ;[[0, 0.25], [0.07, 1], [0.42, 0.1], [0.5, 1], [0.58, 0.4], [0.66, 1]].forEach(([t, o]) => tl.set(q('.ink'), { opacity: o }, t))
    order.forEach((id, i) => tl.call(() => {
      root.querySelector<HTMLElement>(`[data-node="${id}"]`)!.dataset.off = 'true'
      q(`[data-wire~="${id}"]`).forEach(w => (w.dataset.off = 'true'))
    }, [], 0.95 + i * 0.085))
    q('[data-bit]').forEach((b, i) => tl.set(b, { visibility: 'hidden' }, 1.55 + [5, 1, 7, 3, 8, 0, 6, 2, 4][i % 9] * 0.15))
    tl.to(q('.net'), { opacity: 0, duration: 0.3 }, 2.75).to(q('.dawn'), { opacity: 0, duration: 0.45 }, 2.75)
    return () => { tl.kill() }
  }, [stage, run])
  const people = Array.from({ length: 6 }, (_, i) => person(group.names[i] || `Speaker ${i + 1}`))
  return (
    <div ref={el} className="cover">
      <div className="dawn" />
      <div className="ink">
        <svg className="net" viewBox="0 0 1920 1080" aria-hidden>
          {BASE_LINES.map(l => { const d = wire(l.a, l.b); return <g key={lineKey(l)} data-wire={`${l.a} ${l.b}`} fill="none" strokeLinecap="round">
            <path className="reach" pathLength="1" strokeDasharray="1" d={d} stroke="#fff" strokeWidth="21" /><path className="reach core" pathLength="1" strokeDasharray="1" d={d} strokeWidth="10" /><path className="flow" d={d} strokeWidth="10" strokeLinecap="butt" /></g> })}
          {CITIES.map(c => { const [x, y] = at(c.id), r = c.gen >= 1000 ? 28 : 20; return <g key={c.id} transform={`translate(${x} ${y})`}><g data-node={c.id}><circle r={r + 8} fill="#fff" /><circle className="rim" r={r + 3} /><circle className="lamp" r={r - 3} /></g></g> })}
        </svg>
        <h1 data-bit><Slab>Graphs</Slab></h1>
        <p className="lead" data-bit>A data structure that can explain how a whole country stops.</p>
        <ul>{people.map(p => <li key={p.name} data-bit><b>{p.name}</b>{p.roll}</li>)}</ul>
        <p className="course" data-bit><b>{group.course}</b>{[group.teacher && `Submitted to ${group.teacher}`, group.group].filter(Boolean).join(', ')}</p>
      </div>
    </div>
  )
}
