export const EMPTY = 0
export const WALL = 1
export const WEIGHT = 2
export const WEIGHT_COST = 5

export interface Grid {
  cols: number
  rows: number
  cells: Uint8Array
  start: number
  end: number
}

export type PathId = 'astar' | 'dijkstra' | 'bfs' | 'greedy' | 'dfs'

export const PATHS: Record<PathId, { name: string; short: string; guarantees: string; weighted: boolean; about: string }> = {
  astar: { name: 'A* search', short: 'A*', guarantees: 'Cheapest path', weighted: true, about: 'Dijkstra plus a guess of the remaining distance, so it heads toward the goal instead of spreading in every direction.' },
  dijkstra: { name: 'Dijkstra', short: 'Dijkstra', guarantees: 'Cheapest path', weighted: true, about: 'Always expands the cheapest cell reached so far. Spreads evenly and respects weighted cells.' },
  bfs: { name: 'Breadth-first search', short: 'BFS', guarantees: 'Fewest steps', weighted: false, about: 'Explores in rings, one step further each time. Ignores weights, so it finds the fewest steps, not the lowest cost.' },
  greedy: { name: 'Greedy best-first', short: 'Greedy', guarantees: 'No guarantee', weighted: false, about: 'Always moves toward whatever looks closest to the goal. Usually fast, often not the shortest.' },
  dfs: { name: 'Depth-first search', short: 'DFS', guarantees: 'No guarantee', weighted: false, about: 'Follows one direction as far as it can before backing up. Finds a path, rarely a good one.' },
}

export interface PathFrame {
  /** visit order per cell, -1 if not visited */
  order: Int32Array
  visitedCount: number
  frontier: Set<number>
  current: number
  path: number[]
  done: boolean
  found: boolean
  cost: number
}

export function makeGrid(cols: number, rows: number): Grid {
  const mid = Math.floor(rows / 2)
  return { cols, rows, cells: new Uint8Array(cols * rows), start: mid * cols + Math.floor(cols * 0.15), end: mid * cols + Math.floor(cols * 0.85) }
}

export function cloneGrid(g: Grid): Grid {
  return { ...g, cells: g.cells.slice() }
}

function neighbors(g: Grid, i: number) {
  const x = i % g.cols
  const y = (i / g.cols) | 0
  const out: number[] = []
  if (y > 0) out.push(i - g.cols)
  if (x < g.cols - 1) out.push(i + 1)
  if (y < g.rows - 1) out.push(i + g.cols)
  if (x > 0) out.push(i - 1)
  return out.filter((n) => g.cells[n] !== WALL)
}

const manhattan = (g: Grid, a: number, b: number) =>
  Math.abs((a % g.cols) - (b % g.cols)) + Math.abs(((a / g.cols) | 0) - ((b / g.cols) | 0))

class Heap {
  private h: [number, number, number][] = []
  private seq = 0
  get size() { return this.h.length }
  push(v: number, p: number) {
    const h = this.h
    h.push([p, this.seq++, v])
    let i = h.length - 1
    while (i > 0) {
      const par = (i - 1) >> 1
      if (this.less(par, i)) break
      ;[h[par], h[i]] = [h[i], h[par]]
      i = par
    }
  }
  private less(a: number, b: number) {
    const x = this.h[a], y = this.h[b]
    return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1])
  }
  pop() {
    const h = this.h
    const top = h[0]
    const last = h.pop()!
    if (h.length) {
      h[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < h.length && this.less(l, m)) m = l
        if (r < h.length && this.less(r, m)) m = r
        if (m === i) break
        ;[h[m], h[i]] = [h[i], h[m]]
        i = m
      }
    }
    return top[2]
  }
  values() { return this.h.map((x) => x[2]) }
}

