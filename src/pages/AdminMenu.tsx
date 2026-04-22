import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IconCalendar, IconClose, IconPencil, IconPlus, IconTrash } from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import './AdminMenu.css'

const FORM = {
  menuDate: 'menuDate',
  title: 'title',
  items: 'itemsText',
  notes: 'notes',
} as const

type ApiDailyMenu = {
  id: string
  menuDate: string
  dayLabel: string
  title: string | null
  items: string[]
  notes: string
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

type MenuCardItem = {
  id: string
  menuDate: string
  dayLabel: string
  displayDate: string
  title: string | null
  items: string[]
  notes: string
  isPublished: boolean
}

type ModalState =
  | { open: false }
  | { open: true; mode: 'create' }
  | { open: true; mode: 'edit'; editingId: string }

function formatDisplayDate(iso: string): string {
  const parts = iso.split('-').map(Number)
  const y = parts[0]
  const m = parts[1]
  const d = parts[2]
  if (!y || !m || !d) return iso
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

function rowFromApi(r: ApiDailyMenu): MenuCardItem {
  return {
    id: r.id,
    menuDate: r.menuDate,
    dayLabel: r.dayLabel,
    displayDate: formatDisplayDate(r.menuDate),
    title: r.title,
    items: r.items,
    notes: r.notes?.trim() ? r.notes : '',
    isPublished: r.isPublished,
  }
}

function todayLocalIso(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseItemsFromTextarea(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

function formatDeleteConfirm(m: MenuCardItem): string {
  const label = `${m.dayLabel} (${m.displayDate})`
  return [
    `Delete the menu for “${label}”?`,
    '',
    'Subscribers will no longer see this day’s menu. This action cannot be undone.',
    '',
    'Click OK to delete, or Cancel to go back.',
  ].join('\n')
}

const menuTips = [
  'One menu per calendar day; duplicate dates are blocked.',
  'List dishes one per line—subscribers see them in order.',
  'Draft menus stay hidden until you turn publishing on.',
  'Use Weekly / Monthly / Yearly to limit the list to the current calendar week, month, or year.',
  'Run database migrations in server after pulling: npx prisma migrate deploy',
] as const

type MenuViewFilter = 'all' | 'weekly' | 'monthly' | 'yearly'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toIsoLocal(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** Monday as first day of week (local calendar). */
function mondayOfWeekContaining(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const day = copy.getDay()
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  return copy
}

function addDaysLocal(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  copy.setDate(copy.getDate() + days)
  return copy
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0)
}

function startOfYear(d: Date): Date {
  return new Date(d.getFullYear(), 0, 1)
}

function endOfYear(d: Date): Date {
  return new Date(d.getFullYear(), 11, 31)
}

function getRangeForFilter(f: MenuViewFilter): { from?: string; to?: string } {
  if (f === 'all') return {}
  const now = new Date()
  if (f === 'weekly') {
    const mon = mondayOfWeekContaining(now)
    const sun = addDaysLocal(mon, 6)
    return { from: toIsoLocal(mon), to: toIsoLocal(sun) }
  }
  if (f === 'monthly') {
    return { from: toIsoLocal(startOfMonth(now)), to: toIsoLocal(endOfMonth(now)) }
  }
  return { from: toIsoLocal(startOfYear(now)), to: toIsoLocal(endOfYear(now)) }
}

function filterRangeDescription(f: MenuViewFilter): string {
  if (f === 'all') return 'all dates'
  const { from, to } = getRangeForFilter(f)
  if (!from || !to) return 'this period'
  if (f === 'weekly') return `week ${from} – ${to}`
  if (f === 'monthly') return `month ${from.slice(0, 7)}`
  return `year ${from.slice(0, 4)}`
}

export function AdminMenu() {
  const [viewFilter, setViewFilter] = useState<MenuViewFilter>('all')
  const [items, setItems] = useState<MenuCardItem[]>([])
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
    return items.find((x) => x.id === modal.editingId)
  }, [items, modal])

  const loadMenus = useCallback(async () => {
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
      const range = getRangeForFilter(viewFilter)
      const q = new URLSearchParams()
      if (range.from) q.set('from', range.from)
      if (range.to) q.set('to', range.to)
      const qs = q.toString()
      const res = await fetch(`${getApiBaseUrl()}/api/v1/menus${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiDailyMenu[]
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
        setListError(body.error?.message ?? 'Could not load menus.')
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
  }, [viewFilter])

  useEffect(() => {
    void loadMenus()
  }, [loadMenus])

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

  function openEdit(m: MenuCardItem) {
    setFormError(null)
    setModal({ open: true, mode: 'edit', editingId: m.id })
  }

  function closeModal() {
    setModal({ open: false })
    setFormError(null)
  }

  async function handleToggle(m: MenuCardItem) {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      return
    }

    const next = !m.isPublished
    setFeedbackError(null)
    setToggleBusyId(m.id)
    setItems((prev) => prev.map((i) => (i.id === m.id ? { ...i, isPublished: next } : i)))

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/menus/${m.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isPublished: next }),
      })
      const body = (await res.json().catch(() => ({}))) as { data?: ApiDailyMenu; error?: { message?: string } }

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        await loadMenus()
        return
      }

      if (!res.ok) {
        setItems((prev) => prev.map((i) => (i.id === m.id ? { ...i, isPublished: !next } : i)))
        setFeedbackError(
          isUnreachableGatewayStatus(res.status)
            ? getApiOfflineMessage()
            : (body.error?.message ?? 'Could not update publishing state.'),
        )
        return
      }

      if (body.data) {
        setItems((prev) => prev.map((i) => (i.id === m.id ? rowFromApi(body.data!) : i)))
      }
    } catch {
      setItems((prev) => prev.map((i) => (i.id === m.id ? { ...i, isPublished: !next } : i)))
      setFeedbackError(getApiOfflineMessage())
    } finally {
      setToggleBusyId(null)
    }
  }

  async function handleDelete(m: MenuCardItem) {
    if (!window.confirm(formatDeleteConfirm(m))) return

    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      return
    }

    setFeedbackError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/menus/${m.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        return
      }

      if (res.status === 204 || res.ok) {
        await loadMenus()
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setFeedbackError(getApiOfflineMessage())
        return
      }

      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
      setFeedbackError(body.error?.message ?? 'Could not delete this menu.')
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
    const menuDate = String(fd.get(FORM.menuDate) ?? '').trim()
    const titleRaw = String(fd.get(FORM.title) ?? '').trim()
    const itemsText = String(fd.get(FORM.items) ?? '')
    const notesRaw = String(fd.get(FORM.notes) ?? '').trim()
    const publishedEl = e.currentTarget.elements.namedItem('isPublished') as HTMLInputElement | null
    const isPublished = publishedEl?.checked ?? true

    const dishItems = parseItemsFromTextarea(itemsText)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(menuDate)) {
      setFormError('Choose a valid menu date.')
      return
    }
    if (dishItems.length === 0) {
      setFormError('Add at least one dish (one per line).')
      return
    }

    const payload: Record<string, unknown> = {
      menuDate,
      title: titleRaw.length > 0 ? titleRaw : null,
      items: dishItems,
      notes: notesRaw.length > 0 ? notesRaw : null,
      isPublished,
    }

    const wasCreate = modal.open && modal.mode === 'create'

    setSaving(true)
    try {
      if (modal.open && modal.mode === 'edit') {
        const id = modal.editingId
        const res = await fetch(`${getApiBaseUrl()}/api/v1/menus/${id}`, {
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
        const res = await fetch(`${getApiBaseUrl()}/api/v1/menus`, {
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
          setFormError(body.error?.message ?? 'Could not create menu.')
          return
        }
      }

      await loadMenus()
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

  const filterButtons: { id: MenuViewFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
    { id: 'yearly', label: 'Yearly' },
  ]

  return (
    <main className="admin-dash__main admin-menu-page">
      <header className="admin-menu-page__header">
        <div className="admin-menu-page__head-text">
          <h1 className="admin-menu-page__title">Menu Management</h1>
          <p className="admin-menu-page__subtitle">Manage daily menus for subscribers</p>
        </div>
        <button
          type="button"
          className="admin-menu-page__add"
          onClick={openCreate}
          disabled={!!listError && !listLoading}
        >
          <IconPlus className="admin-menu-page__add-icon" aria-hidden />
          Add Menu
        </button>
      </header>

      <div className="admin-menu-page__filters" role="toolbar" aria-label="Menu date range">
        <span className="admin-menu-page__filters-label">Show menus</span>
        <div className="admin-menu-page__filter-group">
          {filterButtons.map((b) => (
            <button
              key={b.id}
              type="button"
              className={
                'admin-menu-page__filter-btn' + (viewFilter === b.id ? ' admin-menu-page__filter-btn--active' : '')
              }
              aria-pressed={viewFilter === b.id}
              onClick={() => setViewFilter(b.id)}
              disabled={!!listError && !listLoading}
            >
              {b.label}
            </button>
          ))}
        </div>
        <p className="admin-menu-page__filters-hint">
          {viewFilter === 'all'
            ? 'Showing every saved menu.'
            : `Showing menus for ${filterRangeDescription(viewFilter)} (local calendar).`}
        </p>
      </div>

      {listError ? (
        <div className="admin-menu-page__banner" role="alert">
          <p className="admin-menu-page__banner-text">{listError}</p>
          <Link className="admin-menu-page__banner-link" to="/admin/login">
            Go to login
          </Link>
        </div>
      ) : null}

      {feedbackError ? (
        <div className="admin-menu-page__feedback" role="status">
          {feedbackError}
        </div>
      ) : null}

      <section className="admin-menu-page__grid" aria-label="Daily menus">
        {listLoading && items.length === 0 ? (
          <p className="admin-menu-page__empty">Loading menus…</p>
        ) : null}
        {!listLoading && items.length === 0 && !listError ? (
          <p className="admin-menu-page__empty">
            {viewFilter === 'all' ? (
              <>
                No menus yet. Apply migrations from <code className="admin-menu-page__code">server</code> (
                <code className="admin-menu-page__code">npx prisma migrate deploy</code>) then click{' '}
                <strong>Add Menu</strong>.
              </>
            ) : (
              <>
                No menus in this range ({filterRangeDescription(viewFilter)}). Try <strong>All</strong> or add a menu
                for those dates.
              </>
            )}
          </p>
        ) : null}
        {items.map((m) => {
          const toggleDisabled = toggleBusyId === m.id
          return (
            <article key={m.id} className="admin-menu-page__card">
              <div className="admin-menu-page__card-top">
                <div className="admin-menu-page__card-headline">
                  <h2 className="admin-menu-page__day">{m.dayLabel}</h2>
                  <span
                    className={
                      'admin-menu-page__badge' + (m.isPublished ? '' : ' admin-menu-page__badge--draft')
                    }
                  >
                    {m.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                <div className="admin-menu-page__card-actions">
                  <button
                    type="button"
                    className="admin-menu-page__icon-btn admin-menu-page__icon-btn--edit"
                    aria-label={`Edit ${m.dayLabel} menu`}
                    onClick={() => openEdit(m)}
                    disabled={!!listError}
                  >
                    <IconPencil className="admin-menu-page__icon-svg" />
                  </button>
                  <button
                    type="button"
                    className="admin-menu-page__icon-btn admin-menu-page__icon-btn--danger"
                    aria-label={`Delete ${m.dayLabel} menu`}
                    onClick={() => void handleDelete(m)}
                    disabled={!!listError}
                  >
                    <IconTrash className="admin-menu-page__icon-svg" />
                  </button>
                </div>
              </div>

              <p className="admin-menu-page__date">
                <IconCalendar className="admin-menu-page__cal" aria-hidden />
                {m.displayDate}
              </p>

              {m.title ? <p className="admin-menu-page__card-title-line">{m.title}</p> : null}

              <div className="admin-menu-page__status-box">
                <div className="admin-menu-page__status-text">
                  <p className="admin-menu-page__status-label">Visible to subscribers</p>
                  <p className="admin-menu-page__status-sub">Turn off to save as draft</p>
                </div>
                <button
                  type="button"
                  className={'admin-menu-page__toggle' + (m.isPublished ? ' is-on' : '')}
                  role="switch"
                  aria-checked={m.isPublished}
                  aria-busy={toggleDisabled}
                  disabled={toggleDisabled || !!listError}
                  onClick={() => void handleToggle(m)}
                >
                  <span className="admin-menu-page__toggle-knob" />
                </button>
              </div>

              <div className="admin-menu-page__menu-block">
                <h3 className="admin-menu-page__menu-heading">Dishes</h3>
                <ul className="admin-menu-page__items">
                  {m.items.map((item, i) => (
                    <li key={`${m.id}-${i}`}>{item}</li>
                  ))}
                </ul>
              </div>

              {m.notes ? (
                <div className="admin-menu-page__notes">
                  <span className="admin-menu-page__notes-label">Notes</span>
                  <p className="admin-menu-page__notes-body">{m.notes}</p>
                </div>
              ) : null}
            </article>
          )
        })}
      </section>

      <aside className="admin-menu-page__tips" aria-labelledby="menu-tips-title">
        <h2 id="menu-tips-title" className="admin-menu-page__tips-title">
          Menu Management Tips
        </h2>
        <ul className="admin-menu-page__tips-list">
          {menuTips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </aside>

      {modal.open ? (
        <div className="admin-menu-page-modal" role="presentation">
          <button
            type="button"
            className="admin-menu-page-modal__backdrop"
            aria-label="Close dialog"
            onClick={closeModal}
          />
          <div
            className="admin-menu-page-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
          >
            <header className="admin-menu-page-modal__header">
              <h2 id={dialogTitleId} className="admin-menu-page-modal__title">
                {isEdit ? 'Edit menu' : 'Add menu'}
              </h2>
              <button type="button" className="admin-menu-page-modal__close" onClick={closeModal} aria-label="Close">
                <IconClose className="admin-menu-page-modal__close-icon" />
              </button>
            </header>

            <form key={formKey} className="admin-menu-page-modal__form" onSubmit={(e) => void handleFormSubmit(e)}>
              <div className="admin-menu-page-modal__body">
                {formError ? (
                  <div className="admin-menu-page-modal__alert" role="alert">
                    {formError}
                  </div>
                ) : null}

                <div className="admin-menu-page-modal__field">
                  <label className="admin-menu-page-modal__label" htmlFor="menu-day">
                    Menu date
                  </label>
                  <input
                    id="menu-day"
                    name={FORM.menuDate}
                    type="date"
                    className="admin-menu-page-modal__input"
                    defaultValue={isEdit ? editTarget?.menuDate : todayLocalIso()}
                    required
                    disabled={saving}
                  />
                </div>

                <div className="admin-menu-page-modal__field">
                  <label className="admin-menu-page-modal__label" htmlFor="menu-title">
                    Title <span className="admin-menu-page-modal__optional">(optional)</span>
                  </label>
                  <input
                    id="menu-title"
                    name={FORM.title}
                    className="admin-menu-page-modal__input"
                    placeholder="e.g. Eid special"
                    defaultValue={editTarget?.title ?? ''}
                    maxLength={255}
                    autoComplete="off"
                    disabled={saving}
                  />
                </div>

                <div className="admin-menu-page-modal__field">
                  <label className="admin-menu-page-modal__label" htmlFor="menu-items">
                    Dishes (one per line)
                  </label>
                  <textarea
                    id="menu-items"
                    name={FORM.items}
                    className="admin-menu-page-modal__textarea admin-menu-page-modal__textarea--tall"
                    rows={8}
                    placeholder={'Chicken biryani\nRaita\nSalad\nNaan'}
                    defaultValue={editTarget?.items.join('\n') ?? ''}
                    required
                    disabled={saving}
                  />
                </div>

                <div className="admin-menu-page-modal__field">
                  <label className="admin-menu-page-modal__label" htmlFor="menu-notes">
                    Internal notes <span className="admin-menu-page-modal__optional">(optional)</span>
                  </label>
                  <textarea
                    id="menu-notes"
                    name={FORM.notes}
                    className="admin-menu-page-modal__textarea"
                    rows={3}
                    placeholder="Allergens, supplier notes…"
                    defaultValue={editTarget?.notes ?? ''}
                    disabled={saving}
                  />
                </div>

                <div className="admin-menu-page-modal__check-row">
                  <input
                    id="menu-published"
                    name="isPublished"
                    type="checkbox"
                    className="admin-menu-page-modal__check"
                    defaultChecked={isEdit ? (editTarget?.isPublished ?? true) : true}
                    disabled={saving}
                  />
                  <label className="admin-menu-page-modal__check-label" htmlFor="menu-published">
                    Published (visible to subscribers)
                  </label>
                </div>
              </div>

              <footer className="admin-menu-page-modal__footer">
                <button type="submit" className="admin-menu-page-modal__submit" disabled={saving}>
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create menu'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  )
}
