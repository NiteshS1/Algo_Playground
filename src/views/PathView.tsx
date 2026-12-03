import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  EMPTY, PATHS, WALL, WEIGHT, WEIGHT_COST,
  compareAll, makeGrid, maze, rings, runPath, scatter, trap,
  type Grid, type PathFrame, type PathId, type PathResult,
} from '../algos/pathfinding'
import { GridScene, type View } from '../scene/GridScene'
import { useRunner } from '../useRunner'
import { Transport } from '../ui/Transport'
import { blip } from '../ui/sound'
import { useKeys } from './useKeys'

type Brush = 'wall' | 'weight' | 'erase'

const dims = () => (window.innerWidth < 820 ? { cols: 19, rows: 23 } : { cols: 41, rows: 23 })

const PRESETS: { label: string; fn: (g: Grid) => void }[] = [
  { label: 'Maze', fn: maze },
  { label: 'Scattered walls', fn: (g) => scatter(g, WALL, 0.28) },
  { label: 'Rough terrain', fn: (g) => { scatter(g, WEIGHT, 0.32); scatter(g, WALL, 0.1) } },
  { label: 'Rings', fn: rings },
  { label: 'The trap', fn: trap },
  { label: 'Empty', fn: () => {} },
]

export function PathView({ sound }: { sound: boolean }) {
  const [algo, setAlgo] = useState<PathId>('astar')
  const [brush, setBrush] = useState<Brush>('wall')
  const [speed, setSpeed] = useState(62)
  const [view, setView] = useState<View>('tilted')
  const [version, setVersion] = useState(0)
  const grid = useRef<Grid>(null as unknown as Grid)
  if (!grid.current) {
    const { cols, rows } = dims()
    grid.current = makeGrid(cols, rows)
    maze(grid.current)
  }
  const drag = useRef<null | 'paint' | 'start' | 'end'>(null)
  const bump = () => setVersion((v) => v + 1)

  const factory = useCallback(() => runPath(algo, grid.current), [algo])
  const r = useRunner<PathFrame>(factory, speed, () => sound && blip(1, 'done'))

  useEffect(() => r.reset(), [algo, version]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const f = r.frame.current
    if (!sound || !f || !r.playing || f.current < 0) return
    const g = grid.current
    const dx = Math.abs((f.current % g.cols) - (g.end % g.cols)) + Math.abs(((f.current / g.cols) | 0) - ((g.end / g.cols) | 0))
    blip(1 - dx / (g.cols + g.rows))
  }, [r.tick]) // eslint-disable-line react-hooks/exhaustive-deps

  // Compare every algorithm whenever the grid changes.
  const results = useMemo<PathResult[]>(() => compareAll(grid.current), [version])

  useEffect(() => {
    const up = () => (drag.current = null)
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [])

  const paint = (i: number) => {
    const g = grid.current
    if (i < 0) return
    if (drag.current === 'start' || drag.current === 'end') {
      if (g.cells[i] === WALL || i === (drag.current === 'start' ? g.end : g.start)) return
      if (drag.current === 'start' && g.start !== i) { g.start = i; bump() }
      if (drag.current === 'end' && g.end !== i) { g.end = i; bump() }
      return
    }
    if (i === g.start || i === g.end) return
    const v = brush === 'wall' ? WALL : brush === 'weight' ? WEIGHT : EMPTY
    if (g.cells[i] !== v) { g.cells[i] = v; bump() }
  }

  const reshape = (fn: (g: Grid) => void) => {
    const { cols, rows } = dims()
    const g = makeGrid(cols, rows)
    fn(g)
    grid.current = g
    bump()
  }

  useKeys({
    Space: r.toggle,
    ArrowRight: r.step,
    e: r.finish,
    r: r.reset,
    m: () => reshape(maze),
    v: () => setView((v) => (v === 'top' ? 'tilted' : 'top')),
    '1': () => setBrush('wall'),
    '2': () => setBrush('weight'),
    '3': () => setBrush('erase'),
  })

  const info = PATHS[algo]
  const f = r.frame.current
  const best = results.filter((x) => x.found)
  const minExplored = Math.min(...best.map((x) => x.explored))
  const minCost = Math.min(...best.map((x) => x.cost))
  const maxExplored = Math.max(1, ...results.map((x) => x.explored))
  const open = grid.current.cells.reduce((s, c) => s + (c !== WALL ? 1 : 0), 0)

  return (
    <div className="view">
      <aside className="side glass">
        <label className="field">
          <span>Algorithm</span>
          <select value={algo} onChange={(e) => setAlgo(e.target.value as PathId)}>
            {(Object.keys(PATHS) as PathId[]).map((k) => <option key={k} value={k}>{PATHS[k].name}</option>)}
          </select>
        </label>
        <p className="about">{info.about}</p>
        <dl className="specs two">
          <div><dt>Finds</dt><dd>{info.guarantees}</dd></div>
          <div><dt>Uses weights</dt><dd>{info.weighted ? 'Yes' : 'No'}</dd></div>
        </dl>

        <div className="field">
          <span>Draw on the grid</span>
          <div className="brushes" role="radiogroup" aria-label="Brush">
            {(['wall', 'weight', 'erase'] as Brush[]).map((b, i) => (
              <button key={b} role="radio" aria-checked={brush === b} className={`brush b-${b}`} onClick={() => setBrush(b)}>
                <i aria-hidden />
                {b === 'wall' ? 'Wall' : b === 'weight' ? `Mud ×${WEIGHT_COST}` : 'Erase'}
                <kbd>{i + 1}</kbd>
              </button>
            ))}
          </div>
          <p className="hint">Drag the glowing markers to move the start and goal. Right-drag to rotate.</p>
        </div>

        <div className="field">
          <span>Start from a layout</span>
          <div className="chips">
            {PRESETS.map((p) => <button key={p.label} className="chip" onClick={() => reshape(p.fn)}>{p.label}</button>)}
          </div>
        </div>
      </aside>

      <section className="center">
        <div className="canvas-wrap glass">
          <GridScene
            grid={grid.current}
            version={version}
            frame={r.frame}
            tick={r.tick}
            view={view}
            onPaintStart={(i) => {
              const g = grid.current
              drag.current = i === g.start ? 'start' : i === g.end ? 'end' : 'paint'
              if (r.frame.current) r.reset()
              paint(i)
            }}
            onPaintMove={(i) => drag.current && paint(i)}
            onPaintEnd={() => (drag.current = null)}
          />
          <div className="legend">
            <span><i className="ramp" />Explored, early → late</span>
            <span><i style={{ background: '#5ef3ff' }} />Path</span>
            <span><i style={{ background: '#ff9f43' }} />Mud</span>
            <button className="view-btn" onClick={() => setView(view === 'top' ? 'tilted' : 'top')}>
              {view === 'top' ? '3D view' : 'Top view'} <kbd>V</kbd>
            </button>
          </div>
        </div>
        <Transport
          playing={r.playing}
          done={r.done}
          speed={speed}
          onSpeed={setSpeed}
          onToggle={r.toggle}
          onStep={r.step}
          onFinish={r.finish}
          onReset={r.reset}
          resetLabel="Clear search"
          progress={f ? f.visitedCount / Math.max(1, open) : 0}
          status={f?.done ? (f.found ? 'Path found' : 'No path. Remove some walls.') : r.playing ? 'Searching' : f ? 'Paused' : 'Ready'}
        />
      </section>

      <aside className="side glass right">
        <div className="right-inner">
          <h2>This run</h2>
          <div className="stats">
            <div><strong>{(f?.visitedCount ?? 0).toLocaleString()}</strong><span>cells explored</span></div>
            <div><strong>{f?.done && f.found ? f.path.length - 1 : '–'}</strong><span>steps in path</span></div>
            <div><strong>{f?.done && f.found ? f.cost : '–'}</strong><span>path cost</span></div>
            <div><strong>{f ? `${Math.round((f.visitedCount / Math.max(1, open)) * 100)}%` : '–'}</strong><span>of open cells</span></div>
          </div>

          <h2 className="mt">All algorithms on this grid</h2>
          <p className="hint">Updates as you draw. Fewer explored cells means less work.</p>
          <ul className="compare">
            {results.map((x) => (
              <li key={x.id} className={x.id === algo ? 'cur' : ''}>
                <button onClick={() => setAlgo(x.id)} title={`Switch to ${PATHS[x.id].name}`}>
                  <span className="c-name">{PATHS[x.id].short}</span>
                  <span className="c-bar">
                    <motion.i animate={{ width: `${(x.explored / maxExplored) * 100}%` }} transition={{ duration: 0.4 }} />
                  </span>
                  <span className="c-num">{x.explored}</span>
                  <span className="c-meta">
                    {x.found ? (
                      <>
                        cost {x.cost}
                        {x.cost === minCost && <em className="tag-best">cheapest</em>}
                        {x.explored === minExplored && <em className="tag-fast">least work</em>}
                      </>
                    ) : 'no path'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
