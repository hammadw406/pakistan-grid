import { PARTS, STEPS } from '../show/steps'
import { Badge } from './Badge'

/** One badge per speaker. It charges up as that part of the story is told. */
export function Progress({ part, index }: { part: number; index: number }) {
  return (
    <div className="progress" aria-label={part ? `Part ${part} of 6: ${PARTS[part - 1]}` : 'Free exploration'}>
      {PARTS.map((name, i) => {
        const steps = STEPS.map((s, n) => ({ s, n })).filter(x => x.s.part === i + 1)
        return <Badge key={name} i={i} level={steps.filter(x => x.n <= index).length / steps.length} now={part === i + 1} />
      })}
    </div>
  )
}
