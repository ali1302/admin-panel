import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  IconBell,
  IconSend,
  IconUser,
  IconUserPlus,
  IconUsersKpi,
} from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import './AdminNotifications.css'

type RecipientMode = 'all' | 'selected'

type ApiNotificationAttachment = {
  kind: 'image' | 'pdf'
  originalName: string
  url: string
}

type ApiAdminNotification = {
  id: string
  title: string
  body: string
  audienceMode: 'ALL' | 'SELECTED'
  audienceLabel: string
  selectedItsNumbers: string[]
  attachments: ApiNotificationAttachment[]
  sentAt: string
  sentByUserId: string | null
  createdAt: string
  updatedAt: string
}

type HistoryRow = {
  id: string
  title: string
  body: string
  audienceLabel: string
  dateLabel: string
  attachments: ApiNotificationAttachment[]
}

const bestPractices = [
  'Keep messages clear and concise',
  'Send notifications during appropriate hours',
  'Use targeted notifications for better engagement',
  'Include call-to-action when relevant',
  'Monitor delivery and engagement metrics',
  'Attach PDFs or images (JPEG, PNG, WebP, GIF)—up to 5 files, 10 MB each.',
] as const

function attachmentAbsoluteUrl(relativeUrl: string): string {
  const base = getApiBaseUrl()
  if (!relativeUrl.startsWith('/')) return `${base}/${relativeUrl}`
  return `${base}${relativeUrl}`
}

function formatSentDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

function rowFromApi(r: ApiAdminNotification): HistoryRow {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    audienceLabel: r.audienceLabel,
    dateLabel: formatSentDate(r.sentAt),
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
  }
}

