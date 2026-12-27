/** The human name of a record another record points at by id.
 *
 *  A `jobCardId` or `branchId` on a row is the database key — 26 characters
 *  nobody can read, say over the phone or match against paper. This resolves
 *  it against the collection the key belongs to. A value that is not a raw key
 *  (demo rows carry the code itself) is returned as it is; a key that cannot
 *  be resolved — not loaded yet, or not this role's to read — is a dash. */
import { MAX_PAGE_SIZE, useCollection } from './useCollection'

const RAW_KEY = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/

function labelFrom(rows: readonly object[] | undefined, field: string): (value: string) => string {
  return (value) => {
    const row = (rows as readonly Record<string, unknown>[] | undefined)?.find((r) => r._id === value)
    const label = row?.[field]
    if (typeof label === 'string' && label) return label
    return RAW_KEY.test(value) ? '—' : value
  }
}

/** Job card key → its code (`JC-1042`). */
export function useJobCardCode(): (jobCardId: string) => string {
  const jobs = useCollection('jobs', { pageSize: MAX_PAGE_SIZE })
  return labelFrom(jobs.data, 'id')
}

/** Branch key → the branch's name in the reading language. */
export function useBranchName(rtl: boolean): (branchId: string) => string {
  const branches = useCollection('branches')
  const inArabic = labelFrom(branches.data, 'nameAr')
  const inEnglish = labelFrom(branches.data, 'name')
  return (value) => {
    const arabic = rtl ? inArabic(value) : ''
    return arabic && arabic !== '—' && arabic !== value ? arabic : inEnglish(value)
  }
}
