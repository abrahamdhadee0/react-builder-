import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn, hash, initials } from '../lib/utils'

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-label="Lovable">
      <defs>
        <linearGradient id="lg" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#FF6B4A" />
          <stop offset="0.6" stopColor="#F472B6" />
          <stop offset="1" stopColor="#60A5FA" />
        </linearGradient>
      </defs>
      <path fill="url(#lg)" d="M10.500 2.500C15 2.500 18 5.500 18 9.600c0 .8-.1 1.500-.3 2.200 1.400-.8 2.900-1 3.900-1 4.200 0 7.400 3.100 7.400 7.700 0 6.200-6.200 12.800-13.400 14.800a2.700 2.700 0 0 1-1.400 0C7 31.200.9 24.600.9 18.200.9 8 5.100 2.500 10.500 2.500Z" />
    </svg>
  )
}

export function Avatar({ name, seed, size = 24, square }: { name?: string; seed?: string | number; size?: number; square?: boolean }) {
  const hues = ['#FF6B4A', '#F472B6', '#60A5FA', '#FFA372', '#A78BFA', '#34D399']
  const c = hues[hash(seed ?? name ?? '0') % hues.length]
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center font-medium text-white select-none', square ? 'rounded-md' : 'rounded-full')}
      style={{ width: size, height: size, fontSize: size * 0.4, background: c }}
    >
      {initials(name)}
    </span>
  )
}

/** Click-outside popover with animated menu. */
export function Popover({
  trigger, children, align = 'left', side = 'bottom', className,
}: {
  trigger: (p: { open: boolean; toggle: () => void }) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  side?: 'bottom' | 'top'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: side === 'top' ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === 'top' ? 4 : -4, scale: 0.98 }}
            transition={{ duration: 0.12 }}
            className={cn('menu absolute z-50 min-w-[180px]', side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5', align === 'right' ? 'right-0' : 'left-0', className)}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Segmented control with a shared-element sliding pill. */
export function Segmented<T extends string>({
  value, onChange, options, compact,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label?: ReactNode; icon?: ReactNode; title?: string }[]
  compact?: boolean
}) {
  const id = useId()
  return (
    <div className={cn('relative inline-flex rounded-lg bg-sunken p-0.5', compact ? 'h-8' : 'h-9')} role="tablist">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn('relative z-10 inline-flex items-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors duration-150', active ? 'text-ink' : 'text-muted hover:text-ink')}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 -z-10 rounded-md bg-surface shadow-[0_0_0_1px_rgb(var(--line)),0_1px_2px_rgb(0_0_0/0.05)]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <div className="absolute inset-0 bg-black/30" onClick={onClose} />
          <motion.div
            role="dialog" aria-label={title}
            initial={{ y: 8, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-pop"
          >
            <h2 className="mb-3 text-[16px] font-semibold">{title}</h2>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('shimmer rounded-lg', className)} />
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <span className="inline-block rounded-full border-2 border-current border-t-transparent" style={{ width: size, height: size, animation: 'spin 0.7s linear infinite' }} />
}

export function Aurora() {
  const blobs = [
    { c: '#FF6B4A', l: '8%', t: '-10%', s: 520, d: '0s' },
    { c: '#FFA372', l: '34%', t: '-4%', s: 460, d: '-4s' },
    { c: '#F472B6', l: '56%', t: '-12%', s: 520, d: '-8s' },
    { c: '#60A5FA', l: '74%', t: '2%', s: 420, d: '-11s' },
  ]
  return (
    <div className="aurora" aria-hidden>
      {blobs.map((b, i) => (
        <i key={i} style={{ left: b.l, top: b.t, width: b.s, height: b.s, background: b.c, animationDelay: b.d }} />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-canvas to-transparent" />
    </div>
  )
}
