import { parseCsv } from './parseCsv'

export type UserImportPayloadRow = {
  userType: 'ADMIN' | 'APP_USER'
  itsNumber: string
  email: string
  password: string
  fullName: string
  contactPhone?: string
  address?: string
  thaliNumber?: string
  sabilNumber?: string
}

type CanonicalKey = keyof Omit<UserImportPayloadRow, 'userType'> | 'userType'

const HEADER_TO_CANON: Record<string, CanonicalKey> = {
  itsnumber: 'itsNumber',
  its: 'itsNumber',
  its_number: 'itsNumber',
  its_no: 'itsNumber',
  full_name: 'fullName',
  fullname: 'fullName',
  name: 'fullName',
  email: 'email',
  password: 'password',
  contact: 'contactPhone',
  contact_phone: 'contactPhone',
  contactnumber: 'contactPhone',
  phone: 'contactPhone',
  mobile: 'contactPhone',
  address: 'address',
  thali: 'thaliNumber',
  thali_number: 'thaliNumber',
  thalinumber: 'thaliNumber',
  sabil: 'sabilNumber',
  sabil_number: 'sabilNumber',
  sabilnumber: 'sabilNumber',
  user_type: 'userType',
  role: 'userType',
  type: 'userType',
}

function normHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/-/g, '_')
}

function parseUserType(raw: string | undefined): 'ADMIN' | 'APP_USER' {
  const t = (raw ?? 'APP_USER').trim().toUpperCase().replace(/\s+/g, '_')
  if (t === 'ADMIN' || t === 'ADMINISTRATOR' || t === 'A') return 'ADMIN'
  if (t === 'APP_USER' || t === 'APP' || t === 'USER' || t === 'U' || t === '') return 'APP_USER'
  return 'APP_USER'
}

export type BuildImportResult =
  | { ok: true; users: UserImportPayloadRow[] }
  | { ok: false; message: string }

/**
 * Parse CSV text into user rows. First row must be headers.
 * Optional `defaultPassword` applies when a row has no password cell (or empty password).
 */
export function buildUsersFromCsvText(csvText: string, defaultPassword: string): BuildImportResult {
  const trimmedDefault = defaultPassword.trim()
  const grid = parseCsv(csvText)
  if (grid.length < 2) {
    return { ok: false, message: 'CSV must include a header row and at least one data row.' }
  }

  const headerCells = grid[0]!.map((h) => normHeader(h))
  const colIndex: Partial<Record<CanonicalKey, number>> = {}
  for (let c = 0; c < headerCells.length; c++) {
    const key = headerCells[c]!
    const canon = HEADER_TO_CANON[key]
    if (canon) colIndex[canon] = c
  }

  const hasPasswordCol = colIndex.password !== undefined
  if (!hasPasswordCol && trimmedDefault.length < 8) {
    return {
      ok: false,
      message:
        'Include a password column, or enter a default password (at least 8 characters) for rows without passwords.',
    }
  }

  const required: CanonicalKey[] = ['itsNumber', 'fullName', 'email']
  for (const k of required) {
    if (colIndex[k] === undefined) {
      return {
        ok: false,
        message: `Missing required column: ${k === 'itsNumber' ? 'ITS (itsNumber / its_number)' : k === 'fullName' ? 'full name (fullName / name)' : 'email'}.`,
      }
    }
  }

  const users: UserImportPayloadRow[] = []
  for (let r = 1; r < grid.length; r++) {
    const cells = grid[r]!
    const get = (k: CanonicalKey): string => {
      const idx = colIndex[k]
      if (idx === undefined) return ''
      return (cells[idx] ?? '').trim()
    }

    const itsNumber = get('itsNumber')
    const fullName = get('fullName')
    const email = get('email')
    let password = get('password')
    if (!password) password = trimmedDefault

    if (!itsNumber || !fullName || !email) {
      return { ok: false, message: `Row ${r + 1}: itsNumber, fullName, and email are required.` }
    }
    if (password.length < 8) {
      return { ok: false, message: `Row ${r + 1}: password must be at least 8 characters (or set default password).` }
    }

    const contact = get('contactPhone')
    const address = get('address')
    const thali = get('thaliNumber')
    const sabil = get('sabilNumber')

    users.push({
      userType: parseUserType(get('userType')),
      itsNumber,
      email,
      password,
      fullName,
      ...(contact ? { contactPhone: contact } : {}),
      ...(address ? { address } : {}),
      ...(thali ? { thaliNumber: thali } : {}),
      ...(sabil ? { sabilNumber: sabil } : {}),
    })
  }

  if (users.length === 0) {
    return { ok: false, message: 'No data rows found after the header.' }
  }
  if (users.length > 500) {
    return { ok: false, message: 'Maximum 500 rows per import.' }
  }

  return { ok: true, users }
}

export const USER_IMPORT_CSV_TEMPLATE = [
  'itsNumber,fullName,email,password,contactPhone,address,thaliNumber,sabilNumber,userType',
  '12345678,Example User,user1@example.com,ChangeMe123,+96550000000,Kuwait City,101,202,APP_USER',
].join('\n')
