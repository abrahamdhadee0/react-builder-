import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStore, type AuthResponse, type User } from '../lib/api'

interface AuthCtx {
  user: User | null
  signIn: (username: string, password: string) => Promise<void>
  signUp: (username: string, name: string, password: string) => Promise<void>
  signOut: () => void
}
const Ctx = createContext<AuthCtx | null>(null)
const USER_KEY = 'lovable.user'

function loadUser(): User | null {
  if (!tokenStore.get()) return null
  try { return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as User | null } catch { return null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser)

  const signOut = useCallback(() => {
    tokenStore.clear()
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }, [])

  useEffect(() => { setUnauthorizedHandler(signOut) }, [signOut])

  const accept = (r: AuthResponse) => {
    tokenStore.set(r.token)
    localStorage.setItem(USER_KEY, JSON.stringify(r.user))
    setUser(r.user)
  }

  const value = useMemo<AuthCtx>(() => ({
    user,
    signIn: async (u, p) => accept(await api.login(u, p)),
    signUp: async (u, n, p) => accept(await api.signup(u, n, p)),
    signOut,
  }), [user, signOut])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}
