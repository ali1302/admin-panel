import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { IconClose, IconHistory, IconSave, IconSearch } from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import { readCashPaymentUserId, writeCashPaymentUserId } from '../lib/cashPaymentSelection'
import {
  getCurrentMisriYear,
  misriYearOptions,
  readStoredTakhminMisriYear,
  writeStoredTakhminMisriYear,
} from '../lib/misriYear'
import './AdminTakhmin.css'

type TakhminRow = {
  id: string
  itsNumber: string
  fullName: string
  email: string
  contactPhone: string | null
  misriYear: number
  takhminAmountKd: number | null
  takhminCompletedAt: string | null
  updatedAt: string
}

type TakhminHistoryItem = {
  misriYear: number
  amountKd: number | null
  updatedAt: string
  totalPaidKd?: number
  remainingKd?: number | null
}

function formatKd(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat('en-KW', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

function formatKdSigned(n: number): string {
  const abs = formatKd(Math.abs(n))
  return n < 0 ? `−${abs}` : abs
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function dash(s: string | null | undefined): string {
  const t = s?.trim()
  return t ? t : '—'
}

export function AdminTakhmin() {
  const searchId = useId()
  const yearSelectId = useId()
  const [misriYear, setMisriYear] = useState<number>(() => readStoredTakhminMisriYear() ?? getCurrentMisriYear())
  const [rows, setRows] = useState<TakhminRow[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [completingId, setCompletingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const historyTitleId = useId()
  const [historyModal, setHistoryModal] = useState<{
    userId: string
    fullName: string
    itsNumber: string
  } | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyItems, setHistoryItems] = useState<TakhminHistoryItem[]>([])

  const yearOptions = useMemo(() => misriYearOptions(getCurrentMisriYear(), 14), [])

  const load = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      setListLoading(false)
      setRows([])
      return
    }

    setListLoading(true)
    setListError(null)
    try {
      const q = new URLSearchParams({ misriYear: String(misriYear) })
      const res = await fetch(`${getApiBaseUrl()}/api/v1/takhmin/app-users?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: TakhminRow[]
        error?: { message?: string }
      }

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        setRows([])
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setListError(getApiOfflineMessage())
        setRows([])
        return
      }

      if (!res.ok) {
        setListError(body.error?.message ?? 'Could not load Takhmin list.')
        setRows([])
        return
      }

      const data = body.data ?? []
      setRows(data)
      setDrafts((prev) => {
        const next = { ...prev }
        for (const r of data) {
          if (next[r.id] === undefined) {
            next[r.id] = r.takhminAmountKd != null ? String(r.takhminAmountKd) : ''
          }
        }
        return next
      })
    } catch {
      setListError(getApiOfflineMessage())
      setRows([])
    } finally {
      setListLoading(false)
    }
  }, [misriYear])

  useEffect(() => {
    void load()
  }, [load])

  // Persist the year on screen so Payments uses the same Misri year for cash receipts (not only when the dropdown changes).
  useEffect(() => {
    writeStoredTakhminMisriYear(misriYear)
  }, [misriYear])

  const loadHistory = useCallback(async (userId: string) => {
    const token = getAdminAccessToken()
    if (!token) {
      setHistoryError('You are not signed in.')
      setHistoryItems([])
      return
    }
    setHistoryLoading(true)
    setHistoryError(null)
    setHistoryItems([])
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/takhmin/app-users/${userId}/history`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: TakhminHistoryItem[]
        error?: { message?: string }
      }
      if (res.status === 401) {
        setHistoryError('Your session has expired.')
        setHistoryItems([])
        return
      }
      if (!res.ok) {
        setHistoryError(body.error?.message ?? 'Could not load history.')
        setHistoryItems([])
        return
      }
      setHistoryItems(body.data ?? [])
    } catch {
      setHistoryError('Network error.')
      setHistoryItems([])
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!historyModal) return
    void loadHistory(historyModal.userId)
  }, [historyModal, loadHistory])

  useEffect(() => {
    if (!historyModal) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setHistoryModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [historyModal])

  function onMisriYearChange(next: number) {
    setMisriYear(next)
    writeStoredTakhminMisriYear(next)
    setDrafts({})
    setSearchQuery('')
  }

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => {
      const phone = r.contactPhone?.toLowerCase() ?? ''
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.itsNumber.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        phone.includes(q)
      )
    })
  }, [rows, searchQuery])

  function setDraft(id: string, value: string) {
    setDrafts((d) => ({ ...d, [id]: value }))
  }

  async function saveRow(userId: string) {
    const raw = drafts[userId]?.trim() ?? ''
    let value: number | null
    if (raw === '') {
      value = null
    } else {
      const n = Number(raw)
      if (!Number.isFinite(n) || n < 0) {
        setFeedback('Enter a valid non-negative amount in KD, or leave empty to clear.')
        return
      }
      value = n
    }

    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in.')
      return
    }

    setSavingId(userId)
    setFeedback(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/takhmin/app-users/${userId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ takhminAmountKd: value, misriYear }),
      })
      const body = (await res.json().catch(() => ({}))) as { data?: { updatedAt?: string }; error?: { message?: string } }

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        return
      }

      if (!res.ok) {
        setFeedback(body.error?.message ?? 'Could not save amount.')
        return
      }

      const updatedAt = body.data?.updatedAt
      setRows((prev) =>
        prev.map((r) =>
          r.id === userId
            ? {
                ...r,
                takhminAmountKd: value,
                updatedAt: updatedAt ?? r.updatedAt,
              }
            : r,
        ),
      )
      setFeedback('Saved.')
      window.setTimeout(() => setFeedback(null), 2500)
    } catch {
      setFeedback('Network error. Try again.')
    } finally {
      setSavingId(null)
    }
  }

  async function toggleTakhminDone(userId: string, nextCompleted: boolean) {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in.')
      return
    }
    setCompletingId(userId)
    setFeedback(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/takhmin/app-users/${userId}/completion`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ misriYear, completed: nextCompleted }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
      if (!res.ok) {
        setFeedback(body.error?.message ?? 'Could not update Takhmin completion.')
        return
      }
      const iso = nextCompleted ? new Date().toISOString() : null
      setRows((prev) =>
        prev.map((r) =>
          r.id === userId ? { ...r, takhminCompletedAt: iso } : r,
        ),
      )
      if (!nextCompleted && readCashPaymentUserId() === userId) {
        writeCashPaymentUserId(null)
      }
      setFeedback(nextCompleted ? 'Marked Takhmin as done.' : 'Takhmin completion cleared.')
      window.setTimeout(() => setFeedback(null), 2500)
    } catch {
      setFeedback('Network error.')
    } finally {
      setCompletingId(null)
    }
  }

  return (
    <main className="admin-dash__main admin-takhmin">
      <header className="admin-takhmin__header">
        <div>
          <h1 className="admin-dash__page-title admin-takhmin__title">Takhmin</h1>
          <p className="admin-takhmin__subtitle">
            Active app users and assigned estimate amount (KD) per Misri (Hijri) year. Mark{' '}
            <strong>Takhmin done</strong> when the subscriber has completed their Takhmin for that year — they can then
            receive cash receipts from{' '}
            <Link to="/admin/payments" className="admin-takhmin__subtitle-link">
              Payment Management
            </Link>
            .
          </p>
        </div>
      </header>

      {listError ? (
        <div className="admin-takhmin__banner" role="alert">
          <p className="admin-takhmin__banner-text">{listError}</p>
          <Link className="admin-takhmin__banner-link" to="/admin/login">
            Go to login
          </Link>
        </div>
      ) : null}

      {feedback && !listError ? (
        <div className="admin-takhmin__feedback" role="status">
          {feedback}
        </div>
      ) : null}

      <div className="admin-takhmin__toolbar">
        <div className="admin-takhmin__year-wrap">
          <label className="admin-takhmin__year-label" htmlFor={yearSelectId}>
            Misri (Hijri) year
          </label>
          <select
            id={yearSelectId}
            className="admin-takhmin__year-select"
            value={misriYear}
            onChange={(e) => onMisriYearChange(Number(e.target.value))}
            aria-label="Misri calendar year for Takhmin amounts"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y} AH
              </option>
            ))}
          </select>
        </div>
        <label className="admin-takhmin__search" htmlFor={searchId}>
          <IconSearch className="admin-takhmin__search-icon" aria-hidden />
          <input
            id={searchId}
            type="search"
            placeholder="Search by name, ITS, email, phone…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoComplete="off"
          />
        </label>
        <span className="admin-takhmin__count">
          {listLoading ? 'Loading…' : `${filtered.length} active app user${filtered.length === 1 ? '' : 's'}`}
        </span>
      </div>

      <div className="admin-takhmin__table-wrap">
        <table className="admin-takhmin__table">
          <thead>
            <tr>
              <th scope="col">ITS number</th>
              <th scope="col">Full name</th>
              <th scope="col">Email</th>
              <th scope="col">Phone</th>
              <th scope="col">Amount (KD)</th>
              <th scope="col" className="admin-takhmin__th--center">
                Takhmin done
              </th>
              <th scope="col" className="admin-takhmin__th--icon">
                History
              </th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {listLoading && rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="admin-takhmin__empty-cell">
                  Loading…
                </td>
              </tr>
            ) : null}
            {!listLoading && filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="admin-takhmin__empty-cell">
                  {rows.length === 0
                    ? 'No active app users yet. Create app users under Users.'
                    : 'No matches for this search.'}
                </td>
              </tr>
            ) : null}
            {filtered.map((r) => {
              const draft = drafts[r.id] ?? (r.takhminAmountKd != null ? String(r.takhminAmountKd) : '')
              const busy = savingId === r.id
              const completeBusy = completingId === r.id
              const hasTakhminRow = r.takhminAmountKd != null || r.takhminCompletedAt != null
              const doneChecked = r.takhminCompletedAt != null
              return (
                <tr key={r.id}>
                  <td className="admin-takhmin__mono">{r.itsNumber}</td>
                  <td>{r.fullName}</td>
                  <td className="admin-takhmin__email">{r.email}</td>
                  <td>{dash(r.contactPhone)}</td>
                  <td>
                    <input
                      className="admin-takhmin__input"
                      type="text"
                      inputMode="decimal"
                      aria-label={`Takhmin amount in KD for ${r.fullName}`}
                      value={draft}
                      disabled={!!listError || busy}
                      onChange={(e) => setDraft(r.id, e.target.value)}
                      placeholder="e.g. 120.50"
                    />
                  </td>
                  <td className="admin-takhmin__cell--center">
                    <input
                      type="checkbox"
                      className="admin-takhmin__done-check"
                      checked={doneChecked}
                      disabled={!!listError || busy || completeBusy || !hasTakhminRow}
                      title={
                        hasTakhminRow
                          ? 'Mark when Takhmin is complete for this Misri year (required for cash payment)'
                          : 'Save a Takhmin amount for this year first'
                      }
                      aria-label={`Takhmin done for ${r.fullName}`}
                      onChange={(e) => void toggleTakhminDone(r.id, e.target.checked)}
                    />
                  </td>
                  <td className="admin-takhmin__cell--icon">
                    <button
                      type="button"
                      className="admin-takhmin__history-btn"
                      disabled={!!listError}
                      title="Takhmin history by Misri year"
                      aria-label={`Takhmin history for ${r.fullName}`}
                      onClick={() =>
                        setHistoryModal({
                          userId: r.id,
                          fullName: r.fullName,
                          itsNumber: r.itsNumber,
                        })
                      }
                    >
                      <IconHistory className="admin-takhmin__history-icon" aria-hidden />
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-takhmin__save"
                      disabled={!!listError || busy}
                      onClick={() => void saveRow(r.id)}
                    >
                      {busy ? (
                        'Saving…'
                      ) : (
                        <>
                          <IconSave className="admin-takhmin__save-icon" aria-hidden />
                          Save
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {historyModal ? (
        <div
          className="admin-takhmin__modal-backdrop"
          role="presentation"
          onClick={() => setHistoryModal(null)}
        >
          <div
            className="admin-takhmin__modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={historyTitleId}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-takhmin__modal-head">
              <div>
                <h2 id={historyTitleId} className="admin-takhmin__modal-title">
                  Takhmin history
                </h2>
                <p className="admin-takhmin__modal-sub">
                  {historyModal.fullName}{' '}
                  <span className="admin-takhmin__modal-its">ITS {historyModal.itsNumber}</span>
                </p>
              </div>
              <button
                type="button"
                className="admin-takhmin__modal-close"
                aria-label="Close"
                onClick={() => setHistoryModal(null)}
              >
                <IconClose className="admin-takhmin__modal-close-svg" aria-hidden />
              </button>
            </div>
            <div className="admin-takhmin__modal-body">
              {historyLoading ? (
                <p className="admin-takhmin__modal-muted">Loading history…</p>
              ) : historyError ? (
                <p className="admin-takhmin__modal-error" role="alert">
                  {historyError}
                </p>
              ) : historyItems.length === 0 ? (
                <p className="admin-takhmin__modal-muted">
                  No Takhmin amounts recorded for any Misri year yet.
                </p>
              ) : (
                <div className="admin-takhmin__modal-table-wrap">
                  <table className="admin-takhmin__modal-table">
                    <thead>
                      <tr>
                        <th scope="col">Misri year (AH)</th>
                        <th scope="col">Takhmin (KD)</th>
                        <th scope="col">Paid (KD)</th>
                        <th scope="col">Remaining (KD)</th>
                        <th scope="col">Last updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyItems.map((h) => {
                        const paid = h.totalPaidKd ?? 0
                        const rem = h.remainingKd
                        return (
                          <tr key={h.misriYear}>
                            <td className="admin-takhmin__mono">{h.misriYear}</td>
                            <td>{formatKd(h.amountKd)}</td>
                            <td className="admin-takhmin__mono">{formatKd(paid)}</td>
                            <td
                              className={
                                rem == null
                                  ? 'admin-takhmin__muted'
                                  : rem < 0
                                    ? 'admin-takhmin__history-rem admin-takhmin__history-rem--over'
                                    : rem === 0
                                      ? 'admin-takhmin__history-rem admin-takhmin__history-rem--zero'
                                      : undefined
                              }
                            >
                              {rem != null ? `${formatKdSigned(rem)} KD` : '—'}
                            </td>
                            <td>{formatDateTime(h.updatedAt)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}
