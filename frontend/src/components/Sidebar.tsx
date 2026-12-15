import { motion } from 'framer-motion'
import { Check, ChevronsUpDown, Clock, FolderKanban, Home, LayoutTemplate, LogOut, Moon, PanelLeft, Settings, Share2, Star, Sun, Zap } from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth'
import { useData } from '../context/data'
import { useTheme } from '../context/theme'
import { useLocal } from '../lib/local'
import { cn } from '../lib/utils'
import { Avatar, Logo, Popover } from './ui'

const NAV = [
  { to: '/dashboard', label: 'Home', icon: Home, view: null },
  { to: '/dashboard?view=all', label: 'All Projects', icon: FolderKanban, view: 'all' },
  { to: '/dashboard?view=recent', label: 'Recent', icon: Clock, view: 'recent' },
  { to: '/dashboard?view=starred', label: 'Starred', icon: Star, view: 'starred' },
  { to: '/dashboard?view=shared', label: 'Shared with me', icon: Share2, view: 'shared' },
  { to: '/dashboard?view=templates', label: 'Templates', icon: LayoutTemplate, view: 'templates' },
]

export function creditsMeter(sub: ReturnType<typeof useData>['sub']) {
  if (!sub) return { used: 0, limit: 0, pct: 0, label: 'Credits unavailable', unlimited: false }
  const limit = sub.plan.maxTokensPerDay
  const used = sub.tokensUsedThisCycle
  const unlimited = sub.plan.unlimitedAi
  const pct = unlimited ? 100 : limit > 0 ? Math.min(100, (used / limit) * 100) : 0
  return { used, limit, pct, unlimited, label: unlimited ? 'Unlimited AI' : `${used.toLocaleString()} / ${limit.toLocaleString()} tokens` }
}

