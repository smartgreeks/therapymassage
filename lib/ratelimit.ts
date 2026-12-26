// Very lightweight in-memory rate limiter per IP and route.
// Note: Works for a single server instance. For multi-instance, plug a shared store.

type Entry = { count: number; resetAt: number }
const store = new Map<string, Entry>()
const MAX_ENTRIES = 10_000

function pruneExpired(now: number) {
  for (const [key, entry] of store) {
    if (entry.resetAt < now) store.delete(key)
  }
}

export function rateLimit(key: string, limit = 10, windowMs = 60_000) {
  const now = Date.now()
  const entry = store.get(key)
  if (!entry || entry.resetAt < now) {
    // Keep memory bounded when many different IPs hit the server.
    if (store.size >= MAX_ENTRIES) pruneExpired(now)
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: limit - 1, resetAt: now + windowMs }
  }
  if (entry.count >= limit) {
    return { ok: false, remaining: 0, resetAt: entry.resetAt }
  }
  entry.count += 1
  return { ok: true, remaining: limit - entry.count, resetAt: entry.resetAt }
}

export function resetRateLimit(key: string) {
  store.delete(key)
}

type HeadersLike = { get: (key: string) => string | null }

// The site is served through Cloudflare, which always overwrites CF-Connecting-IP.
// The first X-Forwarded-For entry is whatever the client sent, so it is never used;
// the last one was added by the proxy closest to us.
export function getClientIp(headers: HeadersLike) {
  const cfIp = headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp
  const forwarded = (headers.get('x-forwarded-for') || '').split(',').map(s => s.trim()).filter(Boolean)
  return forwarded[forwarded.length - 1] || headers.get('x-real-ip') || 'unknown'
}

// Exact host comparison: "evil-example.gr" or "evil.com/?example.gr" must not match "example.gr".
export function isSameOrigin(headers: HeadersLike) {
  const source = headers.get('origin') || headers.get('referer')
  if (!source) return false
  let sourceHost: string
  try {
    sourceHost = new URL(source).host
  } catch {
    return false
  }
  if (!sourceHost) return false
  return sourceHost === headers.get('host') || sourceHost === headers.get('x-forwarded-host')
}
