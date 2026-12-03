import { useCallback, useEffect, useRef, useState } from 'react'

/** Steps per second for a speed value from 1 to 100 (exponential). */
export const stepsPerSecond = (speed: number) => 1.5 * Math.pow(1.09, speed)

/**
 * Drives a generator at a given speed. Frames usually share mutable arrays,
 * so consumers read `frame.current` whenever `tick` changes.
 */
export function useRunner<T>(factory: () => Generator<T, void, unknown>, speed: number, onDone?: () => void) {
  const gen = useRef<Generator<T, void, unknown> | null>(null)
  const frame = useRef<T | null>(null)
  const steps = useRef(0)
  const [tick, setTick] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [done, setDone] = useState(false)
  const factoryRef = useRef(factory)
  factoryRef.current = factory
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  const advance = useCallback((n: number) => {
    if (!gen.current) gen.current = factoryRef.current()
    for (let i = 0; i < n; i++) {
      const r = gen.current.next()
      if (r.done) {
        setDone(true)
        setPlaying(false)
        doneRef.current?.()
        break
      }
      frame.current = r.value
      steps.current++
    }
    setTick((t) => t + 1)
  }, [])

  const reset = useCallback(() => {
    gen.current = null
    frame.current = null
    steps.current = 0
    setDone(false)
    setPlaying(false)
    setTick((t) => t + 1)
  }, [])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    let acc = 0
    const loop = (now: number) => {
      acc += Math.min(0.1, (now - last) / 1000) * stepsPerSecond(speed)
      last = now
      const n = Math.floor(acc)
      if (n > 0) {
        acc -= n
        advance(n)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, advance])

  return {
    frame,
    tick,
    steps: steps.current,
    playing,
    done,
    started: frame.current !== null,
    play: () => { if (!done) setPlaying(true) },
    pause: () => setPlaying(false),
    toggle: () => { if (!done) setPlaying((p) => !p) },
    step: () => { setPlaying(false); if (!done) advance(1) },
    finish: () => { setPlaying(false); if (!done) advance(1e7) },
    reset,
  }
}
