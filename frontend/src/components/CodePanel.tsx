import Editor from '@monaco-editor/react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronRight, Copy, File, Folder, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { cn } from '../lib/utils'
import { useTheme } from '../context/theme'
import { Skeleton } from './ui'

interface TNode { name: string; path: string; children: TNode[]; file: boolean }

function buildTree(paths: string[]): TNode[] {
  const root: TNode = { name: '', path: '', children: [], file: false }
  for (const p of paths) {
    const parts = p.split('/').filter(Boolean)
    let cur = root
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join('/')
      let n = cur.children.find((c) => c.name === part)
      if (!n) { n = { name: part, path, children: [], file: i === parts.length - 1 }; cur.children.push(n) }
      cur = n
    })
  }
  const sort = (n: TNode) => { n.children.sort((a, b) => Number(a.file) - Number(b.file) || a.name.localeCompare(b.name)); n.children.forEach(sort) }
  sort(root)
  return root.children
}

const LANG: Record<string, string> = { ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript', json: 'json', css: 'css', html: 'html', md: 'markdown', svg: 'xml', yml: 'yaml', yaml: 'yaml' }
const lang = (p: string) => LANG[p.split('.').pop() ?? ''] ?? 'plaintext'

function TreeRow({ n, depth, openDirs, toggle, active, onPick }: { n: TNode; depth: number; openDirs: Set<string>; toggle: (p: string) => void; active: string | null; onPick: (p: string) => void }) {
  const open = openDirs.has(n.path)
  return (
    <>
      <button
        onClick={() => (n.file ? onPick(n.path) : toggle(n.path))}
        style={{ paddingLeft: 8 + depth * 12 }}
        className={cn('flex h-[26px] w-full items-center gap-1.5 pr-2 text-left font-mono text-[12px] transition-colors duration-100 hover:bg-sunken', active === n.path && 'bg-sunken font-medium')}
      >
        {n.file ? <File size={12} className="shrink-0 text-muted" /> : <ChevronRight size={12} className={cn('shrink-0 text-muted transition-transform duration-150', open && 'rotate-90')} />}
        {!n.file && <Folder size={12} className="shrink-0 text-muted" />}
        <span className="truncate">{n.name}</span>
      </button>
      {!n.file && open && n.children.map((c) => <TreeRow key={c.path} n={c} depth={depth + 1} openDirs={openDirs} toggle={toggle} active={active} onPick={onPick} />)}
    </>
  )
}

export function CodePanel({ projectId, paths, loading, request, refreshKey }: { projectId: number; paths: string[]; loading: boolean; request: { path: string; n: number } | null; refreshKey: number }) {
  const { theme } = useTheme()
  const tree = useMemo(() => buildTree(paths), [paths])
  const [openDirs, setOpenDirs] = useState<Set<string>>(new Set(['src']))
  const [tabs, setTabs] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [cache, setCache] = useState<Record<string, string>>({})
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const pick = (p: string) => {
    setTabs((t) => (t.includes(p) ? t : [...t, p]))
    setActive(p)
    const parts = p.split('/')
    setOpenDirs((s) => { const n = new Set(s); parts.slice(0, -1).forEach((_, i) => n.add(parts.slice(0, i + 1).join('/'))); return n })
  }

  useEffect(() => { if (request) pick(request.path) }, [request])
  useEffect(() => { if (!active && paths.length) pick(paths.find((p) => /src\/(App|main)\.tsx?$/.test(p)) ?? paths[0]) }, [paths, active])
  useEffect(() => { setCache({}) }, [refreshKey])

  useEffect(() => {
    if (!active || cache[active] !== undefined) return
    let dead = false
    setErr(null)
    api.fileContent(projectId, active).then((c) => { if (!dead) setCache((m) => ({ ...m, [active]: c })) }).catch((e: Error) => { if (!dead) setErr(e.message) })
    return () => { dead = true }
  }, [active, cache, projectId])

  const close = (p: string) => {
    setTabs((t) => { const n = t.filter((x) => x !== p); if (active === p) setActive(n[n.length - 1] ?? null); return n })
  }
  const content = active ? cache[active] : undefined

  return (
    <div className="flex h-full min-h-0">
      <div className="w-[220px] shrink-0 overflow-y-auto border-r border-line bg-canvas py-1.5">
        <p className="px-3 pb-1 pt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted">Files</p>
        {loading ? <div className="space-y-1.5 p-3"><Skeleton className="h-4" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div>
          : paths.length === 0 ? <p className="px-3 py-2 text-[12px] text-muted">No files yet. Send a prompt to generate some.</p>
          : tree.map((n) => <TreeRow key={n.path} n={n} depth={0} openDirs={openDirs} toggle={(p) => setOpenDirs((s) => { const x = new Set(s); if (x.has(p)) x.delete(p); else x.add(p); return x })} active={active} onPick={pick} />)}
      </div>
      <div className="flex min-w-0 flex-1 flex-col bg-surface">
        <div className="flex h-9 shrink-0 items-end gap-px overflow-x-auto border-b border-line bg-canvas px-1.5">
          {tabs.map((t) => (
            <div key={t} onClick={() => setActive(t)} className={cn('group relative flex h-8 cursor-pointer items-center gap-1.5 rounded-t-md px-2.5 font-mono text-[12px]', active === t ? 'bg-surface text-ink' : 'text-muted hover:text-ink')}>
              {active === t && <motion.span layoutId="code-tab" className="absolute inset-x-0 top-0 h-[2px] rounded-full bg-coral" />}
              {t.split('/').pop()}
              <button onClick={(e) => { e.stopPropagation(); close(t) }} aria-label={`Close ${t}`} className="rounded p-0.5 opacity-0 hover:bg-sunken group-hover:opacity-100"><X size={11} /></button>
            </div>
          ))}
        </div>
        {active ? (
          <>
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-line px-3 font-mono text-[11.5px] text-muted">
              <span className="truncate">{active.split('/').join('  ›  ')}</span>
              <button
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-sunken hover:text-ink"
                onClick={() => { if (content !== undefined) { void navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1400) } }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={copied ? 'c' : 'n'} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.1 }} className="inline-flex items-center gap-1">
                    {copied ? <Check size={12} /> : <Copy size={12} />}{copied ? 'Copied' : 'Copy'}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>
            <div className="min-h-0 flex-1">
              {err ? <p className="p-4 text-[13px] text-red-500">{err}</p> : content === undefined ? <div className="space-y-2 p-4"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/3" /></div> : (
                <Editor
                  path={active} value={content} language={lang(active)} theme={theme === 'dark' ? 'vs-dark' : 'light'}
                  options={{ readOnly: true, minimap: { enabled: false }, fontSize: 12.5, fontFamily: 'JetBrains Mono, ui-monospace, monospace', scrollBeyondLastLine: false, padding: { top: 10 }, renderLineHighlight: 'none' }}
                />
              )}
            </div>
          </>
        ) : <div className="flex flex-1 items-center justify-center text-[13px] text-muted">Select a file to view it</div>}
      </div>
    </div>
  )
}
