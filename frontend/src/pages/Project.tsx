import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Code2, Copy, ExternalLink, Eye, Monitor, PanelLeftClose, PanelLeftOpen, Pencil, RefreshCw, Share2, Smartphone, Star, Tablet, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ChatMessages, type Msg } from '../components/ChatPanel'
import { CodePanel } from '../components/CodePanel'
import { Composer, applyMode, type Mode } from '../components/Composer'
import { PreviewPanel, type PreviewState, type Viewport } from '../components/PreviewPanel'
import { Avatar, Logo, Modal, Popover, Segmented, Skeleton, Spinner } from '../components/ui'
import { useData } from '../context/data'
import { api, streamChat, type Member, type ProjectRole, type ProjectSummary } from '../lib/api'
import { useLocal } from '../lib/local'
import { eventsToSteps, parseStream } from '../lib/parser'
import { cn } from '../lib/utils'

const previewKey = (id: number) => `lovable.preview.${id}`

export default function ProjectPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const nav = useNavigate()
  const loc = useLocation()
  const { rename, remove, refresh } = useData()

  const [project, setProject] = useState<ProjectSummary | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [input, setInput] = useState('')
  const [mode, setMode] = useState<Mode>('build')
  const [streaming, setStreaming] = useState(false)
  const abort = useRef<AbortController | null>(null)

  const [view, setView] = useState<'preview' | 'code'>('preview')
  const [viewport, setViewport] = useState<Viewport>('desktop')
  const [paths, setPaths] = useState<string[]>([])
  const [filesLoading, setFilesLoading] = useState(true)
  const [codeReq, setCodeReq] = useState<{ path: string; n: number } | null>(null)
  const [filesVersion, setFilesVersion] = useState(0)

  const [previewUrl, setPreviewUrl] = useState<string | null>(() => sessionStorage.getItem(previewKey(id)))
  const [pState, setPState] = useState<PreviewState>(() => (sessionStorage.getItem(previewKey(id)) ? 'ready' : 'idle'))
  const [pError, setPError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [splitPct, setSplitPct] = useLocal<number>('split', 34)
  const [chatHidden, setChatHidden] = useState(false)
  const dragging = useRef(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  const [renameOpen, setRenameOpen] = useState(false)
  const [renameVal, setRenameVal] = useState('')
  const [delOpen, setDelOpen] = useState(false)
  const [starred, setStarred] = useLocal<number[]>('starred', [])
  const [, setViewed] = useLocal<Record<number, number>>('viewed', {})

  const loadFiles = useCallback(async () => {
    try {
      const r = await api.files(id)
      setPaths(r.files.map((f) => f.path).sort())
      setFilesVersion((v) => v + 1)
    } catch { /* new project has no files yet */ } finally { setFilesLoading(false) }
  }, [id])

  const startPreview = useCallback(async () => {
    setPState('booting'); setPError(null)
    try {
      const { previewUrl: u } = await api.deploy(id)
      sessionStorage.setItem(previewKey(id), u)
      setPreviewUrl(u)
      // the dev server needs a moment after the pod is routed (npm install + vite boot)
      setTimeout(() => { setPState('ready'); setReloadKey((k) => k + 1) }, 9000)
    } catch (e) {
      setPError(e instanceof Error ? e.message : 'Could not start the preview')
      setPState('error')
    }
  }, [id])

  // initial load
  useEffect(() => {
    setViewed((v) => ({ ...v, [id]: Date.now() }))
    api.project(id).then(setProject).catch((e: Error) => setLoadErr(e.message))
    void loadFiles()
    api.chatHistory(id).then((h) => {
      setMsgs(h.map((m) => {
        const user = /user/i.test(m.role)
        if (user) return { id: `h${m.id}`, role: 'user' as const, text: m.content ?? '' }
        const steps = m.events?.length ? eventsToSteps(m.events, m.content) : parseStream(m.content ?? '')
        return { id: `h${m.id}`, role: 'assistant' as const, steps }
      }))
    }).catch(() => { /* empty history */ }).finally(() => setHistoryLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const send = useCallback(async (raw: string, display?: string) => {
    const text = raw.trim()
    if (!text || streaming) return
    const uid = `u${Date.now()}`, aid = `a${Date.now()}`
    const t0 = Date.now()
    setMsgs((m) => [...m, { id: uid, role: 'user', text: display ?? text }, { id: aid, role: 'assistant', streaming: true, steps: [], thoughtMs: 0 }])
    setStreaming(true)
    const ac = new AbortController()
    abort.current = ac
    let buf = ''
    let first = true
    const patch = (p: Partial<Msg>) => setMsgs((m) => m.map((x) => (x.id === aid ? { ...x, ...p } : x)))
    try {
      await streamChat(text, id, (chunk) => {
        buf += chunk
        const steps = parseStream(buf)
        if (first) { first = false; patch({ thoughtMs: Date.now() - t0, steps }) } else patch({ steps })
      }, ac.signal)
      patch({ streaming: false, steps: parseStream(buf).map((s) => ({ ...s, open: false })) })
      await loadFiles()
      void api.project(id).then(setProject).catch(() => {})
      void refresh()
      if (/<file /.test(buf) && !previewUrl) void startPreview()
      else if (/<file /.test(buf)) setReloadKey((k) => k + 1)
    } catch (e) {
      const aborted = ac.signal.aborted
      patch({ streaming: false, steps: parseStream(buf).map((s) => ({ ...s, open: false })), error: aborted ? undefined : e instanceof Error ? e.message : 'Generation failed' })
      if (buf) void loadFiles()
    } finally {
      setStreaming(false)
      abort.current = null
    }
  }, [id, streaming, loadFiles, previewUrl, startPreview, refresh])

  // auto-send the prompt handed over from the dashboard
  const handedOver = useRef(false)
  useEffect(() => {
    const st = loc.state as { prompt?: string; display?: string } | null
    if (st?.prompt && !handedOver.current) {
      handedOver.current = true
      window.history.replaceState({}, '')
      void send(st.prompt, st.display)
    }
  }, [loc.state, send])

  // draggable divider
  useEffect(() => {
    const move = (e: MouseEvent) => {
      if (!dragging.current || !bodyRef.current) return
      const r = bodyRef.current.getBoundingClientRect()
      setSplitPct(Math.min(60, Math.max(22, ((e.clientX - r.left) / r.width) * 100)))
    }
    const up = () => { dragging.current = false; document.body.style.cursor = ''; document.body.style.userSelect = '' }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
  }, [setSplitPct])

  const [chatDock, setChatDock] = useState(false)
  useEffect(() => { setChatDock(false) }, [id])

  const openFile = (p: string) => { setView('code'); setCodeReq({ path: p, n: Date.now() }) }
  const hasFiles = paths.length > 0
  const isStarred = starred.includes(id)
  const canEdit = project ? project.role !== 'VIEWER' : true

  const header = useMemo(() => project?.name ?? (loadErr ? 'Project' : 'Loading…'), [project, loadErr])

  if (loadErr && !project) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <Logo size={28} />
        <p className="text-[15px] font-medium">Couldn't open this project</p>
        <p className="max-w-sm text-[13px] text-muted">{loadErr}</p>
        <Link to="/dashboard" className="btn btn-solid">Back to dashboard</Link>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <header className="grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-line bg-canvas px-3">
        <div className="flex min-w-0 items-center gap-1">
          <Link to="/dashboard" aria-label="Back to dashboard" className="icon-btn !w-9"><Logo size={18} /></Link>
          <Popover trigger={({ toggle }) => (
            <button onClick={toggle} className="flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium transition-colors duration-150 hover:bg-sunken">
              <span className="truncate">{header}</span><ChevronDown size={13} className="shrink-0 text-muted" />
            </button>
          )}>
            {(close) => (
              <div className="w-52">
                <button className="menu-item" onClick={() => { close(); nav('/dashboard') }}><PanelLeftOpen size={14} />Back to dashboard</button>
                {canEdit && <button className="menu-item" onClick={() => { close(); setRenameVal(project?.name ?? ''); setRenameOpen(true) }}><Pencil size={14} />Rename project</button>}
                <button className="menu-item" onClick={() => { close(); setStarred((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])) }}><Star size={14} className={cn(isStarred && 'fill-coral text-coral')} />{isStarred ? 'Unstar' : 'Star'}</button>
                <button className="menu-item" onClick={() => { close(); nav('/settings') }}><Eye size={14} />Settings</button>
                {project?.role === 'OWNER' && <button className="menu-item text-red-500" onClick={() => { close(); setDelOpen(true) }}><Trash2 size={14} />Delete project</button>}
              </div>
            )}
          </Popover>
        </div>

        <Segmented compact value={view} onChange={setView} options={[
          { value: 'preview', label: 'Preview', icon: <Eye size={13} /> },
          { value: 'code', label: 'Code', icon: <Code2 size={13} /> },
        ]} />

        <div className="flex items-center justify-end gap-1">
          <AnimatePresence initial={false}>
            {view === 'preview' && (
              <motion.div initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }} transition={{ duration: 0.15 }} className="flex items-center gap-1">
                <Segmented compact value={viewport} onChange={setViewport} options={[
                  { value: 'desktop', icon: <Monitor size={14} />, title: 'Desktop' },
                  { value: 'tablet', icon: <Tablet size={14} />, title: 'Tablet' },
                  { value: 'mobile', icon: <Smartphone size={14} />, title: 'Mobile' },
                ]} />
                <button className="icon-btn" aria-label="Refresh preview" title="Refresh preview" onClick={() => setReloadKey((k) => k + 1)}><RefreshCw size={14} /></button>
                <button className="icon-btn" aria-label="Open preview in new tab" title="Open in new tab" disabled={!previewUrl} onClick={() => previewUrl && window.open(previewUrl, '_blank', 'noopener')}><ExternalLink size={14} /></button>
              </motion.div>
            )}
          </AnimatePresence>
          <SharePopover id={id} previewUrl={previewUrl} onPublish={startPreview} publishing={pState === 'booting'} canManage={project?.role === 'OWNER'} />
        </div>
      </header>

      <div ref={bodyRef} className="flex min-h-0 flex-1">
        <AnimatePresence initial={false}>
          {!chatHidden && (
            <motion.section
              key="chat" initial={{ width: 0, opacity: 0 }} animate={{ width: `${splitPct}%`, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
              transition={dragging.current ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 40 }}
              className="flex min-w-0 shrink-0 flex-col overflow-hidden bg-canvas"
              style={{ width: `${splitPct}%` }}
            >
              <div className="min-h-0 flex-1 overflow-y-auto">
                {historyLoading ? <div className="space-y-3 p-4"><Skeleton className="ml-auto h-9 w-2/3" /><Skeleton className="h-24" /></div> : <ChatMessages msgs={msgs} onOpenFile={openFile} />}
              </div>
              <div className="shrink-0 p-3">
                <Composer
                  value={input} onChange={setInput} mode={mode} onMode={setMode} minRows={1}
                  placeholder={canEdit ? 'Ask Lovable…' : 'You have view-only access'} disabled={!canEdit}
                  busy={streaming} onStop={() => abort.current?.abort()}
                  onSubmit={() => { const t = input; setInput(''); void send(applyMode(mode, t), t) }}
                />
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {!chatHidden && (
          <div
            role="separator" aria-orientation="vertical"
            onMouseDown={() => { dragging.current = true; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none' }}
            className="group relative z-10 w-px shrink-0 cursor-col-resize bg-line"
          >
            <span className="absolute inset-y-0 -left-1.5 -right-1.5 transition-colors duration-150 group-hover:bg-coral/20" />
          </div>
        )}

        <section className="relative min-w-0 flex-1">
          <button
            onClick={() => { setChatHidden((h) => !h); setChatDock((d) => !d) }}
            title={chatHidden ? 'Show chat' : 'Collapse chat'} aria-label={chatDock ? 'Show chat' : 'Collapse chat'}
            className="absolute left-2 top-1.5 z-20 icon-btn !h-7 !w-7 bg-canvas/80 backdrop-blur-sm"
            style={{ top: view === 'preview' ? 6 : 4 }}
          >
            {chatHidden ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          </button>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="h-full">
              {view === 'preview' ? (
                <PreviewPanel url={previewUrl} state={pState} error={pError} viewport={viewport} reloadKey={reloadKey} hasFiles={hasFiles} onStart={startPreview} />
              ) : (
                <CodePanel projectId={id} paths={paths} loading={filesLoading} request={codeReq} refreshKey={filesVersion} />
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>

      <Modal open={renameOpen} onClose={() => setRenameOpen(false)} title="Rename project">
        <input className="field" autoFocus value={renameVal} onChange={(e) => setRenameVal(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn" onClick={() => setRenameOpen(false)}>Cancel</button>
          <button className="btn btn-solid" disabled={!renameVal.trim()} onClick={async () => {
            try { await rename(id, renameVal.trim()); setProject((p) => (p ? { ...p, name: renameVal.trim() } : p)) } catch { /* surfaced by unchanged title */ }
            setRenameOpen(false)
          }}>Save</button>
        </div>
      </Modal>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Delete project?">
        <p className="text-[13px] text-muted">This removes "{project?.name}" from your projects.</p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn" onClick={() => setDelOpen(false)}>Cancel</button>
          <button className="btn !border-red-500 !bg-red-500 text-white hover:!bg-red-600" onClick={async () => { try { await remove(id); nav('/dashboard') } catch { setDelOpen(false) } }}>Delete</button>
        </div>
      </Modal>
    </div>
  )
}

function SharePopover({ id, previewUrl, onPublish, publishing, canManage }: { id: number; previewUrl: string | null; onPublish: () => void; publishing: boolean; canManage: boolean }) {
  const [members, setMembers] = useState<Member[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<ProjectRole>('VIEWER')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = () => { api.members(id).then(setMembers).catch(() => setMembers([])) }

  return (
    <Popover align="right" className="w-[320px]" trigger={({ toggle, open }) => (
      <motion.button whileTap={{ scale: 0.97 }} className="btn btn-solid ml-1" onClick={() => { if (!open) load(); toggle() }}><Share2 size={13} />Share</motion.button>
    )}>
      {() => (
        <div className="space-y-3 p-2">
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-muted">Preview link</p>
            <div className="flex gap-1.5">
              <input readOnly value={previewUrl ?? 'Not published yet'} className="field !h-8 font-mono !text-[12px]" />
              <button className="btn" disabled={!previewUrl} onClick={() => { if (previewUrl) { void navigator.clipboard.writeText(previewUrl); setCopied(true); setTimeout(() => setCopied(false), 1400) } }}>{copied ? <Check size={13} /> : <Copy size={13} />}</button>
            </div>
            <button className="btn mt-2 w-full" disabled={publishing} onClick={onPublish}>{publishing ? <Spinner size={12} /> : previewUrl ? 'Redeploy preview' : 'Publish preview'}</button>
          </div>
          <div className="h-px bg-line" />
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-muted">People with access</p>
            <ul className="max-h-36 space-y-1 overflow-y-auto">
              {members.map((m) => (
                <li key={m.userId} className="flex items-center gap-2">
                  <Avatar name={m.name} seed={m.userId} size={22} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px]">{m.name}</span><span className="block truncate text-[11px] text-muted">{m.username}</span></span>
                  <span className="text-[11px] capitalize text-muted">{m.projectRole.toLowerCase()}</span>
                  {canManage && m.projectRole !== 'OWNER' && <button aria-label="Remove" className="text-muted hover:text-ink" onClick={() => api.removeMember(id, m.userId).then(load).catch((e: Error) => setErr(e.message))}><X size={12} /></button>}
                </li>
              ))}
            </ul>
            {canManage && (
              <form className="mt-2 flex gap-1.5" onSubmit={async (e) => {
                e.preventDefault(); if (!email.trim()) return
                setBusy(true); setErr(null)
                try { await api.invite(id, email.trim(), role); setEmail(''); load() } catch (x) { setErr(x instanceof Error ? x.message : 'Could not invite') } finally { setBusy(false) }
              }}>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Invite by email" className="field !h-8 !text-[12.5px]" />
                <select value={role} onChange={(e) => setRole(e.target.value as ProjectRole)} className="h-8 rounded-lg border border-line bg-surface px-1.5 text-[12px]">
                  <option value="VIEWER">Viewer</option><option value="EDITOR">Editor</option>
                </select>
                <button className="btn btn-solid" disabled={busy}>Add</button>
              </form>
            )}
            {err && <p className="mt-1.5 text-[12px] text-red-500">{err}</p>}
          </div>
        </div>
      )}
    </Popover>
  )
}
