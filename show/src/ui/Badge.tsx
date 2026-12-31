/** Six hexagon badges, one per speaker. The icon says what that part does. */
const HEX = 'M0 -10.4L9 -5.2V5.2L0 10.4L-9 5.2V-5.2Z'
const ICONS = [
  /* the opening: a power switch */ <path key="i" d="M-3.4 -3.1A4.8 4.8 0 1 0 3.4 -3.1M0 -5.9V-.4" />,
  /* the problem: a surge */ <path key="i" d="M1.9 -6.3L-4.1 1H-.3L-1.9 6.3 4.1 -1H.3Z" fill="#fff" strokeWidth=".6" />,
  /* why a graph: joined nodes */ <g key="i"><path d="M-4.4 3.4L0 -4.2 4.4 3.4Z" /><circle cx="-4.4" cy="3.4" r="1.5" fill="#fff" /><circle cy="-4.2" r="1.5" fill="#fff" /><circle cx="4.4" cy="3.4" r="1.5" fill="#fff" /></g>,
  /* the operations: a list */ <g key="i">{[-3.8, 0, 3.8].map(y => <g key={y}><circle cx="-4.5" cy={y} r=".9" fill="#fff" /><path d={`M-1.4 ${y}H5`} /></g>)}</g>,
  /* why it fell: a broken line */ <path key="i" d="M-6.2 0H-2.6L-1.4 -2.2M6.2 0H2.6L1.4 2.2M1.6 -5.4L.7 -3M-1.6 5.4L-.7 3" />,
  /* the fix: a shield */ <path key="i" d="M0 -6.2L5 -4.3V-.3C5 3 2.8 5.1 0 6.3C-2.8 5.1 -5 3 -5 -.3V-4.3ZM-2.3 0L-.5 1.9L2.5 -1.7" />,
]
export function Badge({ i, level = 1, now = false }: { i: number; level?: number; now?: boolean }) {
  return (
    <svg viewBox="-12.5 -12.5 25 26.5" className={`badge b${i}`} data-now={now}>
      <path d={HEX} transform="translate(.9 1.3)" fill="var(--side)" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" paintOrder="stroke" />
      <path d={HEX} fill="#fff" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" /><path d={HEX} className="empty" />
      <clipPath id={`charge${i}${level === 1 ? 'f' : ''}`}><rect x="-12" y={10.4 - 20.8 * level} width="24" height="24" /></clipPath>
      <path d={HEX} fill="currentColor" clipPath={`url(#charge${i}${level === 1 ? 'f' : ''})`} />
      <g fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{ICONS[i]}</g>
    </svg>
  )
}
