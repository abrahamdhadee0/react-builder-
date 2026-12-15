import { AnimatePresence, motion } from 'framer-motion'
import { Brush, ChevronDown, MessageSquareText, MousePointer2, Moon, Play, Sun, Type } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../lib/utils'
import { useTheme } from '../context/theme'
import { Spinner } from './ui'

export type Viewport = 'desktop' | 'tablet' | 'mobile'
export const VIEWPORT_W: Record<Viewport, string> = { desktop: '100%', tablet: '768px', mobile: '390px' }
export type PreviewState = 'idle' | 'booting' | 'ready' | 'error'

export function PreviewPanel({
  url, state, error, viewport, reloadKey, hasFiles, onStart,
}: {
  url: string | null
  state: PreviewState
  error: string | null
  viewport: Viewport
  reloadKey: number
  hasFiles: boolean
  onStart: () => void
}) {
  const { theme, toggle } = useTheme()
  const [tool, setTool] = useState<'select' | 'text' | 'comment' | null>(null)
  const [min, setMin] = useState(false)
  const path = (() => { try { return new URL(url ?? '').pathname } catch { return '/' } })()

  const tools = [
    { id: 'select' as const, label: 'Select elements', icon: MousePointer2 },
    { id: 'text' as const, label: 'Edit text', icon: Type },
    { id: 'comment' as const, label: 'Comments', icon: MessageSquareText },
  ]

  return (
    <div className="relative flex h-full flex-col bg-sunken">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line bg-canvas px-3">
        <div className="flex h-7 min-w-0 flex-1 items-center rounded-md border border-line bg-surface px-2.5 font-mono text-[12px] text-muted">
          <span className="truncate">{url ? path : '/'}</span>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 justify-center overflow-auto p-0">
        <motion.div
          initial={false}
          animate={{ width: VIEWPORT_W[viewport] }}
          transition={{ type: 'spring', stiffness: 260, damping: 32 }}
          className={cn('relative h-full max-w-full bg-white', viewport !== 'desktop' && 'my-0 border-x border-line shadow-pop')}
        >
          {url && state !== 'idle' && state !== 'error' && (
            <iframe key={reloadKey} title="Project preview" src={url} className="h-full w-full border-0 bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals" />
          )}
          <AnimatePresence>
            {state !== 'ready' && (
              <motion.div key={state} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="absolute inset-0 flex flex-col items-center justify-center bg-canvas text-center">
                {state === 'booting' ? (
                  <div className="w-64">
                    <div className="shimmer h-1.5 w-full rounded-full" />
                    <p className="mt-4 flex items-center justify-center gap-2 text-[13px] font-medium"><Spinner size={12} />Starting your preview</p>
                    <p className="mt-1 text-[12px] text-muted">Allocating a runner and installing dependencies. This can take a minute.</p>
                  </div>
                ) : state === 'error' ? (
                  <div className="max-w-xs px-4">
                    <p className="text-[14px] font-medium">Preview failed to start</p>
                    <p className="mt-1 text-[12.5px] text-muted">{error}</p>
                    <button className="btn mt-4" onClick={onStart}>Try again</button>
                  </div>
                ) : (
                  <div className="max-w-xs px-4">
                    <p className="text-[14px] font-medium">{hasFiles ? 'Preview is not running' : 'Nothing to preview yet'}</p>
                    <p className="mt-1 text-[12.5px] text-muted">{hasFiles ? 'Start a runner to see your app live.' : 'Send a prompt and your app will appear here.'}</p>
                    {hasFiles && <button className="btn btn-solid mt-4" onClick={onStart}><Play size={12} />Start preview</button>}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
          <motion.div layout transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-pop">
            <AnimatePresence initial={false}>
              {!min && tools.map((t) => (
                <motion.button
                  key={t.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                  whileTap={{ scale: 0.97 }} onClick={() => setTool((c) => (c === t.id ? null : t.id))}
                  title={t.id === tool ? `${t.label} (on)` : t.label}
                  className={cn('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] transition-colors duration-150', tool === t.id ? 'bg-ink text-canvas' : 'text-muted hover:bg-sunken hover:text-ink')}
                >
                  <t.icon size={13} />{t.label}
                </motion.button>
              ))}
            </AnimatePresence>
            <button onClick={() => setMin((m) => !m)} aria-label={min ? 'Expand toolbar' : 'Minimize toolbar'} className="icon-btn !h-8 !w-8 !rounded-full">{min ? <Brush size={14} /> : <ChevronDown size={14} />}</button>
            <button onClick={toggle} aria-label="Toggle theme" className="icon-btn !h-8 !w-8 !rounded-full">{theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}</button>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
