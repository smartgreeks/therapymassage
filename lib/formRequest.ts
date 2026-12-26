import { NextResponse } from "next/server"
import { getClientIp, isSameOrigin, rateLimit } from "@/lib/ratelimit"

const MAX_BODY_BYTES = 16 * 1024
const WINDOW_MS = 60_000

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(value: string) {
  return value.length <= 254 && EMAIL_RE.test(value)
}

/** Trimmed string, or null when the value is not a string (objects, arrays, numbers). */
export function asText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null
}

type Limits = { perIp: number; total: number }
type Result =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse }

function reject(error: string, status: number, headers?: Record<string, string>): Result {
  return { ok: false, response: NextResponse.json({ error }, { status, headers }) }
}

async function readLimited(req: Request): Promise<string | null> {
  if (!req.body) return ""
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString("utf8")
}

/** Origin, rate-limit, content-type and size checks shared by the public form endpoints. */
export async function readFormRequest(req: Request, name: string, limits: Limits): Promise<Result> {
  if (!isSameOrigin(req.headers)) return reject("Forbidden", 403)

  // The total cap still holds when requests come from many addresses.
  const perIp = rateLimit(`${name}:${getClientIp(req.headers)}`, limits.perIp, WINDOW_MS)
  const limit = perIp.ok ? rateLimit(`${name}:total`, limits.total, WINDOW_MS) : perIp
  if (!limit.ok) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))
    return reject("Too many requests", 429, { "Retry-After": String(retryAfter) })
  }

  const contentType = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase()
  if (contentType !== "application/json") return reject("Unsupported content type", 415)

  const body = await readLimited(req)
  if (body === null) return reject("Request too large", 413)

  let data: unknown
  try {
    data = JSON.parse(body)
  } catch {
    return reject("Invalid JSON", 400)
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return reject("Invalid JSON", 400)
  return { ok: true, data: data as Record<string, unknown> }
}
