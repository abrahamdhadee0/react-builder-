// Parses the tagged LLM stream produced by intelligence-service (see PromptUtils):
//   <message phase="start|planning|completed">…</message>
//   <tool args="a.tsx,b.tsx">Reading…</tool>
//   <file path="src/App.tsx">…code…</file>
import type { ChatEvent } from './api'

export type Step =
  | { kind: 'message'; text: string; phase?: string; open: boolean }
  | { kind: 'tool'; text: string; files: string[]; open: boolean }
  | { kind: 'file'; path: string; code: string; open: boolean }

const TAG = /<(message|tool|file)((?:\s+[a-zA-Z]+="[^"]*")*)\s*>([\s\S]*?)(<\/\1>|$)/g

function attr(attrs: string, name: string) {
  return new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1]
}

export function parseStream(text: string): Step[] {
  const out: Step[] = []
  TAG.lastIndex = 0
  let m: RegExpExecArray | null
  let last = 0
  while ((m = TAG.exec(text))) {
    const pre = text.slice(last, m.index).trim()
    if (pre) out.push({ kind: 'message', text: pre, open: false })
    const [, tag, attrs, body, close] = m
    const open = !close
    if (tag === 'message') out.push({ kind: 'message', text: body.trim(), phase: attr(attrs, 'phase'), open })
    else if (tag === 'tool') out.push({ kind: 'tool', text: body.trim(), files: (attr(attrs, 'args') ?? '').split(',').filter(Boolean), open })
    else out.push({ kind: 'file', path: attr(attrs, 'path') ?? 'unknown', code: body.replace(/^\n/, ''), open })
    last = TAG.lastIndex
    if (!close) break
  }
  const tail = text.slice(last).trim()
  if (tail && !/^<[a-z]*$/.test(tail)) out.push({ kind: 'message', text: tail, open: false })
  return out
}

/** Persisted history events -> the same Step shape the live stream uses. */
export function eventsToSteps(events: ChatEvent[] | null, fallback: string | null): Step[] {
  if (!events || events.length === 0) return fallback ? [{ kind: 'message', text: fallback, open: false }] : []
  return [...events]
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
    .map<Step>((e) => {
      switch (e.type) {
        case 'FILE_EDIT': return { kind: 'file', path: e.filePath ?? 'unknown', code: e.content ?? '', open: false }
        case 'TOOL_LOG': return { kind: 'tool', text: e.content ?? '', files: e.filePath ? [e.filePath] : [], open: false }
        case 'THOUGHT': return { kind: 'message', text: e.content ?? '', phase: 'thought', open: false }
        default: return { kind: 'message', text: e.content ?? '', open: false }
      }
    })
}
