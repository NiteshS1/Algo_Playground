import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SORTS, makeData, runSort, type DataShape, type SortFrame, type SortId } from '../algos/sorting'
import { BarsScene } from '../scene/BarsScene'
import { useRunner } from '../useRunner'
import { Transport } from '../ui/Transport'
import { CodePanel } from '../ui/CodePanel'
import { blip, fanfare } from '../ui/sound'
import { Race } from './Race'
import { useKeys } from './useKeys'

type Mode = 'single' | 'race'

const SHAPES: { id: DataShape; label: string }[] = [
  { id: 'random', label: 'Random' },
  { id: 'nearly', label: 'Nearly sorted' },
  { id: 'reversed', label: 'Reversed' },
  { id: 'few', label: 'Few unique' },
]

// Rough operation count for a full run, used for the progress bar.
function estimate(id: SortId, n: number) {
  const nlogn = n * Math.log2(Math.max(2, n))
  switch (id) {
    case 'merge': return nlogn * 2
    case 'quick': return nlogn * 1.6
    case 'heap': return nlogn * 2.6
    case 'shell': return Math.pow(n, 1.3) * 2
    case 'radix': return n * 6
    case 'insertion': return (n * n) / 2
    default: return (n * n) * 0.75
  }
}

export function SortView({ sound }: { sound: boolean }) {
  const [mode, setMode] = useState<Mode>('single')
  const [algo, setAlgo] = useState<SortId>('quick')
  const [size, setSize] = useState(64)
  const [shape, setShape] = useState<DataShape>('random')
  const [data, setData] = useState(() => makeData(64, 'random'))
  const [speed, setSpeed] = useState(52)
  const [racePlaying, setRacePlaying] = useState(false)
  const [raceKey, setRaceKey] = useState(0)

  const factory = useCallback(() => runSort(algo, data), [algo, data])
  const r = useRunner<SortFrame>(factory, speed, () => sound && fanfare(data.slice().sort((a, b) => a - b)))

  useEffect(() => r.reset(), [algo, data]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sonify the latest comparison or move.
  useEffect(() => {
    const f = r.frame.current
    if (!sound || !f || !r.playing) return
    const max = data.length
    const i = f.swap?.[0] ?? f.compare?.[1]
    if (i != null) blip(f.arr[i] / max, f.swap ? 'swap' : 'compare')
  }, [r.tick]) // eslint-disable-line react-hooks/exhaustive-deps

  const regenerate = (n = size, s = shape) => setData(makeData(n, s))

  const isRace = mode === 'race'
  const playing = isRace ? racePlaying : r.playing

  useKeys({
    Space: () => (isRace ? setRacePlaying((p) => !p) : r.toggle()),
    ArrowRight: () => !isRace && r.step(),
    e: () => !isRace && r.finish(),
    r: () => (isRace ? setRaceKey((k) => k + 1) : r.reset()),
    n: () => regenerate(),
  })

  const info = SORTS[algo]
  const f = r.frame.current
  const progress = useMemo(() => (r.done ? 1 : r.steps / estimate(algo, data.length)), [r.done, r.steps, algo, data.length])

  return (
    <div className="view">
      <aside className="side glass">
        <div className="seg" role="radiogroup" aria-label="Mode">
          {(['single', 'race'] as Mode[]).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => { setMode(m); r.pause(); setRacePlaying(false) }}>
              {m === 'single' ? 'One algorithm' : 'Race four'}
            </button>
          ))}
        </div>

        {!isRace && (
          <>
            <label className="field">
              <span>Algorithm</span>
              <select value={algo} onChange={(e) => setAlgo(e.target.value as SortId)}>
                {(Object.keys(SORTS) as SortId[]).map((k) => <option key={k} value={k}>{SORTS[k].name}</option>)}
              </select>
            </label>
            <p className="about">{info.about}</p>
            <dl className="specs">
              <div><dt>Time</dt><dd>{info.time}</dd></div>
              <div><dt>Memory</dt><dd>{info.space}</dd></div>
              <div><dt>Stable</dt><dd>{info.stable ? 'Yes' : 'No'}</dd></div>
            </dl>
          </>
        )}
        {isRace && <p className="about">Four algorithms sort the same data at the same speed. Pick any algorithm for each lane, then press Run.</p>}

        <label className="field">
          <span className="field-row">Items <output>{size}</output></span>
          <input type="range" min={8} max={200} value={size} onChange={(e) => { setSize(+e.target.value); regenerate(+e.target.value) }} />
        </label>

        <div className="field">
          <span>Starting order</span>
          <div className="chips">
            {SHAPES.map((s) => (
              <button key={s.id} className="chip" aria-pressed={shape === s.id} onClick={() => { setShape(s.id); regenerate(size, s.id) }}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <button className="btn ghost" onClick={() => regenerate()}>Shuffle new data <kbd>N</kbd></button>
      </aside>

      <section className="center">
        <div className="canvas-wrap glass">
          {isRace ? (
            <Race data={data} speed={speed} playing={racePlaying} onPlaying={setRacePlaying} resetKey={raceKey} />
          ) : (
            <BarsScene data={data} frame={r.frame} tick={r.tick} />
          )}
          {!isRace && (
            <div className="legend">
              <span><i style={{ background: '#fff' }} />Comparing</span>
              <span><i style={{ background: '#5ef3ff' }} />Moving</span>
              <span><i style={{ background: '#9dff8a' }} />Pivot or key</span>
              <span className="hint">Drag to orbit · scroll to zoom</span>
            </div>
          )}
        </div>
        <Transport
          playing={playing}
          done={!isRace && r.done}
          speed={speed}
          onSpeed={setSpeed}
          onToggle={() => (isRace ? setRacePlaying((p) => !p) : r.toggle())}
          onStep={() => (isRace ? undefined : r.step())}
          onFinish={() => (isRace ? undefined : r.finish())}
          onReset={() => (isRace ? setRaceKey((k) => k + 1) : r.reset())}
          resetLabel="Restart"
          progress={isRace ? undefined : progress}
          status={isRace ? (racePlaying ? 'Racing' : 'Ready to race') : r.done ? 'Sorted' : r.playing ? 'Sorting' : f ? 'Paused' : 'Ready'}
        />
      </section>

      <aside className="side glass right">
        <AnimatePresence mode="wait">
          {!isRace ? (
            <motion.div key="single" className="right-inner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2>What it's doing</h2>
              <CodePanel lines={info.code} active={f?.line ?? -1} />
              <div className="stats">
                <div><strong>{(f?.comparisons ?? 0).toLocaleString()}</strong><span>comparisons</span></div>
                <div><strong>{(f?.writes ?? 0).toLocaleString()}</strong><span>writes</span></div>
                <div><strong>{r.steps.toLocaleString()}</strong><span>steps shown</span></div>
                <div><strong>{f ? f.sorted.size : 0}<small>/{data.length}</small></strong><span>in final place</span></div>
              </div>
            </motion.div>
          ) : (
            <motion.div key="race" className="right-inner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2>How to read a race</h2>
              <p className="about">Every lane gets the same number of steps per second. A step is one comparison or one move, so the first to finish did the least work on this data.</p>
              <p className="about">Try <b>Nearly sorted</b>: insertion sort suddenly beats quicksort. Then try <b>Reversed</b>.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </div>
  )
}
