import {
  IconBox3d,
  IconCalendar,
  IconChevronDown,
  IconDownload,
  IconFilePdf,
  IconSync,
  IconTrendUp,
} from '../admin/icons'
import './AdminReports.css'

const monthlyRevenue = [4500, 4800, 5200, 5800, 6200, 6500]
const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'] as const

const packageSubscribers = [
  { label: 'Basic', value: 62 },
  { label: 'Premium', value: 35 },
  { label: 'Family', value: 53 },
] as const

const revenueByPackage = [
  { label: 'Basic', kd: 8000 },
  { label: 'Premium', kd: 14000 },
  { label: 'Family', kd: 11000 },
] as const

const performanceRows = [
  { pkg: 'Basic', price: 300, subs: 62, revenue: 8283, growth: '+23%' },
  { pkg: 'Premium', price: 500, subs: 35, revenue: 14217, growth: '+23%' },
  { pkg: 'Family', price: 800, subs: 53, revenue: 11187, growth: '+6%' },
] as const

const pieSlices = [
  { label: 'K-Net', pct: 45, color: '#3b82f6' },
  { label: 'Cash', pct: 30, color: '#22c55e' },
  { label: 'Payment Link', pct: 25, color: '#a855f7' },
] as const

function LineChartRevenue() {
  const w = 360
  const h = 200
  const padL = 44
  const padR = 16
  const padT = 16
  const padB = 36
  const innerW = w - padL - padR
  const innerH = h - padT - padB
  const yMax = 8000
  const yTicks = [0, 2000, 4000, 6000, 8000]

  const points = monthlyRevenue
    .map((v, i) => {
      const x = padL + (i / (monthlyRevenue.length - 1)) * innerW
      const y = padT + innerH - (v / yMax) * innerH
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg className="admin-reports__chart-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Monthly revenue trend">
      {yTicks
        .slice()
        .reverse()
        .map((tick) => {
          const y = padT + innerH - (tick / yMax) * innerH
          return (
            <g key={tick}>
              <line className="admin-reports__grid-line" x1={padL} x2={w - padR} y1={y} y2={y} />
              <text className="admin-reports__axis-y" x={padL - 8} y={y + 4} textAnchor="end">
                {tick}
              </text>
            </g>
          )
        })}
      {monthLabels.map((m, i) => {
        const x = padL + (i / (monthLabels.length - 1)) * innerW
        return (
          <text key={m} className="admin-reports__axis-x" x={x} y={h - 10} textAnchor="middle">
            {m}
          </text>
        )
      })}
      <polyline className="admin-reports__line" fill="none" points={points} />
      {monthlyRevenue.map((v, i) => {
        const x = padL + (i / (monthlyRevenue.length - 1)) * innerW
        const y = padT + innerH - (v / yMax) * innerH
        return <circle key={i} className="admin-reports__line-dot" cx={x} cy={y} r={5} />
      })}
    </svg>
  )
}

function BarChartSubscribers() {
  const max = 80
  const w = 360
  const h = 200
  const padL = 36
  const padT = 24
  const padB = 32
  const barW = 56
  const gap = 48
  const innerH = h - padT - padB

  const startX = padL + 20
  return (
    <svg className="admin-reports__chart-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Package subscribers">
      {[0, 20, 40, 60, 80].map((tick) => {
        const y = padT + innerH - (tick / max) * innerH
        return (
          <g key={tick}>
            <line className="admin-reports__grid-line" x1={padL} x2={w - 16} y1={y} y2={y} />
            <text className="admin-reports__axis-y" x={padL - 6} y={y + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        )
      })}
      {packageSubscribers.map((p, i) => {
        const x = startX + i * (barW + gap)
        const bh = (p.value / max) * innerH
        const y = padT + innerH - bh
        return (
          <g key={p.label}>
            <rect className="admin-reports__bar-sub" x={x} y={y} width={barW} height={bh} rx={6} />
            <text className="admin-reports__axis-x" x={x + barW / 2} y={h - 8} textAnchor="middle">
              {p.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function BarChartRevenueKd() {
  const max = 16000
  const w = 360
  const h = 220
  const padL = 48
  const padT = 28
  const padB = 36
  const innerH = h - padT - padB
  const barW = 56
  const gap = 48
  const startX = padL + 24
  const ticks = [0, 4000, 8000, 12000, 16000]

  return (
    <svg className="admin-reports__chart-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Revenue by package">
      {ticks
        .slice()
        .reverse()
        .map((tick) => {
          const y = padT + innerH - (tick / max) * innerH
          return (
            <g key={tick}>
              <line className="admin-reports__grid-line" x1={padL} x2={w - 12} y1={y} y2={y} />
              <text className="admin-reports__axis-y" x={padL - 6} y={y + 4} textAnchor="end">
                {tick === 0 ? '0' : `${tick / 1000}k`}
              </text>
            </g>
          )
        })}
      {revenueByPackage.map((p, i) => {
        const x = startX + i * (barW + gap)
        const bh = (p.kd / max) * innerH
        const y = padT + innerH - bh
        return (
          <g key={p.label}>
            <rect className="admin-reports__bar-rev" x={x} y={y} width={barW} height={bh} rx={6} />
            <text className="admin-reports__axis-x" x={x + barW / 2} y={h - 10} textAnchor="middle">
              {p.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function AdminReports() {
  return (
    <main className="admin-dash__main admin-reports">
      <header className="admin-reports__top">
        <div>
          <h1 className="admin-reports__title">Reports &amp; Analytics</h1>
          <div className="admin-reports__period-wrap">
            <IconCalendar className="admin-reports__cal-icon" aria-hidden />
            <select className="admin-reports__period" defaultValue="month" aria-label="Time period">
              <option value="month">Current Month</option>
              <option value="quarter">Current Quarter</option>
              <option value="year">Current Year</option>
            </select>
            <IconChevronDown className="admin-reports__period-chevron" aria-hidden />
          </div>
        </div>
        <div className="admin-reports__exports">
          <button type="button" className="admin-reports__export-btn">
            <IconDownload className="admin-reports__export-ic" aria-hidden />
            Export CSV
          </button>
          <button type="button" className="admin-reports__export-btn">
            <IconFilePdf className="admin-reports__export-ic" aria-hidden />
            Export PDF
          </button>
        </div>
      </header>

      <section className="admin-reports__kpis" aria-label="Key metrics">
        <article className="admin-reports__kpi">
          <div className="admin-reports__kpi-top">
            <span className="admin-reports__kpi-icon admin-reports__kpi-icon--green">
              <IconSync className="admin-reports__kpi-svg" />
            </span>
            <span className="admin-reports__kpi-label">Total Revenue</span>
          </div>
          <p className="admin-reports__kpi-value admin-reports__kpi-value--green">250 KD</p>
          <p className="admin-reports__kpi-sub">+12.5% from last month.</p>
        </article>
        <article className="admin-reports__kpi">
          <div className="admin-reports__kpi-top">
            <span className="admin-reports__kpi-icon admin-reports__kpi-icon--blue">
              <IconTrendUp className="admin-reports__kpi-svg" />
            </span>
            <span className="admin-reports__kpi-label">Average Transaction</span>
          </div>
          <p className="admin-reports__kpi-value admin-reports__kpi-value--blue">125 KD</p>
          <p className="admin-reports__kpi-sub">Based on 2 transactions.</p>
        </article>
        <article className="admin-reports__kpi">
          <div className="admin-reports__kpi-top">
            <span className="admin-reports__kpi-icon admin-reports__kpi-icon--purple">
              <IconBox3d className="admin-reports__kpi-svg" />
            </span>
            <span className="admin-reports__kpi-label">Active Packages</span>
          </div>
          <p className="admin-reports__kpi-value admin-reports__kpi-value--purple">3</p>
          <p className="admin-reports__kpi-sub">Across all tiers.</p>
        </article>
      </section>

      <div className="admin-reports__row2">
        <section className="admin-reports__chart-card" aria-labelledby="line-chart-title">
          <h2 id="line-chart-title" className="admin-reports__chart-title">
            Monthly Revenue Trend
          </h2>
          <div className="admin-reports__chart-body">
            <LineChartRevenue />
          </div>
        </section>
        <section className="admin-reports__chart-card" aria-labelledby="sub-bar-title">
          <h2 id="sub-bar-title" className="admin-reports__chart-title">
            Package Subscribers
          </h2>
          <div className="admin-reports__chart-body">
            <BarChartSubscribers />
          </div>
        </section>
      </div>

      <div className="admin-reports__row2">
        <section className="admin-reports__chart-card" aria-labelledby="pie-title">
          <h2 id="pie-title" className="admin-reports__chart-title">
            Payment Method
          </h2>
          <div className="admin-reports__pie-wrap">
            <div
              className="admin-reports__pie"
              style={{
                background:
                  'conic-gradient(#3b82f6 0% 45%, #22c55e 45% 75%, #a855f7 75% 100%)',
              }}
              role="img"
              aria-label="K-Net 45%, Cash 30%, Payment Link 25%"
            />
            <ul className="admin-reports__pie-legend">
              {pieSlices.map((s) => (
                <li key={s.label}>
                  <span className="admin-reports__pie-dot" style={{ background: s.color }} />
                  {s.label} <strong>{s.pct}%</strong>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="admin-reports__chart-card" aria-labelledby="rev-bar-title">
          <h2 id="rev-bar-title" className="admin-reports__chart-title">
            Revenue (KD)
          </h2>
          <div className="admin-reports__chart-body">
            <BarChartRevenueKd />
          </div>
        </section>
      </div>

      <section className="admin-reports__table-card" aria-labelledby="perf-title">
        <h2 id="perf-title" className="admin-reports__chart-title">
          Package Performance Summary
        </h2>
        <div className="admin-reports__table-scroll">
          <table className="admin-reports__table">
            <thead>
              <tr>
                <th scope="col">Package</th>
                <th scope="col">Price (KD)</th>
                <th scope="col">Subscribers</th>
                <th scope="col">Revenue (KD)</th>
                <th scope="col">Growth</th>
              </tr>
            </thead>
            <tbody>
              {performanceRows.map((r) => (
                <tr key={r.pkg}>
                  <td className="admin-reports__td-strong">{r.pkg}</td>
                  <td>{r.price}</td>
                  <td>{r.subs}</td>
                  <td className="admin-reports__td-green">{r.revenue.toLocaleString()}</td>
                  <td className="admin-reports__td-green">{r.growth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
