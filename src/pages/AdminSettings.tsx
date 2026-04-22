import type { FormEvent } from 'react'
import { useState } from 'react'
import { IconDollarSign, IconSave } from '../admin/icons'
import './AdminSettings.css'

export function AdminSettings() {
  const [minInstallment, setMinInstallment] = useState('50')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
  }

  return (
    <main className="admin-dash__main admin-settings">
      <h1 className="admin-dash__page-title admin-settings__page-title">System Settings</h1>

      <form className="admin-settings__form" onSubmit={handleSubmit}>
        <section className="admin-settings__card" aria-labelledby="admin-settings-payment-heading">
          <div className="admin-settings__section-head">
            <span className="admin-settings__section-icon" aria-hidden>
              <IconDollarSign className="admin-settings__section-svg" />
            </span>
            <h2 id="admin-settings-payment-heading" className="admin-settings__section-title">
              Payment Settings
            </h2>
          </div>
          <p className="admin-settings__section-desc">Configure payment-related settings for the system</p>

          <div className="admin-settings__field">
            <label className="admin-settings__label" htmlFor="min-installment">
              Minimum Installment Amount (KD)
            </label>
            <input
              id="min-installment"
              className="admin-settings__input"
              type="number"
              min={0}
              step={1}
              value={minInstallment}
              onChange={(e) => setMinInstallment(e.target.value)}
            />
            <p className="admin-settings__hint">Users must pay at least this amount for installment payments</p>
          </div>
        </section>

        <div className="admin-settings__actions">
          <button type="submit" className="admin-settings__save">
            <IconSave className="admin-settings__save-icon" />
            Save Settings
          </button>
        </div>
      </form>
    </main>
  )
}
