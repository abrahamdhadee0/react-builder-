import { motion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Aurora, Logo, Spinner } from '../components/ui'
import { useAuth } from '../context/auth'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { user, signIn, signUp } = useAuth()
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const signup = mode === 'signup'

  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Enter a valid email address.')
    if (password.length < 4) return setErr('Password must be at least 4 characters.')
    if (signup && (name.trim().length < 1 || name.trim().length > 30)) return setErr('Name must be 1–30 characters.')
    setBusy(true)
    try {
      if (signup) await signUp(email.trim(), name.trim(), password)
      else await signIn(email.trim(), password)
      nav('/dashboard', { replace: true })
    } catch (ex) {
      setErr(ex instanceof Error && ex.message ? ex.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden px-4 py-10">
      <Aurora />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="relative w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center">
          <Logo size={34} />
          <h1 className="mt-4 text-[24px] font-semibold tracking-display">{signup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-1 text-[14px] text-muted">{signup ? 'Start building with Lovable' : 'Log in to continue building'}</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-composer" noValidate>
          {err && <div role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-600 dark:text-red-400">{err}</div>}
          {signup && (
            <label className="block"><span className="mb-1 block text-[13px] font-medium">Name</span>
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus /></label>
          )}
          <label className="block"><span className="mb-1 block text-[13px] font-medium">Email</span>
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus={!signup} /></label>
          <label className="block"><span className="mb-1 block text-[13px] font-medium">Password</span>
            <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
          <motion.button whileTap={{ scale: 0.98 }} disabled={busy} className="btn btn-solid !h-10 w-full text-[14px]">
            {busy ? <Spinner /> : signup ? 'Create account' : 'Log in'}
          </motion.button>
        </form>
        <p className="mt-5 text-center text-[13px] text-muted">
          {signup ? 'Already have an account? ' : "Don't have an account? "}
          <Link to={signup ? '/login' : '/signup'} className="font-medium text-ink underline underline-offset-4">{signup ? 'Log in' : 'Sign up'}</Link>
        </p>
      </motion.div>
    </div>
  )
}
