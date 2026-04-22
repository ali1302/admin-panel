import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { AUTH_TOKEN_KEY } from '../lib/authToken'
import './AdminLogin.css'

type LoginErrorBody = {
  error?: { code?: string; message?: string }
}

export function AdminLogin() {
  const navigate = useNavigate()
  const [itsNumber, setItsNumber] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorMessage(null)
    setSubmitting(true)

    const base = getApiBaseUrl().replace(/\/$/, '')
    const loginUrl =
      base.length > 0
        ? `${base}/api/v1/auth/login`
        : new URL('/api/v1/auth/login', window.location.origin).href
    const trimmedIts = itsNumber.trim()

    try {
      const res = await fetch(loginUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itsNumber: trimmedIts,
          password,
          client: 'admin_web',
        }),
      })

      const raw = await res.text()
      let data = {} as LoginErrorBody & { accessToken?: string }
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {}
      } catch {
        data = {}
      }

      if (!res.ok) {
        if (isUnreachableGatewayStatus(res.status)) {
          setErrorMessage(getApiOfflineMessage())
          return
        }
        const msg = data.error?.message ?? 'Sign-in failed. Please try again.'
        setErrorMessage(msg)
        return
      }

      if (!data.accessToken) {
        const looksLikeHtml = /^\s*</.test(raw)
        const ct = res.headers.get('content-type') ?? ''
        if (looksLikeHtml || !ct.includes('application/json')) {
          setErrorMessage(
            `The login request reached a web page instead of the API (common when the admin site is static and /api is not proxied to Node). Rebuild the admin app with VITE_API_URL pointing at your API base URL (no trailing slash), or configure the host to forward /api to your Node app. Requested: ${loginUrl}`,
          )
          return
        }
        setErrorMessage('Invalid response from server (missing token). Check API logs and DATABASE_URL / auth routes.')
        return
      }

      const storage = remember ? localStorage : sessionStorage
      try {
        localStorage.removeItem(AUTH_TOKEN_KEY)
        sessionStorage.removeItem(AUTH_TOKEN_KEY)
        storage.setItem(AUTH_TOKEN_KEY, data.accessToken)
      } catch {
        setErrorMessage('Could not save your session in this browser.')
        return
      }

      navigate('/admin/dashboard', { replace: true })
    } catch {
      setErrorMessage(getApiOfflineMessage())
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-login">
      <div className="admin-login__panel" aria-hidden />
      <main className="admin-login__main">
        <div className="admin-login__card">
          <div className="admin-login__brand">
            <img
              src="/branding/fmb-logo.png"
              alt="Faiz Ul Mawaid Il Burhaniyah logo"
              className="admin-login__logo"
            />
          </div>
          <p className="admin-login__eyebrow">Admin</p>
          <h1 className="admin-login__title">Food package subscriptions</h1>
          <p className="admin-login__subtitle">
            Sign in to manage plans, deliveries, and customers.
          </p>

          <form className="admin-login__form" onSubmit={handleSubmit} noValidate>
            {errorMessage ? (
              <div className="admin-login__alert" role="alert">
                {errorMessage}
              </div>
            ) : null}

            <label className="admin-login__field">
              <span className="admin-login__label">ITS Number</span>
              <input
                className="admin-login__input"
                type="text"
                name="itsNumber"
                inputMode="numeric"
                autoComplete="username"
                value={itsNumber}
                onChange={(e) => setItsNumber(e.target.value)}
                placeholder="12345678"
                required
              />
            </label>
            <label className="admin-login__field">
              <span className="admin-login__label">Password</span>
              <input
                className="admin-login__input"
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setErrorMessage(null)
                }}
                placeholder="••••••••"
                required
                disabled={submitting}
              />
            </label>

            <div className="admin-login__row">
              <label className="admin-login__remember">
                <input
                  type="checkbox"
                  name="remember"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={submitting}
                />
                Remember this device
              </label>
              <Link className="admin-login__link" to="#">
                Forgot password?
              </Link>
            </div>

            <button className="admin-login__submit" type="submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
