import gsap from 'gsap'
import { useLayoutEffect, useRef } from 'react'
import { PARTS } from '../show/steps'
import { Badge } from './Badge'
import { person, type Group } from './Cover'

/** The six speakers as a graph: every one is a node, joined in a ring, so no single cut can separate anyone. */
const AT = [[22, 36], [50, 36], [78, 36], [22, 71], [50, 71], [78, 71]]
const X = (p: number) => p * 19.2, Y = (p: number) => p * 10.8
const link = (a: number, b: number) => `M${X(AT[a][0])} ${Y(AT[a][1])}L${X(AT[b][0])} ${Y(AT[b][1])}`
const round = (a: number, b: number, out: number) => { const x = X(AT[a][0]), y = Y(AT[a][1]), z = Y(AT[b][1]); return `M${x} ${y}C${x + out} ${y} ${x + out} ${z} ${x} ${z}` }
const LINES = [link(0, 1), link(1, 2), round(2, 5, 395), link(5, 4), link(4, 3), round(3, 0, -395)]

export function Team({ group }: { group: Group }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const q = gsap.utils.selector(el), tl = gsap.timeline()
    tl.fromTo(q('.reach'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.55, stagger: 0.28, ease: 'power2.inOut' }, 0.5)
      .fromTo(q('.member'), { scale: 0 }, { scale: 1, duration: 0.6, stagger: 0.28, ease: 'back.out(1.8)' }, 0.25)
      .fromTo(q('.flow'), { opacity: 0 }, { opacity: 1, duration: 0.5 }, 2.5)
      .fromTo(q('.course'), { opacity: 0 }, { opacity: 1, duration: 0.5 }, 2.3)
    return () => { tl.kill() }
  }, [])
  // the ring is drawn 1, 2, 3, 6, 5, 4, so people appear in speaking order along the top and then back along the bottom
  return (
    <div ref={el} className="team">
      <svg viewBox="0 0 1920 1080" preserveAspectRatio="none">
        {LINES.map(d => <g key={d} fill="none" strokeLinecap="round">
          <path className="reach" pathLength="1" strokeDasharray="1" d={d} stroke="#fff" strokeWidth="26" />
          <path className="reach" pathLength="1" strokeDasharray="1" d={d} stroke="var(--cobalt)" strokeWidth="13" />
          <path className="flow" d={d} stroke="var(--marigold)" strokeWidth="13" strokeLinecap="butt" />
        </g>)}
      </svg>
      {AT.map(([x, y], i) => {
        const { name, roll } = person(group.names[i] || `Speaker ${i + 1}`)
        return (
          <div key={i} className="member" style={{ left: `${x}%`, top: `${y}%` }}>
            <Badge i={i} />
            <h2>{name}</h2>
            <p>{roll && <b>{roll}</b>}{PARTS[i]}</p>
          </div>
        )
      })}
      <p className="course">{[group.course, group.teacher && `Submitted to ${group.teacher}`, group.group].filter(Boolean).map(t => <span key={t}>{t}</span>)}</p>
    </div>
  )
}
