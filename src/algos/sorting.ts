export interface SortFrame {
  arr: number[]
  compare?: [number, number]
  swap?: [number, number]
  pivot?: number
  sorted: Set<number>
  line: number
  comparisons: number
  writes: number
}

export type SortId = 'bubble' | 'cocktail' | 'insertion' | 'selection' | 'shell' | 'merge' | 'quick' | 'heap' | 'radix'

export interface SortInfo {
  name: string
  time: string
  space: string
  stable: boolean
  about: string
  code: string[]
}

export const SORTS: Record<SortId, SortInfo> = {
  bubble: {
    name: 'Bubble sort', time: 'O(n²)', space: 'O(1)', stable: true,
    about: 'Walks the list again and again, swapping neighbours that are out of order. The largest values sink to the end first.',
    code: ['for end = n−1 down to 1', '  for i = 0 to end−1', '    if a[i] > a[i+1]', '      swap a[i], a[i+1]', '  a[end] is in place', '  stop if nothing moved'],
  },
  cocktail: {
    name: 'Cocktail shaker', time: 'O(n²)', space: 'O(1)', stable: true,
    about: 'Bubble sort that sweeps in both directions, so small values near the end move left quickly too.',
    code: ['repeat', '  sweep left → right', '    swap out-of-order neighbours', '  sweep right → left', '    swap out-of-order neighbours', 'until a pass makes no swaps'],
  },
  insertion: {
    name: 'Insertion sort', time: 'O(n²)', space: 'O(1)', stable: true,
    about: 'Builds a sorted prefix one item at a time, sliding each new item left until it fits. Very fast on nearly sorted data.',
    code: ['for i = 1 to n−1', '  j = i', '  while j > 0 and a[j−1] > a[j]', '    swap a[j−1], a[j]', '    j = j − 1'],
  },
  selection: {
    name: 'Selection sort', time: 'O(n²)', space: 'O(1)', stable: false,
    about: 'Finds the smallest remaining value and moves it to the front. Few writes, but always scans everything.',
    code: ['for i = 0 to n−2', '  min = i', '  for j = i+1 to n−1', '    if a[j] < a[min]: min = j', '  swap a[i], a[min]'],
  },
  shell: {
    name: 'Shell sort', time: '≈ O(n^1.3)', space: 'O(1)', stable: false,
    about: 'Insertion sort on items far apart first, then closer and closer. Big jumps early make the final pass cheap.',
    code: ['for gap in n/2, n/4, …, 1', '  for i = gap to n−1', '    j = i', '    while j ≥ gap and a[j−gap] > a[j]', '      swap a[j−gap], a[j]; j −= gap'],
  },
  merge: {
    name: 'Merge sort', time: 'O(n log n)', space: 'O(n)', stable: true,
    about: 'Merges sorted runs of size 1, then 2, then 4, until one run remains. Predictable and stable.',
    code: ['for width = 1, 2, 4, … < n', '  for each pair of runs', '    compare the two heads', '    move the smaller to the buffer', '  copy the buffer back'],
  },
  quick: {
    name: 'Quicksort', time: 'O(n log n)', space: 'O(log n)', stable: false,
    about: 'Picks a pivot, moves smaller values left and larger values right, then repeats on each side. Slows to O(n²) on already-sorted data with this pivot choice.',
    code: ['push range (0, n−1)', 'while ranges remain', '  pivot = a[hi]', '  for j = lo to hi−1', '    if a[j] < pivot: swap into the left side', '  put the pivot in its final spot', '  push both sides'],
  },
  heap: {
    name: 'Heap sort', time: 'O(n log n)', space: 'O(1)', stable: false,
    about: 'Arranges the list into a max-heap, then repeatedly moves the top of the heap to the end.',
    code: ['build a max-heap', '  sift each parent down', 'for end = n−1 down to 1', '  swap a[0] (the max) with a[end]', '  sift a[0] down within 0…end−1'],
  },
  radix: {
    name: 'Radix sort (LSD)', time: 'O(n·k)', space: 'O(n)', stable: true,
    about: 'Never compares two items. Groups values by their last digit, then the next digit, and so on.',
    code: ['for each digit, least significant first', '  count how many values have each digit', '  write values back grouped by digit'],
  },
}

type Gen = Generator<SortFrame, void, unknown>

