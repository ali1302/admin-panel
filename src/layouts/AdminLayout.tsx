import type { ComponentType } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  IconBell,
  IconCard,
  IconCart,
  IconChart,
  IconDollarSign,
  IconFeedback,
  IconGear,
  IconGrid,
  IconLogout,
  IconMenu,
  IconPackage,
  IconUser,
} from '../admin/icons'
import './AdminLayout.css'

export type AdminNavDef = { label: string; to?: string; end?: boolean }

export const adminNavItems: readonly AdminNavDef[] = [
  { label: 'Dashboard', to: '/admin/dashboard', end: true },
  { label: 'Users', to: '/admin/users', end: true },
  { label: 'Takhmin', to: '/admin/takhmin', end: true },
  { label: 'Packages', to: '/admin/packages', end: true },
  { label: 'Zabihat', to: '/admin/zabihat', end: true },
  { label: 'Payments', to: '/admin/payments', end: true },
  { label: 'Menu', to: '/admin/menu', end: true },
  { label: 'Feedback', to: '/admin/feedback', end: true },
  { label: 'Notifications', to: '/admin/notifications', end: true },
  { label: 'Reports', to: '/admin/reports', end: true },
  { label: 'Settings', to: '/admin/settings', end: true },
] as const

const navIcons: Record<string, ComponentType<{ className?: string }>> = {
  Dashboard: IconGrid,
  Users: IconUser,
  Takhmin: IconDollarSign,
  Packages: IconPackage,
  Zabihat: IconCart,
  Payments: IconCard,
  Menu: IconMenu,
  Feedback: IconFeedback,
  Notifications: IconBell,
  Reports: IconChart,
  Settings: IconGear,
}

function NavItemRow({ item }: { item: AdminNavDef }) {
  const Icon = navIcons[item.label] ?? IconGrid
  if (item.to) {
    return (
      <NavLink
        to={item.to}
        end={item.end}
        className={({ isActive }) =>
          'admin-dash__side-link' + (isActive ? ' is-active' : '')
        }
      >
        <Icon className="admin-dash__side-icon" />
        {item.label}
      </NavLink>
    )
  }
  return (
    <span className="admin-dash__side-link is-disabled" tabIndex={-1} aria-disabled>
      <Icon className="admin-dash__side-icon" />
      {item.label}
    </span>
  )
}

export function AdminLayout() {
  return (
    <div className="admin-dash">
      <header className="admin-dash__topbar">
        <div className="admin-dash__topbar-brand">
          <img
            src="/branding/fmb-logo.png"
            alt="Faiz Ul Mawaid Il Burhaniyah logo"
            className="admin-dash__topbar-logo"
          />
          <div className="admin-dash__topbar-brand-text">
            <p className="admin-dash__topbar-title">FMB Admin</p>
            <p className="admin-dash__topbar-sub">Management Portal</p>
          </div>
        </div>
        <NavLink className="admin-dash__topbar-logout" to="/admin/login">
          <IconLogout className="admin-dash__logout-svg" />
          Logout
        </NavLink>
      </header>

      <div className="admin-dash__body">
        <aside className="admin-dash__sidebar" aria-label="Admin navigation">
          <nav className="admin-dash__side-nav">
            {adminNavItems.map((item) => (
              <NavItemRow key={item.label} item={item} />
            ))}
          </nav>
        </aside>

        <div className="admin-dash__frame">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
