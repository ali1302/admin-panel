import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './layouts/AdminLayout'
import { AdminDashboard } from './pages/AdminDashboard'
import { AdminFeedback } from './pages/AdminFeedback'
import { AdminLogin } from './pages/AdminLogin'
import { AdminMenu } from './pages/AdminMenu'
import { AdminNotifications } from './pages/AdminNotifications'
import { AdminPackages } from './pages/AdminPackages'
import { AdminReports } from './pages/AdminReports'
import { AdminSettings } from './pages/AdminSettings'
import { AdminPayments } from './pages/AdminPayments'
import { AdminTakhmin } from './pages/AdminTakhmin'
import { AdminUsers } from './pages/AdminUsers'
import { AdminZabihat } from './pages/AdminZabihat'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/admin/login" replace />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="takhmin" element={<AdminTakhmin />} />
          <Route path="packages" element={<AdminPackages />} />
          <Route path="zabihat" element={<AdminZabihat />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="menu" element={<AdminMenu />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="notifications" element={<AdminNotifications />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
