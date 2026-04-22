/** Strip BOM and parse CSV into rows of string cells (handles quoted fields and doubled quotes). */
export function parseCsv(text: string): string[][] {
  let t = text
  if (t.charCodeAt(0) === 0xfeff) t = t.slice(1)

  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let i = 0
  let inQuotes = false

  while (i < t.length) {
    const c = t[i]!
    if (inQuotes) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          cur += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      cur += c
      i++
      continue
    }
    if (c === '"') {
      inQuotes = true
      i++
      continue
    }
    if (c === ',') {
      row.push(cur)
      cur = ''
      i++
      continue
    }
    if (c === '\r') {
      i++
      continue
    }
    if (c === '\n') {
      row.push(cur)
      rows.push(row)
      row = []
      cur = ''
      i++
      continue
    }
    cur += c
    i++
  }
  row.push(cur)
  rows.push(row)

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0))
}
