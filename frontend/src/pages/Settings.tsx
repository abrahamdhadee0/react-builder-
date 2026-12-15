import { motion } from 'framer-motion'
import { Github, Database, CreditCard, Mail, MessageSquare, Figma } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { creditsMeter } from '../components/Sidebar'
import { Avatar, Segmented, Spinner } from '../components/ui'
import { useAuth } from '../context/auth'
import { useData } from '../context/data'
import { api } from '../lib/api'
import { useLocal } from '../lib/local'
import { useTheme } from '../context/theme'

type Tab = 'profile' | 'workspace' | 'integrations'

const CONNECTORS = [
  { id: 'github', name: 'GitHub', desc: 'Sync your project code to a repository.', icon: Github },
  { id: 'supabase', name: 'Supabase', desc: 'Add a database and auth to your app.', icon: Database },
  { id: 'stripe', name: 'Stripe', desc: 'Accept payments in generated apps.', icon: CreditCard },
  { id: 'resend', name: 'Resend', desc: 'Send transactional email.', icon: Mail },
  { id: 'slack', name: 'Slack', desc: 'Get build notifications in a channel.', icon: MessageSquare },
  { id: 'figma', name: 'Figma', desc: 'Import designs as a starting point.', icon: Figma },
]

export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const tab = (['profile', 'workspace', 'integrations'].includes(params.get('tab') ?? '') ? params.get('tab') : 'profile') as Tab
  const { user } = useAuth()
  const { sub, projects } = useData()
  const { theme, toggle } = useTheme()
  const meter = creditsMeter(sub)
  const [wsName, setWsName] = useLocal<string>('workspace', '')
  const [connected, setConnected] = useLocal<string[]>('connectors', [])
  const [billingBusy, setBillingBusy] = useState(false)
  const [billingErr, setBillingErr] = useState<string | null>(null)

  const billing = async () => {
    setBillingBusy(true); setBillingErr(null)
    try { window.location.href = (await api.portal()).portalUrl } catch (e) { setBillingErr(e instanceof Error ? e.message : 'Billing is not available right now.'); setBillingBusy(false) }
  }

  return (
    <div className="mx-auto max-w-[720px] px-6 py-10">
      <h1 className="text-[24px] font-semibold tracking-display">Settings</h1>
      <div className="mt-5">
        <Segmented value={tab} onChange={(t) => setParams({ tab: t })} options={[{ value: 'profile', label: 'Profile' }, { value: 'workspace', label: 'Workspace & credits' }, { value: 'integrations', label: 'Integrations' }]} />
      </div>

      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }} className="mt-6 space-y-4">
        {tab === 'profile' && (
          <>
            <section className="rounded-xl border border-line bg-surface p-5">
              <div className="flex items-center gap-3">
                <Avatar name={user?.name} seed={user?.id} size={44} />
                <div><p className="text-[15px] font-medium">{user?.name}</p><p className="text-[13px] text-muted">{user?.username}</p></div>
              </div>
              <dl className="mt-5 grid grid-cols-[120px_1fr] gap-y-3 text-[13px]">
                <dt className="text-muted">User ID</dt><dd className="font-mono">{user?.id}</dd>
                <dt className="text-muted">Email</dt><dd>{user?.username}</dd>
                <dt className="text-muted">Projects</dt><dd>{projects.length}</dd>
              </dl>
            </section>
            <section className="flex items-center justify-between rounded-xl border border-line bg-surface p-5">
              <div><p className="text-[14px] font-medium">Appearance</p><p className="text-[13px] text-muted">Currently using {theme} mode.</p></div>
              <button className="btn" onClick={toggle}>Switch to {theme === 'dark' ? 'light' : 'dark'}</button>
            </section>
          </>
        )}

        {tab === 'workspace' && (
          <>
            <section className="rounded-xl border border-line bg-surface p-5">
              <label className="block text-[13px] font-medium">Workspace name</label>
              <input className="field mt-1.5" value={wsName} placeholder={`${user?.name?.split(' ')[0] ?? 'My'}'s Lovable`} onChange={(e) => setWsName(e.target.value)} />
              <p className="mt-1.5 text-[12px] text-muted">Stored in this browser.</p>
            </section>
            <section className="rounded-xl border border-line bg-surface p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[14px] font-medium">{sub ? `${sub.plan.name} plan` : 'Plan'}</p>
                  <p className="text-[13px] text-muted">{sub ? `${sub.status}${sub.currentPeriodEnd ? ` · renews ${new Date(sub.currentPeriodEnd).toLocaleDateString()}` : ''}` : 'Subscription details are unavailable.'}</p>
                </div>
                <button className="btn btn-solid" disabled={billingBusy} onClick={billing}>{billingBusy ? <Spinner size={12} /> : 'Manage billing'}</button>
              </div>
              {billingErr && <p className="mt-3 text-[13px] text-red-500">{billingErr}</p>}
              <div className="mt-5">
                <div className="mb-1.5 flex justify-between text-[12px] text-muted"><span>Credits used</span><span>{meter.label}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-coral to-[#F472B6]" initial={{ width: 0 }} animate={{ width: `${meter.pct}%` }} transition={{ type: 'spring', stiffness: 100, damping: 20 }} />
                </div>
              </div>
              {sub && (
                <dl className="mt-5 grid grid-cols-[160px_1fr] gap-y-2 text-[13px]">
                  <dt className="text-muted">Max projects</dt><dd>{sub.plan.maxProjects}</dd>
                  <dt className="text-muted">Tokens per day</dt><dd>{sub.plan.unlimitedAi ? 'Unlimited' : sub.plan.maxTokensPerDay.toLocaleString()}</dd>
                </dl>
              )}
            </section>
          </>
        )}

        {tab === 'integrations' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {CONNECTORS.map((c) => {
              const on = connected.includes(c.id)
              return (
                <div key={c.id} className="flex flex-col rounded-xl border border-line bg-surface p-4">
                  <div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sunken"><c.icon size={16} /></span><p className="text-[14px] font-medium">{c.name}</p></div>
                  <p className="mt-2 flex-1 text-[13px] text-muted">{c.desc}</p>
                  <button className={on ? 'btn mt-3 self-start' : 'btn btn-solid mt-3 self-start'} onClick={() => setConnected((l) => (on ? l.filter((x) => x !== c.id) : [...l, c.id]))}>{on ? 'Connected' : 'Connect'}</button>
                </div>
              )
            })}
            <p className="text-[12px] text-muted sm:col-span-2">Connector status is saved locally until the backend adds integrations.</p>
          </div>
        )}
      </motion.div>
    </div>
  )
}
