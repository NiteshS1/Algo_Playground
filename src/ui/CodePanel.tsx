import { motion } from 'motion/react'

export function CodePanel({ lines, active }: { lines: string[]; active: number }) {
  return (
    <ol className="code" aria-label="Pseudocode">
      {lines.map((l, i) => (
        <li key={i} className={i === active ? 'on' : ''}>
          {i === active && <motion.span layoutId="code-hl" className="code-hl" transition={{ type: 'spring', stiffness: 600, damping: 40 }} />}
          <span className="ln">{i + 1}</span>
          <code>{l}</code>
        </li>
      ))}
    </ol>
  )
}
