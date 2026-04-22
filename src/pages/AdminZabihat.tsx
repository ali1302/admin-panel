import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IconClose, IconPencil, IconPlus, IconTrash } from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import './AdminZabihat.css'

const FORM = {
  title: 'packageName',
  maxUnits: 'maxUnits',
  price: 'pricePerUnit',
  desc: 'description',
} as const

type ApiZabihat = {
  id: string
  code: string | null
  title: string
  description: string
  priceKd: number
  capacity: number
  unitsSold: number
  available: number
  isEnabled: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

type ZabihatItem = {
  id: string
  title: string
  description: string
  priceKd: number
  unitsSold: number
  available: number
  capacity: number
  isEnabled: boolean
}

type ModalState =
  | { open: false }
  | { open: true; mode: 'create' }
  | { open: true; mode: 'edit'; editingId: string }

function rowFromApi(r: ApiZabihat): ZabihatItem {
  return {
    id: r.id,
    title: r.title,
    description: r.description?.trim() ? r.description : '—',
    priceKd: r.priceKd,
    unitsSold: r.unitsSold,
    available: r.available,
    capacity: r.capacity,
    isEnabled: r.isEnabled,
  }
}

function formatDeleteConfirm(title: string): string {
  const t = title.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim() || 'this offering'
  return [
    `Delete “${t}”?`,
    '',
    'This will permanently remove the Zabihat offering. This action cannot be undone.',
    '',
    'Click OK to delete, or Cancel to go back.',
  ].join('\n')
}

export function AdminZabihat() {
  const [items, setItems] = useState<ZabihatItem[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState>({ open: false })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [toggleBusyId, setToggleBusyId] = useState<string | null>(null)

  const dialogTitleId = useId()

  const editTarget = useMemo(() => {
    if (!modal.open || modal.mode !== 'edit') return undefined
    return items.find((z) => z.id === modal.editingId)
  }, [items, modal])

  const loadZabihat = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      setListLoading(false)
      setItems([])
      return
    }

    setListLoading(true)
    setListError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/zabihat`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiZabihat[]
        error?: { message?: string }
      }

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        setItems([])
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setListError(getApiOfflineMessage())
        setItems([])
        return
      }

      if (!res.ok) {
        setListError(body.error?.message ?? 'Could not load Zabihat offerings.')
        setItems([])
        return
      }

      setItems((body.data ?? []).map(rowFromApi))
    } catch {
      setListError(getApiOfflineMessage())
      setItems([])
    } finally {
      setListLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadZabihat()
  }, [loadZabihat])

  useEffect(() => {
    if (!modal.open) return
    if (modal.mode === 'edit' && !editTarget) {
      setModal({ open: false })
    }
  }, [modal, editTarget])

  useEffect(() => {
    if (!modal.open) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setModal({ open: false })
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [modal.open])

  function openCreate() {
    setFormError(null)
    setModal({ open: true, mode: 'create' })
  }

  function openEdit(z: ZabihatItem) {
    setFormError(null)
    setModal({ open: true, mode: 'edit', editingId: z.id })
  }

  function closeModal() {
    setModal({ open: false })
    setFormError(null)
  }

  async function handleToggle(z: ZabihatItem) {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      return
    }

    const next = !z.isEnabled
    setFeedbackError(null)
    setToggleBusyId(z.id)
    setItems((prev) => prev.map((i) => (i.id === z.id ? { ...i, isEnabled: next } : i)))

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/zabihat/${z.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isEnabled: next }),
      })
      const body = (await res.json().catch(() => ({}))) as { data?: ApiZabihat; error?: { message?: string } }

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        await loadZabihat()
        return
      }

      if (!res.ok) {
        setItems((prev) => prev.map((i) => (i.id === z.id ? { ...i, isEnabled: !next } : i)))
        setFeedbackError(
          isUnreachableGatewayStatus(res.status)
            ? getApiOfflineMessage()
            : (body.error?.message ?? 'Could not update availability.'),
        )
        return
      }

      if (body.data) {
        setItems((prev) => prev.map((i) => (i.id === z.id ? rowFromApi(body.data!) : i)))
      }
    } catch {
      setItems((prev) => prev.map((i) => (i.id === z.id ? { ...i, isEnabled: !next } : i)))
      setFeedbackError(getApiOfflineMessage())
    } finally {
      setToggleBusyId(null)
    }
  }

  async function handleDelete(z: ZabihatItem) {
    if (!window.confirm(formatDeleteConfirm(z.title))) return

    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      return
    }

    setFeedbackError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/zabihat/${z.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        return
      }

      if (res.status === 204 || res.ok) {
        await loadZabihat()
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setFeedbackError(getApiOfflineMessage())
        return
      }

      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
      setFeedbackError(body.error?.message ?? 'Could not delete this offering.')
    } catch {
      setFeedbackError(getApiOfflineMessage())
    }
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFormError(null)

    const token = getAdminAccessToken()
    if (!token) {
      setFormError('You are not signed in.')
      return
    }

    const fd = new FormData(e.currentTarget)
    const title = String(fd.get(FORM.title) ?? '').trim()
    const maxUnits = Number.parseInt(String(fd.get(FORM.maxUnits) ?? ''), 10)
    const price = Number.parseFloat(String(fd.get(FORM.price) ?? ''))
    const description = String(fd.get(FORM.desc) ?? '').trim()

    if (!title || Number.isNaN(maxUnits) || maxUnits < 1 || Number.isNaN(price) || price < 0) {
      setFormError('Please fill in all required fields with valid values.')
      return
    }

    if (modal.open && modal.mode === 'edit' && editTarget && maxUnits < editTarget.unitsSold) {
      setFormError(`Max units must be at least ${editTarget.unitsSold} (current units sold).`)
      return
    }

    const payload = {
      title,
      priceKd: price,
      capacity: maxUnits,
      description: description.length > 0 ? description : null,
    }

    const wasCreate = modal.open && modal.mode === 'create'

    setSaving(true)
    try {
      if (modal.open && modal.mode === 'edit') {
        const id = modal.editingId
        const res = await fetch(`${getApiBaseUrl()}/api/v1/zabihat/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        })
        const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }

        if (res.status === 401) {
          setFormError('Your session has expired. Please sign in again.')
          return
        }
        if (isUnreachableGatewayStatus(res.status)) {
          setFormError(getApiOfflineMessage())
          return
        }
        if (!res.ok) {
          setFormError(body.error?.message ?? 'Could not save changes.')
          return
        }
      } else {
        const res = await fetch(`${getApiBaseUrl()}/api/v1/zabihat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        })
        const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }

        if (res.status === 401) {
          setFormError('Your session has expired. Please sign in again.')
          return
        }
        if (isUnreachableGatewayStatus(res.status)) {
          setFormError(getApiOfflineMessage())
          return
        }
        if (!res.ok) {
          setFormError(body.error?.message ?? 'Could not create offering.')
          return
        }
      }

      await loadZabihat()
      if (wasCreate) e.currentTarget.reset()
      closeModal()
    } catch {
      setFormError(getApiOfflineMessage())
    } finally {
      setSaving(false)
    }
  }

  const isEdit = modal.open && modal.mode === 'edit'
  const formKey = isEdit ? modal.editingId : 'create'

  return (
    <main className="admin-dash__main admin-zabihat">
      <header className="admin-zabihat__header">
        <div className="admin-zabihat__head-text">
          <h1 className="admin-zabihat__title">Zabihat Management</h1>
          <p className="admin-zabihat__subtitle">Manage Zabihat packages and availability.</p>
        </div>
        <button type="button" className="admin-zabihat__add" onClick={openCreate} disabled={!!listError && !listLoading}>
          <IconPlus className="admin-zabihat__add-icon" aria-hidden />
          Add Zabihat
        </button>
      </header>

      {listError ? (
        <div className="admin-zabihat__banner" role="alert">
          <p className="admin-zabihat__banner-text">{listError}</p>
          <Link className="admin-zabihat__banner-link" to="/admin/login">
            Go to login
          </Link>
        </div>
      ) : null}

      {feedbackError ? (
        <div className="admin-zabihat__feedback" role="status">
          {feedbackError}
        </div>
      ) : null}

      <section className="admin-zabihat__grid" aria-label="Zabihat packages">
        {listLoading && items.length === 0 ? (
          <p className="admin-zabihat__empty">Loading offerings…</p>
        ) : null}
        {items.map((z) => {
          const pct = z.capacity > 0 ? Math.round((z.available / z.capacity) * 100) : 0
          const revenue = z.priceKd * z.unitsSold
          const toggleDisabled = toggleBusyId === z.id

          return (
            <article key={z.id} className="admin-zabihat__card">
              <div className="admin-zabihat__card-top">
                <div className="admin-zabihat__card-headline">
                  <h2 className="admin-zabihat__card-title">{z.title}</h2>
                  <span
                    className={
                      'admin-zabihat__badge' + (z.isEnabled ? '' : ' admin-zabihat__badge--off')
                    }
                  >
                    {z.isEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <div className="admin-zabihat__card-actions">
                  <button
                    type="button"
                    className="admin-zabihat__icon-btn"
                    aria-label={`Edit ${z.title}`}
                    onClick={() => openEdit(z)}
                    disabled={!!listError}
                  >
                    <IconPencil className="admin-zabihat__icon-svg" />
                  </button>
                  <button
                    type="button"
                    className="admin-zabihat__icon-btn admin-zabihat__icon-btn--danger"
                    aria-label={`Delete ${z.title}`}
                    onClick={() => void handleDelete(z)}
                    disabled={!!listError}
                  >
                    <IconTrash className="admin-zabihat__icon-svg" />
                  </button>
                </div>
              </div>

              <p className="admin-zabihat__desc">{z.description}</p>

              <div className="admin-zabihat__status-box">
                <div className="admin-zabihat__status-text">
                  <p className="admin-zabihat__status-label">Availability Status</p>
                  <p className="admin-zabihat__status-sub">Available for users</p>
                </div>
                <button
                  type="button"
                  className={'admin-zabihat__toggle' + (z.isEnabled ? ' is-on' : '')}
                  role="switch"
                  aria-checked={z.isEnabled}
                  aria-busy={toggleDisabled}
                  disabled={toggleDisabled || !!listError}
                  onClick={() => void handleToggle(z)}
                >
                  <span className="admin-zabihat__toggle-knob" />
                </button>
              </div>

              <div className="admin-zabihat__metrics">
                <div className="admin-zabihat__metric">
                  <span className="admin-zabihat__metric-label">Price per Unit</span>
                  <span className="admin-zabihat__metric-value">{z.priceKd} KD</span>
                </div>
                <div className="admin-zabihat__metric">
                  <span className="admin-zabihat__metric-label">Units Sold</span>
                  <span className="admin-zabihat__metric-value">{z.unitsSold}</span>
                </div>
              </div>

              <div className="admin-zabihat__avail">
                <div className="admin-zabihat__avail-row">
                  <span className="admin-zabihat__avail-label">Availability</span>
                  <span className="admin-zabihat__avail-ratio">
                    {z.available} / {z.capacity}
                  </span>
                </div>
                <div
                  className="admin-zabihat__bar"
                  role="progressbar"
                  aria-valuenow={z.available}
                  aria-valuemin={0}
                  aria-valuemax={z.capacity}
                >
                  <div className="admin-zabihat__bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="admin-zabihat__revenue">
                <span className="admin-zabihat__revenue-label">Total Revenue</span>
                <span className="admin-zabihat__revenue-value">{revenue} KD</span>
              </div>
            </article>
          )
        })}
      </section>

      {modal.open ? (
        <div className="admin-zabihat-modal" role="presentation">
          <button
            type="button"
            className="admin-zabihat-modal__backdrop"
            aria-label="Close dialog"
            onClick={closeModal}
          />
          <div
            className="admin-zabihat-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
          >
            <header className="admin-zabihat-modal__header">
              <h2 id={dialogTitleId} className="admin-zabihat-modal__title">
                {isEdit ? 'Edit Zabihat Package' : 'Create Zabihat Package'}
              </h2>
              <button type="button" className="admin-zabihat-modal__close" onClick={closeModal} aria-label="Close">
                <IconClose className="admin-zabihat-modal__close-icon" />
              </button>
            </header>

            <form key={formKey} className="admin-zabihat-modal__form" onSubmit={(e) => void handleFormSubmit(e)}>
              <div className="admin-zabihat-modal__body">
                {formError ? (
                  <div className="admin-zabihat-modal__alert" role="alert">
                    {formError}
                  </div>
                ) : null}

                <div className="admin-zabihat-modal__field">
                  <label className="admin-zabihat-modal__label" htmlFor="zabh-name">
                    Package Name
                  </label>
                  <input
                    id="zabh-name"
                    name={FORM.title}
                    className="admin-zabihat-modal__input"
                    placeholder="e.g., Goat Zabihat"
                    defaultValue={editTarget?.title ?? ''}
                    required
                    autoComplete="off"
                    disabled={saving}
                  />
                </div>

                <div className="admin-zabihat-modal__field">
                  <label className="admin-zabihat-modal__label" htmlFor="zabh-max">
                    Max Units
                  </label>
                  <input
                    id="zabh-max"
                    name={FORM.maxUnits}
                    type="number"
                    min={isEdit ? editTarget?.unitsSold ?? 1 : 1}
                    step={1}
                    className="admin-zabihat-modal__input"
                    placeholder="50"
                    defaultValue={editTarget != null ? String(editTarget.capacity) : ''}
                    required
                    disabled={saving}
                  />
                  {isEdit && editTarget ? (
                    <p className="admin-zabihat-modal__hint">Must be at least {editTarget.unitsSold} (units sold).</p>
                  ) : null}
                </div>

                <div className="admin-zabihat-modal__field">
                  <label className="admin-zabihat-modal__label" htmlFor="zabh-price">
                    Price per Unit (KD)
                  </label>
                  <input
                    id="zabh-price"
                    name={FORM.price}
                    type="number"
                    min={0}
                    step={1}
                    className="admin-zabihat-modal__input"
                    placeholder="45"
                    defaultValue={editTarget != null ? String(editTarget.priceKd) : ''}
                    required
                    disabled={saving}
                  />
                </div>

                <div className="admin-zabihat-modal__field">
                  <label className="admin-zabihat-modal__label" htmlFor="zabh-desc">
                    Description
                  </label>
                  <textarea
                    id="zabh-desc"
                    name={FORM.desc}
                    className="admin-zabihat-modal__textarea"
                    rows={4}
                    placeholder="Enter package description..."
                    defaultValue={editTarget?.description === '—' ? '' : (editTarget?.description ?? '')}
                    disabled={saving}
                  />
                </div>
              </div>

              <footer className="admin-zabihat-modal__footer">
                <button type="submit" className="admin-zabihat-modal__submit" disabled={saving}>
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create Zabihat'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  )
}
