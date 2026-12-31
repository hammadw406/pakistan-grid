import gsap from 'gsap'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ALL_LINES, BASE_LINES, CITIES, CITY, Grid, balance, collapses, key, lineKey } from '../engine/grid'
import { PATCH } from '../scene/look'
import { RISKY_BEFORE, RISKY_NOW, type Step } from '../show/steps'
import { DIRECT, MAIN, type View } from '../show/view'

const n = (x: number) => Math.round(x).toLocaleString('en-US')
const name = (id: string) => CITY[id]?.name ?? 'Gwadar'

export function Panels({ step, view, backup, free }: { step: Step; view: View; backup: boolean; free: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!el.current?.children.length) return
    const tw = gsap.fromTo(el.current.children, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.55, delay: 0.45, stagger: 0.12, ease: 'power3.out' })
    const late = el.current.querySelectorAll('.facts[data-timed] > div, .list > div')
    const timed = late.length ? gsap.fromTo(late, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.6, stagger: step.id === 'facts' ? 6 : 1.1, ease: 'power3.out' }) : null
    // one clock moves the marigold pulses in every drawn cable; the small explaining drawings stay still, which keeps the map smooth
    const flow = el.current.querySelector('.loads, .newlines') ? gsap.fromTo(el.current, { '--flow': 0 }, { '--flow': -24, duration: 1.3, repeat: -1, ease: 'none' }) : null
    // Tarjan's single pass draws itself, once
    const line = el.current.querySelector('.pass'), pass = line ? gsap.fromTo(line, { strokeDasharray: '0 1' }, { strokeDasharray: '1 0', duration: 3, delay: 1, ease: 'sine.inOut' }) : null
    return () => { tw.kill(); timed?.kill(); flow?.kill(); pass?.kill() }
  }, [])
  const has = (p: string) => step.panels.includes(p as never)
  return (
    <aside ref={el} className="panels" data-only={step.panels.join(' ')}>
      {has('loads') && <Loads view={view} />}
      {has('count') && <Count view={view} />}
      {has('reach') && <Count view={view} low={15} words="cities still connected to Karachi" />}
      {has('facts') && <Facts />}
      {has('bfs') && <Bfs view={view} />}
      {has('ledger') && <Living view={view} />}
      {has('matrix') && <Matrix />}
      {has('stress') && <Stress view={view} />}
      {has('balance') && <Balance />}
      {has('critical') && <Critical />}
      {has('newlines') && <NewLines view={view} />}
      {has('improve') && <List rows={IMPROVE} />}
      {has('alternatives') && <List rows={ALTERNATIVES} />}
      {free && <div className="freekeys"><p>{backup ? 'Four backup lines are on.' : 'This is our 15-node model, before any backup lines.'}</p><p><kbd>B</kbd> {backup ? 'Remove' : 'Add'} backup lines</p><p><kbd>C</kbd> Restore everything</p></div>}
    </aside>
  )
}

/* ---- The paint kit: everything on this side is made of the same parts as the map ---- */
const INK = 'var(--ink)', COBALT = 'var(--cobalt)', GOLD = 'var(--marigold)', RED = 'var(--vermilion)', DEAD = 'var(--dead)', PALE = 'var(--pale)'

/** Big numbers are cut from the same board as the country: a painted face, a white edge and a thick side. */
export const Slab = ({ children, tone }: { children: string | number; tone?: string }) => <span className="slab" data-tone={tone} data-t={children}>{children}</span>

