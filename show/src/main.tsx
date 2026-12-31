import '@fontsource/lalezar/latin-400.css'
import '@fontsource/hind/latin-400.css'
import '@fontsource/hind/latin-600.css'
import '@fontsource/hind/latin-700.css'
import gsap from 'gsap'
import { createRoot } from 'react-dom/client'
import { STEPS } from './show/steps'
import * as show from './show/director'
import { App } from './ui/App'
import { connect } from './embed'
import './ui/style.css'

// Used by the automatic tests and the video recorder
;(window as any).__show = {
  ...show, STEPS,
  /** Draw exactly one frame at time t (seconds). */
  frame(t: number) { show.clock.manual = t; gsap.updateRoot(t); (window as any).__r3f.advance(t) },
  manual() { gsap.ticker.remove(gsap.updateRoot) },
}
connect()
createRoot(document.getElementById('root')!).render(<App />)
