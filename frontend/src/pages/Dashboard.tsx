import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownUp, Check, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Composer, applyMode, type Mode, type Visibility } from '../components/Composer'
import { ProjectCard } from '../components/ProjectCard'
import { PLACEHOLDERS, SUGGESTIONS, TEMPLATES } from '../components/StarterTemplates'
import { Aurora, Modal, Popover, Segmented, Skeleton, Spinner } from '../components/ui'
import { useAuth } from '../context/auth'
import { useData } from '../context/data'
import { api, type ProjectSummary } from '../lib/api'
import { useLocal } from '../lib/local'

type Tab = 'recent' | 'mine' | 'starred' | 'shared' | 'templates'
type Sort = 'edited' | 'created' | 'alpha'
const SORTS: { id: Sort; label: string }[] = [
  { id: 'edited', label: 'Last edited' },
  { id: 'created', label: 'Created' },
  { id: 'alpha', label: 'Alphabetical' },
]

function greeting(name: string) {
  const h = new Date().getHours()
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return `${part}, ${name}. What should we build today?`
}

function projectNameFrom(prompt: string) {
  const t = prompt.trim().replace(/\s+/g, ' ').replace(/^(build|create|make)( me)?( an?| the)? /i, '')
  const s = t.length > 42 ? t.slice(0, 42).replace(/\s+\S*$/, '') : t
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/[.!?…]+$/, '') || 'Untitled project'
}

