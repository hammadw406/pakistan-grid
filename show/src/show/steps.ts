import { ALL_LINES, BACKUP_LINES, BASE_LINES, CITIES, CITY, Grid, key, lineKey } from '../engine/grid'
import { DIRECT, GUEST_LINE, MAIN, emptyView, playFailure, plainView, reachView, spanningTree, viewOf, type Ledger, type View } from './view'

export type Panel = 'loads' | 'count' | 'facts' | 'reach' | 'bfs' | 'ledger' | 'matrix' | 'balance' | 'improve' | 'alternatives' | 'critical' | 'newlines' | 'stress'
export type Cam = 'dot' | 'country' | 'hero' | 'corridor' | 'graph' | 'graphLeft' | 'countryLeft' | 'closing'
export interface Step {
  id: string; part: number; stage: 'slide' | 'crash' | 'map'
  title?: string; body?: string; big?: boolean
  /** seconds before the words arrive */
  wait?: number
  cam: Cam; flat: number; land: number
  panels: Panel[]; note?: string
  /** On the 3D map only these names are shown, larger. Without it, every name is shown. */
  names?: string[]
  /** seconds the video holds this step: the spoken words plus a breath */
  hold: number
  view: (t: number) => View
}

const day = new Grid(), dayView = viewOf(day)
const strong = viewOf(new Grid(ALL_LINES), { backup: true })

/* ---- Part 1 and 2: what happened ---- */
/** The country appears city by city, in the order BFS reaches it from Karachi. */
const order = day.bfs('karachi')
export const LONE_TOWER = 4.5
function birth(t: number): View {
  const v = emptyView()
  const n = t < LONE_TOWER ? 1 : Math.min(order.length, 2 + Math.floor((t - LONE_TOWER) / 0.42))
  const shown = new Set(order.slice(0, n))
  shown.forEach(c => (v.cities[c] = 'on'))
  for (const l of BASE_LINES) if (shown.has(l.a) && shown.has(l.b)) v.lines[lineKey(l)] = dayView.lines[lineKey(l)]
  return v
}
const ROADS = [DIRECT, MAIN, key('hyderabad', 'sukkur'), key('guddu', 'sukkur')]
const routes: View = { ...viewOf(day, { hot: ROADS }), dim: true }
const failure = playFailure({ line: MAIN, hot: ROADS, dim: true, start: 1.2, beat: 2.6, spread: 0.24 })
const slow = playFailure({ line: MAIN, start: 0, beat: 1e6, spread: 0.2 })

/* ---- Part 3: tree against graph ---- */
const tree = spanningTree()
/** This edge is safe in the full model too, so clicking it in free mode never contradicts the scene. */
export const DEMO_CUT = key('faisalabad', 'multan')

/* ---- Part 4: the living list ---- */
const LISTED = ['karachi', 'hyderabad', 'guddu', 'multan', 'lahore']
const LIST_BEAT = 2.8
const rows = (g: Grid): Ledger['rows'] => LISTED.map(id => ({ id, links: g.adj.get(id)!.map(c => ({ id: c })) }))
function listView(t: number): View {
  const i = Math.floor((t - 2) / LIST_BEAT), focus = i >= 0 ? LISTED[i] : undefined
  const v = plainView(day)
  if (focus) {
    v.dim = true; v.marks[focus] = 'current'
    for (const l of BASE_LINES) if (l.a === focus || l.b === focus) v.lines[lineKey(l)].hot = true
  }
  v.ledger = { rows: rows(day), focus }
  return v
}
function insertView(t: number): View {
  const v = plainView(day), r = rows(day)
  if (t > 1) { v.cities.gwadar = 'on'; r.unshift({ id: 'gwadar', links: [], fresh: true }) }
  if (t > 3) {
    v.lines[lineKey(GUEST_LINE)] = { s: 'on', flow: 400, hot: true, fresh: true }
    r[0].links.push({ id: 'karachi', s: 'new' }); r[1].links.push({ id: 'gwadar', s: 'new' })
  }
  v.ledger = { rows: r, focus: t > 3 ? 'karachi' : t > 1 ? 'gwadar' : undefined, cost: 'O(1)', why: 'the same time, however big the graph is' }
  return v
}
const FIRST_CUT = 2, SECOND_CUT = 11
function deleteView(t: number): View {
  const g = new Grid(), gone: [string, string][] = []
  if (t > FIRST_CUT) { g.removeLine(MAIN); gone.push(['guddu', 'multan']) }
  if (t > SECOND_CUT) { g.removeLine(DIRECT); gone.push(['hyderabad', 'lahore']) }
  const v = plainView(g), r = rows(day)
  for (const row of r) for (const link of row.links) if (gone.some(([a, b]) => (a === row.id && b === link.id) || (b === row.id && a === link.id))) Object.assign(link, { s: 'gone' })
  v.ledger = { rows: r, cost: 'O(degree)', why: 'search the list, then remove the name' }
  return v
}

