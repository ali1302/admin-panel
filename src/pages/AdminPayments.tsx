import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IconClose, IconDownload, IconPlus, IconSearch } from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import { readCashPaymentUserId, writeCashPaymentUserId } from '../lib/cashPaymentSelection'
import {
  getCurrentMisriYear,
  misriYearOptions,
  readStoredTakhminMisriYear,
  writeStoredTakhminMisriYear,
} from '../lib/misriYear'
import './AdminPayments.css'

type ReceiptRow = {
  id: string
  receiptNumber: string
  userId: string
  subscriberName: string
  itsNumber: string
  misriYear: number
  amountKd: number
  paymentMethod: string
  notes: string | null
  receivedAt: string
  recordedByName: string | null
  createdAt: string
}

type EligibleUser = {
  id: string
  itsNumber: string
  fullName: string
  email: string
  takhminAmountKd: number | null
  takhminCompletedAt?: string | null
  /** Sum of cash receipts for this Misri year (from API). */
  totalPaidKd?: number
  /** Takhmin target minus total paid when target is set. */
  remainingKd?: number | null
}

type ReceiptSuccessInfo = {
  receiptNumber: string
  takhminAmountKd: number | null
  totalPaidKd: number
  remainingKd: number | null
}

function formatKd(n: number): string {
  return new Intl.NumberFormat('en-KW', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
}

function formatKdSigned(n: number): string {
  const s = formatKd(Math.abs(n))
  return n < 0 ? `−${s}` : s
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function AdminPayments() {
  const yearId = useId()
  const modalTitleId = useId()
  const [misriYear, setMisriYear] = useState(() => readStoredTakhminMisriYear() ?? getCurrentMisriYear())
  const [summary, setSummary] = useState<{ receiptCount: number; totalAmountKd: number } | null>(null)
  const [receipts, setReceipts] = useState<ReceiptRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 50
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [eligible, setEligible] = useState<EligibleUser[]>([])
  const [eligibleLoading, setEligibleLoading] = useState(false)
  const [cashPaymentUserId, setCashPaymentUserId] = useState<string | null>(() => readCashPaymentUserId())
  const [takhminGridSearch, setTakhminGridSearch] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formNotes, setFormNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [eligibleMetaYear, setEligibleMetaYear] = useState<number | null>(null)
  const [receiptSuccess, setReceiptSuccess] = useState<ReceiptSuccessInfo | null>(null)

  const yearOptions = useMemo(() => misriYearOptions(getCurrentMisriYear(), 14), [])

  const filteredEligible = useMemo(() => {
    const q = takhminGridSearch.trim().toLowerCase()
    if (!q) return eligible
    return eligible.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.itsNumber.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    )
  }, [eligible, takhminGridSearch])

  const selectedEligibleUser = useMemo(
    () => (cashPaymentUserId ? eligible.find((u) => u.id === cashPaymentUserId) : undefined),
    [eligible, cashPaymentUserId],
  )

  function setCashSelection(userId: string | null) {
    setCashPaymentUserId(userId)
    writeCashPaymentUserId(userId)
  }

  useEffect(() => {
    writeStoredTakhminMisriYear(misriYear)
  }, [misriYear])

  useEffect(() => {
    const id = readCashPaymentUserId()
    if (!id) return
    if (!eligible.some((u) => u.id === id)) {
      writeCashPaymentUserId(null)
      setCashPaymentUserId(null)
    }
  }, [eligible])

  useEffect(() => {
    function onFocus() {
      setCashPaymentUserId(readCashPaymentUserId())
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const loadSummary = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) return
    try {
      const q = new URLSearchParams({ misriYear: String(misriYear) })
      const res = await fetch(`${getApiBaseUrl()}/api/v1/payments/summary?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as { data?: { receiptCount: number; totalAmountKd: number } }
      if (res.ok && body.data) setSummary(body.data)
    } catch {
      /* ignore */
    }
  }, [misriYear])

  const loadReceipts = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in.')
      setLoading(false)
      setReceipts([])
      return
    }
    setLoading(true)
    setListError(null)
    try {
      const q = new URLSearchParams({
        misriYear: String(misriYear),
        page: String(page),
        limit: String(limit),
      })
      const res = await fetch(`${getApiBaseUrl()}/api/v1/payments/receipts?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ReceiptRow[]
        meta?: { total?: number }
        error?: { message?: string }
      }
      if (res.status === 401) {
        setListError('Your session has expired.')
        setReceipts([])
        setTotal(0)
        return
      }
      if (isUnreachableGatewayStatus(res.status)) {
        setListError(getApiOfflineMessage())
        setReceipts([])
        setTotal(0)
        return
      }
      if (!res.ok) {
        setListError(body.error?.message ?? 'Could not load receipts.')
        setReceipts([])
        setTotal(0)
        return
      }
      setReceipts(body.data ?? [])
      setTotal(body.meta?.total ?? 0)
    } catch {
      setListError(getApiOfflineMessage())
      setReceipts([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [misriYear, page])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  useEffect(() => {
    void loadReceipts()
  }, [loadReceipts])

  const loadEligible = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) return
    setEligibleLoading(true)
    try {
      const q = new URLSearchParams({ misriYear: String(misriYear) })
      const res = await fetch(`${getApiBaseUrl()}/api/v1/payments/eligible-users?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: EligibleUser[]
        meta?: { misriYear?: number }
      }
      if (res.ok) {
        setEligible(body.data ?? [])
        setEligibleMetaYear(body.meta?.misriYear ?? misriYear)
      } else {
        setEligible([])
        setEligibleMetaYear(null)
      }
    } catch {
      setEligible([])
      setEligibleMetaYear(null)
    } finally {
      setEligibleLoading(false)
    }
  }, [misriYear])

  useEffect(() => {
    void loadEligible()
  }, [misriYear, loadEligible])

  useEffect(() => {
    if (!modalOpen) return
    setCashPaymentUserId(readCashPaymentUserId())
    setFormAmount('')
    setFormNotes('')
    setFormError(null)
  }, [modalOpen, misriYear])

  useEffect(() => {
    if (!modalOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [modalOpen])

  function onYearChange(y: number) {
    setMisriYear(y)
    writeStoredTakhminMisriYear(y)
    setPage(1)
    setTakhminGridSearch('')
  }

  async function onSubmitRecord(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const amount = Number(formAmount.trim())
    const userId = readCashPaymentUserId()
    if (!userId) {
      setFormError('Choose a subscriber with the Cash receipt checkbox in the Takhmin completed list below.')
      return
    }
    if (!eligible.some((u) => u.id === userId)) {
      setFormError('The selected subscriber is not eligible for this Misri year. Choose again or adjust the year.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Enter a valid cash amount in KD.')
      return
    }
    const token = getAdminAccessToken()
    if (!token) {
      setFormError('You are not signed in.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/payments/receipts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          misriYear,
          amountKd: amount,
          notes: formNotes.trim() || null,
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: {
          receiptNumber?: string
          takhminAmountKd?: number | null
          totalPaidKd?: number
          remainingKd?: number | null
        }
        error?: { message?: string; code?: string }
      }
      if (!res.ok) {
        setFormError(body.error?.message ?? 'Could not save receipt.')
        return
      }
      const d = body.data
      if (d?.receiptNumber != null && d.totalPaidKd != null) {
        setReceiptSuccess({
          receiptNumber: d.receiptNumber,
          takhminAmountKd: d.takhminAmountKd ?? null,
          totalPaidKd: d.totalPaidKd,
          remainingKd: d.remainingKd !== undefined ? d.remainingKd : null,
        })
      }
      setModalOpen(false)
      setCashSelection(null)
      void loadReceipts()
      void loadSummary()
      void loadEligible()
    } catch {
      setFormError('Network error.')
    } finally {
      setSubmitting(false)
    }
  }

  function exportCsv() {
    const headers = ['Receipt', 'ITS', 'Name', 'Misri year', 'Amount (KD)', 'Received', 'Recorded by', 'Notes']
    const lines = [
      headers.join(','),
      ...receipts.map((r) =>
        [
          r.receiptNumber,
          r.itsNumber,
          `"${r.subscriberName.replace(/"/g, '""')}"`,
          r.misriYear,
          r.amountKd,
          r.receivedAt,
          r.recordedByName ?? '',
          `"${(r.notes ?? '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `payment-receipts-${misriYear}-ah.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <main className="admin-dash__main admin-pay">
      <h1 className="admin-pay__title">Payment Management</h1>
      <p className="admin-pay__intro">
        Record <strong>cash</strong> for subscribers who have <strong>Takhmin done</strong> for the selected Misri year.
        Mark Takhmin on the{' '}
        <Link to="/admin/takhmin" className="admin-pay__intro-link">
          Takhmin
        </Link>{' '}
        page first, then use the <strong>Cash receipt</strong> checkbox in <strong>Takhmin completed</strong> below and
        open <strong>Record cash payment</strong>.
      </p>

      {receiptSuccess ? (
        <div className="admin-pay__success-banner" role="status">
          <div className="admin-pay__success-banner-inner">
            <p className="admin-pay__success-banner-title">Receipt {receiptSuccess.receiptNumber} saved</p>
            <ul className="admin-pay__success-banner-list">
              <li>
                <strong>Paid (cumulative)</strong> for {misriYear} AH: {formatKd(receiptSuccess.totalPaidKd)} KD
              </li>
              {receiptSuccess.takhminAmountKd != null ? (
                <li>
                  <strong>Takhmin target:</strong> {formatKd(receiptSuccess.takhminAmountKd)} KD ·{' '}
                  <strong>Remaining:</strong>{' '}
                  {receiptSuccess.remainingKd != null ? (
                    <span
                      className={
                        receiptSuccess.remainingKd < 0
                          ? 'admin-pay__success-remaining admin-pay__success-remaining--over'
                          : receiptSuccess.remainingKd === 0
                            ? 'admin-pay__success-remaining admin-pay__success-remaining--zero'
                            : undefined
                      }
                    >
                      {formatKdSigned(receiptSuccess.remainingKd)} KD
                      {receiptSuccess.remainingKd < 0 ? ' (overpaid)' : ''}
                    </span>
                  ) : (
                    '—'
                  )}
                </li>
              ) : (
                <li className="admin-pay__success-banner-muted">
                  No Takhmin amount on file for this year — set one on the Takhmin page to track remaining balance.
                </li>
              )}
            </ul>
          </div>
          <button
            type="button"
            className="admin-pay__success-banner-dismiss"
            aria-label="Dismiss"
            onClick={() => setReceiptSuccess(null)}
          >
            <IconClose className="admin-pay__success-banner-dismiss-icon" aria-hidden />
          </button>
        </div>
      ) : null}

      {listError ? (
        <div className="admin-pay__banner" role="alert">
          <p className="admin-pay__banner-text">{listError}</p>
          <Link className="admin-pay__banner-link" to="/admin/login">
            Go to login
          </Link>
        </div>
      ) : null}

      <section className="admin-pay__stats" aria-label="Payment summary">
        <article className="admin-pay__stat-card">
          <p className="admin-pay__stat-label">Cash received ({misriYear} AH)</p>
          <p className="admin-pay__stat-value admin-pay__stat-value--green">
            {summary ? `${formatKd(summary.totalAmountKd)} KD` : '—'}
          </p>
        </article>
        <article className="admin-pay__stat-card">
          <p className="admin-pay__stat-label">Receipts (this year)</p>
          <p className="admin-pay__stat-value admin-pay__stat-value--dark">{summary?.receiptCount ?? '—'}</p>
        </article>
        <article className="admin-pay__stat-card">
          <p className="admin-pay__stat-label">Misri year</p>
          <div className="admin-pay__year-inline">
            <label className="visually-hidden" htmlFor={yearId}>
              Misri year filter
            </label>
            <select
              id={yearId}
              className="admin-pay__year-select"
              value={misriYear}
              onChange={(e) => onYearChange(Number(e.target.value))}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} AH
                </option>
              ))}
            </select>
          </div>
        </article>
      </section>

      <div className="admin-pay__toolbar">
        <button type="button" className="admin-pay__export" onClick={exportCsv} disabled={receipts.length === 0}>
          <IconDownload className="admin-pay__export-icon" aria-hidden />
          Export CSV
        </button>
        <button type="button" className="admin-pay__record" onClick={() => setModalOpen(true)}>
          <IconPlus className="admin-pay__record-icon" aria-hidden />
          Record cash payment
        </button>
      </div>

      <section className="admin-pay__panel admin-pay__panel--takhmin-done" aria-labelledby="takhmin-done-heading">
        <div className="admin-pay__panel-head">
          <h2 id="takhmin-done-heading" className="admin-pay__panel-title">
            Takhmin completed
          </h2>
          <p className="admin-pay__panel-sub">
            Subscribers with <strong>Takhmin marked done</strong> for <strong>{misriYear} AH</strong>. Check{' '}
            <strong>Cash receipt</strong> for one subscriber, then use <strong>Record cash payment</strong>.
          </p>
        </div>
        <div className="admin-pay__takhmin-toolbar">
          <label className="admin-pay__takhmin-search">
            <IconSearch className="admin-pay__takhmin-search-icon" aria-hidden />
            <input
              type="search"
              placeholder="Search by name, ITS, email…"
              value={takhminGridSearch}
              onChange={(e) => setTakhminGridSearch(e.target.value)}
              autoComplete="off"
              aria-label="Search Takhmin completed list"
            />
          </label>
        </div>
        <div className="admin-pay__table-scroll">
          <table className="admin-pay__table">
            <thead>
              <tr>
                <th scope="col" className="admin-pay__th--narrow">
                  Cash receipt
                </th>
                <th scope="col">Subscriber</th>
                <th scope="col">ITS</th>
                <th scope="col">Email</th>
                <th scope="col">Takhmin (KD)</th>
                <th scope="col">Paid (KD)</th>
                <th scope="col">Remaining (KD)</th>
                <th scope="col">Completed</th>
              </tr>
            </thead>
            <tbody>
              {eligibleLoading && eligible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="admin-pay__empty">
                    Loading…
                  </td>
                </tr>
              ) : null}
              {!eligibleLoading && eligible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="admin-pay__empty">
                    No subscribers have Takhmin completed for {misriYear} AH yet. Complete Takhmin on the{' '}
                    <Link to="/admin/takhmin" className="admin-pay__intro-link">
                      Takhmin
                    </Link>{' '}
                    page first.
                  </td>
                </tr>
              ) : null}
              {!eligibleLoading && eligible.length > 0 && filteredEligible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="admin-pay__empty">
                    No matches for this search.
                  </td>
                </tr>
              ) : null}
              {filteredEligible.map((u) => (
                <tr key={u.id}>
                  <td className="admin-pay__cell--center">
                    <input
                      type="checkbox"
                      className="admin-pay__cash-check"
                      checked={cashPaymentUserId === u.id}
                      aria-label={`Cash receipt for ${u.fullName}`}
                      title="Select for the next cash receipt"
                      onChange={(e) => {
                        if (e.target.checked) setCashSelection(u.id)
                        else if (cashPaymentUserId === u.id) setCashSelection(null)
                      }}
                    />
                  </td>
                  <td>{u.fullName}</td>
                  <td className="admin-pay__mono">{u.itsNumber}</td>
                  <td className="admin-pay__muted">{u.email}</td>
                  <td>{u.takhminAmountKd != null ? `${formatKd(u.takhminAmountKd)} KD` : '—'}</td>
                  <td className="admin-pay__mono">{formatKd(u.totalPaidKd ?? 0)} KD</td>
                  <td
                    className={
                      u.remainingKd == null
                        ? 'admin-pay__muted'
                        : u.remainingKd < 0
                          ? 'admin-pay__remaining-cell admin-pay__remaining-cell--over'
                          : u.remainingKd === 0
                            ? 'admin-pay__remaining-cell admin-pay__remaining-cell--zero'
                            : undefined
                    }
                  >
                    {u.remainingKd != null ? `${formatKdSigned(u.remainingKd)} KD` : '—'}
                  </td>
                  <td className="admin-pay__muted">
                    {u.takhminCompletedAt ? formatDateTime(u.takhminCompletedAt) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!eligibleLoading && eligible.length > 0 ? (
          <p className="admin-pay__panel-foot" role="status">
            Showing {filteredEligible.length} of {eligible.length} subscriber
            {eligible.length === 1 ? '' : 's'} with Takhmin done for {misriYear} AH.
          </p>
        ) : null}
      </section>

      <section className="admin-pay__panel" aria-labelledby="pay-history-heading">
        <h2 id="pay-history-heading" className="admin-pay__panel-title">
          Receipt history
        </h2>
        <div className="admin-pay__table-scroll">
          <table className="admin-pay__table">
            <thead>
              <tr>
                <th scope="col">Receipt</th>
                <th scope="col">Subscriber</th>
                <th scope="col">ITS</th>
                <th scope="col">Misri yr</th>
                <th scope="col">Amount</th>
                <th scope="col">Received</th>
                <th scope="col">Recorded by</th>
              </tr>
            </thead>
            <tbody>
              {loading && receipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="admin-pay__empty">
                    Loading…
                  </td>
                </tr>
              ) : null}
              {!loading && receipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="admin-pay__empty">
                    No cash receipts for {misriYear} AH yet.
                  </td>
                </tr>
              ) : null}
              {receipts.map((r) => (
                <tr key={r.id}>
                  <td className="admin-pay__mono">{r.receiptNumber}</td>
                  <td>{r.subscriberName}</td>
                  <td className="admin-pay__mono">{r.itsNumber}</td>
                  <td>{r.misriYear}</td>
                  <td>{formatKd(r.amountKd)} KD</td>
                  <td className="admin-pay__muted">{formatDateTime(r.receivedAt)}</td>
                  <td className="admin-pay__muted">{r.recordedByName ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 ? (
          <div className="admin-pay__pager">
            <button
              type="button"
              className="admin-pay__pager-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span className="admin-pay__pager-meta">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="admin-pay__pager-btn"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        ) : null}
      </section>

      {modalOpen ? (
        <div className="admin-pay__modal-backdrop" role="presentation" onClick={() => setModalOpen(false)}>
          <div
            className="admin-pay__modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-pay__modal-head">
              <h2 id={modalTitleId} className="admin-pay__modal-title">
                Record cash payment
              </h2>
              <button type="button" className="admin-pay__modal-close" aria-label="Close" onClick={() => setModalOpen(false)}>
                <IconClose className="admin-pay__modal-close-svg" aria-hidden />
              </button>
            </div>
            <form className="admin-pay__modal-form" onSubmit={onSubmitRecord}>
              <p className="admin-pay__modal-hint">
                Receipt for <strong>{eligibleMetaYear ?? misriYear} AH</strong>. Use the <strong>Cash receipt</strong>{' '}
                checkbox in <strong>Takhmin completed</strong> above to choose the subscriber.
              </p>
              <div className="admin-pay__modal-subscriber">
                <span className="admin-pay__field-label">Subscriber</span>
                {eligibleLoading ? (
                  <p className="admin-pay__modal-subscriber-value admin-pay__muted">Loading…</p>
                ) : selectedEligibleUser ? (
                  <>
                    <p className="admin-pay__modal-subscriber-value">
                      <strong>{selectedEligibleUser.fullName}</strong>
                      <span className="admin-pay__muted"> — ITS {selectedEligibleUser.itsNumber}</span>
                      {selectedEligibleUser.takhminAmountKd != null ? (
                        <span className="admin-pay__muted">
                          {' '}
                          (Takhmin {formatKd(selectedEligibleUser.takhminAmountKd)} KD)
                        </span>
                      ) : null}
                    </p>
                    <p className="admin-pay__modal-balance">
                      <span className="admin-pay__modal-balance-row">
                        Paid (cumulative): <strong>{formatKd(selectedEligibleUser.totalPaidKd ?? 0)} KD</strong>
                      </span>
                      {selectedEligibleUser.remainingKd != null ? (
                        <span className="admin-pay__modal-balance-row">
                          Remaining vs Takhmin:{' '}
                          <strong
                            className={
                              selectedEligibleUser.remainingKd < 0
                                ? 'admin-pay__remaining-strong--over'
                                : selectedEligibleUser.remainingKd === 0
                                  ? 'admin-pay__remaining-strong--zero'
                                  : undefined
                            }
                          >
                            {formatKdSigned(selectedEligibleUser.remainingKd)} KD
                          </strong>
                        </span>
                      ) : (
                        <span className="admin-pay__modal-balance-muted">
                          Remaining: add a Takhmin amount on the Takhmin page to track balance.
                        </span>
                      )}
                    </p>
                  </>
                ) : (
                  <p className="admin-pay__modal-warn admin-pay__modal-warn--block">
                    No subscriber selected. Check <strong>Cash receipt</strong> for one person in the Takhmin completed
                    list above.
                  </p>
                )}
              </div>
              {!eligibleLoading && eligible.length === 0 ? (
                <p className="admin-pay__modal-warn">
                  No eligible subscribers for {misriYear} AH. Complete Takhmin on the Takhmin page first.
                </p>
              ) : null}
              <label className="admin-pay__field">
                <span className="admin-pay__field-label">Cash amount (KD)</span>
                <input
                  className="admin-pay__field-control"
                  type="text"
                  inputMode="decimal"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  placeholder="e.g. 50.000"
                  autoComplete="off"
                />
              </label>
              <label className="admin-pay__field">
                <span className="admin-pay__field-label">Notes (optional)</span>
                <textarea
                  className="admin-pay__field-control admin-pay__field-control--textarea"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                  placeholder="Reference or remarks"
                />
              </label>
              {formError ? (
                <p className="admin-pay__modal-error" role="alert">
                  {formError}
                </p>
              ) : null}
              <div className="admin-pay__modal-actions">
                <button type="button" className="admin-pay__modal-cancel" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-pay__modal-submit"
                  disabled={submitting || !selectedEligibleUser}
                >
                  {submitting ? 'Saving…' : 'Create receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  )
}