export function AdminNotifications() {
  const [recipientMode, setRecipientMode] = useState<RecipientMode>('selected')
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const loadHistory = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) {
      setHistoryError('You are not signed in. Open the admin login page to continue.')
      setHistoryLoading(false)
      setHistory([])
      return
    }

    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/notifications?limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiAdminNotification[]
        error?: { message?: string }
      }

      if (res.status === 401) {
        setHistoryError('Your session has expired. Please sign in again.')
        setHistory([])
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setHistoryError(getApiOfflineMessage())
        setHistory([])
        return
      }

      if (!res.ok) {
        setHistoryError(body.error?.message ?? 'Could not load notification history.')
        setHistory([])
        return
      }

      setHistory((body.data ?? []).map(rowFromApi))
    } catch {
      setHistoryError(getApiOfflineMessage())
      setHistory([])
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const token = getAdminAccessToken()
    if (!token) {
      setSubmitError('You are not signed in. Open the admin login page to continue.')
      return
    }

    const formRead = new FormData(e.currentTarget)
    const title = String(formRead.get('notifTitle') ?? '').trim()
    const message = String(formRead.get('notifMessage') ?? '').trim()
    const itsRaw = String(formRead.get('itsNumbers') ?? '').trim()

    if (!title || !message) return

    const audienceMode = recipientMode === 'all' ? 'ALL' : 'SELECTED'
    let selectedItsNumbers: string[] | undefined
    if (audienceMode === 'SELECTED') {
      selectedItsNumbers = itsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (selectedItsNumbers.length === 0) return
    }

    const fileInput = e.currentTarget.querySelector<HTMLInputElement>('#notif-attachments')

    const submitBody = new FormData()
    submitBody.set('title', title)
    submitBody.set('body', message)
    submitBody.set('audienceMode', audienceMode)
    if (audienceMode === 'SELECTED') {
      submitBody.set('selectedItsNumbers', itsRaw)
    }
    if (fileInput?.files?.length) {
      for (let i = 0; i < fileInput.files.length; i++) {
        submitBody.append('attachments', fileInput.files[i])
      }
    }

    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/notifications`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: submitBody,
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiAdminNotification
        error?: { message?: string; code?: string }
      }

      if (res.status === 401) {
        setSubmitError('Your session has expired. Please sign in again.')
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setSubmitError(getApiOfflineMessage())
        return
      }

      if (!res.ok) {
        setSubmitError(body.error?.message ?? 'Could not send notification.')
        return
      }

      e.currentTarget.reset()
      setRecipientMode('selected')
      await loadHistory()
    } catch {
      setSubmitError(getApiOfflineMessage())
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="admin-dash__main admin-notif">
      <h1 className="admin-notif__page-title">Notifications</h1>

      <section className="admin-notif__form-card" aria-labelledby="send-notif-heading">
        <h2 id="send-notif-heading" className="admin-notif__form-card-title">
          <IconBell className="admin-notif__form-bell" aria-hidden />
          Send Notification
        </h2>

        <form className="admin-notif__form" onSubmit={handleSubmit}>
          {submitError ? (
            <p className="admin-notif__banner admin-notif__banner--error" role="alert">
              {submitError}
            </p>
          ) : null}

          <div className="admin-notif__field">
            <label className="admin-notif__label" htmlFor="notif-title">
              Notification Title
            </label>
            <input
              id="notif-title"
              name="notifTitle"
              className="admin-notif__input"
              placeholder="e.g., New Menu Available"
              required
              autoComplete="off"
              disabled={submitting}
            />
          </div>

          <div className="admin-notif__field">
            <label className="admin-notif__label" htmlFor="notif-message">
              Message
            </label>
            <textarea
              id="notif-message"
              name="notifMessage"
              className="admin-notif__textarea"
              rows={4}
              placeholder="Enter your notification message..."
              required
              disabled={submitting}
            />
          </div>

          <div className="admin-notif__field">
            <label className="admin-notif__label" htmlFor="notif-attachments">
              Attachments (optional)
            </label>
            <input
              id="notif-attachments"
              name="attachments"
              type="file"
              className="admin-notif__file"
              accept=".pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
              multiple
              disabled={submitting}
            />
            <p className="admin-notif__hint">
              PDF or images (JPEG, PNG, WebP, GIF). Up to 5 files, 10 MB each.
            </p>
          </div>

          <fieldset className="admin-notif__recipients" disabled={submitting}>
            <legend className="admin-notif__label">Recipients</legend>
            <div className="admin-notif__radio-grid">
              <label
                className={
                  'admin-notif__radio-card' + (recipientMode === 'all' ? ' is-selected' : '')
                }
              >
                <input
                  type="radio"
                  name="recipientMode"
                  value="all"
                  className="admin-notif__radio-input"
                  checked={recipientMode === 'all'}
                  onChange={() => setRecipientMode('all')}
                />
                <span className="admin-notif__radio-ui" aria-hidden />
                <span className="admin-notif__radio-icon admin-notif__radio-icon--blue">
                  <IconUsersKpi className="admin-notif__radio-svg" />
                </span>
                <span className="admin-notif__radio-text">
                  <span className="admin-notif__radio-title">All Subscribers</span>
                  <span className="admin-notif__radio-sub">Send to all active users.</span>
                </span>
              </label>

              <label
                className={
                  'admin-notif__radio-card' + (recipientMode === 'selected' ? ' is-selected' : '')
                }
              >
                <input
                  type="radio"
                  name="recipientMode"
                  value="selected"
                  className="admin-notif__radio-input"
                  checked={recipientMode === 'selected'}
                  onChange={() => setRecipientMode('selected')}
                />
                <span className="admin-notif__radio-ui" aria-hidden />
                <span className="admin-notif__radio-icon admin-notif__radio-icon--green">
                  <IconUserPlus className="admin-notif__radio-svg" />
                </span>
                <span className="admin-notif__radio-text">
                  <span className="admin-notif__radio-title">Selected Users</span>
                  <span className="admin-notif__radio-sub">Send to specific ITS numbers.</span>
                </span>
              </label>
            </div>
          </fieldset>

          {recipientMode === 'selected' ? (
            <div className="admin-notif__field">
              <label className="admin-notif__label" htmlFor="notif-its">
                ITS Numbers (comma separated)
              </label>
              <input
                id="notif-its"
                name="itsNumbers"
                className="admin-notif__input"
                placeholder="e.g., 12345678, 87654321, 11223344"
                autoComplete="off"
                required={recipientMode === 'selected'}
                disabled={submitting}
              />
            </div>
          ) : null}

          <button type="submit" className="admin-notif__submit" disabled={submitting}>
            <IconSend className="admin-notif__submit-icon" aria-hidden />
            {submitting ? 'Sending…' : 'Send Notification'}
          </button>
        </form>
      </section>

      <section className="admin-notif__history-section" aria-labelledby="history-heading">
        <h2 id="history-heading" className="admin-notif__history-title">
          Notification History
        </h2>

        {historyError ? (
          <p className="admin-notif__banner admin-notif__banner--error" role="alert">
            {historyError}
          </p>
        ) : null}

        {historyLoading ? (
          <p className="admin-notif__history-status">Loading history…</p>
        ) : !historyError && history.length === 0 ? (
          <p className="admin-notif__history-empty">
            No notifications yet. Sent messages will appear here.
          </p>
        ) : !historyError ? (
          <ul className="admin-notif__history-list">
            {history.map((item) => (
              <li key={item.id} className="admin-notif__history-card">
                <div className="admin-notif__history-card-top">
                  <h3 className="admin-notif__history-card-title">{item.title}</h3>
                  <span className="admin-notif__sent-badge">Sent</span>
                </div>
                <p className="admin-notif__history-body">{item.body}</p>
                {item.attachments.length > 0 ? (
                  <ul className="admin-notif__history-attachments" aria-label="Attachments">
                    {item.attachments.map((a) => (
                      <li key={`${item.id}-${a.url}`} className="admin-notif__history-attach-item">
                        {a.kind === 'image' ? (
                          <a
                            href={attachmentAbsoluteUrl(a.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="admin-notif__history-attach-thumb-wrap"
                          >
                            <img
                              src={attachmentAbsoluteUrl(a.url)}
                              alt={a.originalName}
                              className="admin-notif__history-attach-thumb"
                              loading="lazy"
                            />
                            <span className="admin-notif__history-attach-name">{a.originalName}</span>
                          </a>
                        ) : (
                          <a
                            href={attachmentAbsoluteUrl(a.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="admin-notif__history-attach-pdf"
                          >
                            PDF: {a.originalName}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="admin-notif__history-meta">
                  <span className="admin-notif__history-audience">
                    <IconUser className="admin-notif__meta-icon" aria-hidden />
                    {item.audienceLabel}
                  </span>
                  <span className="admin-notif__history-date">{item.dateLabel}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <aside className="admin-notif__tips" aria-labelledby="notif-tips-title">
        <h2 id="notif-tips-title" className="admin-notif__tips-title">
          Notification Best Practices
        </h2>
        <ul className="admin-notif__tips-list">
          {bestPractices.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </aside>
    </main>
  )
}
