import { motion } from 'motion/react'
import { stepsPerSecond } from '../useRunner'

interface Props {
  playing: boolean
  done: boolean
  speed: number
  onSpeed: (v: number) => void
  onToggle: () => void
  onStep: () => void
  onFinish: () => void
  onReset: () => void
  resetLabel: string
  progress?: number
  status: string
}

const Play = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5-13-7.5Z" /></svg>
const Pause = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>
const Step = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M5 5v14l10-7L5 5Z" /><rect x="16" y="5" width="3" height="14" rx="1" /></svg>
const Skip = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M3 5v14l8-7-8-7Zm9 0v14l8-7-8-7Z" /></svg>
const Reset = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>

function speedLabel(s: number) {
  const v = stepsPerSecond(s)
  return v >= 1000 ? `${(v / 1000).toFixed(1)}k steps/s` : `${Math.round(v)} steps/s`
}

export function Transport(p: Props) {
  return (
    <div className="transport glass">
      <div className="t-buttons">
        <motion.button
          className="t-play"
          onClick={p.onToggle}
          disabled={p.done}
          whileTap={{ scale: 0.92 }}
          aria-label={p.playing ? 'Pause (Space)' : 'Run (Space)'}
          title={p.playing ? 'Pause (Space)' : 'Run (Space)'}
        >
          {p.playing ? <Pause /> : <Play />}
        </motion.button>
        <button className="t-btn" onClick={p.onStep} disabled={p.done} aria-label="Step (→)" title="Step (→)"><Step /></button>
        <button className="t-btn" onClick={p.onFinish} disabled={p.done} aria-label="Skip to end (E)" title="Skip to end (E)"><Skip /></button>
        <button className="t-btn" onClick={p.onReset} aria-label={`${p.resetLabel} (R)`} title={`${p.resetLabel} (R)`}><Reset /></button>
      </div>
      <div className="t-mid">
        <div className="t-status">
          <span className={`dot ${p.done ? 'done' : p.playing ? 'run' : ''}`} />
          {p.status}
        </div>
        {p.progress != null && (
          <div className="t-progress" aria-hidden>
            <span style={{ transform: `scaleX(${Math.min(1, p.progress)})` }} />
          </div>
        )}
      </div>
      <label className="t-speed">
        <span>{speedLabel(p.speed)}</span>
        <input type="range" min={1} max={100} value={p.speed} onChange={(e) => p.onSpeed(+e.target.value)} aria-label="Speed" />
      </label>
    </div>
  )
}
