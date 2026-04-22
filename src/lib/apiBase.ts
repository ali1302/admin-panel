/**
 * True when URL points at a typical local Express API — in dev we prefer same-origin `/api`
 * + Vite proxy so the browser never bypasses the dev server (avoids CORS / IPv6 localhost issues).
 */
function isLocalDevApiUrl(url: string): boolean {
  try {
    const u = new URL(url)
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    const localHost = h === 'localhost' || h === '127.0.0.1' || h === '::1'
    if (!localHost) return false
    const port = u.port || (u.protocol === 'https:' ? '443' : '80')
    return port === '4000'
  } catch {
    return false
  }
}

/**
 * Base URL of the API (no trailing slash).
 * - `VITE_API_URL` when set and not a local :4000 URL in dev (e.g. staging API on another host).
 * - In dev, empty string uses same-origin `/api/v1/...` and Vite proxies to Express
 *   (`VITE_API_PROXY_TARGET`, default `http://127.0.0.1:4000`).
 * - If `VITE_API_URL` is `http://localhost:4000` (common in .env examples), we still use the proxy
 *   in dev so all modules work from `http://localhost:5173` without CORS or IPv6 mismatch.
 * - Production without `VITE_API_URL`: `''` for same-origin `/api/...` behind your reverse proxy.
 */
function isLoopbackHostname(url: string): boolean {
  try {
    const u = new URL(url)
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    return h === 'localhost' || h === '127.0.0.1' || h === '::1'
  } catch {
    return false
  }
}

export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_URL as string | undefined
  const trimmed = raw?.trim()
  if (trimmed && trimmed.length > 0) {
    const normalized = trimmed.replace(/\/$/, '')
    if (import.meta.env.DEV && isLocalDevApiUrl(normalized)) {
      return ''
    }
    // Production: never call localhost — the user's browser is not your dev machine.
    if (import.meta.env.PROD && isLoopbackHostname(normalized)) {
      console.warn(
        '[api] VITE_API_URL is localhost/127.0.0.1 in production; ignoring. Set .env.production to your public API (https://…), rebuild, upload dist.',
      )
      return ''
    }
    return normalized
  }

  if (import.meta.env.DEV) {
    return ''
  }

  return ''
}

/**
 * Statuses that usually mean the dev proxy could not reach Express (nothing on port 4000).
 * Do not include 503: our API uses 503 for database / service-unavailable with a JSON body
 * (e.g. migrate deploy). Treating 503 as “offline” hid real errors on Menu & Zabihat.
 */
export function isUnreachableGatewayStatus(status: number): boolean {
  return status === 502 || status === 504
}

const API_OFFLINE_MESSAGE_DEV =
  'Could not reach the API. Run npm run dev:all from the project root (or start the API in server on port 4000, then vite). Vite proxies /api to http://127.0.0.1:4000. Remove VITE_API_URL from .env for local dev (or use a remote API URL). Hard refresh (Ctrl+Shift+R).'

const API_OFFLINE_MESSAGE_PROD =
  'Could not reach the API. Create .env.production in the project root with VITE_API_URL=https://your-live-api-host (no trailing slash, not localhost), run npm run build, upload the new dist folder, and ensure the API is running with CORS for this admin origin. Hard refresh (Ctrl+Shift+R).'

/** Use this for fetch failures / 502 / 504 so production does not show Vite-only hints. */
export function getApiOfflineMessage(): string {
  return import.meta.env.DEV ? API_OFFLINE_MESSAGE_DEV : API_OFFLINE_MESSAGE_PROD
}

/** @deprecated Use getApiOfflineMessage() — kept for accidental imports; same as dev text. */
export const API_OFFLINE_MESSAGE = API_OFFLINE_MESSAGE_DEV
