import gsap from 'gsap'
import { useLayoutEffect, useRef } from 'react'
import type { Step } from '../show/steps'

/** Titles are cut like the numbers: a painted face, a white edge, and a side in the colour of the speaker's flower. */
export function Caption({ step }: { step: Step }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const words = el.current!.querySelectorAll('.w'), body = el.current!.querySelectorAll('p')
    const tl = gsap.timeline({ delay: step.wait ?? 0 })
    if (step.wait) { if (words.length) gsap.set(words, { yPercent: 140 }); if (body.length) gsap.set(body, { opacity: 0 }) }
    if (words.length) tl.fromTo(words, { yPercent: step.wait ? 140 : 105 }, { yPercent: 0, duration: 0.7, ease: 'back.out(1.5)', stagger: 0.055 })
    if (body.length) tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.5)
    return () => { tl.kill() }
  }, [])
  return (
    <div ref={el} className={`caption ${step.big ? 'big' : ''}`}>
      {step.title && <h1 className={`b${step.part - 1}`} aria-label={step.title}>{step.title.split('\n').map((row, r) => <span className="row" key={r} aria-hidden>{row.split(' ').map((w, i) => <span className="clip" key={i}><span className="w" data-t={w}><span>{w}</span></span></span>)}</span>)}</h1>}
      {step.body && <p>{step.body}</p>}
    </div>
  )
}
