import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Check, ChevronDown, Globe, Image as ImageIcon, Lock, Paperclip, Plus, Square } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '../lib/utils'
import { Popover } from './ui'

export type Mode = 'build' | 'chat' | 'plan'
export type Visibility = 'workspace' | 'public'

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'build', label: 'Build', hint: 'Generate and edit code' },
  { id: 'chat', label: 'Chat', hint: 'Ask questions, no file changes' },
  { id: 'plan', label: 'Plan', hint: 'Outline the approach first' },
]

/** The backend has a single generate endpoint; Chat/Plan steer the model via a message prefix. */
export function applyMode(mode: Mode, text: string) {
  if (mode === 'chat') return `Answer conversationally. Do not create or modify any files.\n\n${text}`
  if (mode === 'plan') return `Produce a step-by-step plan only. Do not create or modify any files yet.\n\n${text}`
  return text
}

export function ModePicker({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const cur = MODES.find((m) => m.id === mode)!
  return (
    <Popover side="top" trigger={({ toggle }) => (
      <button onClick={toggle} className="inline-flex h-8 items-center gap-1 rounded-full border border-line px-3 text-[13px] font-medium transition-colors duration-150 hover:bg-sunken">
        {cur.label}<ChevronDown size={13} className="text-muted" />
      </button>
    )}>
      {(close) => MODES.map((m) => (
        <button key={m.id} className="menu-item h-auto py-1.5" onClick={() => { onChange(m.id); close() }}>
          <span className="flex-1"><span className="block font-medium">{m.label}</span><span className="block text-[12px] text-muted">{m.hint}</span></span>
          {m.id === mode && <Check size={14} />}
        </button>
      ))}
    </Popover>
  )
}

interface Props {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  mode: Mode
  onMode: (m: Mode) => void
  placeholders?: string[]
  placeholder?: string
  visibility?: Visibility
  onVisibility?: (v: Visibility) => void
  busy?: boolean
  onStop?: () => void
  disabled?: boolean
  autoFocus?: boolean
  minRows?: number
  className?: string
}

export function Composer(p: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [focus, setFocus] = useState(false)
  const [idx, setIdx] = useState(0)
  const [attached, setAttached] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!p.placeholders || p.value) return
    const t = setInterval(() => setIdx((i) => (i + 1) % p.placeholders!.length), 3600)
    return () => clearInterval(t)
  }, [p.placeholders, p.value])

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
  }, [p.value])

  const can = p.value.trim().length > 0 && !p.disabled
  const submit = () => { if (can && !p.busy) p.onSubmit() }

  return (
    <div className={cn('rounded-2xl border bg-surface shadow-composer transition-[border-color,box-shadow] duration-150', focus ? 'border-ink/30 ring-4 ring-ink/5' : 'border-line', p.className)}>
      <div className="relative px-4 pt-3.5">
        <textarea
          ref={ref}
          rows={p.minRows ?? 2}
          autoFocus={p.autoFocus}
          value={p.value}
          onChange={(e) => p.onChange(e.target.value)}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}
          placeholder={p.placeholder ?? ''}
          className="block w-full resize-none bg-transparent text-[15px] leading-6 outline-none placeholder:text-muted/70"
        />
        {p.placeholders && !p.value && (
          <div className="pointer-events-none absolute left-4 top-3.5 text-[15px] leading-6 text-muted/70">
            <AnimatePresence mode="wait">
              <motion.span key={idx} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25 }} className="block">
                {p.placeholders[idx]}
              </motion.span>
            </AnimatePresence>
          </div>
        )}
        {attached.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {attached.map((n) => (
              <span key={n} className="inline-flex items-center gap-1 rounded-md bg-sunken px-2 py-0.5 text-[12px] text-muted"><Paperclip size={11} />{n}</span>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1.5 px-2.5 pb-2.5 pt-1.5">
        <input ref={fileRef} type="file" hidden multiple onChange={(e) => setAttached(Array.from(e.target.files ?? []).map((f) => f.name))} />
        <Popover side="top" trigger={({ toggle }) => (
          <button onClick={toggle} className="icon-btn !h-8 !w-8 border border-line" aria-label="Attach"><Plus size={16} /></button>
        )}>
          {(close) => (
            <>
              <button className="menu-item" onClick={() => { fileRef.current?.click(); close() }}><Paperclip size={14} />Attach file</button>
              <button className="menu-item" onClick={() => { fileRef.current?.click(); close() }}><ImageIcon size={14} />Add image</button>
              <p className="px-2.5 py-1.5 text-[11px] text-muted">Attachments are listed locally; the generator reads text only.</p>
            </>
          )}
        </Popover>
        <ModePicker mode={p.mode} onChange={p.onMode} />
        {p.visibility && p.onVisibility && (
          <Popover side="top" trigger={({ toggle }) => (
            <button onClick={toggle} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-muted transition-colors duration-150 hover:bg-sunken hover:text-ink">
              {p.visibility === 'public' ? <Globe size={13} /> : <Lock size={13} />}
              {p.visibility === 'public' ? 'Public' : 'Workspace'}
            </button>
          )}>
            {(close) => (['workspace', 'public'] as Visibility[]).map((v) => (
              <button key={v} className="menu-item" onClick={() => { p.onVisibility!(v); close() }}>
                {v === 'public' ? <Globe size={14} /> : <Lock size={14} />}
                <span className="flex-1">{v === 'public' ? 'Public' : 'Workspace'}</span>
                {p.visibility === v && <Check size={14} />}
              </button>
            ))}
          </Popover>
        )}
        <div className="flex-1" />
        {p.busy ? (
          <motion.button whileTap={{ scale: 0.94 }} onClick={p.onStop} aria-label="Stop generating" className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink text-canvas">
            <Square size={11} fill="currentColor" />
          </motion.button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={submit}
            disabled={!can}
            aria-label="Send"
            className={cn('inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150', can ? 'bg-ink text-canvas' : 'bg-sunken text-muted')}
          >
            <ArrowUp size={16} strokeWidth={2.4} />
          </motion.button>
        )}
      </div>
    </div>
  )
}
