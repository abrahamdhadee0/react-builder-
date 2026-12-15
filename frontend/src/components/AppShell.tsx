import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { Sidebar } from './Sidebar'

export function AppShell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('lovable.sidebar') === '1')
  const toggle = () => setCollapsed((c) => { localStorage.setItem('lovable.sidebar', c ? '0' : '1'); return !c })
  return (
    <div className="flex h-full">
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <main className="relative min-w-0 flex-1 overflow-y-auto"><Outlet /></main>
    </div>
  )
}
