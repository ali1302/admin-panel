import { IconChevronDown, IconFlag, IconFunnel, IconSearch, IconStarOutline, IconTrendUp } from '../admin/icons'
import './AdminFeedback.css'

type FeedbackRow = {
  id: string
  userName: string
  its: string
  menuLabel: string
  rating: number
  comment: string
  dateSubmitted: string
}

const feedbackRows: readonly FeedbackRow[] = [
  {
    id: '1',
    userName: 'Ahmed Al-Mansoor',
    its: '12345678',
    menuLabel: 'Sunday - 2026-03-14',
    rating: 5,
    comment: 'Excellent taste and quality! The Chicken Biryani was perfectly cooked.',
    dateSubmitted: '14/03/2026',
  },
  {
    id: '2',
    userName: 'Layla Hassan',
    its: '23456789',
    menuLabel: 'Monday - 2026-03-15',
    rating: 5,
    comment: 'Lamb Mandi was outstanding. Generous portions and authentic flavor.',
    dateSubmitted: '15/03/2026',
  },
  {
    id: '3',
    userName: 'Omar Khalid',
    its: '34567890',
    menuLabel: 'Tuesday - 2026-03-16',
    rating: 5,
    comment: 'The grilled fish was fresh and well seasoned. Really enjoyed the meal.',
    dateSubmitted: '16/03/2026',
  },
  {
    id: '4',
    userName: 'Ahmed Al-Mansoor',
    its: '12345678',
    menuLabel: 'Wednesday - 2026-03-17',
    rating: 3,
    comment: 'Chicken Shawarma was okay. Could use more seasoning.',
    dateSubmitted: '17/03/2026',
  },
  {
    id: '5',
    userName: 'Noor Al-Sabah',
    its: '45678901',
    menuLabel: 'Thursday - 2026-03-18',
    rating: 4,
    comment: 'Beef Kabsa was very good. Soup could be a bit warmer next time.',
    dateSubmitted: '18/03/2026',
  },
] as const

function StarRow({ value, size = 'md' }: { value: number; size?: 'sm' | 'md' | 'lg' }) {
  const max = 5
  return (
    <span className={'admin-fb__stars admin-fb__stars--' + size} role="img" aria-label={`${value} out of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={'admin-fb__star' + (i < value ? ' is-filled' : '')}
          aria-hidden
        >
          ★
        </span>
      ))}
    </span>
  )
}

export function AdminFeedback() {
  return (
    <main className="admin-dash__main admin-fb">
      <h1 className="admin-fb__page-title">Feedback</h1>
      <p className="admin-fb__page-sub">Review menu ratings and subscriber comments</p>

      <section className="admin-fb__stats-section" aria-labelledby="menu-fb-heading">
        <h2 id="menu-fb-heading" className="admin-fb__section-title">
          Menu Feedback
        </h2>
        <div className="admin-fb__stat-grid">
          <article className="admin-fb__stat-card">
            <div className="admin-fb__stat-top">
              <IconFlag className="admin-fb__stat-icon" aria-hidden />
              <span className="admin-fb__stat-label">Total Feedback</span>
            </div>
            <p className="admin-fb__stat-value admin-fb__stat-value--navy">5</p>
            <p className="admin-fb__stat-hint">All-time submissions</p>
          </article>

          <article className="admin-fb__stat-card">
            <div className="admin-fb__stat-top">
              <IconStarOutline className="admin-fb__stat-icon" aria-hidden />
              <span className="admin-fb__stat-label">Average Rating</span>
            </div>
            <div className="admin-fb__stat-rating-row">
              <span className="admin-fb__stat-value admin-fb__stat-value--navy">4.4</span>
              <StarRow value={4} size="lg" />
            </div>
            <p className="admin-fb__stat-hint">Out of 5 stars</p>
          </article>

          <article className="admin-fb__stat-card">
            <div className="admin-fb__stat-top">
              <IconTrendUp className="admin-fb__stat-icon" aria-hidden />
              <span className="admin-fb__stat-label">5-Star Reviews</span>
            </div>
            <p className="admin-fb__stat-value admin-fb__stat-value--green">3</p>
            <p className="admin-fb__stat-hint">60% of total</p>
          </article>

          <article className="admin-fb__stat-card">
            <div className="admin-fb__stat-top">
              <IconFlag className="admin-fb__stat-icon" aria-hidden />
              <span className="admin-fb__stat-label">Low Ratings</span>
            </div>
            <p className="admin-fb__stat-value admin-fb__stat-value--red">0</p>
            <p className="admin-fb__stat-hint">1-2 star reviews</p>
          </article>
        </div>
      </section>

      <section className="admin-fb__list-panel" aria-labelledby="fb-list-heading">
        <div className="admin-fb__list-head">
          <h2 id="fb-list-heading" className="admin-fb__list-title">
            <IconFunnel className="admin-fb__list-funnel" aria-hidden />
            Feedback List
          </h2>
        </div>

        <div className="admin-fb__toolbar">
          <label className="admin-fb__search">
            <IconSearch className="admin-fb__search-icon" aria-hidden />
            <span className="visually-hidden">Search feedback</span>
            <input type="search" placeholder="Search by user name, ITS number, or comment..." autoComplete="off" />
          </label>
          <div className="admin-fb__filter-wrap">
            <select className="admin-fb__select" defaultValue="all" aria-label="Filter by rating">
              <option value="all">All Ratings</option>
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
              <option value="low">1-2 stars</option>
            </select>
            <IconChevronDown className="admin-fb__select-chevron" aria-hidden />
          </div>
        </div>

        <div className="admin-fb__table-scroll">
          <table className="admin-fb__table">
            <thead>
              <tr>
                <th scope="col">User</th>
                <th scope="col">Menu</th>
                <th scope="col">Rating</th>
                <th scope="col">Comment</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {feedbackRows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="admin-fb__user-name">{r.userName}</span>
                    <span className="admin-fb__user-its">ITS: {r.its}</span>
                  </td>
                  <td>{r.menuLabel}</td>
                  <td>
                    <div className="admin-fb__rating-cell">
                      <StarRow value={r.rating} size="sm" />
                      <span className="admin-fb__rating-num">
                        {r.rating}/5
                      </span>
                    </div>
                  </td>
                  <td className="admin-fb__comment">{r.comment}</td>
                  <td className="admin-fb__muted">{r.dateSubmitted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