function Meter({ pct }: { pct: number }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-line">
      <motion.div className="h-full rounded-full bg-gradient-to-r from-coral to-[#F472B6]" initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
    </div>
  )
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { user, signOut } = useAuth()
  const { sub } = useData()
  const { theme, toggle } = useTheme()
  const nav = useNavigate()
  const loc = useLocation()
  const [wsName] = useLocal<string>('workspace', '')
  const meter = creditsMeter(sub)
  const wsLabel = wsName || `${user?.name?.split(' ')[0] ?? 'My'}'s Lovable`
  const plan = sub?.plan.name ?? 'Free'
  const currentView = new URLSearchParams(loc.search).get('view')

  const isActive = (view: string | null) => loc.pathname === '/dashboard' && currentView === view

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 60 : 240 }}
      transition={{ type: 'spring', stiffness: 420, damping: 40 }}
      className="relative z-30 flex h-full shrink-0 flex-col border-r border-line bg-sunken/60"
    >
      <div className={cn('flex h-12 items-center px-3', collapsed ? 'justify-center' : 'justify-between')}>
        {!collapsed && <button onClick={() => nav('/dashboard')} className="flex items-center gap-2 pl-1 text-[15px] font-semibold tracking-display"><Logo size={20} />Lovable</button>}
        <button onClick={onToggle} className="icon-btn" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><PanelLeft size={16} /></button>
      </div>

      <div className="px-2 pb-1">
        <Popover className="w-[224px]" trigger={({ toggle: t }) => (
          <button onClick={t} className={cn('flex w-full items-center gap-2 rounded-lg p-1.5 text-left transition-colors duration-150 hover:bg-sunken', collapsed && 'justify-center')}>
            <Avatar name={wsLabel} seed={wsLabel} size={26} square />
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium leading-4">{wsLabel}</span>
                  <span className="block text-[11px] leading-4 text-muted">{plan} plan</span>
                </span>
                <ChevronsUpDown size={13} className="text-muted" />
              </>
            )}
          </button>
        )}>
          {(close) => (
            <div className="p-1">
              <div className="flex items-center gap-2 px-1.5 py-1.5">
                <Avatar name={wsLabel} seed={wsLabel} size={28} square />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{wsLabel}</p>
                  <span className="rounded bg-sunken px-1.5 text-[11px] text-muted">{plan}</span>
                </div>
                <Check size={14} />
              </div>
              <div className="my-1.5 rounded-lg bg-sunken p-2">
                <div className="mb-1.5 flex justify-between text-[11px] text-muted"><span>Credits</span><span>{meter.label}</span></div>
                <Meter pct={meter.pct} />
              </div>
              <button className="menu-item" onClick={() => { close(); nav('/settings?tab=workspace') }}><Zap size={14} />Upgrade plan</button>
              <button className="menu-item" onClick={() => { close(); nav('/settings?tab=workspace') }}><Settings size={14} />Workspace settings</button>
            </div>
          )}
        </Popover>
      </div>

      <nav className="mt-1 flex-1 space-y-0.5 px-2">
        {NAV.map((n) => {
          const active = isActive(n.view)
          return (
            <NavLink
              key={n.label}
              to={n.to}
              title={collapsed ? n.label : undefined}
              className={cn('relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors duration-150', collapsed && 'justify-center px-0', active ? 'font-medium text-ink' : 'text-muted hover:bg-sunken hover:text-ink')}
            >
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-lg bg-surface shadow-[0_0_0_1px_rgb(var(--line))]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <n.icon size={16} className="relative" />
              {!collapsed && <span className="relative">{n.label}</span>}
            </NavLink>
          )
        })}
        <NavLink
          to="/settings"
          title={collapsed ? 'Settings' : undefined}
          className={cn('relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors duration-150', collapsed && 'justify-center px-0', loc.pathname === '/settings' ? 'font-medium text-ink' : 'text-muted hover:bg-sunken hover:text-ink')}
        >
          {loc.pathname === '/settings' && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-lg bg-surface shadow-[0_0_0_1px_rgb(var(--line))]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <Settings size={16} className="relative" />
          {!collapsed && <span className="relative">Settings</span>}
        </NavLink>
      </nav>

      <div className="space-y-1.5 p-2">
        {!collapsed ? (
          <button onClick={() => nav('/settings?tab=workspace')} className="block w-full rounded-lg border border-line bg-surface p-2.5 text-left transition-colors duration-150 hover:bg-canvas">
            <div className="mb-1.5 flex items-center justify-between text-[12px]"><span className="font-medium">Credits</span><span className="text-muted">{meter.unlimited ? '∞' : `${Math.round(meter.pct)}%`}</span></div>
            <Meter pct={meter.pct} />
          </button>
        ) : (
          <div className="px-2"><Meter pct={meter.pct} /></div>
        )}
        <div className={cn('flex items-center gap-1', collapsed && 'flex-col')}>
          <Popover side="top" className="w-52" trigger={({ toggle: t }) => (
            <button onClick={t} className={cn('flex items-center gap-2 rounded-lg p-1.5 text-left transition-colors duration-150 hover:bg-sunken', collapsed ? 'justify-center' : 'min-w-0 flex-1')}>
              <Avatar name={user?.name} seed={user?.id} size={26} />
              {!collapsed && <span className="min-w-0"><span className="block truncate text-[13px] font-medium leading-4">{user?.name}</span><span className="block truncate text-[11px] leading-4 text-muted">{user?.username}</span></span>}
            </button>
          )}>
            {(close) => (
              <>
                <div className="px-2.5 py-1.5"><p className="truncate text-[13px] font-medium">{user?.name}</p><p className="truncate text-[12px] text-muted">{user?.username}</p></div>
                <div className="my-1 h-px bg-line" />
                <button className="menu-item" onClick={() => { close(); nav('/settings') }}><Settings size={14} />Account settings</button>
                <button className="menu-item" onClick={() => { close(); signOut(); nav('/login') }}><LogOut size={14} />Sign out</button>
              </>
            )}
          </Popover>
          <button onClick={toggle} className="icon-btn" aria-label="Toggle theme" title="Toggle theme">{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
        </div>
      </div>
    </motion.aside>
  )
}