export function* runPath(id: PathId, g: Grid): Generator<PathFrame, void, unknown> {
  const N = g.cols * g.rows
  const order = new Int32Array(N).fill(-1)
  const prev = new Int32Array(N).fill(-1)
  const cost = new Float64Array(N).fill(Infinity)
  const weighted = PATHS[id].weighted
  const stepCost = (i: number) => (g.cells[i] === WEIGHT ? WEIGHT_COST : 1)
  let k = 0
  let found = false
  cost[g.start] = 0

  const frame = (frontier: Iterable<number>, current: number, path: number[] = [], done = false): PathFrame => ({
    order, visitedCount: k, frontier: new Set(frontier), current, path, done, found, cost: found ? cost[g.end] : 0,
  })

  if (id === 'bfs' || id === 'dfs') {
    const list = [g.start]
    const seen = new Uint8Array(N)
    seen[g.start] = 1
    while (list.length) {
      const cur = id === 'bfs' ? list.shift()! : list.pop()!
      order[cur] = k++
      if (cur === g.end) { found = true; break }
      for (const n of neighbors(g, cur)) {
        if (seen[n]) continue
        seen[n] = 1
        prev[n] = cur
        cost[n] = cost[cur] + stepCost(n)
        list.push(n)
      }
      yield frame(list, cur)
    }
  } else {
    const heap = new Heap()
    heap.push(g.start, 0)
    while (heap.size) {
      const cur = heap.pop()
      if (order[cur] !== -1) continue
      order[cur] = k++
      if (cur === g.end) { found = true; break }
      for (const n of neighbors(g, cur)) {
        if (order[n] !== -1) continue
        const c = cost[cur] + (weighted ? stepCost(n) : 1)
        if (id === 'greedy') {
          if (prev[n] === -1 && n !== g.start) {
            prev[n] = cur
            cost[n] = cost[cur] + stepCost(n)
            heap.push(n, manhattan(g, n, g.end))
          }
        } else if (c < cost[n]) {
          cost[n] = c
          prev[n] = cur
          heap.push(n, id === 'astar' ? c + manhattan(g, n, g.end) * 1.0001 : c)
        }
      }
      yield frame(heap.values(), cur)
    }
  }

  const path: number[] = []
  if (found) {
    for (let c = g.end; c !== -1; c = prev[c]) path.unshift(c)
    // Report the true cost of the path, including weights, for every algorithm.
    let total = 0
    for (let i = 1; i < path.length; i++) total += stepCost(path[i])
    cost[g.end] = total
    for (let s = 1; s <= path.length; s++) yield frame([], -1, path.slice(0, s))
  }
  yield frame([], -1, path, true)
}

export interface PathResult {
  id: PathId
  explored: number
  steps: number
  cost: number
  found: boolean
  ms: number
}

/** Run every algorithm to completion on a copy of the grid. */
export function compareAll(g: Grid): PathResult[] {
  return (Object.keys(PATHS) as PathId[]).map((id) => {
    const t0 = performance.now()
    let last: PathFrame | null = null
    for (const fr of runPath(id, cloneGrid(g))) last = fr
    return {
      id,
      explored: last?.visitedCount ?? 0,
      steps: last && last.found ? last.path.length - 1 : 0,
      cost: last?.cost ?? 0,
      found: !!last?.found,
      ms: performance.now() - t0,
    }
  })
}

/* ---------------- Grid generators ---------------- */

export function maze(g: Grid) {
  const { cols, rows } = g
  g.cells.fill(WALL)
  const at = (x: number, y: number) => y * cols + x
  const stack: [number, number][] = [[1, 1]]
  g.cells[at(1, 1)] = EMPTY
  while (stack.length) {
    const [x, y] = stack[stack.length - 1]
    const opts = ([[2, 0], [-2, 0], [0, 2], [0, -2]] as const)
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy] as const)
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && g.cells[at(nx, ny)] === WALL)
    if (!opts.length) { stack.pop(); continue }
    const [nx, ny, dx, dy] = opts[Math.floor(Math.random() * opts.length)]
    g.cells[at(x + dx / 2, y + dy / 2)] = EMPTY
    g.cells[at(nx, ny)] = EMPTY
    stack.push([nx, ny])
  }
  for (let n = 0; n < (cols * rows) / 16; n++) {
    const x = 1 + Math.floor(Math.random() * (cols - 2))
    const y = 1 + Math.floor(Math.random() * (rows - 2))
    g.cells[at(x, y)] = EMPTY
  }
  g.start = at(1, 1)
  g.end = at(cols - 2 - ((cols - 2) % 2 === 0 ? 1 : 0), rows - 2 - ((rows - 2) % 2 === 0 ? 1 : 0))
  g.cells[g.start] = EMPTY
  g.cells[g.end] = EMPTY
}

export function scatter(g: Grid, kind: typeof WALL | typeof WEIGHT, density: number) {
  for (let i = 0; i < g.cells.length; i++) {
    if (i === g.start || i === g.end) continue
    if (Math.random() < density) g.cells[i] = kind
  }
}

/** Concentric rings with gaps: shows how heuristics get fooled. */
export function rings(g: Grid) {
  const cx = (g.cols - 1) / 2, cy = (g.rows - 1) / 2
  for (let i = 0; i < g.cells.length; i++) {
    const x = i % g.cols, y = (i / g.cols) | 0
    const d = Math.max(Math.abs(x - cx) / (g.cols / g.rows), Math.abs(y - cy))
    const ring = Math.round(d)
    if (ring % 3 === 0 && ring > 0 && Math.random() > 0.06) g.cells[i] = WALL
  }
  g.start = Math.round(cy) * g.cols + Math.round(cx)
  g.end = g.cols + 1
  g.cells[g.start] = EMPTY
  g.cells[g.end] = EMPTY
}

/** A long wall between start and goal, with one gap at the far end. */
export function trap(g: Grid) {
  const x = Math.floor(g.cols / 2)
  for (let y = 0; y < g.rows - 2; y++) g.cells[y * g.cols + x] = WALL
  for (let y = 2; y < g.rows; y++) g.cells[y * g.cols + x - 6] = WEIGHT
}
