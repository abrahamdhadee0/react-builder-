import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronRight, FileCode2, RotateCcw, Sparkles, Eye } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { cn } from '../lib/utils'
import type { Step } from '../lib/parser'
import { Spinner } from './ui'

export interface Msg {
  id: string
  role: 'user' | 'assistant'
  text?: string
  steps?: Step[]
  streaming?: boolean
  thoughtMs?: number
  error?: string
}

function Md({ children }: { children: string }) {
  return <div className="prose-chat text-[14px]"><ReactMarkdown>{children}</ReactMarkdown></div>
}

function Thought({ ms, active }: { ms: number; active: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="my-1.5">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-ink">
        <ChevronRight size={13} className={cn('transition-transform duration-150', open && 'rotate-90')} />
        {active ? <>Thinking<span className="inline-block w-4 text-left">…</span></> : `Thought for ${Math.max(1, Math.round(ms / 1000))}s`}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pl-5 pt-1 text-[12.5px] text-muted">
            The model analyses the project file tree and the request before writing changes.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function EditCard({ n, path, code, working, onOpen }: { n: number; path: string; code: string; working: boolean; onOpen: (p: string) => void }) {
  const [open, setOpen] = useState(false)
  const lines = code ? code.split('\n').length : 0
  return (
    <div className="my-2 overflow-hidden rounded-xl border border-line bg-surface">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-sunken">
        <ChevronRight size={13} className={cn('shrink-0 text-muted transition-transform duration-150', open && 'rotate-90')} />
        <span className="text-[13px] font-medium">Edit #{n}</span>
        <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[11.5px]"><FileCode2 size={11} className="shrink-0" /><span className="truncate">{path}</span></span>
        <span className="flex-1" />
        {working ? <Spinner size={12} /> : <Check size={14} className="text-emerald-500" />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden border-t border-line">
            <div className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-muted">
              <span>{working ? 'Writing…' : `${lines} lines`}</span><span className="flex-1" />
              <button disabled title="Restoring checkpoints isn't supported by the backend yet" className="inline-flex items-center gap-1 opacity-50"><RotateCcw size={11} />Restore</button>
              <button onClick={() => onOpen(path)} className="inline-flex items-center gap-1 transition-colors hover:text-ink"><Eye size={11} />Details</button>
            </div>
            <pre className="max-h-56 overflow-auto bg-sunken px-3 py-2 font-mono text-[11.5px] leading-5">{code.slice(0, 6000)}{code.length > 6000 ? '\n…' : ''}</pre>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Steps({ steps, streaming, onOpenFile }: { steps: Step[]; streaming?: boolean; onOpenFile: (p: string) => void }) {
  let edit = 0
  return (
    <>
      {steps.map((s, i) => {
        if (s.kind === 'message') return s.text ? <Md key={i}>{s.text}</Md> : null
        if (s.kind === 'tool') {
          return (
            <div key={i} className="my-1 flex items-center gap-2 font-mono text-[12px] text-muted">
              {s.open && streaming ? <Spinner size={11} /> : <Check size={12} />}
              <span className="truncate">{s.text || (s.files.length ? `Reading ${s.files.join(', ')}` : 'Reading project files')}</span>
            </div>
          )
        }
        edit += 1
        return <EditCard key={i} n={edit} path={s.path} code={s.code} working={s.open && !!streaming} onOpen={onOpenFile} />
      })}
    </>
  )
}

export function ChatMessages({ msgs, onOpenFile }: { msgs: Msg[]; onOpenFile: (p: string) => void }) {
  const end = useRef<HTMLDivElement>(null)
  const last = msgs[msgs.length - 1]
  const lastSteps = last?.steps
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs.length, lastSteps])

  if (msgs.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-sunken"><Sparkles size={16} /></div>
        <p className="text-[14px] font-medium">Describe what to build</p>
        <p className="mt-1 text-[13px] text-muted">Lovable will plan the change, write the files and start a live preview.</p>
      </div>
    )
  }
  return (
    <div className="space-y-5 px-4 py-4">
      {msgs.map((m) =>
        m.role === 'user' ? (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-line bg-surface px-3.5 py-2 text-[14px] leading-[1.5]">{m.text}</div>
          </div>
        ) : (
          <div key={m.id}>
            {m.thoughtMs !== undefined && <Thought ms={m.thoughtMs} active={!!m.streaming && !m.steps?.length} />}
            <Steps steps={m.steps ?? []} streaming={m.streaming} onOpenFile={onOpenFile} />
            {m.error && <p className="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-500">{m.error}</p>}
            {m.streaming && (m.steps?.length ?? 0) > 0 && <div className="mt-2 flex items-center gap-2 text-[12px] text-muted"><Spinner size={11} />Working…</div>}
          </div>
        ),
      )}
      <div ref={end} />
    </div>
  )
}