export const BFS_BEAT = 3.6
const splitGrid = new Grid(); splitGrid.removeLine(MAIN); splitGrid.removeLine(DIRECT)
const splitView = viewOf(splitGrid)
const bfs = splitGrid.bfsSteps('karachi')
export const BFS_END = 1.2 + bfs.length * BFS_BEAT
/** The search runs on the broken grid, so it discovers the split by itself. */
function bfsView(t: number): View {
  const i = Math.min(bfs.length - 1, Math.floor((t - 1.2) / BFS_BEAT)), done = t > BFS_END
  const s = i < 0 ? { city: '', visited: ['karachi'], queue: ['karachi'] } : bfs[i]
  const seen = new Set(s.visited), v = plainView(splitGrid)
  for (const c of CITIES) v.cities[c.id] = seen.has(c.id) ? 'on' : 'off'
  for (const l of BASE_LINES) {
    const k = lineKey(l)
    if (v.lines[k].s === 'cut') continue
    v.lines[k] = { s: seen.has(l.a) && seen.has(l.b) ? 'on' : 'idle', flow: 900, hot: !done && (l.a === s.city || l.b === s.city) }
  }
  s.queue.forEach(c => (v.marks[c] = 'queued'))
  if (s.city && !done) v.marks[s.city] = 'current'
  v.bfs = { ...s, done }
  return v
}

/* ---- Part 5: why it fell ---- */
const critical = day.criticalPoints()
/** Lift one node out and grey everything that is no longer joined to the largest piece. */
function without(id: string): View {
  const g = new Grid(); g.removeCity(id)
  const main = new Set(g.islands().sort((a, b) => b.length - a.length)[0])
  const v = plainView(g)
  for (const c of CITIES) v.cities[c.id] = main.has(c.id) ? 'on' : 'off'
  for (const l of BASE_LINES) if (l.a !== id && l.b !== id && !main.has(l.a)) v.lines[lineKey(l)].s = 'idle'
  v.marks[id] = 'critical'
  return v
}
const lifted = Object.fromEntries(critical.map(c => [c, without(c)]))
const bothMarked: View = { ...plainView(day), marks: Object.fromEntries(critical.map(c => [c, 'critical'])) }
const criticalView = (t: number) => (t > 8 && t < 14 ? lifted.guddu : t > 16 && t < 23 ? lifted.hyderabad : bothMarked)

/* ---- Part 6: the fix ---- */
function addBackup(t: number): View {
  const n = Math.max(0, Math.min(BACKUP_LINES.length, Math.floor((t - 0.6) / 1.1)))
  const v = viewOf(new Grid([...BASE_LINES, ...BACKUP_LINES.slice(0, n)]), { backup: true })
  BACKUP_LINES.forEach((l, i) => { v.lines[lineKey(l)] = i < n ? { ...v.lines[lineKey(l)], hot: true } : { s: 'hidden', flow: 0 } })
  return { ...v, dim: true }
}
const fixed = playFailure({ line: MAIN, backup: true, start: 2.5, beat: 2, spread: 0.2 })

