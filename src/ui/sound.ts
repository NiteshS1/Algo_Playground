/** Tiny sonification engine: each comparison plays a pitch for its value. */
let ctx: AudioContext | null = null
let master: GainNode | null = null
let last = 0

function ensure() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.12
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

/** t in 0…1 maps to roughly 180 Hz – 1400 Hz. */
export function blip(t: number, kind: 'compare' | 'swap' | 'done' = 'compare') {
  const c = ensure()
  const now = c.currentTime
  if (now - last < 0.018 && kind !== 'done') return
  last = now
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = kind === 'swap' ? 'square' : 'triangle'
  o.frequency.value = 180 * Math.pow(2, t * 3)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(kind === 'swap' ? 0.25 : 0.5, now + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'done' ? 0.2 : 0.07))
  o.connect(g).connect(master!)
  o.start(now)
  o.stop(now + 0.25)
}

/** Rising sweep played when a run finishes. */
export function fanfare(values: number[]) {
  ensure()
  const max = Math.max(...values)
  const step = Math.max(1, Math.floor(values.length / 24))
  values.forEach((v, i) => {
    if (i % step) return
    setTimeout(() => blip(v / max, 'done'), (i / step) * 22)
  })
}