/** A power line: white outline, painted core and moving pulses when it is live. */
const Wire = ({ d, c = COBALT, w = 6, live = false }: { d: string; c?: string; w?: number; live?: boolean }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke="#fff" strokeWidth={w + 5} /><path d={d} stroke={c} strokeWidth={w} />
    {live && <path className="flow" d={d} stroke={GOLD} strokeWidth={w} strokeLinecap="butt" />}
  </g>
)
const Node = ({ x, y, c, r = 8, ring }: { x: number; y: number; c: string; r?: number; ring?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    {ring && <><circle r={r + 10.5} fill="#fff" /><circle r={r + 7} fill="none" stroke={ring} strokeWidth="4" /></>}
    <circle r={r + 2.6} fill="#fff" /><circle r={r} fill={c} /><circle cx={-r * 0.3} cy={-r * 0.34} r={r * 0.24} fill="#fff" opacity=".75" />
  </g>
)
/** The ragged red end of a broken line, pointing along +x before it is turned. */
const Torn = ({ x, y, turn = 0, w = 6 }: { x: number; y: number; turn?: number; w?: number }) => (
  <path transform={`translate(${x} ${y}) rotate(${turn}) scale(${w / 6})`} d="M-3 -3H2L9 -4.6 5.4 -1.6 13 .4 5.6 1.6 8.6 4.8 2 3H-3Z" fill={RED} stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" paintOrder="stroke" />
)
const star = (r: number, inner: number, points: number) => Array.from({ length: points * 2 }, (_, i) => { const a = (i / points) * Math.PI, k = i % 2 ? inner : r * (i % 4 ? 0.84 : 1); return `${(Math.cos(a) * k).toFixed(1)},${(Math.sin(a) * k).toFixed(1)}` }).join(' ')
/** A seesaw: a marigold weight for what is made, a cobalt weight for what is needed. */
const Scale = ({ make, need, x = 60, y = 44, k = 1 }: { make: number; need: number; x?: number; y?: number; k?: number }) => {
  const a = Math.sqrt(make) * 0.27, b = Math.sqrt(need) * 0.27, tilt = Math.max(-15, Math.min(15, ((need - make) / (need + make)) * 38))
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} stroke="#fff" strokeWidth="2.6" paintOrder="stroke" strokeLinejoin="round">
      <path d="M0 -1L12 17H-12Z" fill={INK} />
      <g transform={`rotate(${tilt})`}>
        <rect x={-34 - a / 2} y={-3 - a} width={a} height={a} rx="2" fill={GOLD} /><rect x={34 - b / 2} y={-3 - b} width={b} height={b} rx="2" fill={COBALT} />
        <rect x="-50" y="-3.5" width="100" height="5.5" rx="2.7" fill={INK} />
      </g>
    </g>
  )
}

