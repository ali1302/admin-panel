import { IconTrend } from '../admin/icons'
import './AdminDashboard.css'

export function AdminDashboard() {
  return (
    <main className="admin-dash__main">
      <h1 className="admin-dash__page-title">Dashboard Overview</h1>
      <p className="admin-dash__intro">
        Key metrics, charts, and payment activity will appear here when connected to live reporting.
      </p>

      <div className="admin-dash__columns">
        <section className="admin-dash__panel admin-dash__panel--chart" aria-labelledby="subs-heading">
          <div className="admin-dash__panel-head">
            <h2 id="subs-heading" className="admin-dash__panel-title">
              Package Subscribers
            </h2>
            <span className="admin-dash__panel-trend" aria-hidden>
              <IconTrend className="admin-dash__trend-svg" />
            </span>
          </div>
          <p className="admin-dash__panel-empty">No subscriber breakdown data yet.</p>
        </section>

        <section className="admin-dash__panel admin-dash__panel--payments" aria-labelledby="pay-heading">
          <h2 id="pay-heading" className="admin-dash__panel-title admin-dash__panel-title--solo">
            Recent Payments
          </h2>
          <p className="admin-dash__panel-empty">No recent payments to show.</p>
        </section>
      </div>
    </main>
  )
}
