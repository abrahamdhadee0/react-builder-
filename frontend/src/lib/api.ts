// All calls go through the api-gateway (proxied by Vite in dev, nginx in prod).
// Gateway JWT filter expects `Authorization: Bearer <token>` on every non-public route.

export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api'
const TOKEN_KEY = 'lovable.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let onUnauthorized: () => void = () => {}
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn }

export interface User { id: number; username: string; name: string }
export interface AuthResponse { token: string; user: User }
export type ProjectRole = 'OWNER' | 'EDITOR' | 'VIEWER'
export interface ProjectSummary { id: number; name: string; createdAt: string; updatedAt: string; role: ProjectRole }
export interface ProjectResponse { id: number; name: string; createdAt: string; updatedAt: string }
export interface Plan { id: number; name: string; maxProjects: number; maxTokensPerDay: number; unlimitedAi: boolean; price: string }
export interface Subscription { plan: Plan; status: string; currentPeriodEnd: string | null; tokensUsedThisCycle: number }
export interface Member { userId: number; username: string; name: string; projectRole: ProjectRole; invitedAt: string }
export type ChatEventType = 'THOUGHT' | 'MESSAGE' | 'FILE_EDIT' | 'TOOL_LOG'
export interface ChatEvent { id: number; type: ChatEventType; sequenceOrder: number; content: string | null; filePath: string | null; metadata: string | null }
export interface ChatMessage { id: number; role: string; events: ChatEvent[] | null; content: string | null; tokensUsed: number | null; createdAt: string }

function headers(extra?: HeadersInit, auth = true): Headers {
  const h = new Headers(extra)
  const t = auth ? tokenStore.get() : null
  if (t) h.set('Authorization', `Bearer ${t}`)
  return h
}

async function toError(res: Response): Promise<ApiError> {
  let msg = res.statusText || `Request failed (${res.status})`
  try {
    const body = await res.json()
    msg = body.message || body.error || body.detail || msg
  } catch { /* not json */ }
  return new ApiError(res.status, msg)
}

async function request<T>(path: string, init: RequestInit = {}, opts: { text?: boolean; auth?: boolean } = {}): Promise<T> {
  const h = headers(init.headers, opts.auth !== false)
  if (init.body && !h.has('Content-Type')) h.set('Content-Type', 'application/json')
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers: h })
  if (!res.ok) {
    if (res.status === 401 && opts.auth !== false) onUnauthorized()
    throw await toError(res)
  }
  if (res.status === 204) return undefined as T
  return (opts.text ? await res.text() : await res.json()) as T
}

const json = (body: unknown) => JSON.stringify(body)

export const api = {
  login: (username: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: json({ username, password }) }, { auth: false }),
  signup: (username: string, name: string, password: string) =>
    request<AuthResponse>('/auth/signup', { method: 'POST', body: json({ username, name, password }) }, { auth: false }),

  subscription: () => request<Subscription>('/me/subscription'),
  checkout: (planId: number) => request<{ checkoutUrl: string }>('/payments/checkout', { method: 'POST', body: json({ planId }) }),
  portal: () => request<{ portalUrl: string }>('/payments/portal', { method: 'POST' }),

  projects: () => request<ProjectSummary[]>('/projects'),
  project: (id: number) => request<ProjectSummary>(`/projects/${id}`),
  createProject: (name: string) => request<ProjectResponse>('/projects', { method: 'POST', body: json({ name }) }),
  renameProject: (id: number, name: string) => request<ProjectResponse>(`/projects/${id}`, { method: 'PATCH', body: json({ name }) }),
  deleteProject: (id: number) => request<void>(`/projects/${id}`, { method: 'DELETE' }),
  deploy: (id: number) => request<{ previewUrl: string }>(`/projects/${id}/deploy`, { method: 'POST' }),

  files: (id: number) => request<{ files: { path: string }[] }>(`/projects/${id}/files`),
  fileContent: (id: number, path: string) =>
    request<string>(`/projects/${id}/files/content?path=${encodeURIComponent(path)}`, {}, { text: true }),

  members: (id: number) => request<Member[]>(`/projects/${id}/members`),
  invite: (id: number, username: string, role: ProjectRole) =>
    request<Member>(`/projects/${id}/members`, { method: 'POST', body: json({ username, role }) }),
  removeMember: (id: number, memberId: number) => request<void>(`/projects/${id}/members/${memberId}`, { method: 'DELETE' }),

  chatHistory: (id: number) => request<ChatMessage[]>(`/chat/projects/${id}`),
}

/**
 * POST /chat/stream -> Server-Sent Events, each `data:` is {"text": "<chunk>"}.
 * Chunks concatenate into the tagged protocol (<message>, <tool>, <file>) parsed in parser.ts.
 */
export async function streamChat(
  message: string,
  projectId: number,
  onText: (chunk: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const res = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
    body: json({ message, projectId }),
    signal,
  })
  if (!res.ok || !res.body) {
    if (res.status === 401) onUnauthorized()
    throw await toError(res)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let idx: number
    while ((idx = buf.search(/\r?\n\r?\n/)) >= 0) {
      const raw = buf.slice(0, idx)
      buf = buf.slice(idx).replace(/^\r?\n\r?\n/, '')
      const data = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n')
      if (!data) continue
      try {
        const t = (JSON.parse(data) as { text?: string }).text
        if (t) onText(t)
      } catch {
        onText(data)
      }
    }
  }
}
