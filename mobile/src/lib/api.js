import { supabase } from './supabase'
import { secureStorage } from './secureStorage'
import { loggedFeedback } from './feedback'
import { noteSave } from './refreshScope'

// The native app uses the same /api routes as the web app. It has no cookies, so it sends the
// Supabase access token instead (see lib/supabase/server.js in the web project).
// A release build always talks to the live site: .env.local's local-server URL is for dev builds
// only, and once baked into a release APK it made every request fail when that server was off.
const LIVE_URL = 'https://www.personalfin.site'
export const API_URL = (__DEV__ ? process.env.EXPO_PUBLIC_API_URL || LIVE_URL : LIVE_URL).replace(/\/$/, '')
// Pages people open in a browser (privacy policy, email links) always use the live site — the API
// URL above may point at a local dev server the browser can't reach.
export const WEB_URL = LIVE_URL

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status }
}

// No request should spin forever on a dead connection: every call gives up after `timeoutMs`
// (30s by default; screens that want a snappier answer pass less) with a clear message.
const DEFAULT_TIMEOUT_MS = 30000

// Creating one of these is "logging" something — a transaction, card spend, EMI, repayment, chit
// payment, Family/Company entry… — and gets the little done-chime + buzz (lib/feedback). Rate
// limited so a bulk import of 200 rows chimes once, not 200 times.
const LOGGED_ROUTE = /^\/finance\/(transactions|credit_card_transactions|loan_payments|lend_repayments|lend_borrow|money_profile_entries|scholarship_payments|scheduled_transactions)(\?|$)|^\/finance\/(credit_cards\/[^/]+\/pay_bill|chit_funds\/[^/]+\/(log_payment|take_payout)|lend_borrow\/[^/]+\/add_more)(\?|$)/
let lastLoggedAt = 0
function onLogged() {
  const now = Date.now()
  const quiet = now - lastLoggedAt < 2500
  lastLoggedAt = now
  if (!quiet) loggedFeedback()
}

// getSession() renews an expired token first; with no connection that renewal retries for ~30s,
// and every call used to sit through it before even trying. After a few seconds this goes ahead
// with the token saved on the phone instead: offline the request then fails at once (and the app
// shows the saved data), online an expired one gets a 401, which renews and retries below.
const TOKEN_WAIT_MS = 5000
async function accessToken() {
  const fresh = supabase.auth.getSession().then(({ data }) => data.session?.access_token || null, () => null)
  const late = new Promise((resolve) => setTimeout(() => resolve(undefined), TOKEN_WAIT_MS))
  const token = await Promise.race([fresh, late])
  if (token !== undefined) return token
  try {
    const raw = await secureStorage.getItem(supabase.auth.storageKey)
    const saved = raw ? JSON.parse(raw) : null
    return (saved?.currentSession ?? saved)?.access_token || null
  } catch { return null }
}

export async function api(path, { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS } = {}, retried = false) {
  const token = await accessToken()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let res
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (e) {
    // We can't know whether a save that never got an answer went through: next refresh loads everything.
    if (method !== 'GET') noteSave(path, false)
    if (controller.signal.aborted) {
      // A save that timed out may still have gone through on the server — telling the user to
      // just "try again" is how a loan payment or transaction ends up logged twice.
      if (method !== 'GET') throw new ApiError('This is taking longer than usual and may still have saved. Refresh and check before trying again.', 0)
      throw new ApiError('The server took too long to respond. Check your connection and try again.', 0)
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
  // A 401 right after sign-in or after the phone slept is usually a token that just expired or
  // wasn't stored yet — refresh the session once and retry before treating it as signed out.
  if (res.status === 401 && token && !retried) {
    const { data: refreshed } = await supabase.auth.refreshSession()
    if (refreshed.session) return api(path, { method, body, timeoutMs }, true)
  }
  const json = await res.json().catch(() => null)
  if (res.ok && method === 'POST' && LOGGED_ROUTE.test(path)) onLogged()
  // Tells the next refresh() which tables this save could have changed (lib/refreshScope). The
  // 401 retry above returns early, and its own inner call records the save instead.
  if (method !== 'GET') noteSave(path, res.ok)
  if (!res.ok) throw new ApiError(json?.error || json?.message || `Request failed (${res.status})`, res.status)
  return json
}
