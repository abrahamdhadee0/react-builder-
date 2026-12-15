export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return '—'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 45) return 'just now'
  const table: [number, number, string][] = [
    [3600, 60, 'minute'], [86400, 3600, 'hour'], [2629800, 86400, 'day'], [31557600, 2629800, 'month'], [Infinity, 31557600, 'year'],
  ]
  const [, div, label] = table.find(([limit]) => s < limit)!
  const n = Math.max(1, Math.floor(s / div))
  return `${n} ${label}${n > 1 ? 's' : ''} ago`
}

export function initials(name?: string | null) {
  if (!name) return '?'
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
}

export function hash(n: number | string) {
  const s = String(n)
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return Math.abs(h)
}