/** Every line of the stronger grid fails once, on its own, and is repaired before the next. */
export const STRESS_BEAT = 0.62, STRESS_START = 1.6
const powered = (lines: typeof ALL_LINES, k: string) => { const g = new Grid(lines); g.removeLine(k); g.cascade(); return g.adj.size }
export const RISKY_BEFORE = BASE_LINES.filter(l => powered(BASE_LINES, lineKey(l)) === 0).length
export const RISKY_NOW = ALL_LINES.filter(l => powered(ALL_LINES, lineKey(l)) < CITIES.length).length
const trials = ALL_LINES.map(l => playFailure({ line: lineKey(l), backup: true, start: 0, beat: 0, spread: 0 }).view(1))
function stressView(t: number): View {
  const i = Math.floor((t - STRESS_START) / STRESS_BEAT)
  if (i < 0) return { ...strong, test: { n: 0, total: trials.length, name: '' } }
  if (i >= trials.length) return { ...strong, test: { n: trials.length, total: trials.length, name: '', done: true } }
  const l = ALL_LINES[i]
  return { ...trials[i], test: { n: i + 1, total: trials.length, name: `${CITY[l.a].name} to ${CITY[l.b].name}` } }
}

const MODEL = 'Simplified teaching model. National totals come from NEPRA’s inquiry report; the split between cities and most line limits are illustrative.'
const HONEST = 'Simplified teaching model. The order of failures is from NEPRA’s inquiry report; the real direct line stopped for a more technical reason.'
const SPINE = ['karachi', 'hyderabad', 'sukkur', 'guddu', 'multan', 'lahore']
const FAMOUS = ['karachi', 'hyderabad', 'quetta', 'multan', 'lahore', 'islamabad', 'peshawar']
const map = { stage: 'map' as const, flat: 0, land: 1, panels: [] as Panel[] }
const graph = { stage: 'map' as const, flat: 1, land: 1, cam: 'graph' as Cam, panels: [] as Panel[] }
const list = { ...graph, cam: 'graphLeft' as Cam, panels: ['ledger'] as Panel[] }

