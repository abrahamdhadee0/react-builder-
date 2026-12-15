// Per-browser state for Lovable UI features the backend has no endpoint for yet
// (stars, visibility, recents, workspace name). Never calls the network.
import { useCallback, useSyncExternalStore } from 'react'

function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}

const listeners = new Set<() => void>()
const cache = new Map<string, { raw: string | null; val: unknown }>()

function snapshot<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key)
  const c = cache.get(key)
  if (c && c.raw === raw) return c.val as T
  const val = read<T>(key, fallback)
  cache.set(key, { raw, val })
  return val
}

export function useLocal<T>(key: string, fallback: T): [T, (v: T | ((p: T) => T)) => void] {
  const val = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb) },
    () => snapshot(`lovable.${key}`, fallback),
  )
  const set = useCallback((v: T | ((p: T) => T)) => {
    const k = `lovable.${key}`
    const next = typeof v === 'function' ? (v as (p: T) => T)(snapshot(k, fallback)) : v
    localStorage.setItem(k, JSON.stringify(next))
    listeners.forEach((l) => l())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return [val, set]
}
