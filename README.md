# Algorithm Playground

**Watch sorting and pathfinding algorithms work, step by step, in 3D.**

![Quicksort running as 3D bars with the current line of pseudocode highlighted](docs/sorting.png)

## What it is

Algorithm Playground turns two classic topics into something you can watch and play with:

- **Sorting:** 9 algorithms sort a row of 3D bars. As they run you see:
  - each comparison and swap
  - the pivot, when the algorithm uses one
  - the current line of pseudocode
  - live counts of comparisons and writes

  You can also **race four algorithms** side by side.
- **Pathfinding:** 5 algorithms search a 3D grid from a start to a goal. Draw walls and "mud" (cells that cost 5× to cross), drag the start and goal, or load a maze. A live table compares every algorithm on your grid as you draw.

## Why it exists

Algorithms are usually taught with static diagrams or code. Seeing quicksort split the list around a pivot, or A* head straight for the goal while Dijkstra spreads in every direction, makes the difference obvious in seconds. Being able to pause, step and replay helps the ideas stick.

## Who it's for

- **Computer science students** learning sorting and graph search.
- **Developers preparing for interviews** who want an intuitive feel for complexity.
- **Teachers** who need a clear visual to show in class.

## Features

### Sorting
- **9 algorithms:** Bubble, Cocktail shaker, Insertion, Selection, Shell, Merge, Quicksort, Heap and Radix (LSD).
- Every step is shown, with the pseudocode line highlighted as it runs.
- Time and memory complexity, and whether it's stable, for each algorithm.
- 8 to 200 items in four starting orders: random, nearly sorted, reversed, few unique values.
- **Race four** mode runs four algorithms on the same data at once.
- Optional sound: each comparison plays a tone, with a short fanfare at the end.

### Pathfinding

![A* search through a maze on a 3D grid, with every algorithm compared on the right](docs/pathfinding.png)

- **5 algorithms:** A*, Dijkstra, Breadth-first, Greedy best-first and Depth-first.
- Paint walls and mud with the mouse; drag the glowing start and goal markers.
- Ready-made layouts: maze, scattered walls, rough terrain, rings, "the trap", empty.
- Explored cells pop up in a colour gradient from early to late, and the final path glows.
- **All algorithms on this grid:** cells explored and path cost for each, with the cheapest path and least work highlighted.
- Switch between a tilted 3D view and a top view; right-drag to rotate.

### Controls (both modes)
- Play/pause, step, skip to the end and restart.
- Speed from about 1.5 to over 8,000 steps per second.

## Tech stack

| Technology | What it's used for |
|---|---|
| [React 19](https://react.dev) + TypeScript | UI and app state |
| [Vite 6](https://vite.dev) | Dev server and production build |
| [Three.js](https://threejs.org) via [React Three Fiber](https://r3f.docs.pmnd.rs) | 3D bars and grid (instanced meshes, so thousands of cells draw quickly) |
| [@react-three/drei](https://github.com/pmndrs/drei) | Camera controls |
| [@react-three/postprocessing](https://github.com/pmndrs/react-postprocessing) | Bloom and vignette |
| **Generator functions** | Each algorithm is a generator that yields one frame per step, so the UI can pause, step or fast-forward any of them the same way |
| Canvas 2D | The four lanes in Race mode |
| [Motion](https://motion.dev) | Panel and bar-chart animations |
| Web Audio API | Comparison tones |

Fonts: Unbounded, Instrument Sans and JetBrains Mono (Google Fonts).

## How it works (short version)

```ts
function* runSort(id, input) {
  // ...
  yield { arr, compare: [i, j], line: 2, comparisons, writes }
}
```

A shared `useRunner` hook pulls frames from the generator at the chosen speed. The 3D scene reads the latest frame every animation frame, without re-rendering React for every step.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static files in dist/
```

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Run or pause |
| `→` | One step |
| `E` | Skip to the end |
| `R` | Restart the run |
| `N` | New data (sorting) |
| `M` | New maze (pathfinding) |
| `1` `2` `3` | Wall, mud or erase brush |
| `V` | Top or 3D view |
| `S` | Sound on or off |
| `?` | Show all shortcuts |

## Project structure

```
src/
  algos/sorting.ts       9 sorting generators with pseudocode
  algos/pathfinding.ts   5 search generators, grid layouts, comparison
  useRunner.ts           plays any generator at a given speed
  scene/                 Stage, BarsScene, GridScene (3D)
  views/                 SortView, Race, PathView
  ui/                    Transport, CodePanel, colours, sound
```
