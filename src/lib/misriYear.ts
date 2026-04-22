const STORAGE_KEY = 'fmb-admin-takhmin-misri-year'

/** Current Misri (Islamic civil) year — matches server `islamic-civil` Intl calendar. */
export function getCurrentMisriYear(date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB-u-ca-islamic-civil', {
      year: 'numeric',
    }).formatToParts(date)
    const y = parts.find((p) => p.type === 'year')?.value
    if (y) {
      const n = parseInt(y.replace(/\D/g, ''), 10)
      if (Number.isFinite(n) && n >= 1300 && n <= 1600) return n
    }
  } catch {
    // ignore
  }
  return 1447
}

export function misriYearOptions(center: number = getCurrentMisriYear(), span = 12): number[] {
  const out: number[] = []
  for (let y = center - span; y <= center + span; y++) {
    if (y >= 1300 && y <= 1600) out.push(y)
  }
  return out
}

export function readStoredTakhminMisriYear(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw == null || raw === '') return null
    const n = parseInt(raw, 10)
    return Number.isFinite(n) && n >= 1300 && n <= 1600 ? n : null
  } catch {
    return null
  }
}

export function writeStoredTakhminMisriYear(year: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(year))
  } catch {
    // ignore
  }
}