/* ---- Loads ---- */
const NEW_NORTH = ['multan|sukkur', 'multan|quetta', 'multan|thar']
const capOf = (k: string) => ALL_LINES.find(l => lineKey(l) === k)!.cap
/** Every cable is drawn to its own limit, so all the limit gates line up. */
function Loads({ view }: { view: View }) {
  const one = (k: string, label: string) => ({ label, s: view.lines[k].s as string, mw: Math.abs(view.lines[k].flow), cap: capOf(k) })
  const rows = [one(MAIN, 'Road through Guddu'), one(DIRECT, 'Direct line to Lahore')]
  if (view.lines[NEW_NORTH[0]].s !== 'hidden') rows.push({ label: 'Three new lines to Multan', s: 'new', mw: NEW_NORTH.reduce((sum, k) => sum + Math.abs(view.lines[k].flow), 0), cap: NEW_NORTH.reduce((sum, k) => sum + capOf(k), 0) })
  return <div className="loads">{rows.map(r => <Load key={r.label} {...r} />)}</div>
}
const GATE = 272
function Load({ label, s, mw, cap }: { label: string; s: string; mw: number; cap: number }) {
  const down = s === 'cut' || s === 'idle', over = !down && mw > cap
  const len = down ? 0 : Math.min(324, (mw / cap) * GATE + (over ? 20 : 0)), el = useRef<HTMLDivElement>(null), was = useRef(0)
  useLayoutEffect(() => {
    const bar = { len: was.current }, core = el.current!.querySelectorAll('.core')
    was.current = len
    const draw = () => core.forEach(p => p.setAttribute('d', `M12 17H${Math.max(12.1, bar.len)}`))
    draw()
    const tw = gsap.to(bar, { len, duration: 0.7, ease: 'power3.out', onUpdate: draw })
    const hit = over ? gsap.timeline()
      .fromTo(el.current!.querySelector('.burst'), { scale: 0, rotation: -40, transformOrigin: '50% 50%' }, { scale: 1, rotation: 0, duration: 0.55, delay: 0.45, ease: 'back.out(2.4)' })
      .fromTo(el.current!.querySelector('.gate'), { rotation: 0, transformOrigin: '50% 100%' }, { rotation: 17, duration: 0.5, ease: 'elastic.out(1.2,.35)' }, 0.5)
      .fromTo(el.current!.querySelectorAll('.shake'), { x: -5 }, { x: 0, duration: 1.1, ease: 'elastic.out(2.2,.13)' }, 0.5)
      .to(el.current!.querySelector('.burst'), { scale: 1.13, duration: 0.42, ease: 'sine.inOut', yoyo: true, repeat: -1 }) : null
    return () => { tw.kill(); hit?.kill() }
  }, [len, over])
  const paint = over ? RED : s === 'new' ? 'var(--parrot)' : COBALT
  return (
    <div ref={el} className="load" data-state={over ? 'over' : down ? 'down' : 'on'}>
      <div className="row"><span>{label}</span><strong className="shake">{over ? <Slab tone="red">{`${n(mw)} MW`}</Slab> : down ? 'Failed' : `${n(mw)} MW`}</strong></div>
      <svg viewBox="0 0 340 34" aria-hidden>
        <path d="M12 17H328" stroke="#fff" strokeWidth="20" strokeLinecap="round" />
        <path d="M12 17H328" stroke={PALE} strokeWidth="13" strokeLinecap="round" />
        <g fill="none" strokeLinecap="round" visibility={down ? 'hidden' : 'visible'}>
          <path className="core" stroke="#fff" strokeWidth={over ? 27 : 21} /><path className="core" stroke={paint} strokeWidth={over ? 21 : 15} />
          <path className="core flow long" stroke={GOLD} strokeWidth={over ? 21 : 15} strokeLinecap="butt" />
        </g>
        {down && <g fill="none" strokeLinecap="round">
          <Wire d="M12 17H92Q116 17 126 27" c={DEAD} w={13} /><Wire d="M328 17H214Q190 17 180 27" c={DEAD} w={13} />
          <Torn x={128} y={29} turn={46} w={13} /><Torn x={178} y={29} turn={134} w={13} />
        </g>}
        <g className="gate"><path d={`M${GATE} -1V34`} stroke="#fff" strokeWidth="11" strokeLinecap="round" /><path d={`M${GATE} -1V34`} stroke={down ? DEAD : INK} strokeWidth="6" strokeLinecap="round" /></g>
        {over && <g transform="translate(311 17)"><g className="burst"><polygon points={star(35, 20, 11)} fill={RED} stroke="#fff" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" /><polygon points={star(20, 11, 9)} fill={GOLD} /><circle r="6.5" fill="#fff" /></g></g>}
      </svg>
      <div className="limit"><b className="shake">{over && <Slab tone="red">{`${n(mw - cap)} MW too much`}</Slab>}</b><span>limit {n(cap)}</span></div>
    </div>
  )
}

/* ---- How many still have light: a string of bulbs, one for every city ---- */
const BULBS = CITIES.map((_, i) => { const x = 11.5 + i * 22.64, u = ((x % 113.4) / 113.4) * 2 - 1; return { x, y: 5 + (1 - u * u) * 10 } })
function Count({ view, words = 'cities and stations still powered', low = 8 }: { view: View; words?: string; low?: number }) {
  const lit = CITIES.filter(c => view.cities[c.id] === 'on').length
  return (
    <div className="count" data-low={lit < low}>
      <p><strong><Slab tone={lit < low ? 'red' : undefined}>{lit}</Slab></strong> of 15</p><span className="words">{words}</span>
      <svg className="bulbs" viewBox="0 0 340 44" aria-hidden>
        <path d="M0 5Q56.7 25 113.4 5Q170 25 226.8 5Q283.4 25 340 5" fill="none" stroke="#fff" strokeWidth="7" /><path d="M0 5Q56.7 25 113.4 5Q170 25 226.8 5Q283.4 25 340 5" fill="none" stroke={COBALT} strokeWidth="3" />
        {BULBS.map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y})`}><g className="bulb" data-on={i < lit}>
            <path className="glass" d="M-3.6 5C-10.4 9.6 -10.6 21.6 0 24.4 10.6 21.6 10.4 9.6 3.6 5Z" /><path className="glint" d="M-4.6 11.4Q-6.4 15 -4.2 18" /><rect className="cap" x="-4.4" y="-2" width="8.8" height="8" rx="2" />
          </g></g>))}
      </svg>
    </div>
  )
}

/* ---- Three facts about time, so three clocks ---- */
const arc = (from: number, to: number, r: number) => { const p = (a: number) => `${(Math.sin(a * Math.PI * 2) * r).toFixed(2)} ${(-Math.cos(a * Math.PI * 2) * r).toFixed(2)}`; return `M${p(from)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${p(to)}` }
const Dial = ({ children }: { children: ReactNode }) => <svg className="dial" viewBox="-50 -50 100 100" aria-hidden><circle r="47" fill="#fff" />{children}</svg>
const Ring = ({ of, lit, c }: { of: number; lit: number; c: string }) => <>{Array.from({ length: of }, (_, i) => <path key={i} d={arc((i + 0.1) / of, (i + 0.9) / of, 33)} fill="none" stroke={i < lit ? c : PALE} strokeWidth="15" />)}</>
const Facts = () => (
  <dl className="facts" data-timed>
    <div>
      <Dial><circle r="38" fill={COBALT} /><circle r="31" fill="#fff" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 -34.5V-34.4" transform={`rotate(${i * 30})`} stroke={i % 3 ? '#fff' : GOLD} strokeWidth={i % 3 ? 3.4 : 5} strokeLinecap="round" />)}
        <path d="M0 4V-15" transform="rotate(227)" stroke={COBALT} strokeWidth="6.5" strokeLinecap="round" /><path d="M0 6V-25" transform="rotate(204)" stroke="var(--magenta)" strokeWidth="4.4" strokeLinecap="round" /><circle r="4.6" fill="var(--magenta)" /></Dial>
      <div><dt><Slab tone="pink">7:34</Slab> am</dt><dd>the national grid collapsed</dd></div>
    </div>
    <div>
      <Dial><Ring of={60} lit={29} c={RED} /><path d="M0 5V-22" transform="rotate(174)" stroke={INK} strokeWidth="5" strokeLinecap="round" /><circle r="5" fill={INK} /></Dial>
      <div><dt><Slab tone="red">29</Slab> seconds</dt><dd>from the first lines failing to a dark country</dd></div>
    </div>
    <div>
      <Dial><Ring of={24} lit={20} c={COBALT} /><path d="M0 5V-17" transform="rotate(300)" stroke={INK} strokeWidth="5" strokeLinecap="round" /><circle r="5" fill={INK} /></Dial>
      <div><dt>About <Slab>20</Slab> hours</dt><dd>to restore the national network</dd></div>
    </div>
  </dl>
)

/* ---- BFS ---- */
const Dot = ({ id }: { id: string }) => <u className="dot" style={{ background: PATCH[id] }} />
function Bfs({ view }: { view: View }) {
  const b = view.bfs, lane = useRef<HTMLOListElement>(null), places = useRef(new Map<string, number>()), line = b?.queue.join()
  // everyone in the queue steps forward; new cities join at the back
  useLayoutEffect(() => {
    if (!lane.current) return
    const now = new Map<string, number>()
    for (const li of lane.current.querySelectorAll<HTMLElement>('li[data-id]')) {
      const id = li.dataset.id!, x = li.offsetLeft, from = places.current.get(id)
      now.set(id, x)
      if (from === undefined) gsap.fromTo(li, { x: 150, opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, ease: 'power3.out', overwrite: true })
      else if (from !== x) gsap.fromTo(li, { x: from - x }, { x: 0, opacity: 1, duration: 0.6, ease: 'back.out(1.3)', overwrite: true })
    }
    places.current = now
  }, [line])
  if (!b) return null
  return (
    <div className="bfs" data-done={b.done}>
      <h3>Queue <small>first in, first out</small></h3>
      <div className="lane">
        <svg viewBox="0 0 340 54" aria-hidden>
          <path d="M44 5H296Q314 5 330 -6V60Q314 49 296 49H44Z" fill={PALE} />
          <Wire d="M44 5H296Q314 5 330 -6" w={5} /><Wire d="M44 49H296Q314 49 330 60" w={5} />
          <path d="M31 13V21H40V33H31V41L6 27Z" fill={COBALT} stroke="#fff" strokeWidth="6" strokeLinejoin="round" paintOrder="stroke" />
          {[300, 316].map(x => <path key={x} d={`M${x + 6} 18L${x - 3} 27L${x + 6} 36`} fill="none" stroke={COBALT} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" opacity={x > 310 ? 0.35 : 0.7} />)}
        </svg>
        <ol ref={lane} className="queue">{b.queue.map(c => <li key={c} data-id={c}>{name(c)}</li>)}{!b.queue.length && <li className="empty">Empty, so the search is finished</li>}</ol>
      </div>
      <h3>Seen <small>never visit a city twice</small></h3>
      <ol className="visited">{b.visited.map(c => <li key={c} data-now={!b.done && c === b.city} data-wait={b.queue.includes(c)}><Dot id={c} />{name(c)}</li>)}</ol>
      <p className="found"><strong><Slab tone={b.done ? 'red' : undefined}>{b.visited.length}</Slab></strong> of 15 reached{b.done && <span>9 cities have no path left. BFS found the split.</span>}</p>
      <p className="cost">O(V + E): each city once, each line from both ends</p>
    </div>
  )
}

/* ---- The living list: each city is a node, and its neighbours hang from its cable ---- */
function Living({ view }: { view: View }) {
  const l = view.ledger
  if (!l) return null
  return (
    <div className="ledger">
      <ul>{l.rows.map(r => (
        <li key={r.id} data-focus={l.focus === r.id} data-fresh={r.fresh}>
          <b>{name(r.id)}</b><Dot id={r.id} /><span data-none={!r.links.length}>{r.links.map(c => <i key={c.id} data-s={c.s}><Dot id={c.id} />{name(c.id)}</i>)}</span>
        </li>))}
      </ul>
      {l.cost ? <p className="price"><strong><Slab tone="pink">{l.cost}</Slab></strong>{l.why}</p> : <p className="rest">and 10 more cities</p>}
    </div>
  )
}

/** The same graph as a table: one painted patch for every entry in the list. */
const joined = new Set(BASE_LINES.map(lineKey))
const Matrix = () => (
  <div className="matrix">
    <svg viewBox="-.3 -.3 15.6 15.6" aria-label="Adjacency matrix, 36 of 225 cells filled">
      <rect className="cloth" x="-.3" y="-.3" width="15.6" height="15.6" rx=".5" />
      {CITIES.flatMap((r, y) => CITIES.map((c, x) => joined.has(key(r.id, c.id))
        ? <g key={`${x}-${y}`} transform={`translate(${x + 0.5} ${y + 0.5})`}><rect x="-.48" y="-.48" width=".96" height=".96" rx=".14" fill={COBALT} /><path d="M0 -.3L.3 0 0 .3-.3 0Z" fill={GOLD} /></g>
        : <rect key={`${x}-${y}`} x={x + 0.09} y={y + 0.09} width=".82" height=".82" rx=".14" fill={x === y ? PALE : '#fff'} />))}
    </svg>
    <div><p><strong><Slab>36</Slab></strong> entries in our lists</p><p><strong><Slab tone="pink">225</Slab></strong> cells in a matrix, 189 of them empty</p></div>
  </div>
)

/* ---- Every line fails once ---- */
type Tick = 'wait' | 'torn' | 'good' | 'new'
/** A row of short cables, one for every line in the grid. */
const Ticks = ({ states, h = 34 }: { states: Tick[]; h?: number }) => {
  const w = 340 / 22, half = h / 2
  return (
    <svg className="ticks" viewBox={`0 0 ${w * states.length} ${h}`} style={{ width: `${(w * states.length) / 10}rem` }} aria-hidden>
      {states.map((s, i) => (
        <g key={i} transform={`translate(${w * (i + 0.5)} 0)`} strokeLinecap="round">
          {s === 'torn' ? <g transform={`translate(0 ${half})`}><path d={`M0 ${5 - half}V-6M0 6V${half - 5}`} stroke="#fff" strokeWidth="11.5" /><path d={`M0 ${5 - half}V-6M0 6V${half - 5}`} stroke={RED} strokeWidth="7" /><path d="M-3.5 -7L-2 -1 0 -4.5 2 -.5 3.5 -7ZM-3.5 7L-2 1.5 0 5 2 1 3.5 7Z" fill={RED} /></g>
            : <><path d={`M0 5V${h - 5}`} stroke="#fff" strokeWidth="11.5" /><path d={`M0 5V${h - 5}`} stroke={s === 'wait' ? 'var(--mist)' : s === 'new' ? 'var(--parrot)' : COBALT} strokeWidth="7" /></>}
        </g>))}
    </svg>
  )
}
function Stress({ view }: { view: View }) {
  const t = view.test
  if (!t) return null
  return (
    <div className="stress" data-done={!!t.done}>
      <Count view={view} />
      <Ticks states={Array.from({ length: t.total }, (_, i) => i >= t.n ? 'wait' : i === t.n - 1 && !t.done ? 'torn' : i < BASE_LINES.length ? 'good' : 'new')} />
      <p className="now">{t.done ? 'Every line has failed once.' : t.n ? `${t.n} of ${t.total}: ${t.name}` : 'Ready'}</p>
      <dl>
        <div><dt><Slab tone="red">{RISKY_BEFORE}</Slab> of {BASE_LINES.length}</dt><dd>lines could black out the country before</dd></div>
        <div><dt><Slab tone="green">{t.done ? RISKY_NOW : '?'}</Slab> of {t.total}</dt><dd>can do it now</dd></div>
      </dl>
    </div>
  )
}

/* ---- Two islands on two seesaws ---- */
const halves = (() => {
  const g = new Grid(); g.removeLine(DIRECT); g.removeLine(MAIN)
  return g.islands().map(p => ({ label: p.includes('karachi') ? 'South' : 'North', ...balance(p), bad: collapses(p) })).sort((a, b) => (a.label < b.label ? -1 : 1))
})()
const Balance = () => (
  <div className="balance">{halves.map(h => {
    const most = Math.max(h.supply, h.demand)
    return (
      <div key={h.label}>
        <h3>{h.label} <small>{h.supply > h.demand ? 'far too much power' : 'far too little power'}</small></h3>
        <svg className="scale" viewBox="0 0 120 64" aria-hidden><Scale make={h.supply} need={h.demand} /></svg>
        <p><span>Making</span><i style={{ width: `${most / 620}rem` }}><em className="make" style={{ width: `${(h.supply / most) * 100}%` }} /></i><b>{n(h.supply)} MW</b></p>
        <p><span>Needs</span><i style={{ width: `${most / 620}rem` }}><em className="need" style={{ width: `${(h.demand / most) * 100}%` }} /></i><b>{n(h.demand)} MW</b></p>
      </div>)
  })}
  </div>
)

const Critical = () => (
  <div className="critical">
    <p className="term">In our model:</p>
    <div>
      <svg viewBox="0 0 90 70" aria-hidden><Wire d="M10 12L46 40" /><Wire d="M46 40L82 8M46 40L36 68" c="var(--mist)" /><Node x={10} y={12} c={PATCH.quetta} /><Node x={46} y={40} c={PATCH.guddu} ring={RED} /></svg>
      <p><strong>Guddu</strong> is the only link to Quetta.</p>
    </div>
    <div>
      <svg viewBox="0 0 90 100" aria-hidden><Wire d="M46 54L9 84M46 54L83 85" /><Wire d="M46 56L50 6M46 56Q74 40 82 6" c="var(--mist)" /><Node x={9} y={84} c={PATCH.karachi} /><Node x={83} y={85} c={PATCH.thar} /><Node x={46} y={56} c={PATCH.hyderabad} ring={RED} /></svg>
      <p><strong>Hyderabad</strong> is the only link to Karachi and Thar, and both roads north start there.</p>
    </div>
    <p className="term">These are called articulation points.</p>
  </div>
)

const ADDED = [['sukkur', 'multan'], ['quetta', 'multan'], ['karachi', 'sukkur'], ['thar', 'multan']]
const NewLines = ({ view }: { view: View }) => (
  <ul className="newlines">{ADDED.map(([a, b]) => (
    <li key={a} data-on={view.lines[key(a, b)].s !== 'hidden'}>
      <b>{name(a)}</b> <span><Dot id={a} /><svg viewBox="0 0 90 20" preserveAspectRatio="none" aria-hidden><Wire d="M0 10H90" c="var(--parrot)" w={9} live /></svg><u>to</u><Dot id={b} /></span> <b>{name(b)}</b>
    </li>))}
  </ul>
)

/* ---- Small drawings that explain an idea ---- */
const c = PATCH
const TreeArt = () => <>
  <Wire d="M75 14L36 47M36 47L12 84M36 47L38 86M36 47L62 84" live />
  <Wire d="M75 14L88 23" c={DEAD} w={7} /><Torn x={90} y={25} turn={36} w={9} />
  <g transform="translate(8 7) rotate(9 112 50)"><Wire d="M112 50L106 44" c={DEAD} w={7} /><Wire d="M112 50L90 84M112 50L114 86M112 50L134 80" c={DEAD} /><Torn x={104} y={42} turn={222} w={9} />
    <Node x={112} y={50} c={DEAD} r={8.5} /><Node x={90} y={84} c={DEAD} r={7} /><Node x={114} y={86} c={DEAD} r={7} /><Node x={134} y={80} c={DEAD} r={7} /></g>
  <Node x={75} y={14} c={c.karachi} r={10} /><Node x={36} y={47} c={c.hyderabad} r={8.5} /><Node x={12} y={84} c={c.quetta} r={7} /><Node x={38} y={86} c={c.guddu} r={7} /><Node x={62} y={84} c={c.sukkur} r={7} />
</>
/** An arrow from one node to another, stopping short of both. */
const Points = ({ a, b, c = COBALT }: { a: number[]; b: number[]; c?: string }) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
  return <path transform={`translate(${a[0]} ${a[1]}) rotate(${t})`} d={`M6 -1.8H${d - 18}V-5.5L${d - 9} 0 ${d - 18} 5.5V1.8H6Z`} fill={c} stroke="#fff" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" />
}
const SET_A = 'M59.6 31A29.5 29.5 0 1 0 59.6 69', SET_B = 'M90.4 31A29.5 29.5 0 1 1 90.4 69', JOIN = 'M59.6 31C67 40 83 40 90.4 31M59.6 69C67 60 83 60 90.4 69'
const UnionArt = () => <>
  <path d={`${SET_A}C67 60 83 60 90.4 69A29.5 29.5 0 1 0 90.4 31C83 40 67 40 59.6 31Z`} fill="#fff" stroke="#fff" strokeWidth="13" strokeLinejoin="round" />
  <g fill="none" strokeWidth="6.5"><path d={SET_A} stroke={c.sukkur} /><path d={SET_B} stroke={c.hyderabad} /><path d={JOIN} stroke="var(--parrot)" strokeLinecap="round" /></g>
  <Points a={[21, 37]} b={[49, 50]} /><Points a={[21, 63]} b={[49, 50]} /><Points a={[129, 37]} b={[101, 50]} /><Points a={[129, 63]} b={[101, 50]} /><Points a={[49, 50]} b={[101, 50]} c="var(--parrot)" />
  {[37, 63].map(y => <Node key={y} x={21} y={y} c={c.sukkur} r={4.5} />)}{[37, 63].map(y => <Node key={y} x={129} y={y} c={c.hyderabad} r={4.5} />)}
  <Node x={49} y={50} c={c.sukkur} r={7.5} /><Node x={101} y={50} c={c.hyderabad} r={9} />
</>
const FILLED = new Set(['1-0', '0-1', '2-1', '1-2', '3-1', '1-3', '4-2', '2-4', '5-4', '4-5', '6-4', '4-6'])
const MatrixArt = () => <g transform="translate(40 20) scale(.8)">
  <rect x="-4" y="-4" width="102" height="102" rx="4" fill="var(--dead)" />
  {Array.from({ length: 49 }, (_, i) => { const x = i % 7, y = (i - x) / 7, on = FILLED.has(`${x}-${y}`), beam = y === 2 || x === 4; return <rect key={i} x={x * 13.5 + 0.5} y={y * 13.5 + 0.5} width="12" height="12" rx="2" fill={on ? COBALT : beam ? 'var(--mist)' : '#fff'} /> })}
  <rect x="52" y="25" width="17" height="17" rx="3" fill="var(--magenta)" stroke="#fff" strokeWidth="3.4" />
  <path d="M-25 33.5H-10M-16 26L-8.5 33.5 -16 41" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" /><path d="M-25 33.5H-10M-16 26L-8.5 33.5 -16 41" fill="none" stroke="var(--magenta)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  <path d="M60.5 -25V-10M53 -16L60.5 -8.5 68 -16" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" /><path d="M60.5 -25V-10M53 -16L60.5 -8.5 68 -16" fill="none" stroke="var(--magenta)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
</g>
const PASS = 'M16 18V80L49 50H97L130 82V40'
const TarjanArt = () => <>
  <Wire d="M16 18L49 50M97 50L132 18" c="var(--mist)" w={5} />
  <path d={PASS} fill="none" stroke="#fff" strokeWidth="13.5" strokeLinecap="round" strokeLinejoin="round" /><path d={PASS} fill="none" stroke="var(--pale)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
  <path className="pass" pathLength="1" d={PASS} fill="none" stroke="var(--violet)" strokeWidth="8" strokeLinejoin="round" /><path d="M119 45L130 30 141 45Z" fill="var(--violet)" stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" />
  <Node x={16} y={18} c={c.karachi} r={9} /><Node x={16} y={82} c={c.thar} /><Node x={130} y={84} c={c.sukkur} /><Node x={131} y={16} c={c.lahore} /><Node x={49} y={50} c={c.hyderabad} r={9} ring={RED} /><Node x={97} y={50} c={c.guddu} r={9} ring={RED} />
</>
const LEFT = '8,30 38,12 64,18 60,42 68,64 40,84 14,74 4,52', RIGHT = '80,14 116,6 144,24 146,54 132,78 98,84 82,66 74,42'
const IslandsArt = () => <>
  {[[LEFT, c.sukkur], [RIGHT, c.guddu]].map(([points, fill]) => <g key={points} strokeLinejoin="round">
    <polygon points={points} fill={COBALT} stroke={COBALT} strokeWidth="5" transform="translate(0 10)" /><polygon points={points} fill={COBALT} stroke={COBALT} strokeWidth="5" transform="translate(0 5)" /><polygon points={points} fill={fill} stroke="#fff" strokeWidth="4" /></g>)}
  <Scale make={5000} need={5000} x={35} y={58} k={0.52} /><Scale make={5000} need={5000} x={111} y={56} k={0.62} />
</>
const MINI: Record<string, number[]> = { quetta: [10, 14], multan: [52, 14], sukkur: [31, 86], guddu: [31, 48] }
const Mini = ({ x, risk }: { x: number; risk?: boolean }) => <g transform={`translate(${x} 0)`}>
  {[['quetta', 'multan'], ['quetta', 'guddu'], ['sukkur', 'guddu'], ['multan', 'guddu']].map(([a, b]) => { const hot = risk && a === 'multan'; return <Wire key={a + b} d={`M${MINI[a]}L${MINI[b]}`} c={hot ? RED : COBALT} w={hot ? 9 : 5} /> })}
  {!risk && ['quetta', 'multan', 'sukkur'].map(a => <Points key={a} a={MINI[a]} b={MINI.guddu} c="var(--magenta)" />)}
  {Object.entries(MINI).map(([id, [X, Y]]) => <Node key={id} x={X} y={Y} r={id === 'guddu' ? 8 : 7} c={c[id]} />)}
</g>
/** Neighbours send messages along real edges; the result is the line most at risk. */
const NeuralArt = () => <><Mini x={0} /><Points a={[58, 50]} b={[96, 50]} c="var(--magenta)" /><Mini x={90} risk /></>
type Row = [string, string, () => ReactNode]
const IMPROVE: Row[] = [['Tarjan’s algorithm', 'Finds every weak node in one pass, O(V + E), instead of removing them one by one.', TarjanArt], ['Planned islands', 'Split the grid on purpose, where each side can balance itself.', IslandsArt], ['Graph neural networks', 'Learn from past failures which line is at risk next.', NeuralArt]]
const ALTERNATIVES: Row[] = [['Tree', 'Cheaper, but one cut loses a whole branch.', TreeArt], ['Union-Find', 'Quick to check if two cities connect, but poor at removing lines.', UnionArt], ['Adjacency matrix', 'The same graph stored as a table. Instant lookup, mostly empty.', MatrixArt]]
const List = ({ rows }: { rows: Row[] }) => <dl className="list">{rows.map(([a, b, Art]) => <div key={a}><svg viewBox="0 0 150 100" aria-hidden><Art /></svg><div><dt>{a}</dt><dd>{b}</dd></div></div>)}</dl>
