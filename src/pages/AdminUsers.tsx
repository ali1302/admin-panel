import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  IconCheck,
  IconChevronDown,
  IconClose,
  IconDownload,
  IconEye,
  IconPencil,
  IconSearch,
  IconUser,
  IconUserPlus,
} from '../admin/icons'
import { getApiBaseUrl, getApiOfflineMessage, isUnreachableGatewayStatus } from '../lib/apiBase'
import { getAdminAccessToken } from '../lib/authToken'
import {
  buildUsersFromCsvText,
  USER_IMPORT_CSV_TEMPLATE,
  type UserImportPayloadRow,
} from '../lib/userImportCsv'
import './AdminUsers.css'

type UserTypeApi = 'ADMIN' | 'APP_USER'

type ApiUser = {
  id: string
  userType: UserTypeApi
  itsNumber: string
  email: string
  fullName: string
  contactPhone: string | null
  address?: string | null
  thaliNumber?: string | null
  sabilNumber?: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

type ListMeta = {
  total: number
  activeTotal: number
  inactiveTotal: number
}

function roleLabel(t: UserTypeApi): string {
  return t === 'ADMIN' ? 'Administrator' : 'App user'
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function dash(s: string | null | undefined): string {
  const t = s?.trim()
  return t ? t : '—'
}

type StatusFilter = 'all' | 'active' | 'inactive'

export function AdminUsers() {
  const [createOpen, setCreateOpen] = useState(false)
  const titleId = useId()
  const detailTitleId = useId()
  const roleHintId = useId()
  const editRoleHintId = useId()
  const searchInputId = useId()

  const [users, setUsers] = useState<ApiUser[]>([])
  const [detailUser, setDetailUser] = useState<ApiUser | null>(null)
  const [detailEditMode, setDetailEditMode] = useState(false)
  const [detailSaveError, setDetailSaveError] = useState<string | null>(null)
  const [detailSaving, setDetailSaving] = useState(false)
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    contactPhone: '',
    address: '',
    thaliNumber: '',
    sabilNumber: '',
    isAdmin: false,
    isActive: true,
    newPassword: '',
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [meta, setMeta] = useState<ListMeta>({ total: 0, activeTotal: 0, inactiveTotal: 0 })
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [createIsAdmin, setCreateIsAdmin] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const importTitleId = useId()
  const importFileRef = useRef<HTMLInputElement>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importDefaultPassword, setImportDefaultPassword] = useState('')
  const [importCsvText, setImportCsvText] = useState<string | null>(null)
  const [importFileName, setImportFileName] = useState<string | null>(null)
  const [importParseError, setImportParseError] = useState<string | null>(null)
  const [importRows, setImportRows] = useState<UserImportPayloadRow[] | null>(null)
  const [importSubmitting, setImportSubmitting] = useState(false)
  const [importPostError, setImportPostError] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<{
    created: number
    failures: Array<{ index: number; itsNumber: string; email: string; message: string }>
  } | null>(null)

  const loadUsers = useCallback(async () => {
    const token = getAdminAccessToken()
    if (!token) {
      setListError('You are not signed in. Open the admin login page to continue.')
      setListLoading(false)
      setUsers([])
      setMeta({ total: 0, activeTotal: 0, inactiveTotal: 0 })
      return
    }

    setListLoading(true)
    setListError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/users?page=1&limit=200`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiUser[]
        meta?: ListMeta
        error?: { message?: string }
      }

      if (res.status === 401) {
        setListError('Your session has expired. Please sign in again.')
        setUsers([])
        setMeta({ total: 0, activeTotal: 0, inactiveTotal: 0 })
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setListError(getApiOfflineMessage())
        setUsers([])
        setMeta({ total: 0, activeTotal: 0, inactiveTotal: 0 })
        return
      }

      if (!res.ok) {
        setListError(body.error?.message ?? 'Could not load users.')
        setUsers([])
        setMeta({ total: 0, activeTotal: 0, inactiveTotal: 0 })
        return
      }

      setUsers(body.data ?? [])
      if (body.meta) {
        setMeta({
          total: body.meta.total,
          activeTotal: body.meta.activeTotal,
          inactiveTotal: body.meta.inactiveTotal,
        })
      }
    } catch {
      setListError(getApiOfflineMessage())
      setUsers([])
    } finally {
      setListLoading(false)
    }
  }, [])

  const displayUsers = useMemo(() => {
    let list = users
    if (statusFilter === 'active') list = list.filter((u) => u.isActive)
    if (statusFilter === 'inactive') list = list.filter((u) => !u.isActive)

    const q = searchQuery.trim().toLowerCase()
    if (!q) return list

    return list.filter((u) => {
      const phone = u.contactPhone?.toLowerCase() ?? ''
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.itsNumber.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        phone.includes(q)
      )
    })
  }, [users, searchQuery, statusFilter])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  useEffect(() => {
    if (!createOpen) return
    setCreateError(null)
    setCreateIsAdmin(false)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setCreateOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [createOpen])

  useEffect(() => {
    if (!detailUser) {
      setDetailEditMode(false)
      setDetailSaveError(null)
      return
    }
    setDetailEditMode(false)
    setDetailSaveError(null)
  }, [detailUser?.id])

  useEffect(() => {
    if (!detailUser) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (detailEditMode) {
        setDetailEditMode(false)
        setDetailSaveError(null)
      } else {
        setDetailUser(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [detailUser, detailEditMode])

  function closeDetail() {
    setDetailUser(null)
    setDetailEditMode(false)
    setDetailSaveError(null)
  }

  function enterDetailEdit() {
    if (!detailUser) return
    setEditForm({
      fullName: detailUser.fullName,
      email: detailUser.email,
      contactPhone: detailUser.contactPhone ?? '',
      address: detailUser.address ?? '',
      thaliNumber: detailUser.thaliNumber ?? '',
      sabilNumber: detailUser.sabilNumber ?? '',
      isAdmin: detailUser.userType === 'ADMIN',
      isActive: detailUser.isActive,
      newPassword: '',
    })
    setDetailSaveError(null)
    setDetailEditMode(true)
  }

  function cancelDetailEdit() {
    setDetailEditMode(false)
    setDetailSaveError(null)
  }

  async function handleDetailSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!detailUser) return

    const token = getAdminAccessToken()
    if (!token) {
      setDetailSaveError('You are not signed in.')
      return
    }

    const fullName = editForm.fullName.trim()
    const email = editForm.email.trim()
    if (!fullName || !email) {
      setDetailSaveError('Full name and email are required.')
      return
    }
    if (editForm.newPassword.trim().length > 0 && editForm.newPassword.trim().length < 8) {
      setDetailSaveError('New password must be at least 8 characters, or leave blank.')
      return
    }

    const payload: Record<string, unknown> = {
      fullName,
      email,
      contactPhone: editForm.contactPhone.trim() || null,
      address: editForm.address.trim() || null,
      thaliNumber: editForm.thaliNumber.trim() || null,
      sabilNumber: editForm.sabilNumber.trim() || null,
      userType: editForm.isAdmin ? 'ADMIN' : 'APP_USER',
      isActive: editForm.isActive,
    }
    const np = editForm.newPassword.trim()
    if (np.length > 0) payload.password = np

    setDetailSaving(true)
    setDetailSaveError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/users/${detailUser.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: ApiUser
        error?: { message?: string }
      }

      if (res.status === 401) {
        setDetailSaveError('Your session has expired. Please sign in again.')
        return
      }
      if (isUnreachableGatewayStatus(res.status)) {
        setDetailSaveError(getApiOfflineMessage())
        return
      }
      if (!res.ok) {
        setDetailSaveError(body.error?.message ?? 'Could not save changes.')
        return
      }

      const updated = body.data
      if (updated) {
        await loadUsers()
        setDetailUser(updated)
      }
      setDetailEditMode(false)
    } catch {
      setDetailSaveError(getApiOfflineMessage())
    } finally {
      setDetailSaving(false)
    }
  }

  function closeCreate() {
    setCreateOpen(false)
    setCreateError(null)
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setCreateError(null)

    const token = getAdminAccessToken()
    if (!token) {
      setCreateError('You are not signed in. Please open the admin login page.')
      return
    }

    const form = e.currentTarget
    const its = (form.elements.namedItem('its') as HTMLInputElement).value.trim()
    const password = (form.elements.namedItem('password') as HTMLInputElement).value
    const fullName = (form.elements.namedItem('fullName') as HTMLInputElement).value.trim()
    const email = (form.elements.namedItem('email') as HTMLInputElement).value.trim()
    const contact = (form.elements.namedItem('contact') as HTMLInputElement).value.trim()
    const address = (form.elements.namedItem('address') as HTMLInputElement).value.trim()
    const thaliNumber = (form.elements.namedItem('thaliNumber') as HTMLInputElement).value.trim()
    const sabilNumber = (form.elements.namedItem('sabilNumber') as HTMLInputElement).value.trim()

    const payload: Record<string, unknown> = {
      userType: createIsAdmin ? 'ADMIN' : 'APP_USER',
      itsNumber: its,
      password,
      fullName,
      email,
    }
    if (contact) payload.contactPhone = contact
    if (address) payload.address = address
    if (thaliNumber) payload.thaliNumber = thaliNumber
    if (sabilNumber) payload.sabilNumber = sabilNumber

    setCreating(true)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } }

      if (res.status === 401) {
        setCreateError('Your session has expired. Please sign in again.')
        return
      }

      if (isUnreachableGatewayStatus(res.status)) {
        setCreateError(getApiOfflineMessage())
        return
      }

      if (!res.ok) {
        setCreateError(body.error?.message ?? 'Could not create user.')
        return
      }

      form.reset()
      setCreateIsAdmin(false)
      closeCreate()
      await loadUsers()
    } catch {
      setCreateError(getApiOfflineMessage())
    } finally {
      setCreating(false)
    }
  }

  const closeImport = useCallback(() => {
    setImportOpen(false)
    setImportDefaultPassword('')
    setImportCsvText(null)
    setImportFileName(null)
    setImportParseError(null)
    setImportRows(null)
    setImportResult(null)
    setImportPostError(null)
    setImportSubmitting(false)
    if (importFileRef.current) importFileRef.current.value = ''
  }, [])

  useEffect(() => {
    if (!importCsvText) {
      setImportRows(null)
      setImportParseError(null)
      return
    }
    const r = buildUsersFromCsvText(importCsvText, importDefaultPassword)
    if (!r.ok) {
      setImportParseError(r.message)
      setImportRows(null)
    } else {
      setImportParseError(null)
      setImportRows(r.users)
    }
  }, [importCsvText, importDefaultPassword])

  useEffect(() => {
    if (!importOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeImport()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [importOpen, closeImport])

  function downloadImportTemplate() {
    const blob = new Blob([USER_IMPORT_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'user-import-template.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function onImportFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setImportFileName(f.name)
    setImportResult(null)
    setImportPostError(null)
    try {
      const text = await f.text()
      setImportCsvText(text)
    } catch {
      setImportCsvText(null)
      setImportParseError('Could not read file.')
    }
    e.target.value = ''
  }

  async function handleImportSubmit() {
    if (!importRows?.length) return
    const token = getAdminAccessToken()
    if (!token) {
      setImportParseError('You are not signed in.')
      return
    }
    setImportSubmitting(true)
    setImportResult(null)
    setImportPostError(null)
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/v1/users/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ users: importRows }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        data?: { created?: number; failures?: Array<{ index: number; itsNumber: string; email: string; message: string }> }
        error?: { message?: string }
      }
      if (res.status === 401) {
        setImportPostError('Your session has expired.')
        return
      }
      if (isUnreachableGatewayStatus(res.status)) {
        setImportPostError(getApiOfflineMessage())
        return
      }
      if (!res.ok) {
        setImportPostError(body.error?.message ?? 'Import failed.')
        return
      }
      const created = body.data?.created ?? 0
      const failures = body.data?.failures ?? []
      setImportResult({ created, failures })
      await loadUsers()
    } catch {
      setImportPostError(getApiOfflineMessage())
    } finally {
      setImportSubmitting(false)
    }
  }

  const total = meta.total

  return (
    <main className="admin-dash__main admin-users">
      <h1 className="admin-dash__page-title">User Management</h1>

      {listError ? (
        <div className="admin-users__banner" role="alert">
          <p className="admin-users__banner-text">{listError}</p>
          <Link className="admin-users__banner-link" to="/admin/login">
            Go to login
          </Link>
        </div>
      ) : null}

      <section className="admin-users__stats" aria-label="User summary">
        <article className="admin-users__stat-card">
          <p className="admin-users__stat-label">Total Users</p>
          <p className="admin-users__stat-value admin-users__stat-value--blue">
            {listLoading ? '…' : total}
          </p>
        </article>
        <article className="admin-users__stat-card">
          <p className="admin-users__stat-label">Active</p>
          <p className="admin-users__stat-value admin-users__stat-value--green">
            {listLoading ? '…' : meta.activeTotal}
          </p>
        </article>
        <article className="admin-users__stat-card">
          <p className="admin-users__stat-label">Inactive</p>
          <p className="admin-users__stat-value admin-users__stat-value--muted">
            {listLoading ? '…' : meta.inactiveTotal}
          </p>
        </article>
      </section>

      <div className="admin-users__toolbar">
        <label className="admin-users__search" htmlFor={searchInputId}>
          <IconSearch className="admin-users__search-icon" aria-hidden />
          <span className="visually-hidden">Search users</span>
          <input
            id={searchInputId}
            type="search"
            placeholder="Search by name, ITS number, or email..."
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>
        <div className="admin-users__filter-wrap">
          <select
            className="admin-users__select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter users"
          >
            <option value="all">All Users</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
          <IconChevronDown className="admin-users__select-chevron" aria-hidden />
        </div>
        <div className="admin-users__toolbar-actions">
          <button type="button" className="admin-users__import" onClick={() => setImportOpen(true)}>
            <IconDownload className="admin-users__import-icon" aria-hidden />
            Import CSV
          </button>
          <button type="button" className="admin-users__add" onClick={() => setCreateOpen(true)}>
            <IconUserPlus className="admin-users__add-icon" aria-hidden />
            + Add User
          </button>
        </div>
      </div>

      <section className="admin-users__table-panel" aria-labelledby="users-table-heading">
        <div className="admin-users__table-head">
          <span className="admin-users__table-head-icon" aria-hidden>
            <IconUser className="admin-users__table-user-icon" />
          </span>
          <h2 id="users-table-heading" className="admin-users__table-title">
            {listLoading
              ? 'All Users (…)'
              : searchQuery.trim() || statusFilter !== 'all'
                ? `Users (${displayUsers.length} of ${users.length})`
                : `All Users (${total})`}
          </h2>
        </div>

        <div className="admin-users__table-scroll">
          <table className="admin-users__table">
            <thead>
              <tr>
                <th scope="col">ITS Number</th>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Contact</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {listLoading ? (
                <tr>
                  <td colSpan={7} className="admin-users__table-empty">
                    Loading users…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="admin-users__table-empty">
                    No users found.
                  </td>
                </tr>
              ) : displayUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="admin-users__table-empty">
                    No users match your search or filters.
                  </td>
                </tr>
              ) : (
                displayUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="admin-users__mono">{u.itsNumber}</td>
                    <td>{u.fullName}</td>
                    <td>{u.email}</td>
                    <td>{u.contactPhone ?? '—'}</td>
                    <td>
                      <span
                        className={
                          'admin-users__pill admin-users__pill--inv' +
                          (u.userType === 'ADMIN' ? ' admin-users__pill--role-admin' : ' admin-users__pill--role-app')
                        }
                      >
                        {roleLabel(u.userType)}
                      </span>
                    </td>
                    <td>
                      <span className="admin-users__pill admin-users__pill--inv admin-users__pill--status">
                        <IconCheck className="admin-users__check" aria-hidden />
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-users__action"
                        aria-label={`View details for ${u.fullName}`}
                        onClick={() => setDetailUser(u)}
                      >
                        <IconEye className="admin-users__eye" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {detailUser ? (
        <div className="admin-users-modal" role="presentation">
          <button
            type="button"
            className="admin-users-modal__backdrop"
            aria-label="Close dialog"
            onClick={closeDetail}
          />
          <div
            className="admin-users-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={detailTitleId}
          >
            <header className="admin-users-modal__header">
              <h2 id={detailTitleId} className="admin-users-modal__title">
                {detailEditMode ? 'Edit user' : 'User details'}
              </h2>
              <div className="admin-users-modal__header-actions">
                {!detailEditMode ? (
                  <button
                    type="button"
                    className="admin-users-modal__icon-btn"
                    aria-label="Edit user"
                    onClick={enterDetailEdit}
                  >
                    <IconPencil className="admin-users-modal__icon-btn-svg" aria-hidden />
                  </button>
                ) : null}
                <button type="button" className="admin-users-modal__close" onClick={closeDetail} aria-label="Close">
                  <IconClose className="admin-users-modal__close-icon" />
                </button>
              </div>
            </header>

            {detailEditMode ? (
              <form className="admin-users-modal__form" onSubmit={(e) => void handleDetailSave(e)}>
                <div className="admin-users-modal__body">
                  {detailSaveError ? (
                    <div className="admin-users-modal__alert" role="alert">
                      {detailSaveError}
                    </div>
                  ) : null}

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-its-${detailUser.id}`}>
                      ITS number
                    </label>
                    <input
                      id={`detail-its-${detailUser.id}`}
                      className="admin-users-modal__input"
                      value={detailUser.itsNumber}
                      readOnly
                      disabled={detailSaving}
                      aria-readonly="true"
                    />
                    <p className="admin-users-modal__hint">ITS number cannot be changed.</p>
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__check-row" htmlFor={`detail-admin-${detailUser.id}`}>
                      <input
                        id={`detail-admin-${detailUser.id}`}
                        type="checkbox"
                        className="admin-users-modal__checkbox"
                        checked={editForm.isAdmin}
                        onChange={(e) => setEditForm((f) => ({ ...f, isAdmin: e.target.checked }))}
                        disabled={detailSaving}
                        aria-describedby={editRoleHintId}
                      />
                      <span className="admin-users-modal__check-text">Administrator</span>
                    </label>
                    <p id={editRoleHintId} className="admin-users-modal__hint">
                      Unchecked: mobile application user only. Checked: can sign in to this admin portal and the mobile app.
                    </p>
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__check-row" htmlFor={`detail-active-${detailUser.id}`}>
                      <input
                        id={`detail-active-${detailUser.id}`}
                        type="checkbox"
                        className="admin-users-modal__checkbox"
                        checked={editForm.isActive}
                        onChange={(e) => setEditForm((f) => ({ ...f, isActive: e.target.checked }))}
                        disabled={detailSaving}
                      />
                      <span className="admin-users-modal__check-text">Account active</span>
                    </label>
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-name-${detailUser.id}`}>
                      Full name <span className="admin-users-modal__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`detail-name-${detailUser.id}`}
                      className="admin-users-modal__input"
                      value={editForm.fullName}
                      onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
                      required
                      autoComplete="name"
                      disabled={detailSaving}
                    />
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-email-${detailUser.id}`}>
                      Email <span className="admin-users-modal__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`detail-email-${detailUser.id}`}
                      type="email"
                      className="admin-users-modal__input"
                      value={editForm.email}
                      onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                      required
                      autoComplete="email"
                      disabled={detailSaving}
                    />
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-contact-${detailUser.id}`}>
                      Contact number
                    </label>
                    <input
                      id={`detail-contact-${detailUser.id}`}
                      type="tel"
                      className="admin-users-modal__input"
                      value={editForm.contactPhone}
                      onChange={(e) => setEditForm((f) => ({ ...f, contactPhone: e.target.value }))}
                      autoComplete="tel"
                      disabled={detailSaving}
                    />
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-address-${detailUser.id}`}>
                      Address
                    </label>
                    <input
                      id={`detail-address-${detailUser.id}`}
                      className="admin-users-modal__input"
                      value={editForm.address}
                      onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                      autoComplete="street-address"
                      disabled={detailSaving}
                    />
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-thali-${detailUser.id}`}>
                      Thali number
                    </label>
                    <input
                      id={`detail-thali-${detailUser.id}`}
                      className="admin-users-modal__input"
                      value={editForm.thaliNumber}
                      onChange={(e) => setEditForm((f) => ({ ...f, thaliNumber: e.target.value }))}
                      autoComplete="off"
                      disabled={detailSaving}
                    />
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-sabil-${detailUser.id}`}>
                      Sabil number
                    </label>
                    <input
                      id={`detail-sabil-${detailUser.id}`}
                      className="admin-users-modal__input"
                      value={editForm.sabilNumber}
                      onChange={(e) => setEditForm((f) => ({ ...f, sabilNumber: e.target.value }))}
                      autoComplete="off"
                      disabled={detailSaving}
                    />
                  </div>

                  <div className="admin-users-modal__field">
                    <label className="admin-users-modal__label" htmlFor={`detail-password-${detailUser.id}`}>
                      New password
                    </label>
                    <input
                      id={`detail-password-${detailUser.id}`}
                      type="password"
                      className="admin-users-modal__input"
                      value={editForm.newPassword}
                      onChange={(e) => setEditForm((f) => ({ ...f, newPassword: e.target.value }))}
                      autoComplete="new-password"
                      placeholder="Leave blank to keep current"
                      disabled={detailSaving}
                    />
                    <p className="admin-users-modal__hint">Optional. Minimum 8 characters if set.</p>
                  </div>

                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Created</span>
                    <span className="admin-users-modal__detail-value">{formatDateTime(detailUser.createdAt)}</span>
                  </div>
                </div>

                <footer className="admin-users-modal__detail-footer admin-users-modal__detail-footer--split">
                  <button
                    type="button"
                    className="admin-users-modal__btn-secondary"
                    onClick={cancelDetailEdit}
                    disabled={detailSaving}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="admin-users-modal__btn-primary-sm" disabled={detailSaving}>
                    {detailSaving ? 'Saving…' : 'Save changes'}
                  </button>
                </footer>
              </form>
            ) : (
              <>
                <div className="admin-users-modal__detail">
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Full name</span>
                    <span className="admin-users-modal__detail-value">{detailUser.fullName}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">ITS number</span>
                    <span className="admin-users-modal__detail-value admin-users__mono">{detailUser.itsNumber}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Email</span>
                    <span className="admin-users-modal__detail-value">{detailUser.email}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Contact</span>
                    <span className="admin-users-modal__detail-value">{dash(detailUser.contactPhone)}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Address</span>
                    <span className="admin-users-modal__detail-value">{dash(detailUser.address)}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Thali number</span>
                    <span className="admin-users-modal__detail-value">{dash(detailUser.thaliNumber)}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Sabil number</span>
                    <span className="admin-users-modal__detail-value">{dash(detailUser.sabilNumber)}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Role</span>
                    <span className="admin-users-modal__detail-value">{roleLabel(detailUser.userType)}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Status</span>
                    <span className="admin-users-modal__detail-value">
                      {detailUser.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Created</span>
                    <span className="admin-users-modal__detail-value">{formatDateTime(detailUser.createdAt)}</span>
                  </div>
                  <div className="admin-users-modal__detail-row">
                    <span className="admin-users-modal__detail-label">Last updated</span>
                    <span className="admin-users-modal__detail-value">{formatDateTime(detailUser.updatedAt)}</span>
                  </div>
                </div>

                <footer className="admin-users-modal__detail-footer">
                  <button type="button" className="admin-users-modal__btn-secondary" onClick={closeDetail}>
                    Close
                  </button>
                </footer>
              </>
            )}
          </div>
        </div>
      ) : null}

      {importOpen ? (
        <div className="admin-users-modal" role="presentation">
          <button
            type="button"
            className="admin-users-modal__backdrop"
            aria-label="Close dialog"
            onClick={closeImport}
          />
          <div
            className="admin-users-modal__dialog admin-users-modal__dialog--wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby={importTitleId}
          >
            <header className="admin-users-modal__header">
              <h2 id={importTitleId} className="admin-users-modal__title">
                Import users from CSV
              </h2>
              <button type="button" className="admin-users-modal__close" onClick={closeImport} aria-label="Close">
                <IconClose className="admin-users-modal__close-icon" />
              </button>
            </header>
            <div className="admin-users-modal__body">
              <p className="admin-users-modal__hint admin-users-modal__hint--block">
                Required columns: <strong>itsNumber</strong>, <strong>fullName</strong>, <strong>email</strong>.
                Optional: <strong>password</strong> (or use default password below for rows without one),{' '}
                <strong>contactPhone</strong>, <strong>address</strong>, <strong>thaliNumber</strong>,{' '}
                <strong>sabilNumber</strong>, <strong>userType</strong> (APP_USER or ADMIN). Up to 500 rows per file.
              </p>
              <div className="admin-users-import__actions">
                <button type="button" className="admin-users-import__template" onClick={downloadImportTemplate}>
                  <IconDownload className="admin-users-import__template-icon" aria-hidden />
                  Download template
                </button>
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="visually-hidden"
                  aria-label="Choose CSV file"
                  onChange={(e) => void onImportFileSelected(e)}
                />
                <button
                  type="button"
                  className="admin-users-import__choose"
                  onClick={() => importFileRef.current?.click()}
                >
                  Choose CSV file…
                </button>
                {importFileName ? (
                  <span className="admin-users-import__filename" title={importFileName}>
                    {importFileName}
                  </span>
                ) : null}
              </div>
              <div className="admin-users-modal__field">
                <label className="admin-users-modal__label" htmlFor="import-default-password">
                  Default password (optional)
                </label>
                <input
                  id="import-default-password"
                  type="password"
                  className="admin-users-modal__input"
                  value={importDefaultPassword}
                  onChange={(e) => setImportDefaultPassword(e.target.value)}
                  placeholder="Used when a row has no password column or empty password"
                  autoComplete="new-password"
                  disabled={importSubmitting}
                />
              </div>
              {importParseError ? (
                <div className="admin-users-modal__alert" role="alert">
                  {importParseError}
                </div>
              ) : null}
              {importPostError ? (
                <div className="admin-users-modal__alert" role="alert">
                  {importPostError}
                </div>
              ) : null}
              {importRows && importRows.length > 0 && !importParseError ? (
                <div className="admin-users-import__preview">
                  <p className="admin-users-import__preview-title">
                    {importRows.length} user{importRows.length === 1 ? '' : 's'} ready to import
                  </p>
                  <div className="admin-users-import__table-wrap">
                    <table className="admin-users-import__table">
                      <thead>
                        <tr>
                          <th scope="col">ITS</th>
                          <th scope="col">Name</th>
                          <th scope="col">Email</th>
                          <th scope="col">Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 8).map((u, idx) => (
                          <tr key={`${u.itsNumber}-${u.email}-${idx}`}>
                            <td className="admin-users__mono">{u.itsNumber}</td>
                            <td>{u.fullName}</td>
                            <td>{u.email}</td>
                            <td>{u.userType === 'ADMIN' ? 'Administrator' : 'App user'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importRows.length > 8 ? (
                    <p className="admin-users-import__preview-more">Showing first 8 of {importRows.length} rows.</p>
                  ) : null}
                </div>
              ) : null}
              {importResult ? (
                <div
                  className={
                    importResult.failures.length === 0
                      ? 'admin-users-import__result admin-users-import__result--ok'
                      : 'admin-users-import__result admin-users-import__result--partial'
                  }
                  role="status"
                >
                  <p className="admin-users-import__result-title">
                    Created <strong>{importResult.created}</strong> user
                    {importResult.created === 1 ? '' : 's'}
                    {importResult.failures.length > 0 ? (
                      <>
                        . <strong>{importResult.failures.length}</strong> could not be created.
                      </>
                    ) : (
                      '.'
                    )}
                  </p>
                  {importResult.failures.length > 0 ? (
                    <ul className="admin-users-import__failures">
                      {importResult.failures.map((f) => (
                        <li key={f.index}>
                          Row {f.index + 1} (ITS {f.itsNumber}, {f.email}): {f.message}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
            <footer className="admin-users-modal__footer admin-users-modal__footer--split">
              <button type="button" className="admin-users-modal__btn-secondary" onClick={closeImport}>
                Close
              </button>
              <button
                type="button"
                className="admin-users-modal__submit"
                disabled={importSubmitting || !importRows?.length || !!importParseError || !!importResult}
                onClick={() => void handleImportSubmit()}
              >
                {importSubmitting ? 'Importing…' : 'Import users'}
              </button>
            </footer>
          </div>
        </div>
      ) : null}

      {createOpen ? (
        <div className="admin-users-modal" role="presentation">
          <button
            type="button"
            className="admin-users-modal__backdrop"
            aria-label="Close dialog"
            onClick={closeCreate}
          />
          <div
            className="admin-users-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <header className="admin-users-modal__header">
              <h2 id={titleId} className="admin-users-modal__title">
                Create New User
              </h2>
              <button
                type="button"
                className="admin-users-modal__close"
                onClick={closeCreate}
                aria-label="Close"
              >
                <IconClose className="admin-users-modal__close-icon" />
              </button>
            </header>

            <form className="admin-users-modal__form" onSubmit={handleCreateSubmit}>
              <div className="admin-users-modal__body">
                {createError ? (
                  <div className="admin-users-modal__alert" role="alert">
                    {createError}
                  </div>
                ) : null}

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__check-row" htmlFor="create-admin-role">
                    <input
                      id="create-admin-role"
                      type="checkbox"
                      className="admin-users-modal__checkbox"
                      checked={createIsAdmin}
                      onChange={(e) => setCreateIsAdmin(e.target.checked)}
                      disabled={creating}
                      aria-describedby={roleHintId}
                    />
                    <span className="admin-users-modal__check-text">Administrator</span>
                  </label>
                  <p id={roleHintId} className="admin-users-modal__hint">
                    Unchecked: mobile application user only. Checked: can sign in to this admin portal and the mobile app.
                  </p>
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-its">
                    ITS Number <span className="admin-users-modal__req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="create-its"
                    name="its"
                    className="admin-users-modal__input"
                    placeholder="12345678"
                    required
                    autoComplete="off"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-password">
                    Password <span className="admin-users-modal__req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="create-password"
                    name="password"
                    type="password"
                    className="admin-users-modal__input"
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-name">
                    Full Name <span className="admin-users-modal__req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="create-name"
                    name="fullName"
                    className="admin-users-modal__input"
                    placeholder="Ahmed Al-Mansoor"
                    required
                    autoComplete="name"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-email">
                    Email <span className="admin-users-modal__req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="create-email"
                    name="email"
                    type="email"
                    className="admin-users-modal__input"
                    placeholder="ahmed@example.com"
                    required
                    autoComplete="email"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-contact">
                    Contact Number
                  </label>
                  <input
                    id="create-contact"
                    name="contact"
                    type="tel"
                    className="admin-users-modal__input"
                    placeholder="+965 9999 8888"
                    autoComplete="tel"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-address">
                    Address
                  </label>
                  <input
                    id="create-address"
                    name="address"
                    className="admin-users-modal__input"
                    placeholder="Salmiya, Kuwait"
                    autoComplete="street-address"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-thali">
                    Thali Number
                  </label>
                  <input
                    id="create-thali"
                    name="thaliNumber"
                    className="admin-users-modal__input"
                    placeholder="12345678"
                    autoComplete="off"
                    disabled={creating}
                  />
                </div>

                <div className="admin-users-modal__field">
                  <label className="admin-users-modal__label" htmlFor="create-sabil">
                    Sabil Number
                  </label>
                  <input
                    id="create-sabil"
                    name="sabilNumber"
                    className="admin-users-modal__input"
                    placeholder="12345678"
                    autoComplete="off"
                    disabled={creating}
                  />
                </div>
              </div>

              <footer className="admin-users-modal__footer">
                <button type="submit" className="admin-users-modal__submit" disabled={creating}>
                  {creating ? 'Creating…' : 'Create User'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  )
}