export function* runSort(id: SortId, input: number[]): Gen {
  const a = [...input]
  const n = a.length
  const sorted = new Set<number>()
  let comparisons = 0
  let writes = 0
  const f = (line: number, extra: Partial<SortFrame> = {}): SortFrame => ({ arr: a, sorted, comparisons, writes, line, ...extra })
  const gt = (i: number, j: number) => { comparisons++; return a[i] > a[j] }
  const swap = (i: number, j: number) => { [a[i], a[j]] = [a[j], a[i]]; writes += 2 }

  switch (id) {
    case 'bubble': {
      for (let end = n - 1; end > 0; end--) {
        let moved = false
        for (let i = 0; i < end; i++) {
          yield f(2, { compare: [i, i + 1] })
          if (gt(i, i + 1)) { swap(i, i + 1); moved = true; yield f(3, { swap: [i, i + 1] }) }
        }
        sorted.add(end)
        yield f(4)
        if (!moved) { yield f(5); break }
      }
      break
    }
    case 'cocktail': {
      let lo = 0, hi = n - 1, moved = true
      while (moved) {
        moved = false
        for (let i = lo; i < hi; i++) {
          yield f(1, { compare: [i, i + 1] })
          if (gt(i, i + 1)) { swap(i, i + 1); moved = true; yield f(2, { swap: [i, i + 1] }) }
        }
        sorted.add(hi--)
        if (!moved) break
        for (let i = hi; i > lo; i--) {
          yield f(3, { compare: [i - 1, i] })
          if (gt(i - 1, i)) { swap(i - 1, i); moved = true; yield f(4, { swap: [i - 1, i] }) }
        }
        sorted.add(lo++)
      }
      yield f(5)
      break
    }
    case 'insertion': {
      for (let i = 1; i < n; i++) {
        let j = i
        yield f(1, { pivot: i })
        while (j > 0) {
          yield f(2, { compare: [j - 1, j] })
          if (!gt(j - 1, j)) break
          swap(j - 1, j)
          yield f(3, { swap: [j - 1, j] })
          j--
        }
      }
      break
    }
    case 'selection': {
      for (let i = 0; i < n - 1; i++) {
        let min = i
        yield f(1, { pivot: min })
        for (let j = i + 1; j < n; j++) {
          yield f(3, { compare: [min, j], pivot: min })
          if (gt(min, j)) min = j
        }
        if (min !== i) { swap(i, min); yield f(4, { swap: [i, min] }) }
        sorted.add(i)
      }
      break
    }
    case 'shell': {
      for (let gap = Math.floor(n / 2); gap > 0; gap = Math.floor(gap / 2)) {
        yield f(0)
        for (let i = gap; i < n; i++) {
          let j = i
          while (j >= gap) {
            yield f(3, { compare: [j - gap, j] })
            if (!gt(j - gap, j)) break
            swap(j - gap, j)
            yield f(4, { swap: [j - gap, j] })
            j -= gap
          }
        }
      }
      break
    }
    case 'merge': {
      const buf = new Array<number>(n)
      for (let width = 1; width < n; width *= 2) {
        yield f(0)
        for (let lo = 0; lo < n - width; lo += width * 2) {
          const mid = lo + width
          const hi = Math.min(lo + width * 2, n)
          let i = lo, j = mid, k = lo
          while (i < mid && j < hi) {
            comparisons++
            yield f(2, { compare: [i, j] })
            buf[k++] = a[i] <= a[j] ? a[i++] : a[j++]
          }
          while (i < mid) buf[k++] = a[i++]
          while (j < hi) buf[k++] = a[j++]
          for (let x = lo; x < hi; x++) {
            a[x] = buf[x]
            writes++
            yield f(4, { swap: [x, x] })
          }
        }
      }
      break
    }
    case 'quick': {
      const stack: [number, number][] = [[0, n - 1]]
      yield f(0)
      while (stack.length) {
        const [lo, hi] = stack.pop()!
        if (lo >= hi) { if (lo === hi) sorted.add(lo); continue }
        yield f(2, { pivot: hi })
        let i = lo
        for (let j = lo; j < hi; j++) {
          yield f(3, { compare: [j, hi], pivot: hi })
          if (gt(hi, j)) { swap(i, j); yield f(4, { swap: [i, j], pivot: hi }); i++ }
        }
        swap(i, hi)
        sorted.add(i)
        yield f(5, { swap: [i, hi] })
        stack.push([i + 1, hi], [lo, i - 1])
        yield f(6)
      }
      break
    }
    case 'heap': {
      function* sift(start: number, end: number, line: number): Gen {
        let root = start
        while (2 * root + 1 <= end) {
          const child = 2 * root + 1
          let target = root
          yield f(line, { compare: [target, child] })
          if (gt(child, target)) target = child
          if (child + 1 <= end) {
            yield f(line, { compare: [target, child + 1] })
            if (gt(child + 1, target)) target = child + 1
          }
          if (target === root) return
          swap(root, target)
          yield f(line, { swap: [root, target] })
          root = target
        }
      }
      yield f(0)
      for (let s = Math.floor(n / 2) - 1; s >= 0; s--) yield* sift(s, n - 1, 1)
      for (let end = n - 1; end > 0; end--) {
        swap(0, end)
        sorted.add(end)
        yield f(3, { swap: [0, end] })
        yield* sift(0, end - 1, 4)
      }
      break
    }
    case 'radix': {
      const max = Math.max(...a)
      for (let exp = 1; Math.floor(max / exp) > 0; exp *= 10) {
        const count = new Array(10).fill(0)
        for (let i = 0; i < n; i++) {
          count[Math.floor(a[i] / exp) % 10]++
          yield f(1, { pivot: i })
        }
        for (let d = 1; d < 10; d++) count[d] += count[d - 1]
        const out = new Array<number>(n)
        for (let i = n - 1; i >= 0; i--) out[--count[Math.floor(a[i] / exp) % 10]] = a[i]
        for (let i = 0; i < n; i++) {
          a[i] = out[i]
          writes++
          yield f(2, { swap: [i, i] })
        }
      }
      break
    }
  }
  for (let i = 0; i < n; i++) sorted.add(i)
  yield f(-1)
}

export type DataShape = 'random' | 'nearly' | 'reversed' | 'few'

export function makeData(n: number, shape: DataShape): number[] {
  const perm = Array.from({ length: n }, (_, i) => i + 1)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[perm[i], perm[j]] = [perm[j], perm[i]]
  }
  if (shape === 'random') return perm
  const asc = perm.slice().sort((x, y) => x - y)
  if (shape === 'reversed') return asc.reverse()
  if (shape === 'nearly') {
    for (let k = 0; k < Math.max(1, n / 12); k++) {
      const i = Math.floor(Math.random() * (n - 3))
      ;[asc[i], asc[i + 2]] = [asc[i + 2], asc[i]]
    }
    return asc
  }
  return perm.map((v) => Math.ceil((v / n) * 5) * Math.ceil(n / 5))
}
