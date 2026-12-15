import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type ProjectSummary, type Subscription } from '../lib/api'
import { useAuth } from './auth'

interface DataCtx {
  projects: ProjectSummary[]
  loading: boolean
  error: string | null
  sub: Subscription | null
  refresh: () => Promise<void>
  rename: (id: number, name: string) => Promise<void>
  remove: (id: number) => Promise<void>
}
const Ctx = createContext<DataCtx | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setProjects(await api.projects())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load projects')
    } finally {
      setLoading(false)
    }
    // subscription is optional: billing may be unconfigured, never block the UI on it
    api.subscription().then(setSub).catch(() => setSub(null))
  }, [])

  useEffect(() => { if (user) void refresh() }, [user, refresh])

  const value = useMemo<DataCtx>(() => ({
    projects, loading, error, sub, refresh,
    rename: async (id, name) => {
      await api.renameProject(id, name)
      setProjects((ps) => ps.map((p) => (p.id === id ? { ...p, name, updatedAt: new Date().toISOString() } : p)))
    },
    remove: async (id) => {
      await api.deleteProject(id)
      setProjects((ps) => ps.filter((p) => p.id !== id))
    },
  }), [projects, loading, error, sub, refresh])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useData outside DataProvider')
  return c
}
