import '@fontsource-variable/libre-franklin'
import './home.css'
import report from './report.json'

const $ = <T extends HTMLElement = HTMLElement>(q: string, from: ParentNode = document) => from.querySelector<T>(q)!
const all = <T extends HTMLElement = HTMLElement>(q: string, from: ParentNode = document) => [...from.querySelectorAll<T>(q)]
const PARTS = ['Opening', 'Problem', 'Why a graph', 'Operations', 'Why it fell', 'The fix']
$('.parts').innerHTML = PARTS.map((n, i) => `<li><button data-part="${i + 1}">${n}</button></li>`).join('')

/* ---- The 3D presentation ---- */
const player = $('.player'), screen_ = $('.screen'), controls = $('.controls')
let frame: HTMLIFrameElement | null = null, big = false
const send = (what: string, value?: unknown) => frame?.contentWindow?.postMessage({ do: what, value }, location.origin)
$('.start').addEventListener('click', () => {
  frame = document.createElement('iframe')
  frame.src = './show/index.html' + (screen_.offsetWidth < 1000 ? '?dpr=1' : ''); frame.title = 'The 3D presentation'; frame.allow = 'fullscreen'
  screen_.append(frame); new ResizeObserver(fit).observe(screen_); $('.start').hidden = true; $('.wait').hidden = false
})
/** The scenes are drawn for a large screen. In a small space they are drawn large and then shrunk, so nothing wraps or overlaps. */
function fit() {
  const w = screen_.offsetWidth, k = w < 1000 ? w / 1280 : 1
  Object.assign(frame!.style, k < 1 ? { width: '1280px', height: '720px', transformOrigin: '0 0', transform: `scale(${k})` } : { width: '', height: '', transform: '' })
}
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || e.data?.from !== 'grid') return
  const m = e.data
  if (m.kind === 'fullscreen') return void toggleBig()
  if (m.kind === 'escape') return void (big && toggleBig())
  if (controls.hidden) { controls.hidden = false; $('.wait').hidden = true; frame.focus({ preventScroll: true }); if (player.getBoundingClientRect().bottom > innerHeight) player.scrollIntoView({ block: 'end' }) }
  player.classList.toggle('free', m.free)
  $<HTMLButtonElement>('[data-do=back]').disabled = !m.free && m.index === 0
  $<HTMLButtonElement>('[data-do=next]').disabled = !m.free && m.index === m.total - 1
  $('[data-do=next]').textContent = m.free ? 'Return to story' : 'Next'
  $('[data-do=back]').hidden = m.free
  $('[data-do=replay]').textContent = m.free ? 'Restore the grid' : 'Replay scene'
  $('[data-do=free]').hidden = m.free
  const b = $('[data-do=backup]'); b.hidden = !m.free; b.textContent = m.backup ? 'Remove backup lines' : 'Add backup lines'
  all('[data-part]').forEach(x => +x.dataset.part! === m.part ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'))
  const small = matchMedia('(max-width: 820px)').matches
  $('#tip').hidden = !m.free && !small
  $('#tip').textContent = m.free ? 'Click or tap any city or line to make it fail.' : 'Use Full screen to see it larger.'
})
controls.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return
  if (b.dataset.part) send('jump', b.dataset.part)
  else if (b.dataset.do === 'fullscreen') toggleBig()
  else send(b.dataset.do!)
  if (matchMedia('(pointer: fine)').matches) frame?.focus({ preventScroll: true })   // the arrow keys keep working
})
player.addEventListener('keydown', e => {
  if (!frame || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return
  e.preventDefault(); send(e.key === 'ArrowRight' ? 'next' : 'back')
})
/** Real full screen where the browser allows it. iPhones do not, so there the player simply covers the page. */
async function toggleBig() {
  if (big) { if (document.fullscreenElement) await document.exitFullscreen(); return setBig(false) }
  setBig(true)
  try { await document.documentElement.requestFullscreen(); await (screen.orientation as any).lock?.('landscape') } catch { /* covered page is enough */ }
}
function setBig(v: boolean) {
  big = v; player.classList.toggle('big', v); document.documentElement.classList.toggle('covered', v)
  $('[data-do=fullscreen]').textContent = v ? 'Leave full screen' : 'Full screen'
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && big) setBig(false) })
addEventListener('keydown', e => { if (e.key === 'Escape' && big) toggleBig() })
new IntersectionObserver(([x]) => send('pause', !x.isIntersecting && !big)).observe(player)

/* ---- The slides ---- */
const TOTAL = 20, name = (n: number) => `./slides/${String(n).padStart(2, '0')}.webp`
const TITLES = ['The morning Pakistan switched off', 'Our team', 'Two roads carried power north', 'First, the Guddu road broke', 'One failure became everyone’s failure', 'Look again: it is a graph', 'Cut one edge of a tree', 'Cut the same edge of a graph', 'How the computer stores it', 'Insert and delete', 'BFS finds the split', 'Two islands', 'Neither side can survive', 'Which nodes hold it together?', 'What could be used instead?', 'Same failure, but the lights stay on', 'Break every line, one at a time', 'What could still be better', 'A country is only as strong as its connections', 'Sources']
let at = 1
function turn(n: number) {
  at = Math.max(1, Math.min(TOTAL, n))
  const img = $<HTMLImageElement>('#slide'); img.src = name(at); img.alt = `Slide ${at}: ${TITLES[at - 1]}`
  $('#at').textContent = `${at} of ${TOTAL}`
  $('#prev').setAttribute('aria-disabled', String(at === 1)); $('#following').setAttribute('aria-disabled', String(at === TOTAL))
  if (at < TOTAL) new Image().src = name(at + 1)
}
$('#prev').addEventListener('click', () => turn(at - 1)); $('#following').addEventListener('click', () => turn(at + 1))
turn(1)

/* ---- The report, page by page. The entries of its contents page can be clicked. ---- */
const paper = $('.paper')
paper.innerHTML = Array.from({ length: report.pages }, (_, i) => `<div class="sheet"><img src="./report/page-${String(i + 1).padStart(2, '0')}.webp" alt="Report page ${i + 1} of ${report.pages}" width="1240" height="1754" loading="lazy">${i === 1 ? report.contents.map((c, k) => `<a href="./report/Pakistan-Grid-Report.pdf#page=${c.page}" data-entry="${k}" style="left:${c.x - .8}%;right:${12.1 - .8}%;top:${c.y}%;height:${c.h}%" aria-label="${c.title}, page ${c.page - 2}"></a>`).join('') : ''}</div>`).join('')
const sheets = all('.sheet', paper)
/** Scrolls inside the box only, so the rest of the website stays where it is. */
function openAt(page: number, percent = 0) {
  const s = sheets[page - 1], y = s.getBoundingClientRect().top - paper.getBoundingClientRect().top - paper.clientTop + paper.scrollTop
  paper.scrollTo({ top: Math.max(0, y + s.offsetHeight * percent / 100 - 14), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
paper.addEventListener('click', e => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-entry]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault(); const c = report.contents[+a.dataset.entry!]; openAt(c.page, c.to)
})
$('#contents').addEventListener('click', () => openAt(2))
