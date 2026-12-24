import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, ease, type IconName } from '@thirdturn/ui/ui.tsx'

export interface Command { id: string; label: string; group: string; icon: IconName; run: () => void }
export function Palette({ commands, close }: { commands: Command[]; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [q, setQ] = useState(''), [i, setI] = useState(0)
  const hits = useMemo(() => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return commands.filter(c => w.every(x => `${c.group} ${c.label}`.toLowerCase().includes(x))) }, [q, commands])
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  useEffect(() => { ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [i, q])
  const pick = (c?: Command) => { if (c) { close(); c.run() } }
  const at = Math.min(i, hits.length - 1)
  return (
    <dialog ref={ref} className="palette" aria-label="Search or run a command" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === ref.current) close() }}>
      <motion.div initial={{ opacity: 0, y: -8, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .16, ease }}>
        <label className="find"><Icon name="search" /><input id="palette-input" autoFocus autoComplete="off" value={q} placeholder="Search or run a command" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={hits[at] ? `cmd-${hits[at].id}` : undefined}
          onChange={e => { setQ(e.target.value); setI(0) }} onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(at + 1, hits.length - 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(at - 1, 0)) } else if (e.key === 'Enter') { e.preventDefault(); pick(hits[at]) } }} /></label>
        <ul id="palette-list" role="listbox" aria-label="Commands">{hits.map((c, k) => <li key={c.id} id={`cmd-${c.id}`} role="option" aria-selected={k === at} onMouseMove={() => setI(k)} onClick={() => pick(c)}><Icon name={c.icon} /><span>{c.label}</span><small>{c.group}</small></li>)}
          {!hits.length && <li className="none">Nothing matches “{q}”.</li>}</ul>
      </motion.div>
    </dialog>
  )
}
