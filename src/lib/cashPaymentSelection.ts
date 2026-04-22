/** Single subscriber chosen for the next cash receipt (set from Takhmin or Payment Management). */
const STORAGE_KEY = 'fmb_admin_cash_payment_user_id'

export function readCashPaymentUserId(): string | null {
  try {
    const v = sessionStorage.getItem(STORAGE_KEY)
    return v && v.trim().length > 0 ? v.trim() : null
  } catch {
    return null
  }
}

export function writeCashPaymentUserId(userId: string | null): void {
  try {
    if (userId) sessionStorage.setItem(STORAGE_KEY, userId)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore quota / private mode */
  }
}
