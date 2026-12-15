import { motion } from 'framer-motion'
import { MoreHorizontal, Pencil, Star, Trash2, ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { ProjectSummary } from '../lib/api'
import { cn, hash, relativeTime } from '../lib/utils'
import { Avatar, Popover } from './ui'

const PALETTES = [
  ['#FFE4DA', '#FFC9B3', '#F9A8C9'],
  ['#E0ECFF', '#C4D9FF', '#F6D3E6'],
  ['#FFEBD6', '#FFD0A8', '#FFB8B8'],
  ['#E6E3FF', '#D3CCFA', '#BFE0FF'],
  ['#DDF3E8', '#C2E8D4', '#E4F0FF'],
]

/** Deterministic wireframe thumbnail (the backend exposes no screenshots). */
function Thumb({ id, name }: { id: number; name: string }) {
  const h = hash(id)
  const p = PALETTES[h % PALETTES.length]
  const hero = h % 3
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: `linear-gradient(135deg, ${p[0]}, ${p[1]} 60%, ${p[2]})` }}>
      <div className="absolute inset-x-[12%] top-[14%] bottom-0 rounded-t-lg border border-black/5 bg-white/85 p-2.5 shadow-sm">
        <div className="flex gap-1"><i className="h-1 w-1 rounded-full bg-black/15" /><i className="h-1 w-1 rounded-full bg-black/15" /><i className="h-1 w-1 rounded-full bg-black/15" /></div>
        <p className="mt-2 truncate text-[10px] font-semibold tracking-display text-black/70">{name}</p>
        <div className="mt-1.5 space-y-1">
          <i className="block h-1 w-4/5 rounded bg-black/10" />
          <i className="block h-1 w-3/5 rounded bg-black/10" />
        </div>
        <div className={cn('mt-2 grid gap-1', hero === 0 ? 'grid-cols-3' : hero === 1 ? 'grid-cols-2' : 'grid-cols-1')}>
          {Array.from({ length: hero === 0 ? 3 : hero === 1 ? 2 : 1 }).map((_, i) => <i key={i} className="block h-6 rounded bg-black/[0.06]" />)}
        </div>
      </div>
    </div>
  )
}

export function ProjectCard({
  p, ownerName, starred, onStar, onRename, onDelete,
}: {
  p: ProjectSummary
  ownerName: string
  starred: boolean
  onStar: () => void
  onRename: () => void
  onDelete: () => void
}) {
  const nav = useNavigate()
  const canEdit = p.role !== 'VIEWER'
  const canDelete = p.role === 'OWNER'
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
      className="group relative"
    >
      <div role="link" tabIndex={0} onClick={() => nav(`/projects/${p.id}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/projects/${p.id}`)} className="block cursor-pointer text-left outline-none">
        <div className="aspect-[16/10] overflow-hidden rounded-xl border border-line transition-colors duration-150 group-hover:border-ink/25 group-focus-within:border-ink/25">
          <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"><Thumb id={p.id} name={p.name} /></div>
        </div>
        <div className="mt-2.5 flex items-center gap-2.5">
          <Avatar name={ownerName} seed={p.id} size={24} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium leading-5">{p.name}</p>
            <p className="truncate text-[12px] leading-4 text-muted">Edited {relativeTime(p.updatedAt)}</p>
          </div>
          {starred && <Star size={13} className="shrink-0 fill-coral text-coral" />}
        </div>
      </div>
      <div className="absolute right-2 top-2 opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover:opacity-100">
        <Popover align="right" trigger={({ toggle }) => (
          <button onClick={(e) => { e.stopPropagation(); toggle() }} aria-label="Project menu" className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-surface/95 text-ink shadow-sm ring-1 ring-line backdrop-blur-sm">
            <MoreHorizontal size={15} />
          </button>
        )}>
          {(close) => (
            <>
              <button className="menu-item" onClick={() => { close(); nav(`/projects/${p.id}`) }}><ExternalLink size={14} />Open</button>
              {canEdit && <button className="menu-item" onClick={() => { close(); onRename() }}><Pencil size={14} />Rename</button>}
              <button className="menu-item" onClick={() => { close(); onStar() }}><Star size={14} />{starred ? 'Unstar' : 'Star'}</button>
              {canDelete && <button className="menu-item text-red-500" onClick={() => { close(); onDelete() }}><Trash2 size={14} />Delete</button>}
            </>
          )}
        </Popover>
      </div>
    </motion.div>
  )
}
