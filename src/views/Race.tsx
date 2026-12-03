import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SORTS, runSort, type SortFrame, type SortId } from '../algos/sorting'
import { HOT, rampCss } from '../ui/colors'
import { stepsPerSecond } from '../useRunner'

interface Lane {
  id: SortId
  gen: Generator<SortFrame, void, unknown> | null
  frame: SortFrame | null
  steps: number
  done: boolean
  rank: number
}

const DEFAULT: SortId[] = ['quick', 'merge', 'heap', 'insertion']

function drawLane(canvas: HTMLCanvasElement, data: number[], f: SortFrame | null) {
  const dpr = Math.min(window.devicePixelRatio, 2)
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr) }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const arr = f?.arr ?? data
  const n = arr.length
  const max = Math.max(...data)
  const bw = w / n
  for (let i = 0; i < n; i++) {
    const bh = (arr[i] / max) * (h - 6)
    let c = rampCss(arr[i] / max)
    let glow = 0
    if (f?.compare && (f.compare[0] === i || f.compare[1] === i)) { c = '#ffffff'; glow = 14 }
    if (f?.swap && (f.swap[0] === i || f.swap[1] === i)) { c = `#${HOT.swap.getHexString()}`; glow = 14 }
    ctx.shadowColor = c
    ctx.shadowBlur = glow
    ctx.fillStyle = c
    ctx.fillRect(i * bw + 0.5, h - bh, Math.max(1, bw - 1), bh)
  }
  ctx.shadowBlur = 0
}

export function Race({ data, speed, playing, onPlaying, resetKey }: { data: number[]; speed: number; playing: boolean; onPlaying: (p: boolean) => void; resetKey: number }) {
  const [ids, setIds] = useState<SortId[]>(DEFAULT)
  const lanes = useRef<Lane[]>([])
  const canvases = useRef<(HTMLCanvasElement | null)[]>([])
  const [, force] = useState(0)

  const reset = useCallback(() => {
    lanes.current = ids.map((id) => ({ id, gen: null, frame: null, steps: 0, done: false, rank: 0 }))
    onPlaying(false)
    force((x) => x + 1)
  }, [ids, onPlaying])

  useEffect(reset, [ids, data, resetKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const redraw = useCallback(() => {
    lanes.current.forEach((l, i) => { const c = canvases.current[i]; if (c) drawLane(c, data, l.frame) })
  }, [data])

  useEffect(redraw)

  useEffect(() => {
    if (!playing) return
    let raf = 0, last = performance.now(), acc = 0, finished = lanes.current.filter((l) => l.done).length
    const loop = (now: number) => {
      acc += Math.min(0.1, (now - last) / 1000) * stepsPerSecond(speed)
      last = now
      const n = Math.floor(acc)
      acc -= n
      for (const l of lanes.current) {
        if (l.done) continue
        if (!l.gen) l.gen = runSort(l.id, data)
        for (let k = 0; k < n; k++) {
          const r = l.gen.next()
          if (r.done) { l.done = true; l.rank = ++finished; break }
          l.frame = r.value
          l.steps++
        }
      }
      redraw()
      force((x) => x + 1)
      if (lanes.current.every((l) => l.done)) { onPlaying(false); return }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, data, redraw, onPlaying])

  const leader = Math.max(1, ...lanes.current.map((l) => l.steps))

  return (
    <div className="race">
      {lanes.current.map((l, i) => (
        <section key={i} className={`lane glass${l.rank === 1 ? ' winner' : ''}`}>
          <header>
            <select
              value={l.id}
              onChange={(e) => setIds(ids.map((x, j) => (j === i ? (e.target.value as SortId) : x)))}
              aria-label={`Algorithm for lane ${i + 1}`}
            >
              {(Object.keys(SORTS) as SortId[]).map((k) => <option key={k} value={k}>{SORTS[k].name}</option>)}
            </select>
            <AnimatePresence>
              {l.rank > 0 && (
                <motion.span className={`rank r${l.rank}`} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
                  {l.rank === 1 ? 'Winner' : `#${l.rank}`}
                </motion.span>
              )}
            </AnimatePresence>
          </header>
          <canvas ref={(el) => { canvases.current[i] = el }} />
          <footer>
            <span><strong>{l.frame?.comparisons ?? 0}</strong> comparisons</span>
            <span><strong>{l.steps}</strong> steps</span>
            <span className="lane-bar"><i style={{ transform: `scaleX(${l.steps / leader})` }} /></span>
          </footer>
        </section>
      ))}
    </div>
  )
}