export const STEPS: Step[] = [
  // 1. The opening
  { id: 'slide', part: 1, stage: 'slide', cam: 'dot', flat: 0, land: 0, panels: [], hold: 10, view: emptyView },
  { id: 'crash', part: 1, stage: 'crash', cam: 'dot', flat: 0, land: 0, panels: [], hold: 6, view: emptyView },
  { ...map, id: 'birth', part: 1, cam: 'hero', names: FAMOUS, hold: 16, view: birth },
  { ...map, id: 'title', part: 1, cam: 'hero', names: FAMOUS, big: true, title: 'The morning Pakistan switched off', body: 'On 23 January 2023, nearly 220 million people lost electricity.', hold: 15, view: () => dayView },
  // 2. The problem
  { ...map, id: 'routes', part: 2, cam: 'corridor', names: SPINE, title: 'Two roads carried power north', body: 'The south had extra power. The north needed it.', panels: ['loads'], note: MODEL, hold: 24, view: () => routes },
  { ...map, id: 'overload', part: 2, cam: 'corridor', names: SPINE, title: 'First, the Guddu road broke', body: 'In our model, all its power rushed to the direct line.', panels: ['loads'], note: HONEST, hold: 20, view: t => (t < 1 ? routes : failure.view(1.3)) },
  { ...map, id: 'collapse', part: 2, cam: 'country', names: FAMOUS, title: 'And it could not hold', panels: ['count'], note: HONEST, hold: 14, view: t => (t < 1 ? failure.view(1.3) : failure.view(t + 1.6)) },
  { ...map, id: 'facts', part: 2, cam: 'country', names: FAMOUS, title: 'One failure became everyone’s failure', panels: ['facts'], hold: 26, view: () => failure.view(999) },
  // 3. Why a graph
  { ...graph, id: 'reveal', part: 3, title: 'Look again. It is a graph.', body: 'Cities are nodes and lines are edges: 15 nodes, 18 edges, one non-linear data structure.', hold: 25, view: () => plainView(day) },
  { ...graph, id: 'tree', part: 3, title: 'What if it were only a tree?', body: 'A tree is a graph with no cycles: one path to every city.', panels: ['reach'], hold: 16, view: t => reachView(tree, null, t, 0) },
  { ...graph, id: 'treecut', part: 3, title: 'Cut one edge of the tree', body: 'Faisalabad to Multan. Seven cities are lost.', panels: ['reach'], hold: 12, view: t => reachView(tree, DEMO_CUT, t, 1) },
  { ...graph, id: 'graphcut', part: 3, title: 'Cut the same edge of the graph', body: 'Another path is still there.', panels: ['reach'], hold: 26, view: t => reachView(BASE_LINES, DEMO_CUT, t, 1.4) },
  // 4. The operations
  { ...list, id: 'adjacency', part: 4, title: 'How the computer stores it', body: 'Each city keeps a list of its neighbours.', panels: ['ledger', 'matrix'], hold: 26, view: listView },
  { ...list, id: 'insert', part: 4, title: 'Insert', body: 'Add Gwadar, then the edge that joins it.', hold: 17, view: insertView },
  { ...list, id: 'delete', part: 4, title: 'Delete', body: 'Both cities remove each other from their lists.', hold: 25, view: deleteView },
  { ...graph, cam: 'graphLeft', id: 'bfs', part: 4, title: 'Traverse with BFS', body: 'Start at Karachi. Who can we still reach?', panels: ['bfs'], hold: 41, view: bfsView },
  // 5. Why it fell
  { ...graph, id: 'split', part: 5, title: 'Two islands', body: 'One has too much power, the other too little.', panels: ['balance'], note: MODEL, hold: 24, view: () => splitView },
  { ...graph, id: 'fall', part: 5, title: 'Neither side can survive', body: 'Supply and demand must stay close.', panels: ['count'], note: MODEL, hold: 17, view: t => (t < 1.5 ? splitView : slow.view(2e6 + (t - 1.5))) },
  { ...graph, id: 'critical', part: 5, title: 'Which nodes hold it together?', body: 'Remove either of these two and the graph splits apart.', panels: ['critical'], note: MODEL, hold: 28, view: criticalView },
  { ...graph, cam: 'graphLeft', id: 'alternatives', part: 5, title: 'What could be used instead?', panels: ['alternatives'], hold: 30, view: () => plainView(day) },
  // 6. The fix
  { ...map, id: 'backup', part: 6, cam: 'country', names: ['karachi', 'thar', 'sukkur', 'quetta', 'multan'], title: 'Keep the graph. Add four edges.', panels: ['newlines'], note: MODEL, hold: 28, view: addBackup },
  { ...map, id: 'fixed', part: 6, cam: 'countryLeft', names: ['karachi', 'thar', 'sukkur', 'quetta', 'multan', 'guddu'], title: 'Same failure.\nThe lights stay on.', panels: ['loads', 'count'], note: MODEL, hold: 20, view: fixed.view },
  { ...map, id: 'stress', part: 6, cam: 'countryLeft', names: FAMOUS, title: 'Now break every line, one at a time', panels: ['stress'], note: MODEL, hold: 23, view: stressView },
  { ...graph, cam: 'graphLeft', id: 'improve', part: 6, title: 'What could still be better', panels: ['improve'], hold: 36, view: () => plainView(new Grid(ALL_LINES), true) },
  { ...map, id: 'close', part: 6, cam: 'closing', names: [], wait: 1.4, big: true, title: 'A country is only as strong as its connections.', hold: 16, view: () => strong },
  // stays on screen during questions
  { ...map, id: 'team', part: 6, cam: 'closing', names: [], land: 0, title: 'Any questions?', hold: 12, view: emptyView },
]

export const PARTS = ['The opening', 'The problem', 'Why a graph', 'The operations', 'Why it fell', 'The fix']
export const firstOfPart = (p: number) => STEPS.findIndex(s => s.part === p)
