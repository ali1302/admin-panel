import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IconChevronDown, IconClose, IconPencil, IconTrash } from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import {
  coercePackageTier,
  DEFAULT_PACKAGE_TIER,
  formatPackageDeleteConfirmMessage,
  PACKAGE_FORM_FIELDS,
  PACKAGE_TIER_OPTIONS,
  PACKAGE_UI,
  type PackageCard,
} from '../packages'
import './AdminPackages.css'

type ModalState =
  | { open: false }
  | { open: true; mode: 'create' }
  | { open: true; mode: 'edit'; editingId: string }

type ApiPackage = {
  id: string
  title: string
  tier: string
  priceKd: number
  features: string[]
  installmentsKd: number[]
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

function toCard(p: ApiPackage): PackageCard {
  return {
    id: p.id,
    title: p.title,
    tier: coercePackageTier(p.tier),
    priceKd: p.priceKd,
    features: p.features,
    installmentsKd: p.installmentsKd,
  }
}

export function AdminPackages() {
  const [items, setItems] = useState<PackageCard[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState>({ open: false })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const dialogTitleId = useId()

  const editPkg = useMemo(() => {
    if (!modal.open || modal.mode !== 'edit') return undefined
    return items.find((p) => p.id === modal.editingId)
  }, [items, modal])

  const loadPackages = useCallback(async () => {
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
      const res = await fetch(`${getApiBaseUrl()}/api/v1/packages`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiPackage[]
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
        setListError(body.error?.message ?? 'Could not load packages.')
        setItems([])
        return
      }

      setItems((body.data ?? []).map(toCard))
    } catch {
      setListError(getApiOfflineMessage())
      setItems([])
    } finally {
      setListLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPackages()
  }, [loadPackages])

  useEffect(() => {
    if (!modal.open) return
    if (modal.mode === 'edit' && !editPkg) {
      setModal({ open: false })
    }
  }, [modal, editPkg])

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

  function openEdit(pkg: PackageCard) {
    setFormError(null)
    setModal({ open: true, mode: 'edit', editingId: pkg.id })
  }

  function closeModal() {
    setModal({ open: false })
    setFormError(null)
  }

  async function handleDelete(pkg: PackageCard) {
    if (!window.confirm(formatPackageDeleteConfirmMessage(pkg.title))) return

    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      return
    }

    setFeedbackError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/packages/${pkg.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        return
      }

      if (res.status === 204 || res.ok) {
        await loadPackages()
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setFeedbackError(getApiOfflineMessage())
        return
      }

      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
      setFeedbackError(body.error?.message ?? 'Could not delete this package.')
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
    const name = String(fd.get(PACKAGE_FORM_FIELDS.name) ?? '').trim()
    const tierRaw = String(fd.get(PACKAGE_FORM_FIELDS.tier) ?? DEFAULT_PACKAGE_TIER)
    const tier = coercePackageTier(tierRaw)
    const priceRaw = String(fd.get(PACKAGE_FORM_FIELDS.priceKd) ?? '')
    const price = Number.parseFloat(priceRaw)
    const featuresText = String(fd.get(PACKAGE_FORM_FIELDS.features) ?? '')
    const features = featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (!name || Number.isNaN(price) || price < 0) {
      setFormError('Please enter a valid package name and price.')
      return
    }

    const wasCreate = modal.open && modal.mode === 'create'

    setSaving(true)
    try {
      if (modal.open && modal.mode === 'edit') {
        const id = modal.editingId
        const res = await fetch(`${getApiBaseUrl()}/api/v1/packages/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: name,
            tier,
            priceKd: price,
            features,
          }),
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
        const res = await fetch(`${getApiBaseUrl()}/api/v1/packages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: name,
            tier,
            priceKd: price,
            features,
            installmentsKd: [],
          }),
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
          setFormError(body.error?.message ?? 'Could not create package.')
          return
        }
      }

      await loadPackages()
      if (wasCreate) e.currentTarget.reset()
      closeModal()
    } catch {
      setFormError(getApiOfflineMessage())
    } finally {
      setSaving(false)
    }
  }

  const u = PACKAGE_UI
  const formKey = modal.open && modal.mode === 'edit' ? modal.editingId : 'create'
  const isEdit = modal.open && modal.mode === 'edit'
  const tierDefault = editPkg ? coercePackageTier(String(editPkg.tier)) : DEFAULT_PACKAGE_TIER

  return (
    <main className="admin-dash__main admin-pkg">
      <header className="admin-pkg__header">
        <div className="admin-pkg__head-text">
          <h1 className="admin-pkg__title">{u.page.title}</h1>
          <p className="admin-pkg__subtitle">{u.page.subtitle}</p>
        </div>
        <button
          type="button"
          className="admin-pkg__add"
          onClick={openCreate}
          disabled={!!listError && !listLoading}
        >
          {u.page.addButton}
        </button>
      </header>

      {listError ? (
        <div className="admin-pkg__banner" role="alert">
          <p className="admin-pkg__banner-text">{listError}</p>
          <Link className="admin-pkg__banner-link" to="/admin/login">
            Go to login
          </Link>
        </div>
      ) : null}

      {feedbackError ? (
        <div className="admin-pkg__feedback" role="status">
          {feedbackError}
        </div>
      ) : null}

      <section className="admin-pkg__grid" aria-label={u.page.gridAriaLabel}>
        {listLoading && items.length === 0 ? (
          <p className="admin-pkg__empty">Loading packages…</p>
        ) : null}
        {!listLoading && items.length === 0 && !listError ? (
          <p className="admin-pkg__empty">{u.page.emptyList}</p>
        ) : null}
        {items.map((pkg) => (
          <article key={pkg.id} className="admin-pkg__card">
            <div className="admin-pkg__card-top">
              <h2 className="admin-pkg__card-title">{pkg.title}</h2>
              <div className="admin-pkg__card-actions">
                <button
                  type="button"
                  className="admin-pkg__icon-btn"
                  aria-label={`Edit ${pkg.title}`}
                  onClick={() => openEdit(pkg)}
                  disabled={!!listError}
                >
                  <IconPencil className="admin-pkg__icon-pencil" />
                </button>
                <button
                  type="button"
                  className="admin-pkg__icon-btn admin-pkg__icon-btn--danger"
                  aria-label={`Delete ${pkg.title}`}
                  onClick={() => void handleDelete(pkg)}
                  disabled={!!listError}
                >
                  <IconTrash className="admin-pkg__icon-trash" />
                </button>
              </div>
            </div>

            <span className="admin-pkg__badge">{pkg.tier}</span>

            <div className="admin-pkg__price-block">
              <p className="admin-pkg__price">
                {pkg.priceKd}{' '}
                <span className="admin-pkg__price-currency">{u.card.currency}</span>
              </p>
              <p className="admin-pkg__price-period">{u.card.pricePeriod}</p>
            </div>

            <div className="admin-pkg__section">
              <h3 className="admin-pkg__section-title">{u.card.featuresHeading}</h3>
              {pkg.features.length > 0 ? (
                <ul className="admin-pkg__features">
                  {pkg.features.map((f, i) => (
                    <li key={`${pkg.id}-f-${i}`}>{f}</li>
                  ))}
                </ul>
              ) : (
                <p className="admin-pkg__features-empty">{u.card.featuresEmpty}</p>
              )}
            </div>

            {pkg.installmentsKd.length > 0 ? (
              <div className="admin-pkg__section admin-pkg__section--installments">
                <h3 className="admin-pkg__section-title">{u.card.installmentsHeading}</h3>
                <div className="admin-pkg__installments">
                  {pkg.installmentsKd.map((amt, i) => (
                    <span key={`${pkg.id}-inst-${i}`} className="admin-pkg__installment-pill">
                      {amt} {u.card.currency}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </article>
        ))}
      </section>

      {modal.open ? (
        <div className="admin-pkg-modal" role="presentation">
          <button
            type="button"
            className="admin-pkg-modal__backdrop"
            aria-label={u.modal.backdropCloseAria}
            onClick={closeModal}
          />
          <div
            className="admin-pkg-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
          >
            <header className="admin-pkg-modal__header">
              <h2 id={dialogTitleId} className="admin-pkg-modal__title">
                {isEdit ? u.modal.editTitle : u.modal.title}
              </h2>
              <button
                type="button"
                className="admin-pkg-modal__close"
                onClick={closeModal}
                aria-label={u.modal.dialogCloseAria}
              >
                <IconClose className="admin-pkg-modal__close-icon" />
              </button>
            </header>

            <form key={formKey} className="admin-pkg-modal__form" onSubmit={(e) => void handleFormSubmit(e)}>
              <div className="admin-pkg-modal__body">
                {formError ? (
                  <div className="admin-pkg-modal__alert" role="alert">
                    {formError}
                  </div>
                ) : null}

                <div className="admin-pkg-modal__field">
                  <label className="admin-pkg-modal__label" htmlFor="pkg-name">
                    {u.modal.nameLabel}
                  </label>
                  <input
                    id="pkg-name"
                    name={PACKAGE_FORM_FIELDS.name}
                    className="admin-pkg-modal__input"
                    placeholder={u.modal.namePlaceholder}
                    defaultValue={editPkg?.title ?? ''}
                    required
                    autoComplete="off"
                    disabled={saving}
                  />
                </div>

                <div className="admin-pkg-modal__field">
                  <span className="admin-pkg-modal__label" id="pkg-type-label">
                    {u.modal.tierLabel}
                  </span>
                  <div className="admin-pkg-modal__select-wrap">
                    <select
                      id="pkg-type"
                      name={PACKAGE_FORM_FIELDS.tier}
                      className="admin-pkg-modal__select"
                      defaultValue={tierDefault}
                      aria-labelledby="pkg-type-label"
                      disabled={saving}
                    >
                      {PACKAGE_TIER_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <IconChevronDown className="admin-pkg-modal__select-chevron" aria-hidden />
                  </div>
                </div>

                <div className="admin-pkg-modal__field">
                  <label className="admin-pkg-modal__label" htmlFor="pkg-price">
                    {u.modal.priceLabel}
                  </label>
                  <input
                    id="pkg-price"
                    name={PACKAGE_FORM_FIELDS.priceKd}
                    type="number"
                    min={u.modal.priceInputMin}
                    step={u.modal.priceInputStep}
                    className="admin-pkg-modal__input"
                    placeholder={u.modal.pricePlaceholder}
                    defaultValue={editPkg != null ? String(editPkg.priceKd) : ''}
                    required
                    disabled={saving}
                  />
                </div>

                <div className="admin-pkg-modal__field">
                  <label className="admin-pkg-modal__label" htmlFor="pkg-features">
                    {u.modal.featuresLabel}
                  </label>
                  <textarea
                    id="pkg-features"
                    name={PACKAGE_FORM_FIELDS.features}
                    className="admin-pkg-modal__textarea"
                    rows={u.modal.featuresRows}
                    placeholder={u.modal.featuresPlaceholder}
                    defaultValue={editPkg?.features.join('\n') ?? ''}
                    disabled={saving}
                  />
                </div>
              </div>

              <footer className="admin-pkg-modal__footer">
                <button type="submit" className="admin-pkg-modal__submit" disabled={saving}>
                  {saving ? 'Saving…' : isEdit ? u.modal.saveButton : u.modal.submitButton}
                </button>
              </footer>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  )
}