export default function Dashboard() {
  const { user } = useAuth()
  const { projects, loading, error, refresh, rename, remove } = useData()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()

  const view = params.get('view')
  const tab: Tab = view === 'all' ? 'mine' : view === 'starred' ? 'starred' : view === 'shared' ? 'shared' : view === 'templates' ? 'templates' : 'recent'
  const setTab = (t: Tab) => setParams(t === 'recent' ? {} : { view: t === 'mine' ? 'all' : t })

  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<Mode>('build')
  const [vis, setVis] = useLocal<Visibility>('visibility', 'workspace')
  const [creating, setCreating] = useState(false)
  const [createErr, setCreateErr] = useState<string | null>(null)

  const [starred, setStarred] = useLocal<number[]>('starred', [])
  const [viewed, setViewed] = useLocal<Record<number, number>>('viewed', {})
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('edited')

  const [renaming, setRenaming] = useState<ProjectSummary | null>(null)
  const [renameVal, setRenameVal] = useState('')
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionErr, setActionErr] = useState<string | null>(null)

  const start = async (text: string) => {
    if (!text.trim() || creating) return
    setCreating(true)
    setCreateErr(null)
    try {
      const p = await api.createProject(projectNameFrom(text))
      await refresh()
      nav(`/projects/${p.id}`, { state: { prompt: applyMode(mode, text.trim()), display: text.trim() } })
    } catch (e) {
      setCreateErr(e instanceof Error ? e.message : 'Could not create project')
      setCreating(false)
    }
  }

  const list = useMemo(() => {
    let l = [...projects]
    if (tab === 'starred') l = l.filter((p) => starred.includes(p.id))
    if (tab === 'shared') l = l.filter((p) => p.role !== 'OWNER')
    if (tab === 'recent') l = l.filter((p) => viewed[p.id]).sort((a, b) => (viewed[b.id] ?? 0) - (viewed[a.id] ?? 0))
    if (tab === 'recent' && l.length === 0) l = [...projects].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)).slice(0, 8)
    if (q.trim()) l = l.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()))
    if (tab !== 'recent') {
      l.sort((a, b) => sort === 'alpha' ? a.name.localeCompare(b.name) : sort === 'created' ? +new Date(b.createdAt) - +new Date(a.createdAt) : +new Date(b.updatedAt) - +new Date(a.updatedAt))
    }
    return l
  }, [projects, tab, starred, viewed, q, sort])

  const tabs: { value: Tab; label: string }[] = [
    { value: 'recent', label: 'Recently viewed' },
    { value: 'mine', label: 'My projects' },
    { value: 'starred', label: 'Starred' },
    ...(tab === 'shared' ? [{ value: 'shared' as Tab, label: 'Shared with me' }] : []),
    { value: 'templates', label: 'Templates' },
  ]

  const emptyCopy: Record<string, string> = {
    recent: 'Projects you open will show up here.',
    mine: 'No projects yet. Describe an idea above to create your first one.',
    starred: 'Star a project from its menu to pin it here.',
    shared: 'Projects other people invite you to will appear here.',
  }

  return (
    <div className="min-h-full">
      <section className="relative overflow-hidden border-b border-line/0">
        <Aurora />
        <div className="relative mx-auto flex max-w-[760px] flex-col items-center px-6 pb-14 pt-[14vh]">
          <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="text-center text-[34px] font-semibold leading-[1.1] tracking-display sm:text-[40px]">
            {greeting(user?.name?.split(' ')[0] ?? 'there')}
          </motion.h1>
          <p className="mt-3 text-center text-[15px] text-muted">Describe an app and Lovable will write, run and preview it.</p>
          <div className="mt-8 w-full">
            <Composer
              value={prompt} onChange={setPrompt} onSubmit={() => start(prompt)}
              mode={mode} onMode={setMode} visibility={vis} onVisibility={setVis}
              placeholders={PLACEHOLDERS} busy={creating} onStop={() => {}} autoFocus
            />
            {creating && <p className="mt-3 flex items-center justify-center gap-2 text-[13px] text-muted"><Spinner size={12} />Creating your project…</p>}
            {createErr && <p className="mt-3 text-center text-[13px] text-red-500">{createErr}</p>}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
              <motion.button key={s} whileTap={{ scale: 0.97 }} onClick={() => setPrompt(`Build a ${s.toLowerCase()} `)} className="h-8 rounded-full border border-line bg-surface/80 px-3.5 text-[13px] text-muted transition-colors duration-150 hover:border-ink/25 hover:text-ink">
                {s}
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-[1180px] px-6 pb-16">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Segmented compact value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t.value, label: t.label }))} />
            <div className="flex-1" />
            {tab !== 'templates' && (
              <>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="field !h-8 w-52 !pl-8 text-[13px]" />
                </div>
                <Popover align="right" trigger={({ toggle }) => (
                  <button onClick={toggle} className="btn"><ArrowDownUp size={13} />{SORTS.find((s) => s.id === sort)!.label}</button>
                )}>
                  {(close) => SORTS.map((s) => (
                    <button key={s.id} className="menu-item" onClick={() => { setSort(s.id); close() }}>
                      <span className="flex-1">{s.label}</span>{sort === s.id && <Check size={14} />}
                    </button>
                  ))}
                </Popover>
              </>
            )}
          </div>

          {actionErr && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-500">{actionErr}</p>}

          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              {tab === 'templates' ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {TEMPLATES.map((t) => (
                    <button key={t.id} onClick={() => { setPrompt(t.prompt); window.scrollTo?.(0, 0); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }) }} className="rounded-xl border border-line p-4 text-left transition-colors duration-150 hover:border-ink/25 hover:bg-sunken">
                      <p className="text-[14px] font-medium">{t.name}</p>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-muted">{t.prompt}</p>
                    </button>
                  ))}
                </div>
              ) : loading ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i}><Skeleton className="aspect-[16/10] !rounded-xl" /><Skeleton className="mt-3 h-4 w-2/3" /><Skeleton className="mt-2 h-3 w-1/3" /></div>
                  ))}
                </div>
              ) : error ? (
                <div className="py-14 text-center">
                  <p className="text-[14px] font-medium">Couldn't load projects</p>
                  <p className="mt-1 text-[13px] text-muted">{error}</p>
                  <button className="btn mt-4" onClick={() => void refresh()}>Try again</button>
                </div>
              ) : list.length === 0 ? (
                <div className="py-14 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sunken text-muted"><Plus size={18} /></div>
                  <p className="text-[14px] font-medium">{q ? 'No matches' : 'Nothing here yet'}</p>
                  <p className="mx-auto mt-1 max-w-xs text-[13px] text-muted">{q ? `No project matches "${q}".` : emptyCopy[tab]}</p>
                </div>
              ) : (
                <motion.div
                  key={`${tab}-${list.length}`}
                  initial="hidden" animate="show"
                  variants={{ show: { transition: { staggerChildren: 0.035 } } }}
                  className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                >
                  {list.map((p) => (
                    <ProjectCard
                      key={p.id} p={p} ownerName={p.role === 'OWNER' ? user?.name ?? 'Me' : 'Shared'}
                      starred={starred.includes(p.id)}
                      onStar={() => setStarred((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                      onRename={() => { setRenaming(p); setRenameVal(p.name) }}
                      onDelete={() => setDeleting(p)}
                    />
                  ))}
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      <Modal open={!!renaming} onClose={() => setRenaming(null)} title="Rename project">
        <input className="field" autoFocus value={renameVal} onChange={(e) => setRenameVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && document.getElementById('rename-ok')?.click()} />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn" onClick={() => setRenaming(null)}>Cancel</button>
          <button id="rename-ok" className="btn btn-solid" disabled={busy || !renameVal.trim()} onClick={async () => {
            if (!renaming) return
            setBusy(true); setActionErr(null)
            try { await rename(renaming.id, renameVal.trim()); setRenaming(null) } catch (e) { setActionErr(e instanceof Error ? e.message : 'Rename failed'); setRenaming(null) } finally { setBusy(false) }
          }}>Save</button>
        </div>
      </Modal>
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete project?">
        <p className="text-[13px] text-muted">"{deleting?.name}" will be removed from your projects.</p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn" onClick={() => setDeleting(null)}>Cancel</button>
          <button className="btn !border-red-500 !bg-red-500 text-white hover:!bg-red-600" disabled={busy} onClick={async () => {
            if (!deleting) return
            setBusy(true); setActionErr(null)
            try { await remove(deleting.id); setViewed((v) => { const n = { ...v }; delete n[deleting.id]; return n }) } catch (e) { setActionErr(e instanceof Error ? e.message : 'Delete failed') } finally { setBusy(false); setDeleting(null) }
          }}>Delete</button>
        </div>
      </Modal>
    </div>
  )
}
