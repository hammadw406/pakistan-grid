import { useEffect } from 'react'
import { Scene } from '../scene/Scene'
import * as show from '../show/director'
import { SHOWN_CITIES } from '../show/view'
import { Caption } from './Caption'
import { Cover, type Group } from './Cover'
import { Progress } from './Progress'
import { Panels } from './Panels'
import { Team } from './Team'
import { GROUP, embedded, tell } from '../embed'

const KEYS: Record<string, () => void> = {
  ArrowRight: show.next, PageDown: show.next, ' ': show.next, Enter: show.next, ArrowDown: show.next,
  ArrowLeft: show.back, PageUp: show.back, ArrowUp: show.back,
  r: show.replay, x: show.toggleFree, b: show.toggleBackup, c: () => show.getState().free && show.restore(), q: show.toggleLite, h: show.toggleHelp,
}

export function App() {
  const s = show.useShow(), step = show.currentStep()
  const group: Group = GROUP
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (k >= '1' && k <= '6') show.jump(+k)
      else if (k === 'f') embedded ? tell({ kind: 'fullscreen' }) : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      else if (k === 'Escape') return void tell({ kind: 'escape' })
      else if (KEYS[k]) KEYS[k]()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  return (
    <main className={`stage ${s.free ? 'free' : ''}`} data-step={step.id} data-flat={step.flat} data-named={!!step.names}
      onClick={() => !show.getState().free && show.next()}>
      <Scene />
      <div className="labels" aria-hidden>
        {SHOWN_CITIES.map(c => <span key={c.id} id={`label-${c.id}`} className={`label at-${c.id}`} data-state="hidden" data-mark={s.view.marks[c.id]}><b>{c.name}</b></span>)}
        <span id="label-junagadh" className="label place" data-state="hidden"><b>Junagadh</b></span>
      </div>
      {step.stage === 'map' && <>
        <Caption key={`c${s.run}`} step={step} />
        <Panels key={`p${s.run}`} step={step} view={s.view} backup={s.backup} free={s.free} />
        {step.note && <p className="note">{step.note}</p>}
        {step.id === 'team' && <Team key={`t${s.run}`} group={group} />}
        {!['birth', 'close', 'team'].includes(step.id) && <Progress part={step.part} index={s.index} />}
      </>}
      <Cover stage={step.stage} run={s.run} group={group} />
      {s.help && <Help />}
    </main>
  )
}

function Help() {
  const rows = [['Right / Left, or clicker', 'Next / back'], ['R', 'Replay this scene'], ['1 to 6', 'Jump to a speaker'], ['X', 'Break anything, or return to the story'], ['B', 'Add or remove backup lines (in X)'], ['C', 'Restore the grid (in X)'], ['F', 'Full screen'], ['Q', 'Lighter graphics for slow computers'], ['H', 'Close this help']]
  return <div className="help"><h2>Keys</h2><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
}
