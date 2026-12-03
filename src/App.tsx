import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SortView } from './views/SortView'
import { PathView } from './views/PathView'

type Tab = 'sort' | 'path'

const KEYS: [string, string][] = [
  ['Space', 'Run or pause'],
  ['→', 'One step'],
  ['E', 'Skip to the end'],
  ['R', 'Restart the run'],
  ['N', 'New data (sorting)'],
  ['M', 'New maze (pathfinding)'],
  ['1 2 3', 'Wall, mud, erase brush'],
  ['V', 'Top or 3D view'],
  ['S', 'Sound on or off'],
  ['?', 'Show this list'],
]

function load<T>(k: string, d: T): T {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d }
}

export default function App() {
  const [tab, setTab] = useState<Tab>(() => load('ap.tab', 'sort'))
  const [sound, setSound] = useState<boolean>(() => load('ap.sound', false))
  const [help, setHelp] = useState(false)

  useEffect(() => { try { localStorage.setItem('ap.tab', JSON.stringify(tab)); localStorage.setItem('ap.sound', JSON.stringify(sound)) } catch { /* ignore */ } }, [tab, sound])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return
      if (e.key === 's' || e.key === 'S') setSound((s) => !s)
      if (e.key === '!') setTab('sort')
      if (e.key === '@') setTab('path')
      if (e.key === '?') setHelp((h) => !h)
      if (e.key === 'Escape') setHelp(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="mark" aria-hidden><i /><i /><i /></span>
          <h1>Algorithm Playground</h1>
        </div>
        <nav className="tabs" role="tablist" aria-label="Section">
          {([['sort', 'Sorting'], ['path', 'Pathfinding']] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="top-tools">
          <button className={`icon-btn${sound ? ' on' : ''}`} onClick={() => setSound(!sound)} aria-pressed={sound} title="Sound (S)" aria-label="Sound">
            {sound ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="m22 9-6 6M16 9l6 6" /></svg>
            )}
          </button>
          <button className={`icon-btn${help ? ' on' : ''}`} onClick={() => setHelp(!help)} aria-expanded={help} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></svg>
          </button>
          <AnimatePresence>
            {help && (
              <motion.div className="help glass" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                {KEYS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <AnimatePresence mode="wait">
        <motion.main
          key={tab}
          // Fade only: a slide would shift the 3D canvas while it measures its
          // position, and every click on the board would land one row off.
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {tab === 'sort' ? <SortView sound={sound} /> : <PathView sound={sound} />}
        </motion.main>
      </AnimatePresence>
    </div>
  )
}
