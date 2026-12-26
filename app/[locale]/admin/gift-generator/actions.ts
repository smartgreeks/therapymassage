'use server'

import { headers } from 'next/headers'
import { getClientIp, rateLimit, resetRateLimit } from '@/lib/ratelimit'

const WINDOW_MS = 15 * 60_000
const MAX_ATTEMPTS_PER_IP = 5
const MAX_ATTEMPTS_TOTAL = 100

type VerifyResult = { success: boolean; retryAfterMinutes?: number }

export async function verifyAdminPassword(password: string): Promise<VerifyResult> {
  // Όριο προσπαθειών ανά IP, και συνολικό όριο για επιθέσεις από πολλές διευθύνσεις
  const ipKey = `admin:${getClientIp(await headers())}`
  const perIp = rateLimit(ipKey, MAX_ATTEMPTS_PER_IP, WINDOW_MS)
  const limit = perIp.ok ? rateLimit('admin:total', MAX_ATTEMPTS_TOTAL, WINDOW_MS) : perIp
  if (!limit.ok) {
    return { success: false, retryAfterMinutes: Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 60_000)) }
  }

  // Ελέγχουμε αν ο κωδικός ταιριάζει με αυτόν στο .env
  // Αν δεν έχει οριστεί κωδικός στο .env, χρησιμοποιούμε ένα default για ασφάλεια (ή το κλειδώνουμε τελείως)
  const correctPassword = process.env.ADMIN_PASSWORD || 'admin123'
  
  if (password === correctPassword) {
    resetRateLimit(ipKey)
    return { success: true }
  }
  
  return { success: false }
}
