import { MAX_PAGE_SIZE } from '@/data/useCollection'
import { repository, type BranchRow, type OrgSettingsApi, type OrgSettingsValues } from '@/data/repository'

/** What the setup wizard stores about the main branch: its city and name, its
 *  service bays, and the workshop's working week.
 *
 *  Each function reads what the server holds before it writes, and writes only
 *  the difference. That is what makes a step safe to repeat: after a failure
 *  half-way, or on a second visit, "Continue" finishes what is missing and
 *  leaves alone what is already there. */

type BusinessHours = NonNullable<OrgSettingsValues['businessHours']>

export interface WeekInput {
  /** `Date#getDay()` numbers of the open days (0 = Sunday). */
  days: readonly number[]
  opens: string
  closes: string
}

export interface StoredBranch {
  /** The branch the wizard sets up, or null when the workshop has none. */
  branch: BranchRow | null
  /** Bays belong to a branch and the bay list does not say which, so with
   *  several branches the count here could be another branch's. */
  onlyBranch: boolean
  bays: number
}

export async function readBranch(): Promise<StoredBranch> {
  const [branches, bays] = await Promise.all([
    repository.branches.list({ pageSize: MAX_PAGE_SIZE }),
    repository.serviceBays.list({ pageSize: 1 }),
  ])
  return {
    branch: branches.rows.find((row) => row.isMain) ?? branches.rows[0] ?? null,
    onlyBranch: branches.page.total === 1,
    bays: bays.page.total,
  }
}

/** Writes the fields that differ onto the main branch. Null when there is no
 *  branch to write to, so the caller can say so instead of claiming a save. */
export async function saveBranch(patch: { name?: string; city?: string }): Promise<BranchRow | null> {
  const { branch } = await readBranch()
  if (!branch?._id) return null
  const changed = Object.fromEntries(
    Object.entries(patch).filter(([key, value]) => value && value !== branch[key as 'name' | 'city']),
  )
  if (Object.keys(changed).length === 0) return branch
  return repository.branches.update(
    branch._id,
    changed,
    branch._version === undefined ? undefined : { version: branch._version },
  )
}

/** Adds bays until the workshop has `count`. Never removes one: a bay may
 *  already hold bookings. One at a time, because the server numbers them.
 *  Null, and nothing added, unless the workshop has exactly one branch. */
export async function ensureBays(count: number): Promise<number | null> {
  const { onlyBranch, bays: existing } = await readBranch()
  if (!onlyBranch) return null
  for (let n = existing + 1; n <= count; n += 1) {
    await repository.serviceBays.create({ name: `Bay ${n}`, nameAr: `مسار الخدمة ${n}` })
  }
  return Math.max(existing, count)
}

/** The wizard's one opening and closing time, read out of a stored week. */
export function weekFrom(hours: BusinessHours): WeekInput | null {
  const open = hours.filter((d) => !d.closed && d.opensAt && d.closesAt)
  const first = open[0]
  if (!first) return null
  return { days: open.map((d) => d.day), opens: first.opensAt as string, closes: first.closesAt as string }
}

/** Stores the week. A day that stays open keeps its own stored hours unless
 *  the times were changed here, because Settings can give each day different
 *  ones and this step shows a single pair. */
export async function saveWeek(
  api: OrgSettingsApi,
  week: WeekInput,
  touched: { days: boolean; times: boolean },
): Promise<WeekInput> {
  const { org } = await api.admin()
  const stored = org?.businessHours ?? null
  const kept = stored && !touched.days && !touched.times ? weekFrom(stored) : null
  if (kept) return kept
  const businessHours = [6, 0, 1, 2, 3, 4, 5].map((day) => {
    if (!week.days.includes(day)) return { day, closed: true, opensAt: null, closesAt: null }
    const own = stored?.find((d) => d.day === day && !d.closed)
    return own && !touched.times ? own : { day, closed: false, opensAt: week.opens, closesAt: week.closes }
  })
  await api.saveOrg({ businessHours }, org?._version)
  return week
}
